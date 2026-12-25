import os
import csv
import io
import re
import json
import smtplib
import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Response, BackgroundTasks, Depends
from pydantic import BaseModel

from server.database import get_db, get_setting, set_setting, log_event, recalculate_queue_schedule_times, IS_POSTGRES
from server.services.anti_spam import analyze_email_content, personalize_template, check_google_account_safety, resolve_spintax
from server.services.domain_checker import check_domain_mx, audit_sender_domain
from server.services.email_worker import worker, send_single_email
from server.services.attachments import store_attachment, MAX_ATTACHMENT_BYTES
from server.routes.apps_script_worker import enabled, configured, owner, PROVIDER
from server.services.ai_service import generate_icebreaker, improve_email_copy, generate_subject_lines, generate_followup
from server.auth import create_access_token, get_admin_credentials, verify_authenticated_user, clerk_mode

router = APIRouter(prefix="/api")

# --- Pydantic Models ---
class ContactCreate(BaseModel):
    first_name: Optional[str] = ""
    last_name: Optional[str] = ""
    email: str
    company_name: Optional[str] = ""
    title: Optional[str] = ""
    phone: Optional[str] = ""
    stage: Optional[str] = ""
    linkedin_url: Optional[str] = ""

class ContactUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    company_name: Optional[str] = None
    title: Optional[str] = None
    phone: Optional[str] = None
    stage: Optional[str] = None
    linkedin_url: Optional[str] = None

class ContactBulkDelete(BaseModel):
    contact_ids: List[int]

class ContactListCreate(BaseModel):
    name: str
    description: Optional[str] = ""

class ContactListAddMembers(BaseModel):
    contact_ids: List[int]

class SpintaxPreviewRequest(BaseModel):
    text: str

class CampaignStepCreate(BaseModel):
    step_number: int
    delay_days: int = 3
    subject: str
    body_html: str

class CampaignCreate(BaseModel):
    name: str
    subject: str
    body_html: str
    contact_ids: Optional[List[int]] = []
    list_ids: Optional[List[int]] = None
    scheduled_at: Optional[str] = None
    min_delay_sec: int = 30
    max_delay_sec: int = 90
    batch_size: int = 50
    daily_limit: int = 200
    track_opens: bool = True
    attachment_filename: Optional[str] = None
    attachment_path: Optional[str] = None
    status: Optional[str] = None
    steps: Optional[List[CampaignStepCreate]] = None

class SpamCheckRequest(BaseModel):
    subject: str
    body_html: str

class SmtpSettingsModel(BaseModel):
    smtp_host: Optional[str] = "smtp.gmail.com"
    smtp_port: Optional[int] = 587
    smtp_user: Optional[str] = ""
    smtp_pass: Optional[str] = ""
    from_name: Optional[str] = "ColdMail Outreach"
    from_email: Optional[str] = ""
    app_url: Optional[str] = "http://localhost:8000"
    resend_api_key: Optional[str] = ""
    email_provider: Optional[str] = "smtp"

class TestSmtpRequest(BaseModel):
    test_email: str

class LoginRequest(BaseModel):
    username: str
    password: str

class ChangePasswordRequest(BaseModel):
    new_username: str
    new_password: str

class SmtpAccountCreate(BaseModel):
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_pass: str
    from_name: str
    from_email: str
    daily_limit: Optional[int] = 150
    is_active: Optional[int] = 1

class SmtpAccountUpdate(BaseModel):
    smtp_host: Optional[str] = None
    smtp_port: Optional[int] = None
    smtp_user: Optional[str] = None
    smtp_pass: Optional[str] = None
    from_name: Optional[str] = None
    from_email: Optional[str] = None
    daily_limit: Optional[int] = None
    is_active: Optional[int] = None

class AiIcebreakerRequest(BaseModel):
    first_name: Optional[str] = ""
    company_name: Optional[str] = ""
    title: Optional[str] = ""
    tone: Optional[str] = "casual"

class AiImproveCopyRequest(BaseModel):
    subject: str
    body: str
    tone: Optional[str] = "direct"

class AiSubjectLinesRequest(BaseModel):
    content: str
    company_name: Optional[str] = ""

class AiFollowupRequest(BaseModel):
    step_type: str
    subject: str

# --- 0. Authentication Routes ---
@router.post("/auth/login")
def login(req: LoginRequest):
    if clerk_mode():
        raise HTTPException(status_code=403, detail="This deployment uses Clerk sign-in.")
    creds = get_admin_credentials()
    if req.username == creds["username"] and req.password == creds["password"]:
        token = create_access_token(req.username)
        return {"status": "success", "access_token": token, "token_type": "bearer", "username": req.username}
    else:
        raise HTTPException(status_code=401, detail="Invalid username or password. Please try again.")

@router.get("/auth/me")
def get_current_user(user: dict = Depends(verify_authenticated_user)):
    return {"status": "authenticated", "username": user.get("sub", "admin")}

@router.post("/auth/change-password")
def change_password(req: ChangePasswordRequest, user: dict = Depends(verify_authenticated_user)):
    if clerk_mode():
        raise HTTPException(status_code=403, detail="Manage your sign-in credentials through Clerk.")
    if not req.new_username.strip() or not req.new_password.strip():
        raise HTTPException(status_code=400, detail="Username and password cannot be empty.")
    set_setting("ADMIN_USERNAME", req.new_username.strip())
    set_setting("ADMIN_PASSWORD", req.new_password.strip())
    return {"status": "success", "message": "Admin credentials updated successfully!"}

# --- 1. Health & Dashboard Analytics ---
@router.api_route("/health", methods=["GET", "HEAD", "POST", "OPTIONS"])
def health_check():
    return {"status": "ok", "service": "ColdMail Anti-Spam Engine"}

@router.get("/analytics")
def get_analytics(user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()

    if IS_POSTGRES:
        cursor.execute("SELECT COUNT(*) as total FROM contacts WHERE user_id = %s", (u_id,))
        total_contacts = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM unsubscribes WHERE user_id = %s", (u_id,))
        total_unsubscribes = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaigns WHERE user_id = %s", (u_id,))
        total_campaigns = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = %s AND status = 'sent'", (u_id,))
        total_sent = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = %s AND status = 'pending'", (u_id,))
        total_pending = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = %s AND status = 'failed'", (u_id,))
        total_failed = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = %s AND open_count > 0", (u_id,))
        total_opened = cursor.fetchone()["total"]
    else:
        cursor.execute("SELECT COUNT(*) as total FROM contacts WHERE user_id = ?", (u_id,))
        total_contacts = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM unsubscribes WHERE user_id = ?", (u_id,))
        total_unsubscribes = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaigns WHERE user_id = ?", (u_id,))
        total_campaigns = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = ? AND status = 'sent'", (u_id,))
        total_sent = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = ? AND status = 'pending'", (u_id,))
        total_pending = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = ? AND status = 'failed'", (u_id,))
        total_failed = cursor.fetchone()["total"]
        cursor.execute("SELECT COUNT(*) as total FROM campaign_contacts WHERE user_id = ? AND open_count > 0", (u_id,))
        total_opened = cursor.fetchone()["total"]

    conn.close()

    open_rate = round((total_opened / total_sent * 100), 1) if total_sent > 0 else 0.0

    return {
        "total_contacts": total_contacts,
        "total_campaigns": total_campaigns,
        "total_sent": total_sent,
        "total_pending": total_pending,
        "total_failed": total_failed,
        "total_opened": total_opened,
        "total_unsubscribes": total_unsubscribes,
        "open_rate": open_rate
    }

@router.get("/account-safety")
def get_account_safety(user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    from_email = get_setting("FROM_EMAIL", "", user_id=u_id)
    return check_google_account_safety(from_email)

# --- 2. Contacts API ---
def sanitize_contact_metadata(first_name: str, last_name: str, company_name: str, title: str, email: str):
    """Sanitizes incoming contact metadata to filter out corrupted CSV rows, email dumps, and oversized strings."""
    def sanitize_name(name_str: str) -> str:
        if not name_str:
            return ""
        s = str(name_str).strip().lstrip("@").strip()
        # Bad if contains @, .com, .in, URLs, commas, or too long
        if "@" in s or ".com" in s.lower() or ".in" in s.lower() or "http" in s.lower() or len(s) > 40 or "," in s:
            return ""
        return s

    def sanitize_company(comp_str: str, em: str) -> str:
        s = str(comp_str).strip().lstrip("@").strip() if comp_str else ""
        is_bad = (
            "@" in s or 
            len(s) > 60 or 
            ("," in s and (".com" in s.lower() or ".in" in s.lower() or ".org" in s.lower())) or 
            len(re.findall(r'\.[a-z]{2,}', s.lower())) > 1
        )
        if is_bad:
            if em and "@" in em:
                try:
                    domain_part = em.split("@")[1].split(".")[0]
                    if domain_part.lower() not in ["gmail", "yahoo", "hotmail", "rediffmail", "outlook", "proton", "icloud"]:
                        return domain_part.capitalize()
                except Exception:
                    pass
            return ""
        return s

    def sanitize_title(title_str: str) -> str:
        if not title_str:
            return ""
        s = str(title_str).strip()
        if "@" in s or len(s) > 80:
            return ""
        return s

    clean_first = sanitize_name(first_name)
    clean_last = sanitize_name(last_name)
    clean_comp = sanitize_company(company_name, email)
    clean_title = sanitize_title(title)

    return clean_first, clean_last, clean_comp, clean_title

@router.get("/contacts")
def get_contacts(limit: Optional[int] = 50000, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        if limit and limit > 0:
            cursor.execute("SELECT * FROM contacts WHERE user_id = %s ORDER BY id DESC LIMIT %s", (u_id, limit))
        else:
            cursor.execute("SELECT * FROM contacts WHERE user_id = %s ORDER BY id DESC", (u_id,))
    else:
        if limit and limit > 0:
            cursor.execute("SELECT * FROM contacts WHERE user_id = ? ORDER BY id DESC LIMIT ?", (u_id, limit))
        else:
            cursor.execute("SELECT * FROM contacts WHERE user_id = ? ORDER BY id DESC", (u_id,))
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

@router.post("/contacts")
def create_contact(contact: ContactCreate, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    
    clean_fn, clean_ln, clean_co, clean_title = sanitize_contact_metadata(
        contact.first_name or "", contact.last_name or "", contact.company_name or "", contact.title or "", contact.email
    )

    mx_info = check_domain_mx(contact.email)
    mx_valid = 1 if mx_info.get("valid") else 0

    try:
        if IS_POSTGRES:
            cursor.execute("""
                INSERT INTO contacts (user_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url, mx_valid)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, (u_id, clean_fn, clean_ln, contact.email, clean_co,
                  clean_title, contact.phone, contact.stage, contact.linkedin_url, mx_valid))
        else:
            cursor.execute("""
                INSERT INTO contacts (user_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url, mx_valid)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (u_id, clean_fn, clean_ln, contact.email, clean_co,
                  clean_title, contact.phone, contact.stage, contact.linkedin_url, mx_valid))
        conn.commit()
        contact_id = cursor.lastrowid
        conn.close()
        return {"status": "success", "id": contact_id, "mx_valid": mx_valid}
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=400, detail=f"Email '{contact.email}' already exists or invalid.")

@router.delete("/contacts/{contact_id}")
def delete_contact(contact_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT id FROM contacts WHERE id = %s AND user_id = %s", (contact_id, u_id))
    else:
        cursor.execute("SELECT id FROM contacts WHERE id = ? AND user_id = ?", (contact_id, u_id))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Contact not found")

    if IS_POSTGRES:
        cursor.execute("DELETE FROM campaign_contacts WHERE contact_id = %s", (contact_id,))
        cursor.execute("DELETE FROM contacts WHERE id = %s AND user_id = %s", (contact_id, u_id))
    else:
        cursor.execute("DELETE FROM campaign_contacts WHERE contact_id = ?", (contact_id,))
        cursor.execute("DELETE FROM contacts WHERE id = ? AND user_id = ?", (contact_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Contact deleted successfully", "id": contact_id}

@router.post("/contacts/bulk-delete")
def bulk_delete_contacts(payload: ContactBulkDelete, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    if not payload.contact_ids:
        return {"status": "success", "deleted_count": 0}

    conn = get_db()
    cursor = conn.cursor()
    deleted_count = 0
    for cid in payload.contact_ids:
        if IS_POSTGRES:
            cursor.execute("SELECT id FROM contacts WHERE id = %s AND user_id = %s", (cid, u_id))
        else:
            cursor.execute("SELECT id FROM contacts WHERE id = ? AND user_id = ?", (cid, u_id))
        if cursor.fetchone():
            if IS_POSTGRES:
                cursor.execute("DELETE FROM campaign_contacts WHERE contact_id = %s", (cid,))
                cursor.execute("DELETE FROM contacts WHERE id = %s AND user_id = %s", (cid, u_id))
            else:
                cursor.execute("DELETE FROM campaign_contacts WHERE contact_id = ?", (cid,))
                cursor.execute("DELETE FROM contacts WHERE id = ? AND user_id = ?", (cid, u_id))
            deleted_count += 1
            
    conn.commit()
    conn.close()
    return {"status": "success", "deleted_count": deleted_count}

@router.put("/contacts/{contact_id}")
def update_contact(contact_id: int, payload: ContactUpdate, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM contacts WHERE id = %s AND user_id = %s", (contact_id, u_id))
    else:
        cursor.execute("SELECT * FROM contacts WHERE id = ? AND user_id = ?", (contact_id, u_id))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Contact not found")

    existing = dict(row)
    fn = payload.first_name if payload.first_name is not None else existing.get("first_name", "")
    ln = payload.last_name if payload.last_name is not None else existing.get("last_name", "")
    co = payload.company_name if payload.company_name is not None else existing.get("company_name", "")
    ti = payload.title if payload.title is not None else existing.get("title", "")
    ph = payload.phone if payload.phone is not None else existing.get("phone", "")
    st = payload.stage if payload.stage is not None else existing.get("stage", "")
    li = payload.linkedin_url if payload.linkedin_url is not None else existing.get("linkedin_url", "")

    if IS_POSTGRES:
        cursor.execute("""
            UPDATE contacts 
            SET first_name = %s, last_name = %s, company_name = %s, title = %s, phone = %s, stage = %s, linkedin_url = %s
            WHERE id = %s AND user_id = %s
        """, (fn, ln, co, ti, ph, st, li, contact_id, u_id))
    else:
        cursor.execute("""
            UPDATE contacts 
            SET first_name = ?, last_name = ?, company_name = ?, title = ?, phone = ?, stage = ?, linkedin_url = ?
            WHERE id = ? AND user_id = ?
        """, (fn, ln, co, ti, ph, st, li, contact_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Contact updated successfully"}

@router.get("/contacts/export-csv")
def export_contacts_csv(user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM contacts WHERE user_id = %s ORDER BY id DESC", (u_id,))
    else:
        cursor.execute("SELECT * FROM contacts WHERE user_id = ? ORDER BY id DESC", (u_id,))
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Email", "First Name", "Last Name", "Company", "Title", "Phone", "Stage", "LinkedIn URL", "MX Valid", "Unsubscribed", "Created At"])
    for r in rows:
        writer.writerow([
            r.get("id"),
            r.get("email"),
            r.get("first_name") or "",
            r.get("last_name") or "",
            r.get("company_name") or "",
            r.get("title") or "",
            r.get("phone") or "",
            r.get("stage") or "",
            r.get("linkedin_url") or "",
            "Valid" if r.get("mx_valid") else "Invalid",
            "Yes" if r.get("is_unsubscribed") else "No",
            r.get("created_at") or ""
        ])
    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=coldmail_contacts.csv"}
    )

@router.post("/spintax/preview")
def preview_spintax(payload: SpintaxPreviewRequest):
    samples = [resolve_spintax(payload.text) for _ in range(3)]
    return {"samples": samples}

@router.post("/contacts/upload-csv")
async def upload_contacts_csv(file: UploadFile = File(...), list_id: Optional[int] = Form(None), user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")

    content = await file.read()
    decoded = content.decode("utf-8-sig", errors="ignore")
    reader = csv.DictReader(io.StringIO(decoded))

    conn = get_db()
    cursor = conn.cursor()

    imported_count = 0
    skipped_count = 0
    imported_contact_ids = []
    email_regex = re.compile(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}')

    for row in reader:
        # Flexible Header & Fallback Email Extraction
        email = None
        for k, v in row.items():
            if k and "email" in k.lower() and v and "@" in str(v):
                email = str(v).strip().lower()
                break
        
        if not email:
            # Cell scan fallback
            for v in row.values():
                if v and "@" in str(v):
                    m = email_regex.search(str(v))
                    if m:
                        email = m.group(0).lower()
                        break

        if not email or "@" not in email:
            skipped_count += 1
            continue

        # Helper to extract metadata by candidate header names
        def get_val(keys: list) -> str:
            for key in keys:
                for rk, rv in row.items():
                    if rk and key in rk.lower() and rv:
                        return str(rv).strip()
            return ""

        first_name = get_val(["first name", "firstname", "first_name", "fname"])
        last_name = get_val(["last name", "lastname", "last_name", "lname"])
        
        # If first_name is empty but row has a Name column, split full name
        if not first_name:
            full_name = get_val(["name", "full name", "fullname"])
            if full_name:
                parts = full_name.split(" ", 1)
                first_name = parts[0]
                if len(parts) > 1 and not last_name:
                    last_name = parts[1]

        company_name = get_val(["company name", "company", "organization", "corp"])
        title = get_val(["title", "position", "role", "designation"])
        phone = get_val(["phone", "mobile", "contact"])
        stage = get_val(["stage", "status", "lead stage"])
        linkedin_url = get_val(["person linkedin url", "linkedin", "linkedin_url"])

        # Sanitize metadata to prevent garbage data / dumped email strings
        first_name, last_name, company_name, title = sanitize_contact_metadata(
            first_name, last_name, company_name, title, email
        )

        try:
            # Check existing contact for MDM deduplication
            if IS_POSTGRES:
                cursor.execute("SELECT id FROM contacts WHERE user_id = %s AND email = %s", (u_id, email))
            else:
                cursor.execute("SELECT id FROM contacts WHERE user_id = ? AND email = ?", (u_id, email))
            
            existing = cursor.fetchone()

            if existing:
                c_id = existing[0] if not isinstance(existing, dict) else existing["id"]
                if IS_POSTGRES:
                    cursor.execute("""
                        UPDATE contacts 
                        SET first_name = COALESCE(NULLIF(%s, ''), first_name),
                            last_name = COALESCE(NULLIF(%s, ''), last_name),
                            company_name = COALESCE(NULLIF(%s, ''), company_name),
                            title = COALESCE(NULLIF(%s, ''), title),
                            phone = COALESCE(NULLIF(%s, ''), phone),
                            stage = COALESCE(NULLIF(%s, ''), stage),
                            linkedin_url = COALESCE(NULLIF(%s, ''), linkedin_url)
                        WHERE id = %s
                    """, (first_name, last_name, company_name, title, phone, stage, linkedin_url, c_id))
                else:
                    cursor.execute("""
                        UPDATE contacts 
                        SET first_name = CASE WHEN ? != '' THEN ? ELSE first_name END,
                            last_name = CASE WHEN ? != '' THEN ? ELSE last_name END,
                            company_name = CASE WHEN ? != '' THEN ? ELSE company_name END,
                            title = CASE WHEN ? != '' THEN ? ELSE title END,
                            phone = CASE WHEN ? != '' THEN ? ELSE phone END,
                            stage = CASE WHEN ? != '' THEN ? ELSE stage END,
                            linkedin_url = CASE WHEN ? != '' THEN ? ELSE linkedin_url END
                        WHERE id = ?
                    """, (first_name, first_name, last_name, last_name, company_name, company_name, title, title, phone, phone, stage, stage, linkedin_url, linkedin_url, c_id))
            else:
                if IS_POSTGRES:
                    cursor.execute("""
                        INSERT INTO contacts (user_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url, mx_valid)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 1)
                    """, (u_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url))
                else:
                    cursor.execute("""
                        INSERT INTO contacts (user_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url, mx_valid)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                    """, (u_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url))
                c_id = cursor.lastrowid
            
            imported_contact_ids.append(c_id)
            imported_count += 1
        except Exception as e:
            skipped_count += 1

    # If a list_id is specified, associate all imported contacts to that list
    if list_id and imported_contact_ids:
        items = [(u_id, list_id, cid) for cid in imported_contact_ids]
        CHUNK_SIZE = 1000
        for i in range(0, len(items), CHUNK_SIZE):
            chunk = items[i:i + CHUNK_SIZE]
            if IS_POSTGRES:
                cursor.executemany("""
                    INSERT INTO contact_list_items (user_id, list_id, contact_id)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (list_id, contact_id) DO NOTHING
                """, chunk)
            else:
                cursor.executemany("""
                    INSERT OR IGNORE INTO contact_list_items (user_id, list_id, contact_id)
                    VALUES (?, ?, ?)
                """, chunk)

    conn.commit()
    conn.close()

    return {"status": "success", "imported": imported_count, "skipped": skipped_count, "list_id": list_id}

# --- 3. Campaigns API ---
@router.get("/campaigns")
def get_campaigns(user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("""
            SELECT c.*, 
                COUNT(cc.id) as total_contacts,
                SUM(CASE WHEN cc.status = 'sent' THEN 1 ELSE 0 END) as sent_count,
                SUM(CASE WHEN cc.status = 'pending' THEN 1 ELSE 0 END) as pending_count,
                SUM(CASE WHEN cc.status = 'failed' THEN 1 ELSE 0 END) as failed_count,
                SUM(CASE WHEN cc.open_count > 0 THEN 1 ELSE 0 END) as open_count
            FROM campaigns c
            LEFT JOIN campaign_contacts cc ON c.id = cc.campaign_id
            WHERE c.user_id = %s
            GROUP BY c.id
            ORDER BY c.id DESC
        """, (u_id,))
    else:
        cursor.execute("""
            SELECT c.*, 
                COUNT(cc.id) as total_contacts,
                SUM(CASE WHEN cc.status = 'sent' THEN 1 ELSE 0 END) as sent_count,
                SUM(CASE WHEN cc.status = 'pending' THEN 1 ELSE 0 END) as pending_count,
                SUM(CASE WHEN cc.status = 'failed' THEN 1 ELSE 0 END) as failed_count,
                SUM(CASE WHEN cc.open_count > 0 THEN 1 ELSE 0 END) as open_count
            FROM campaigns c
            LEFT JOIN campaign_contacts cc ON c.id = cc.campaign_id
            WHERE c.user_id = ?
            GROUP BY c.id
            ORDER BY c.id DESC
        """, (u_id,))
    campaigns = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return campaigns

@router.get("/campaigns/{campaign_id}")
def get_campaign_detail(campaign_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM campaigns WHERE id = %s AND user_id = %s", (campaign_id, u_id))
    else:
        cursor.execute("SELECT * FROM campaigns WHERE id = ? AND user_id = ?", (campaign_id, u_id))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Campaign not found.")

    campaign = dict(row)
    if campaign.get("target_list_ids"):
        try:
            campaign["target_list_ids"] = json.loads(campaign["target_list_ids"]) if isinstance(campaign["target_list_ids"], str) else campaign["target_list_ids"]
        except Exception:
            campaign["target_list_ids"] = []
    else:
        campaign["target_list_ids"] = []

    if IS_POSTGRES:
        cursor.execute("""
            SELECT cc.status as send_status, cc.scheduled_time, cc.sent_at, cc.opened_at, cc.open_count, cc.error_message, c.*
            FROM campaign_contacts cc
            JOIN contacts c ON cc.contact_id = c.id
            WHERE cc.campaign_id = %s
        """, (campaign_id,))
        contacts = [dict(r) for r in cursor.fetchall()]

        cursor.execute("SELECT * FROM campaign_steps WHERE campaign_id = %s ORDER BY step_number ASC", (campaign_id,))
        steps = [dict(r) for r in cursor.fetchall()]

        cursor.execute("SELECT * FROM logs WHERE campaign_id = %s ORDER BY id DESC LIMIT 100", (campaign_id,))
        logs = [dict(r) for r in cursor.fetchall()]
    else:
        cursor.execute("""
            SELECT cc.status as send_status, cc.scheduled_time, cc.sent_at, cc.opened_at, cc.open_count, cc.error_message, c.*
            FROM campaign_contacts cc
            JOIN contacts c ON cc.contact_id = c.id
            WHERE cc.campaign_id = ?
        """, (campaign_id,))
        contacts = [dict(r) for r in cursor.fetchall()]

        cursor.execute("SELECT * FROM campaign_steps WHERE campaign_id = ? ORDER BY step_number ASC", (campaign_id,))
        steps = [dict(r) for r in cursor.fetchall()]

        cursor.execute("SELECT * FROM logs WHERE campaign_id = ? ORDER BY id DESC LIMIT 100", (campaign_id,))
        logs = [dict(r) for r in cursor.fetchall()]

    conn.close()
    return {"campaign": campaign, "contacts": contacts, "steps": steps, "logs": logs}

@router.post("/campaigns")
def create_campaign(campaign: CampaignCreate, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()

    target_list_ids_str = json.dumps(campaign.list_ids) if campaign.list_ids else None
    initial_status = campaign.status or ('scheduled' if campaign.scheduled_at else 'draft')

    if IS_POSTGRES:
        cursor.execute("""
            INSERT INTO campaigns (user_id, name, subject, body_html, status, scheduled_at, min_delay_sec, max_delay_sec, batch_size, daily_limit, track_opens, attachment_filename, attachment_path, target_list_ids)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (u_id, campaign.name, campaign.subject, campaign.body_html, initial_status, campaign.scheduled_at,
              campaign.min_delay_sec, campaign.max_delay_sec, campaign.batch_size,
              campaign.daily_limit, 1 if campaign.track_opens else 0,
              campaign.attachment_filename, campaign.attachment_path, target_list_ids_str))
    else:
        cursor.execute("""
            INSERT INTO campaigns (user_id, name, subject, body_html, status, scheduled_at, min_delay_sec, max_delay_sec, batch_size, daily_limit, track_opens, attachment_filename, attachment_path, target_list_ids)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (u_id, campaign.name, campaign.subject, campaign.body_html, initial_status, campaign.scheduled_at,
              campaign.min_delay_sec, campaign.max_delay_sec, campaign.batch_size,
              campaign.daily_limit, 1 if campaign.track_opens else 0,
              campaign.attachment_filename, campaign.attachment_path, target_list_ids_str))

    campaign_id = cursor.lastrowid

    # Save follow-up steps if provided
    if campaign.steps:
        follow_ups = [s for s in campaign.steps if s.step_number > 1]
        if follow_ups:
            chunk = [(campaign_id, s.step_number, s.delay_days, s.subject, s.body_html) for s in follow_ups]
            if IS_POSTGRES:
                cursor.executemany("""
                    INSERT INTO campaign_steps (campaign_id, step_number, delay_days, subject, body_html)
                    VALUES (%s, %s, %s, %s, %s)
                """, chunk)
            else:
                cursor.executemany("""
                    INSERT INTO campaign_steps (campaign_id, step_number, delay_days, subject, body_html)
                    VALUES (?, ?, ?, ?, ?)
                """, chunk)

    # Gather contact IDs: direct contact_ids + any contact IDs from list_ids
    target_contact_ids = list(campaign.contact_ids or [])
    if campaign.list_ids and len(campaign.list_ids) > 0:
        placeholders = ', '.join(['%s' if IS_POSTGRES else '?'] * len(campaign.list_ids))
        cursor.execute(f"""
            SELECT DISTINCT cli.contact_id
            FROM contact_list_items cli
            JOIN contacts c ON cli.contact_id = c.id
            WHERE cli.list_id IN ({placeholders}) AND cli.user_id = {'%s' if IS_POSTGRES else '?'}
              AND c.mx_valid = 1 AND c.is_unsubscribed = 0
        """, (*campaign.list_ids, u_id))
        list_cids = [r[0] if not isinstance(r, dict) else r["contact_id"] for r in cursor.fetchall()]
        target_contact_ids.extend(list_cids)

    # Deduplicate while preserving order
    seen = set()
    deduped_ids = []
    for cid in target_contact_ids:
        if cid not in seen:
            seen.add(cid)
            deduped_ids.append(cid)

    # Pre-calculate scheduled times in memory upfront
    min_delay = campaign.min_delay_sec or 30
    max_delay = campaign.max_delay_sec or 90
    avg_delay = (min_delay + max_delay) / 2.0

    now_dt = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    if campaign.scheduled_at:
        try:
            scheduled_at_str_clean = str(campaign.scheduled_at).replace('Z', '').replace('T', ' ')
            base_dt = datetime.datetime.fromisoformat(scheduled_at_str_clean)
            if base_dt < now_dt:
                base_dt = now_dt
        except Exception:
            base_dt = now_dt
    else:
        base_dt = now_dt
    if campaign.scheduled_at:
        try:
            base_dt = max(now_dt, datetime.datetime.fromisoformat(campaign.scheduled_at.replace("Z", "+00:00")).replace(tzinfo=None))
        except ValueError:
            pass

    batch_data = []
    for idx, cid in enumerate(deduped_ids):
        calc_dt = base_dt + datetime.timedelta(seconds=idx * avg_delay)
        calc_str = calc_dt.strftime("%Y-%m-%d %H:%M:%S")
        batch_data.append((u_id, campaign_id, cid, 'pending', calc_str))

    # Fast bulk insertion in chunks of 1,000
    CHUNK_SIZE = 1000
    for i in range(0, len(batch_data), CHUNK_SIZE):
        chunk = batch_data[i:i + CHUNK_SIZE]
        if IS_POSTGRES:
            cursor.executemany("""
                INSERT INTO campaign_contacts (user_id, campaign_id, contact_id, status, scheduled_time)
                VALUES (%s, %s, %s, %s, %s)
            """, chunk)
        else:
            cursor.executemany("""
                INSERT INTO campaign_contacts (user_id, campaign_id, contact_id, status, scheduled_time)
                VALUES (?, ?, ?, ?, ?)
            """, chunk)

    conn.commit()
    conn.close()

    # Schedules were already populated in bulk - no slow second N-loop needed!
    return {"status": "success", "id": campaign_id, "contacts_queued": len(deduped_ids)}

@router.put("/campaigns/{campaign_id}")
def update_campaign(campaign_id: int, campaign: CampaignCreate, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()

    if IS_POSTGRES:
        cursor.execute("SELECT * FROM campaigns WHERE id = %s AND user_id = %s", (campaign_id, u_id))
    else:
        cursor.execute("SELECT * FROM campaigns WHERE id = ? AND user_id = ?", (campaign_id, u_id))
    existing = cursor.fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Campaign not found.")

    target_list_ids_str = json.dumps(campaign.list_ids) if campaign.list_ids else None
    existing_status = existing["status"]
    new_status = campaign.status if campaign.status else existing_status

    if IS_POSTGRES:
        cursor.execute("""
            UPDATE campaigns 
            SET name = %s, subject = %s, body_html = %s, status = %s, scheduled_at = %s, 
                min_delay_sec = %s, max_delay_sec = %s, batch_size = %s, 
                daily_limit = %s, track_opens = %s, attachment_filename = %s, 
                attachment_path = %s, target_list_ids = %s, updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND user_id = %s
        """, (campaign.name, campaign.subject, campaign.body_html, new_status, campaign.scheduled_at,
              campaign.min_delay_sec, campaign.max_delay_sec, campaign.batch_size,
              campaign.daily_limit, 1 if campaign.track_opens else 0,
              campaign.attachment_filename, campaign.attachment_path, target_list_ids_str, campaign_id, u_id))
    else:
        cursor.execute("""
            UPDATE campaigns 
            SET name = ?, subject = ?, body_html = ?, status = ?, scheduled_at = ?, 
                min_delay_sec = ?, max_delay_sec = ?, batch_size = ?, 
                daily_limit = ?, track_opens = ?, attachment_filename = ?, 
                attachment_path = ?, target_list_ids = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND user_id = ?
        """, (campaign.name, campaign.subject, campaign.body_html, new_status, campaign.scheduled_at,
              campaign.min_delay_sec, campaign.max_delay_sec, campaign.batch_size,
              campaign.daily_limit, 1 if campaign.track_opens else 0,
              campaign.attachment_filename, campaign.attachment_path, target_list_ids_str, campaign_id, u_id))

    # Sync follow-up sequence steps
    if campaign.steps is not None:
        follow_ups = [s for s in campaign.steps if s.step_number > 1]
        if IS_POSTGRES:
            cursor.execute("DELETE FROM campaign_steps WHERE campaign_id = %s", (campaign_id,))
            if follow_ups:
                chunk = [(campaign_id, s.step_number, s.delay_days, s.subject, s.body_html) for s in follow_ups]
                cursor.executemany("""
                    INSERT INTO campaign_steps (campaign_id, step_number, delay_days, subject, body_html)
                    VALUES (%s, %s, %s, %s, %s)
                """, chunk)
        else:
            cursor.execute("DELETE FROM campaign_steps WHERE campaign_id = ?", (campaign_id,))
            if follow_ups:
                chunk = [(campaign_id, s.step_number, s.delay_days, s.subject, s.body_html) for s in follow_ups]
                cursor.executemany("""
                    INSERT INTO campaign_steps (campaign_id, step_number, delay_days, subject, body_html)
                    VALUES (?, ?, ?, ?, ?)
                """, chunk)

    # Sync contacts: remove old pending contacts, keep sent ones, add newly selected ones
    if IS_POSTGRES:
        cursor.execute("DELETE FROM campaign_contacts WHERE campaign_id = %s AND status = 'pending'", (campaign_id,))
        cursor.execute("SELECT contact_id FROM campaign_contacts WHERE campaign_id = %s", (campaign_id,))
    else:
        cursor.execute("DELETE FROM campaign_contacts WHERE campaign_id = ? AND status = 'pending'", (campaign_id,))
        cursor.execute("SELECT contact_id FROM campaign_contacts WHERE campaign_id = ?", (campaign_id,))
    existing_contacts = {r[0] if not isinstance(r, dict) else r["contact_id"] for r in cursor.fetchall()}

    target_contact_ids = list(campaign.contact_ids or [])
    if campaign.list_ids and len(campaign.list_ids) > 0:
        placeholders = ', '.join(['%s' if IS_POSTGRES else '?'] * len(campaign.list_ids))
        cursor.execute(f"""
            SELECT DISTINCT cli.contact_id
            FROM contact_list_items cli
            JOIN contacts c ON cli.contact_id = c.id
            WHERE cli.list_id IN ({placeholders}) AND cli.user_id = {'%s' if IS_POSTGRES else '?'}
              AND c.mx_valid = 1 AND c.is_unsubscribed = 0
        """, (*campaign.list_ids, u_id))
        list_cids = [r[0] if not isinstance(r, dict) else r["contact_id"] for r in cursor.fetchall()]
        target_contact_ids.extend(list_cids)

    seen = set()
    deduped_ids = []
    for cid in target_contact_ids:
        if cid not in seen and cid not in existing_contacts:
            seen.add(cid)
            deduped_ids.append(cid)

    # Pre-calculate scheduled times for newly added contacts
    min_delay = campaign.min_delay_sec or 30
    max_delay = campaign.max_delay_sec or 90
    avg_delay = (min_delay + max_delay) / 2.0
    now_dt = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    base_dt = now_dt
    if campaign.scheduled_at:
        try:
            base_dt = max(now_dt, datetime.datetime.fromisoformat(campaign.scheduled_at.replace("Z", "+00:00")).replace(tzinfo=None))
        except ValueError:
            pass

    batch_data = []
    for idx, cid in enumerate(deduped_ids):
        calc_dt = base_dt + datetime.timedelta(seconds=idx * avg_delay)
        calc_str = calc_dt.strftime("%Y-%m-%d %H:%M:%S")
        batch_data.append((u_id, campaign_id, cid, 'pending', calc_str))

    CHUNK_SIZE = 1000
    for i in range(0, len(batch_data), CHUNK_SIZE):
        chunk = batch_data[i:i + CHUNK_SIZE]
        if IS_POSTGRES:
            cursor.executemany("""
                INSERT INTO campaign_contacts (user_id, campaign_id, contact_id, status, scheduled_time)
                VALUES (%s, %s, %s, %s, %s)
            """, chunk)
        else:
            cursor.executemany("""
                INSERT INTO campaign_contacts (user_id, campaign_id, contact_id, status, scheduled_time)
                VALUES (?, ?, ?, ?, ?)
            """, chunk)

    conn.commit()
    conn.close()

    return {"status": "updated", "id": campaign_id, "contacts_queued": len(deduped_ids)}

@router.get("/queue")
def get_email_queue(campaign_id: Optional[int] = None, status: Optional[str] = None, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()

    if IS_POSTGRES:
        query = """
            SELECT cc.id as cc_id, cc.status as send_status, cc.scheduled_time, cc.sent_at, cc.opened_at, cc.open_count, cc.error_message,
                   c.id as campaign_id, c.name as campaign_name, c.subject, c.min_delay_sec, c.max_delay_sec,
                   ct.id as contact_id, ct.first_name, ct.last_name, ct.email, ct.company_name, ct.title, ct.mx_valid, ct.is_unsubscribed
            FROM campaign_contacts cc
            JOIN campaigns c ON cc.campaign_id = c.id
            JOIN contacts ct ON cc.contact_id = ct.id
            WHERE cc.user_id = %s
        """
        params = [u_id]
        if campaign_id:
            query += " AND cc.campaign_id = %s"
            params.append(campaign_id)
        if status:
            query += " AND cc.status = %s"
            params.append(status)

        query += " ORDER BY cc.id DESC LIMIT 1000"
    else:
        query = """
            SELECT cc.id as cc_id, cc.status as send_status, cc.scheduled_time, cc.sent_at, cc.opened_at, cc.open_count, cc.error_message,
                   c.id as campaign_id, c.name as campaign_name, c.subject, c.min_delay_sec, c.max_delay_sec,
                   ct.id as contact_id, ct.first_name, ct.last_name, ct.email, ct.company_name, ct.title, ct.mx_valid, ct.is_unsubscribed
            FROM campaign_contacts cc
            JOIN campaigns c ON cc.campaign_id = c.id
            JOIN contacts ct ON cc.contact_id = ct.id
            WHERE cc.user_id = ?
        """
        params = [u_id]
        if campaign_id:
            query += " AND cc.campaign_id = ?"
            params.append(campaign_id)
        if status:
            query += " AND cc.status = ?"
            params.append(status)

        query += " ORDER BY cc.id DESC LIMIT 1000"

    cursor.execute(query, params)
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

@router.post("/queue/retry-failed")
def retry_failed_queue(campaign_id: Optional[int] = None, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        if campaign_id:
            cursor.execute("UPDATE campaign_contacts SET status = 'pending', error_message = NULL WHERE user_id = %s AND campaign_id = %s AND status = 'failed'", (u_id, campaign_id))
        else:
            cursor.execute("UPDATE campaign_contacts SET status = 'pending', error_message = NULL WHERE user_id = %s AND status = 'failed'", (u_id,))
    else:
        if campaign_id:
            cursor.execute("UPDATE campaign_contacts SET status = 'pending', error_message = NULL WHERE user_id = ? AND campaign_id = ? AND status = 'failed'", (u_id, campaign_id))
        else:
            cursor.execute("UPDATE campaign_contacts SET status = 'pending', error_message = NULL WHERE user_id = ? AND status = 'failed'", (u_id,))
    conn.commit()
    conn.close()
    return {"status": "retried"}

@router.post("/campaigns/{campaign_id}/start")
@router.post("/campaigns/{campaign_id}/resume")
async def start_or_resume_campaign(campaign_id: int, background_tasks: BackgroundTasks, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM campaigns WHERE id = %s AND user_id = %s", (campaign_id, u_id))
    else:
        cursor.execute("SELECT * FROM campaigns WHERE id = ? AND user_id = ?", (campaign_id, u_id))
    c = cursor.fetchone()
    if not c:
        conn.close()
        raise HTTPException(status_code=404, detail="Campaign not found.")

    if IS_POSTGRES:
        cursor.execute("UPDATE campaigns SET status = 'sending', updated_at = CURRENT_TIMESTAMP WHERE id = %s", (campaign_id,))
    else:
        cursor.execute("UPDATE campaigns SET status = 'sending', updated_at = CURRENT_TIMESTAMP WHERE id = ?", (campaign_id,))
    conn.commit()
    conn.close()

    if enabled(u_id):
        return {"status": "sending", "campaign_id": campaign_id, "provider": PROVIDER}

    worker.resume_campaign(campaign_id)

    if not worker.is_running(campaign_id):
        app_url = get_setting("APP_URL", "http://localhost:8000", user_id=u_id)
        background_tasks.add_task(worker.execute_campaign, campaign_id, app_url)

    return {"status": "sending", "campaign_id": campaign_id}

@router.post("/campaigns/{campaign_id}/pause")
def pause_campaign(campaign_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user["user_id"]
    worker.pause_campaign(campaign_id)
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("UPDATE campaigns SET status = 'paused', updated_at = CURRENT_TIMESTAMP WHERE id = %s AND user_id = %s", (campaign_id, u_id))
    else:
        cursor.execute("UPDATE campaigns SET status = 'paused', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?", (campaign_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "paused"}

@router.post("/campaigns/{campaign_id}/stop")
def stop_campaign(campaign_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user["user_id"]
    worker.stop_campaign(campaign_id)
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("UPDATE campaigns SET status = 'stopped', updated_at = CURRENT_TIMESTAMP WHERE id = %s AND user_id = %s", (campaign_id, u_id))
    else:
        cursor.execute("UPDATE campaigns SET status = 'stopped', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?", (campaign_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "stopped"}

@router.delete("/campaigns/{campaign_id}")
def delete_campaign(campaign_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    worker.stop_campaign(campaign_id)
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("DELETE FROM campaign_contacts WHERE campaign_id = %s AND user_id = %s", (campaign_id, u_id))
        cursor.execute("DELETE FROM campaigns WHERE id = %s AND user_id = %s", (campaign_id, u_id))
        cursor.execute("DELETE FROM logs WHERE campaign_id = %s AND user_id = %s", (campaign_id, u_id))
    else:
        cursor.execute("DELETE FROM campaign_contacts WHERE campaign_id = ? AND user_id = ?", (campaign_id, u_id))
        cursor.execute("DELETE FROM campaigns WHERE id = ? AND user_id = ?", (campaign_id, u_id))
        cursor.execute("DELETE FROM logs WHERE campaign_id = ? AND user_id = ?", (campaign_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "deleted"}

# --- 4. File Upload (PDF Attachments) ---
@router.post("/attachments/upload")
@router.post("/campaigns/upload-attachment")
async def upload_attachment(file: UploadFile = File(...), user: dict = Depends(verify_authenticated_user)):
    filename = os.path.basename((file.filename or "").replace("\\", "/"))
    if not filename.lower().endswith((".pdf", ".doc", ".docx")):
        raise HTTPException(status_code=400, detail="Only PDF and document attachments are supported.")
    content = await file.read(MAX_ATTACHMENT_BYTES + 1)
    if not content or len(content) > MAX_ATTACHMENT_BYTES:
        raise HTTPException(status_code=400, detail="Attachment must be between 1 byte and 5 MB.")
    ref = store_attachment(user["user_id"], filename, content)
    return {"filename": filename, "path": ref, "size_kb": round(len(content)/1024, 1)}


# --- 5. Spam Check & Anti-Spam Tools ---
@router.post("/spam-check")
def run_spam_check(req: SpamCheckRequest):
    return analyze_email_content(req.subject, req.body_html)

@router.get("/domain-audit")
def run_domain_audit(domain: Optional[str] = None, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    if not domain:
        from_email = get_setting("FROM_EMAIL", "", user_id=u_id)
        if "@" in from_email:
            domain = from_email.split("@")[-1]
        else:
            domain = "gmail.com"
    return audit_sender_domain(domain)

# --- 6. Settings & SMTP Test Connection ---
@router.get("/settings")
def get_smtp_settings(user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    host = get_setting("SMTP_HOST", "smtp.gmail.com", user_id=u_id)
    port = int(get_setting("SMTP_PORT", "587", user_id=u_id))
    user_val = get_setting("SMTP_USER", "", user_id=u_id)
    pass_val = get_setting("SMTP_PASS", "", user_id=u_id)
    f_name = get_setting("FROM_NAME", "ColdMail Outreach", user_id=u_id)
    f_email = get_setting("FROM_EMAIL", "", user_id=u_id)
    url_val = get_setting("APP_URL", "http://localhost:8000", user_id=u_id)
    resend_key = get_setting("RESEND_API_KEY", "", user_id=u_id)
    provider = get_setting("EMAIL_PROVIDER", "smtp", user_id=u_id)
    return {
        "smtp_host": host,
        "smtp_port": port,
        "smtp_user": user_val,
        "smtp_pass": pass_val,
        "from_name": f_name,
        "from_email": f_email,
        "app_url": url_val,
        "resend_api_key": resend_key,
        "email_provider": provider,
        # Uppercase aliases for backward compatibility with frontend
        "SMTP_HOST": host,
        "SMTP_PORT": port,
        "SMTP_USER": user_val,
        "SMTP_PASS": pass_val,
        "FROM_NAME": f_name,
        "FROM_EMAIL": f_email,
        "APP_URL": url_val,
        "RESEND_API_KEY": resend_key,
        "EMAIL_PROVIDER": provider
    }

@router.post("/settings")
def save_smtp_settings(settings: SmtpSettingsModel, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    if settings.email_provider not in ("smtp", PROVIDER):
        raise HTTPException(status_code=400, detail="Unsupported email provider.")
    if settings.email_provider == PROVIDER and (not configured() or u_id != owner()):
        raise HTTPException(status_code=400, detail="Configure WORKER_SECRET and the authentication settings on Render first. For Clerk, set CLERK_ISSUER and CLERK_OWNER_USER_ID.")
    set_setting("SMTP_HOST", settings.smtp_host or "smtp.gmail.com", user_id=u_id)
    set_setting("SMTP_PORT", str(settings.smtp_port or 587), user_id=u_id)
    set_setting("SMTP_USER", settings.smtp_user or "", user_id=u_id)
    set_setting("SMTP_PASS", settings.smtp_pass or "", user_id=u_id)
    set_setting("FROM_NAME", settings.from_name or "ColdMail Outreach", user_id=u_id)
    set_setting("FROM_EMAIL", settings.from_email or "", user_id=u_id)
    set_setting("APP_URL", settings.app_url or "http://localhost:8000", user_id=u_id)
    set_setting("RESEND_API_KEY", settings.resend_api_key or "", user_id=u_id)
    # Pause existing active campaigns on provider transitions; resume explicitly after testing.
    if get_setting("EMAIL_PROVIDER", "smtp", user_id=u_id) != settings.email_provider:
        conn = get_db()
        try:
            cur = conn.cursor()
            cur.execute("SELECT id FROM campaigns WHERE user_id=? AND status IN ('sending','scheduled')", (u_id,))
            active = cur.fetchall()
            cur.execute("UPDATE campaigns SET status='paused' WHERE user_id=? AND status IN ('sending','scheduled')", (u_id,))
            conn.commit()
            for c in active:
                worker.pause_campaign(c["id"])
        finally:
            conn.close()
    set_setting("EMAIL_PROVIDER", settings.email_provider or "smtp", user_id=u_id)
    return {"status": "saved"}

@router.post("/smtp/test")
def test_smtp_connection(req: TestSmtpRequest, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    if enabled(u_id):
        raise HTTPException(status_code=400, detail="Use the Apps Script testEmail function or a one-recipient test campaign for this provider.")
    smtp_user = get_setting("SMTP_USER", "", user_id=u_id)
    from_email = get_setting("FROM_EMAIL", smtp_user, user_id=u_id) or smtp_user

    if not smtp_user:
        raise HTTPException(status_code=400, detail="SMTP credentials are empty. Please configure your SMTP Host, Port, Username, and Password in Settings.")

    success, err_msg = send_single_email(
        recipient_email=req.test_email,
        subject="🚀 ColdMail Test - Verification Email",
        html_body=f"<h3>Hello!</h3><p>Your ColdMail SMTP delivery configuration is working perfectly for <b>{from_email}</b>.</p>",
        text_body=f"Hello!\nYour ColdMail SMTP delivery configuration is working perfectly for {from_email}.",
        unsubscribe_url="#",
        user_id=u_id
    )

    if success:
        return {"status": "success", "message": f"Test email sent successfully to {req.test_email}!"}
    else:
        raise HTTPException(status_code=500, detail=f"SMTP Handshake Failed: {err_msg}")

# --- 7. Tracking Pixel & Unsubscribe Webhooks ---
# 1x1 Transparent GIF Byte constant
TRANSPARENT_GIF = b'GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;'

@router.get("/track/open/{cc_id}")
def track_email_open(cc_id: int):
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("UPDATE campaign_contacts SET open_count = open_count + 1, opened_at = CURRENT_TIMESTAMP WHERE id = %s", (cc_id,))
    else:
        cursor.execute("UPDATE campaign_contacts SET open_count = open_count + 1, opened_at = CURRENT_TIMESTAMP WHERE id = ?", (cc_id,))
    conn.commit()
    conn.close()
    return Response(content=TRANSPARENT_GIF, media_type="image/gif")

@router.get("/unsubscribe/{email}")
@router.post("/unsubscribe/{email}")
def unsubscribe_recipient(email: str):
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("INSERT INTO unsubscribes (email) VALUES (%s)", (email,))
        cursor.execute("UPDATE contacts SET is_unsubscribed = 1 WHERE email = %s", (email,))
    else:
        cursor.execute("INSERT OR REPLACE INTO unsubscribes (email) VALUES (?)", (email,))
        cursor.execute("UPDATE contacts SET is_unsubscribed = 1 WHERE email = ?", (email,))
    conn.commit()
    conn.close()

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head><title>Unsubscribed</title></head>
    <body style="font-family: sans-serif; text-align: center; padding: 40px; background: #0f172a; color: #f8fafc;">
        <div style="max-width: 480px; margin: 0 auto; background: #1e293b; padding: 32px; border-radius: 12px; border: 1px solid #334155;">
            <h2 style="color: #38bdf8;">Unsubscribe Successful</h2>
            <p style="color: #94a3b8;">Your email address <b>{email}</b> has been unsubscribed from future cold mailing campaigns.</p>
        </div>
    </body>
    </html>
    """
    return Response(content=html_content, media_type="text/html")

# --- 8. AI Outreach Assistant Endpoints ---
@router.post("/ai/icebreaker")
def get_ai_icebreaker(req: AiIcebreakerRequest):
    contact_dict = {
        "first_name": req.first_name,
        "company_name": req.company_name,
        "title": req.title
    }
    icebreaker = generate_icebreaker(contact_dict, tone=req.tone or "casual")
    return {"status": "success", "icebreaker": icebreaker}

@router.post("/ai/improve-copy")
def get_improved_copy(req: AiImproveCopyRequest):
    result = improve_email_copy(req.subject, req.body, tone=req.tone or "direct")
    return {"status": "success", "data": result}

@router.post("/ai/subject-lines")
def get_subject_lines(req: AiSubjectLinesRequest):
    subjects = generate_subject_lines(req.content, company_name=req.company_name)
    return {"status": "success", "subjects": subjects}

@router.post("/ai/follow-up")
def get_ai_followup(req: AiFollowupRequest):
    result = generate_followup(req.step_type, req.subject)
    return {"status": "success", "data": result}

# --- 9. Multi-Inbox SMTP Accounts ---
@router.get("/smtp-accounts")
def list_smtp_accounts(user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT id, user_id, smtp_host, smtp_port, smtp_user, from_name, from_email, daily_limit, sent_today, is_active, created_at FROM smtp_accounts WHERE user_id = %s ORDER BY id ASC", (u_id,))
    else:
        cursor.execute("SELECT id, user_id, smtp_host, smtp_port, smtp_user, from_name, from_email, daily_limit, sent_today, is_active, created_at FROM smtp_accounts WHERE user_id = ? ORDER BY id ASC", (u_id,))
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

@router.post("/smtp-accounts")
def create_smtp_account(acc: SmtpAccountCreate, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("""
            INSERT INTO smtp_accounts (user_id, smtp_host, smtp_port, smtp_user, smtp_pass, from_name, from_email, daily_limit, is_active)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (u_id, acc.smtp_host, acc.smtp_port, acc.smtp_user, acc.smtp_pass, acc.from_name, acc.from_email, acc.daily_limit, acc.is_active))
    else:
        cursor.execute("""
            INSERT INTO smtp_accounts (user_id, smtp_host, smtp_port, smtp_user, smtp_pass, from_name, from_email, daily_limit, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (u_id, acc.smtp_host, acc.smtp_port, acc.smtp_user, acc.smtp_pass, acc.from_name, acc.from_email, acc.daily_limit, acc.is_active))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return {"status": "success", "id": new_id, "message": "SMTP account added successfully"}

@router.put("/smtp-accounts/{acc_id}")
def update_smtp_account(acc_id: int, acc: SmtpAccountUpdate, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM smtp_accounts WHERE id = %s AND user_id = %s", (acc_id, u_id))
    else:
        cursor.execute("SELECT * FROM smtp_accounts WHERE id = ? AND user_id = ?", (acc_id, u_id))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="SMTP account not found")
    
    cur = dict(row)
    host = acc.smtp_host if acc.smtp_host is not None else cur["smtp_host"]
    port = acc.smtp_port if acc.smtp_port is not None else cur["smtp_port"]
    user_name = acc.smtp_user if acc.smtp_user is not None else cur["smtp_user"]
    password = acc.smtp_pass if acc.smtp_pass is not None else cur["smtp_pass"]
    fn = acc.from_name if acc.from_name is not None else cur["from_name"]
    fe = acc.from_email if acc.from_email is not None else cur["from_email"]
    limit = acc.daily_limit if acc.daily_limit is not None else cur.get("daily_limit", 150)
    act = acc.is_active if acc.is_active is not None else cur.get("is_active", 1)

    if IS_POSTGRES:
        cursor.execute("""
            UPDATE smtp_accounts 
            SET smtp_host = %s, smtp_port = %s, smtp_user = %s, smtp_pass = %s, from_name = %s, from_email = %s, daily_limit = %s, is_active = %s
            WHERE id = %s AND user_id = %s
        """, (host, port, user_name, password, fn, fe, limit, act, acc_id, u_id))
    else:
        cursor.execute("""
            UPDATE smtp_accounts 
            SET smtp_host = ?, smtp_port = ?, smtp_user = ?, smtp_pass = ?, from_name = ?, from_email = ?, daily_limit = ?, is_active = ?
            WHERE id = ? AND user_id = ?
        """, (host, port, user_name, password, fn, fe, limit, act, acc_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "SMTP account updated"}

@router.delete("/smtp-accounts/{acc_id}")
def delete_smtp_account(acc_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("DELETE FROM smtp_accounts WHERE id = %s AND user_id = %s", (acc_id, u_id))
    else:
        cursor.execute("DELETE FROM smtp_accounts WHERE id = ? AND user_id = ?", (acc_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "SMTP account deleted"}

@router.post("/smtp-accounts/{acc_id}/test")
def test_specific_smtp(acc_id: int, req: TestSmtpRequest, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM smtp_accounts WHERE id = %s AND user_id = %s", (acc_id, u_id))
    else:
        cursor.execute("SELECT * FROM smtp_accounts WHERE id = ? AND user_id = ?", (acc_id, u_id))
    row = cursor.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="SMTP account not found")
    
    acc = dict(row)
    success, err_msg = send_single_email(
        recipient_email=req.test_email,
        subject="🚀 [ColdMail] Multi-Inbox Test Verification",
        html_body=f"<h3>Multi-Inbox Verified!</h3><p>Your sender inbox <b>{acc['from_email']}</b> is connected and ready for outreach rotation.</p>",
        text_body=f"Multi-Inbox Verified! Your sender inbox {acc['from_email']} is connected.",
        unsubscribe_url="#",
        smtp_override=acc,
        user_id=u_id
    )
    if success:
        return {"status": "success", "message": f"Test email sent successfully via {acc['from_email']}!"}
    else:
        raise HTTPException(status_code=500, detail=f"SMTP Error: {err_msg}")

# --- 10. Campaign Sequence Steps ---
@router.get("/campaigns/{campaign_id}/steps")
def get_campaign_steps(campaign_id: int, user: dict = Depends(verify_authenticated_user)):
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM campaign_steps WHERE campaign_id = %s ORDER BY step_number ASC", (campaign_id,))
    else:
        cursor.execute("SELECT * FROM campaign_steps WHERE campaign_id = ? ORDER BY step_number ASC", (campaign_id,))
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

@router.post("/campaigns/{campaign_id}/steps")
def create_or_update_step(campaign_id: int, step: CampaignStepCreate, user: dict = Depends(verify_authenticated_user)):
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT id FROM campaign_steps WHERE campaign_id = %s AND step_number = %s", (campaign_id, step.step_number))
    else:
        cursor.execute("SELECT id FROM campaign_steps WHERE campaign_id = ? AND step_number = ?", (campaign_id, step.step_number))
    existing = cursor.fetchone()
    if existing:
        step_id = existing["id"] if isinstance(existing, dict) else existing[0]
        if IS_POSTGRES:
            cursor.execute("UPDATE campaign_steps SET delay_days = %s, subject = %s, body_html = %s WHERE id = %s", (step.delay_days, step.subject, step.body_html, step_id))
        else:
            cursor.execute("UPDATE campaign_steps SET delay_days = ?, subject = ?, body_html = ? WHERE id = ?", (step.delay_days, step.subject, step.body_html, step_id))
    else:
        if IS_POSTGRES:
            cursor.execute("INSERT INTO campaign_steps (campaign_id, step_number, delay_days, subject, body_html) VALUES (%s, %s, %s, %s, %s)", (campaign_id, step.step_number, step.delay_days, step.subject, step.body_html))
        else:
            cursor.execute("INSERT INTO campaign_steps (campaign_id, step_number, delay_days, subject, body_html) VALUES (?, ?, ?, ?, ?)", (campaign_id, step.step_number, step.delay_days, step.subject, step.body_html))
    conn.commit()
    conn.close()
    return {"status": "success", "message": f"Step {step.step_number} saved"}

@router.delete("/campaigns/{campaign_id}/steps/{step_id}")
def delete_campaign_step(campaign_id: int, step_id: int, user: dict = Depends(verify_authenticated_user)):
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("DELETE FROM campaign_steps WHERE id = %s AND campaign_id = %s", (step_id, campaign_id))
    else:
        cursor.execute("DELETE FROM campaign_steps WHERE id = ? AND campaign_id = ?", (step_id, campaign_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Step deleted"}

# --- 11. Contact Lists & Audience Segments API ---
@router.get("/contact-lists")
def get_contact_lists(user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("""
            SELECT cl.id, cl.name, cl.description, cl.created_at, COUNT(cli.id) as contact_count
            FROM contact_lists cl
            LEFT JOIN contact_list_items cli ON cl.id = cli.list_id
            WHERE cl.user_id = %s
            GROUP BY cl.id
            ORDER BY cl.id DESC
        """, (u_id,))
    else:
        cursor.execute("""
            SELECT cl.id, cl.name, cl.description, cl.created_at, COUNT(cli.id) as contact_count
            FROM contact_lists cl
            LEFT JOIN contact_list_items cli ON cl.id = cli.list_id
            WHERE cl.user_id = ?
            GROUP BY cl.id
            ORDER BY cl.id DESC
        """, (u_id,))
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

@router.post("/contact-lists")
def create_contact_list(payload: ContactListCreate, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    name = (payload.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="List name cannot be empty")
    
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("""
            INSERT INTO contact_lists (user_id, name, description)
            VALUES (%s, %s, %s)
        """, (u_id, name, (payload.description or "").strip()))
    else:
        cursor.execute("""
            INSERT INTO contact_lists (user_id, name, description)
            VALUES (?, ?, ?)
        """, (u_id, name, (payload.description or "").strip()))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return {"status": "success", "id": new_id, "name": name, "message": "Contact list created successfully"}

@router.get("/contact-lists/{list_id}")
def get_contact_list_detail(list_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("SELECT * FROM contact_lists WHERE id = %s AND user_id = %s", (list_id, u_id))
    else:
        cursor.execute("SELECT * FROM contact_lists WHERE id = ? AND user_id = ?", (list_id, u_id))
    list_row = cursor.fetchone()
    if not list_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Contact list not found")
    list_dict = dict(list_row)

    if IS_POSTGRES:
        cursor.execute("""
            SELECT c.* 
            FROM contact_list_items cli
            JOIN contacts c ON cli.contact_id = c.id
            WHERE cli.list_id = %s AND cli.user_id = %s
            ORDER BY c.id DESC
        """, (list_id, u_id))
    else:
        cursor.execute("""
            SELECT c.* 
            FROM contact_list_items cli
            JOIN contacts c ON cli.contact_id = c.id
            WHERE cli.list_id = ? AND cli.user_id = ?
            ORDER BY c.id DESC
        """, (list_id, u_id))
    contacts = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return {"list": list_dict, "contacts": contacts, "count": len(contacts)}

@router.delete("/contact-lists/{list_id}")
def delete_contact_list(list_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("DELETE FROM contact_list_items WHERE list_id = %s AND user_id = %s", (list_id, u_id))
        cursor.execute("DELETE FROM contact_lists WHERE id = %s AND user_id = %s", (list_id, u_id))
    else:
        cursor.execute("DELETE FROM contact_list_items WHERE list_id = ? AND user_id = ?", (list_id, u_id))
        cursor.execute("DELETE FROM contact_lists WHERE id = ? AND user_id = ?", (list_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Contact list deleted successfully"}

@router.post("/contact-lists/{list_id}/contacts")
def add_contacts_to_list(list_id: int, payload: ContactListAddMembers, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    if not payload.contact_ids:
        return {"status": "success", "added": 0}

    conn = get_db()
    cursor = conn.cursor()
    # Verify list ownership
    if IS_POSTGRES:
        cursor.execute("SELECT id FROM contact_lists WHERE id = %s AND user_id = %s", (list_id, u_id))
    else:
        cursor.execute("SELECT id FROM contact_lists WHERE id = ? AND user_id = ?", (list_id, u_id))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Contact list not found")

    items = [(u_id, list_id, cid) for cid in payload.contact_ids]
    CHUNK_SIZE = 1000
    for i in range(0, len(items), CHUNK_SIZE):
        chunk = items[i:i + CHUNK_SIZE]
        if IS_POSTGRES:
            cursor.executemany("""
                INSERT INTO contact_list_items (user_id, list_id, contact_id)
                VALUES (%s, %s, %s)
                ON CONFLICT (list_id, contact_id) DO NOTHING
            """, chunk)
        else:
            cursor.executemany("""
                INSERT OR IGNORE INTO contact_list_items (user_id, list_id, contact_id)
                VALUES (?, ?, ?)
            """, chunk)

    conn.commit()
    conn.close()
    return {"status": "success", "added": len(payload.contact_ids)}

@router.delete("/contact-lists/{list_id}/contacts/{contact_id}")
def remove_contact_from_list(list_id: int, contact_id: int, user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    conn = get_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("DELETE FROM contact_list_items WHERE list_id = %s AND contact_id = %s AND user_id = %s", (list_id, contact_id, u_id))
    else:
        cursor.execute("DELETE FROM contact_list_items WHERE list_id = ? AND contact_id = ? AND user_id = ?", (list_id, contact_id, u_id))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Contact removed from list"}

@router.post("/contact-lists/{list_id}/upload-csv")
async def upload_csv_to_list(list_id: int, file: UploadFile = File(...), user: dict = Depends(verify_authenticated_user)):
    u_id = user.get("user_id", "default")
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")

    conn = get_db()
    cursor = conn.cursor()

    if IS_POSTGRES:
        cursor.execute("SELECT id FROM contact_lists WHERE id = %s AND user_id = %s", (list_id, u_id))
    else:
        cursor.execute("SELECT id FROM contact_lists WHERE id = ? AND user_id = ?", (list_id, u_id))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Contact list not found")

    content = await file.read()
    decoded = content.decode("utf-8-sig", errors="ignore")
    reader = csv.DictReader(io.StringIO(decoded))

    imported_count = 0
    skipped_count = 0
    email_regex = re.compile(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}')
    imported_contact_ids = []

    for row in reader:
        email = None
        for k, v in row.items():
            if k and "email" in k.lower() and v and "@" in str(v):
                email = str(v).strip().lower()
                break
        if not email:
            for v in row.values():
                if v and "@" in str(v):
                    m = email_regex.search(str(v))
                    if m:
                        email = m.group(0).lower()
                        break

        if not email or "@" not in email:
            skipped_count += 1
            continue

        def get_val(keys: list) -> str:
            for key in keys:
                for rk, rv in row.items():
                    if rk and key in rk.lower() and rv:
                        return str(rv).strip()
            return ""

        first_name = get_val(["first name", "firstname", "first_name", "fname"])
        last_name = get_val(["last name", "lastname", "last_name", "lname"])
        if not first_name:
            full_name = get_val(["name", "full name", "fullname"])
            if full_name:
                parts = full_name.split(" ", 1)
                first_name = parts[0]
                if len(parts) > 1 and not last_name:
                    last_name = parts[1]

        company_name = get_val(["company", "company name", "organization", "org", "business", "employer"])
        title = get_val(["title", "job title", "role", "position", "occupation"])
        phone = get_val(["phone", "phone number", "tel", "telephone", "mobile", "cell"])
        stage = get_val(["stage", "lead stage", "status"]) or "Lead"
        linkedin_url = get_val(["linkedin", "linkedin url", "linkedin profile", "profile url"])

        try:
            if IS_POSTGRES:
                cursor.execute("SELECT id FROM contacts WHERE user_id = %s AND email = %s", (u_id, email))
            else:
                cursor.execute("SELECT id FROM contacts WHERE user_id = ? AND email = ?", (u_id, email))
            existing = cursor.fetchone()

            if existing:
                c_id = existing[0] if not isinstance(existing, dict) else existing["id"]
                if IS_POSTGRES:
                    cursor.execute("""
                        UPDATE contacts 
                        SET first_name = COALESCE(NULLIF(%s, ''), first_name),
                            last_name = COALESCE(NULLIF(%s, ''), last_name),
                            company_name = COALESCE(NULLIF(%s, ''), company_name),
                            title = COALESCE(NULLIF(%s, ''), title),
                            phone = COALESCE(NULLIF(%s, ''), phone),
                            stage = COALESCE(NULLIF(%s, ''), stage),
                            linkedin_url = COALESCE(NULLIF(%s, ''), linkedin_url)
                        WHERE id = %s
                    """, (first_name, last_name, company_name, title, phone, stage, linkedin_url, c_id))
                else:
                    cursor.execute("""
                        UPDATE contacts 
                        SET first_name = CASE WHEN ? != '' THEN ? ELSE first_name END,
                            last_name = CASE WHEN ? != '' THEN ? ELSE last_name END,
                            company_name = CASE WHEN ? != '' THEN ? ELSE company_name END,
                            title = CASE WHEN ? != '' THEN ? ELSE title END,
                            phone = CASE WHEN ? != '' THEN ? ELSE phone END,
                            stage = CASE WHEN ? != '' THEN ? ELSE stage END,
                            linkedin_url = CASE WHEN ? != '' THEN ? ELSE linkedin_url END
                        WHERE id = ?
                    """, (first_name, first_name, last_name, last_name, company_name, company_name, title, title, phone, phone, stage, stage, linkedin_url, linkedin_url, c_id))
            else:
                if IS_POSTGRES:
                    cursor.execute("""
                        INSERT INTO contacts (user_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url, mx_valid)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 1)
                    """, (u_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url))
                else:
                    cursor.execute("""
                        INSERT INTO contacts (user_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url, mx_valid)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                    """, (u_id, first_name, last_name, email, company_name, title, phone, stage, linkedin_url))
                c_id = cursor.lastrowid

            imported_contact_ids.append(c_id)
            imported_count += 1
        except Exception:
            skipped_count += 1

    # Bulk insert into contact_list_items
    if imported_contact_ids:
        items = [(u_id, list_id, cid) for cid in imported_contact_ids]
        CHUNK_SIZE = 1000
        for i in range(0, len(items), CHUNK_SIZE):
            chunk = items[i:i + CHUNK_SIZE]
            if IS_POSTGRES:
                cursor.executemany("""
                    INSERT INTO contact_list_items (user_id, list_id, contact_id)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (list_id, contact_id) DO NOTHING
                """, chunk)
            else:
                cursor.executemany("""
                    INSERT OR IGNORE INTO contact_list_items (user_id, list_id, contact_id)
                    VALUES (?, ?, ?)
                """, chunk)

    conn.commit()
    conn.close()

    return {"status": "success", "imported": imported_count, "skipped": skipped_count, "list_id": list_id}



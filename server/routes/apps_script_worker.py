import base64
import datetime as dt
import hmac
import os
import secrets
from urllib.parse import quote
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from server.auth import get_admin_credentials, verify_authenticated_user, clerk_mode, clerk_configured, clerk_data_user_id
from server.database import get_db, get_setting, set_setting, IS_POSTGRES
from server.services.anti_spam import personalize_template, append_unsubscribe_footer, html_to_plain_text
from server.services.attachments import read_attachment

router = APIRouter(prefix="/api/worker", tags=["Apps Script worker"])
PROVIDER = "google_apps_script"

def owner():
    if clerk_mode():
        return clerk_data_user_id()
    return os.getenv("WORKER_USER_ID") or get_admin_credentials()["username"]

def enabled(user_id):
    return get_setting("EMAIL_PROVIDER", "smtp", user_id=user_id) == PROVIDER

def configured():
    if len(os.getenv("WORKER_SECRET", "")) < 32:
        return False
    if clerk_mode():
        return clerk_configured()
    return (len(os.getenv("JWT_SECRET", "")) >= 32 and get_admin_credentials()["password"] not in ("", "admin123"))

def authenticate(authorization: str = Header(default="")):
    secret = os.getenv("WORKER_SECRET", "")
    if not configured() or not hmac.compare_digest(authorization.encode(), ("Bearer " + secret).encode()):
        raise HTTPException(status_code=403, detail="Worker authentication failed or server security is not configured.")
    return owner()

def lock(cur):
    if IS_POSTGRES:
        cur.execute("SELECT pg_advisory_xact_lock(72834109)")
    else:
        cur.execute("BEGIN IMMEDIATE")

def utc_now():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)

def stamp(value):
    return value.strftime("%Y-%m-%d %H:%M:%S")

def finish_campaigns(cur, uid):
    cur.execute("""UPDATE campaigns SET status = 'completed', updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ? AND status IN ('sending', 'scheduled')
          AND NOT EXISTS (SELECT 1 FROM campaign_contacts cc WHERE cc.campaign_id = campaigns.id AND cc.status IN ('pending', 'processing'))""", (uid,))

@router.get("/status")
def status(user=Depends(verify_authenticated_user)):
    uid = user["user_id"]
    return {"configured": configured() and uid == owner(), "enabled": enabled(uid),
            "last_seen": get_setting("WORKER_LAST_SEEN", "", user_id=uid)}

@router.post("/claim")
def claim(uid=Depends(authenticate)):
    if not enabled(uid):
        raise HTTPException(status_code=409, detail="Google Apps Script is not selected for the worker owner.")
    set_setting("WORKER_LAST_SEEN", utc_now().isoformat() + "Z", user_id=uid)
    now = utc_now()
    conn = get_db()
    cur = conn.cursor()
    try:
        lock(cur)
        # If the sending process disappeared, delivery is unknown: never auto-retry.
        cur.execute("""UPDATE campaigns SET status = 'paused' WHERE user_id = ? AND status IN ('sending','scheduled') AND id IN
            (SELECT campaign_id FROM campaign_contacts WHERE user_id = ? AND status = 'processing' AND worker_claimed_at < ?)""", (uid, uid, stamp(now-dt.timedelta(minutes=15))))
        cur.execute("""UPDATE campaign_contacts SET status='uncertain', error_message='Worker disconnected; verify Gmail Sent before retrying.'
            WHERE user_id = ? AND status='processing' AND worker_claimed_at < ?""", (uid, stamp(now-dt.timedelta(minutes=15))))
        cur.execute("SELECT id FROM campaign_contacts WHERE user_id=? AND status='processing' LIMIT 1", (uid,))
        if cur.fetchone():
            conn.commit()
            return {"job": None, "reason": "previous job in progress"}
        # Count both confirmed and uncertain sends conservatively, across campaigns.
        cutoff = stamp(now-dt.timedelta(hours=24))
        cur.execute("""SELECT COUNT(*) AS total FROM campaign_contacts WHERE user_id=? AND
            ((status='sent' AND sent_at>=?) OR (status='uncertain' AND worker_claimed_at>=?))""", (uid, cutoff, cutoff))
        if cur.fetchone()["total"] >= 100:
            conn.commit()
            return {"job": None, "reason": "daily recipient quota reached"}
        cur.execute("""UPDATE campaign_contacts SET status='skipped', error_message='Contact unsubscribed or invalid'
            WHERE user_id=? AND status='pending' AND campaign_id IN (SELECT id FROM campaigns WHERE user_id=? AND status IN ('sending','scheduled'))
            AND NOT EXISTS (SELECT 1 FROM contacts WHERE contacts.id=campaign_contacts.contact_id AND contacts.user_id=? AND mx_valid=1 AND is_unsubscribed=0)""", (uid,uid,uid))
        finish_campaigns(cur, uid)
        cur.execute("""SELECT cc.id AS cc_id, ca.id AS campaign_id, ca.subject, ca.body_html, ca.track_opens, ca.attachment_path, ca.attachment_filename, ct.*
            FROM campaign_contacts cc JOIN campaigns ca ON ca.id=cc.campaign_id JOIN contacts ct ON ct.id=cc.contact_id
            WHERE cc.user_id=? AND ca.user_id=? AND ct.user_id=? AND cc.status='pending'
              AND ca.status IN ('sending','scheduled') AND (ca.scheduled_at IS NULL OR ca.scheduled_at<=?)
              AND (cc.scheduled_time IS NULL OR cc.scheduled_time<=?) AND ct.mx_valid=1 AND ct.is_unsubscribed=0
              AND (SELECT COUNT(*) FROM campaign_contacts x WHERE x.campaign_id=ca.id AND x.status='sent' AND x.sent_at>=?) < ca.daily_limit
            ORDER BY cc.scheduled_time, cc.id LIMIT 1""", (uid,uid,uid,stamp(now),stamp(now),cutoff))
        row = cur.fetchone()
        if not row:
            conn.commit()
            return {"job": None, "reason": "no due email"}
        job = dict(row)
        attachment = None
        if job["attachment_path"]:
            try:
                filename, data = read_attachment(job["attachment_path"], uid)
                attachment = {"filename": filename, "base64": base64.b64encode(data).decode("ascii")}
            except ValueError:
                cur.execute("UPDATE campaign_contacts SET status='failed', error_message='Attachment missing; upload it again.' WHERE id=?", (job["cc_id"],))
                cur.execute("UPDATE campaigns SET status='paused' WHERE id=?", (job["campaign_id"],))
                conn.commit()
                return {"job": None, "reason": "attachment missing; campaign paused"}
        app_url = get_setting("APP_URL", "http://localhost:8000", user_id=uid).rstrip("/")
        url = f"{app_url}/api/unsubscribe/{quote(job['email'], safe='')}"
        html = append_unsubscribe_footer(personalize_template(job["body_html"], job), url)
        if job["track_opens"]:
            html += f'<img src="{app_url}/api/track/open/{job["cc_id"]}" width="1" height="1" alt="" />'
        token = secrets.token_urlsafe(32)
        cur.execute("UPDATE campaign_contacts SET status='processing', worker_token=?, worker_claimed_at=?, error_message=NULL WHERE id=? AND status='pending'", (token,stamp(now),job["cc_id"]))
        cur.execute("UPDATE campaigns SET status='sending', updated_at=CURRENT_TIMESTAMP WHERE id=?", (job["campaign_id"],))
        conn.commit()
        return {"job": {"id":job["cc_id"],"token":token,"to":job["email"],"subject":personalize_template(job["subject"],job),"html":html,"text":html_to_plain_text(html),"from_name":get_setting("FROM_NAME","ColdMail",user_id=uid),"attachment":attachment}}
    finally:
        conn.close()

class Result(BaseModel):
    id: int
    token: str
    status: str
    error: str = ""

@router.post("/result")
def result(req: Result, uid=Depends(authenticate)):
    if req.status not in ("sent", "failed", "uncertain"):
        raise HTTPException(status_code=400, detail="Invalid result status")
    conn = get_db()
    try:
        cur = conn.cursor()
        lock(cur)
        cur.execute("SELECT * FROM campaign_contacts WHERE id=? AND user_id=? AND worker_token=?", (req.id,uid,req.token))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Claim not found")
        if row["status"] == req.status:
            conn.commit()
            return {"status": "recorded"}
        if row["status"] not in ("processing", "uncertain"):
            raise HTTPException(status_code=409, detail="Claim already resolved")
        cur.execute("UPDATE campaign_contacts SET status=?, sent_at=?, error_message=? WHERE id=?", (req.status,stamp(utc_now()) if req.status == "sent" else None,req.error[:500] or None,req.id))
        cur.execute("INSERT INTO logs (user_id,campaign_id,contact_id,level,message) VALUES (?,?,?,?,?)", (uid,row["campaign_id"],row["contact_id"],"INFO" if req.status=="sent" else "WARN",f"Apps Script result: {req.status}"))
        if req.status != "sent":
            cur.execute("UPDATE campaigns SET status='paused' WHERE id=? AND status IN ('sending','scheduled')", (row["campaign_id"],))
        finish_campaigns(cur,uid)
        conn.commit()
        return {"status": "recorded"}
    finally:
        conn.close()

import asyncio
import smtplib
import random
import time
import os
import socket
import json
import base64
import urllib.request
import urllib.error
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.application import MIMEApplication
from typing import Dict, Any, Optional

from server.database import get_db, get_setting, log_event, IS_POSTGRES
from server.services.anti_spam import html_to_plain_text, personalize_template, append_unsubscribe_footer, check_google_account_safety

# --- IPv4-Enforced SMTP Classes ---
class IPv4SMTP(smtplib.SMTP):
    """SMTP client strictly using IPv4 to avoid Linux/Render IPv6 ENETUNREACH errors."""
    def _get_socket(self, host, port, timeout):
        res = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
        err = None
        for af, socktype, proto, canonname, sa in res:
            try:
                s = socket.socket(af, socktype, proto)
                if timeout is not None:
                    s.settimeout(timeout)
                s.connect(sa)
                return s
            except OSError as e:
                err = e
                s.close()
        if err:
            raise err
        raise OSError(f"Could not connect to {host}:{port}")

class IPv4SMTP_SSL(smtplib.SMTP_SSL):
    """SMTP_SSL client strictly using IPv4 to avoid Linux/Render IPv6 ENETUNREACH errors."""
    def _get_socket(self, host, port, timeout):
        res = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
        err = None
        for af, socktype, proto, canonname, sa in res:
            try:
                s = socket.socket(af, socktype, proto)
                if timeout is not None:
                    s.settimeout(timeout)
                s.connect(sa)
                server_hostname = self._host if self._host else host
                return self.context.wrap_socket(s, server_hostname=server_hostname)
            except OSError as e:
                err = e
                s.close()
        if err:
            raise err
        raise OSError(f"Could not connect to {host}:{port}")

def create_smtp_client(smtp_host: str, smtp_port: int, timeout: int = 15):
    """Establishes an SMTP connection with IPv4 priority, safe STARTTLS, and clear diagnostic errors."""
    try:
        if smtp_port == 465:
            try:
                server = IPv4SMTP_SSL(smtp_host, smtp_port, timeout=timeout)
            except Exception:
                server = smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=timeout)
        else:
            try:
                server = IPv4SMTP(smtp_host, smtp_port, timeout=timeout)
            except Exception:
                server = smtplib.SMTP(smtp_host, smtp_port, timeout=timeout)
            
            server.ehlo()
            if server.has_extn("starttls"):
                server.starttls()
                server.ehlo()
        return server
    except OSError as e:
        err_text = str(e).lower()
        if getattr(e, "errno", None) == 101 or "network is unreachable" in err_text or "timed out" in err_text or "connection refused" in err_text:
            raise OSError(
                f"[Errno 101] Network is unreachable connecting to {smtp_host}:{smtp_port}. "
                "Render Free Tier blocks outbound SMTP ports 25, 465, and 587 by default. "
                "Solutions: (1) Use Resend API (HTTPS port 443, free 3,000 emails/mo, 100% reliable on Render), "
                "(2) Use an SMTP relay on port 2525 (e.g. Brevo/SendGrid), or "
                "(3) Upgrade Render instance to unblock SMTP ports."
            ) from e
        raise

def send_via_resend_api(
    api_key: str,
    from_name: str,
    from_email: str,
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    unsubscribe_url: Optional[str] = None,
    attachment_path: Optional[str] = None,
    attachment_filename: Optional[str] = None,
) -> (bool, str):
    """Dispatches email directly via Resend REST API over HTTPS port 443."""
    try:
        url = "https://api.resend.com/emails"
        headers = {
            "Authorization": f"Bearer {api_key.strip()}",
            "Content-Type": "application/json",
            "User-Agent": "ColdMail/1.0"
        }
        
        sender = f"{from_name} <{from_email}>" if from_name else from_email
        payload = {
            "from": sender,
            "to": [to_email],
            "subject": subject,
            "html": html_body,
            "text": text_body
        }
        
        if unsubscribe_url and unsubscribe_url != "#":
            payload["headers"] = {
                "List-Unsubscribe": f"<{unsubscribe_url}>",
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
            }
            
        if attachment_path and os.path.exists(attachment_path):
            with open(attachment_path, "rb") as f:
                content_bytes = f.read()
            b64_content = base64.b64encode(content_bytes).decode("utf-8")
            fname = attachment_filename or os.path.basename(attachment_path)
            payload["attachments"] = [
                {
                    "filename": fname,
                    "content": b64_content
                }
            ]
            
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST"
        )
        
        with urllib.request.urlopen(req, timeout=15) as resp:
            return True, ""
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="ignore")
        try:
            err_json = json.loads(err_body)
            msg = err_json.get("message", err_body)
        except Exception:
            msg = err_body
        return False, f"Resend API error ({e.code}): {msg}"
    except Exception as e:
        return False, f"Resend API error: {str(e)}"

class CampaignWorker:
    def __init__(self):
        self._running_campaigns = set()
        self._paused_campaigns = set()

    def is_running(self, campaign_id: int) -> bool:
        return campaign_id in self._running_campaigns

    def is_paused(self, campaign_id: int) -> bool:
        return campaign_id in self._paused_campaigns

    def pause_campaign(self, campaign_id: int):
        self._paused_campaigns.add(campaign_id)

    def resume_campaign(self, campaign_id: int):
        self._paused_campaigns.discard(campaign_id)

    def stop_campaign(self, campaign_id: int):
        self._running_campaigns.discard(campaign_id)
        self._paused_campaigns.discard(campaign_id)

    async def execute_campaign(self, campaign_id: int, app_url: str = "http://localhost:8000"):
        if campaign_id in self._running_campaigns and campaign_id not in self._paused_campaigns:
            return

        self._running_campaigns.add(campaign_id)
        self._paused_campaigns.discard(campaign_id)

        conn = get_db()
        cursor = conn.cursor()

        # Update campaign status in database
        cursor.execute("UPDATE campaigns SET status = 'sending', updated_at = CURRENT_TIMESTAMP WHERE id = ?", (campaign_id,))
        conn.commit()

        # Fetch campaign details
        cursor.execute("SELECT * FROM campaigns WHERE id = ?", (campaign_id,))
        campaign = cursor.fetchone()

        if not campaign:
            self._running_campaigns.discard(campaign_id)
            conn.close()
            return

        # Fetch pending recipients
        cursor.execute("""
            SELECT cc.id as cc_id, c.* 
            FROM campaign_contacts cc
            JOIN contacts c ON cc.contact_id = c.id
            WHERE cc.campaign_id = ? AND cc.status = 'pending' AND c.is_unsubscribed = 0 AND c.mx_valid = 1
            ORDER BY cc.id ASC
        """, (campaign_id,))
        recipients = cursor.fetchall()

        log_event(campaign_id, None, "INFO", f"Started sending campaign '{campaign['name']}' to {len(recipients)} pending valid recipients.")

        min_delay = campaign["min_delay_sec"] or 30
        max_delay = campaign["max_delay_sec"] or 90
        attachment_path = campaign["attachment_path"]
        attachment_filename = campaign["attachment_filename"]

        for idx, r in enumerate(recipients):
            # Check if campaign stopped
            if campaign_id not in self._running_campaigns:
                log_event(campaign_id, None, "INFO", "Campaign execution stopped.")
                break

            # Handle pause state
            while campaign_id in self._paused_campaigns:
                log_event(campaign_id, None, "INFO", "Campaign paused. Waiting to resume...")
                await asyncio.sleep(3)
                if campaign_id not in self._running_campaigns:
                    break

            if campaign_id not in self._running_campaigns:
                break

            c_user_id = campaign.get("user_id", "default") if isinstance(campaign, dict) or hasattr(campaign, "__getitem__") else "default"

            # Check Google Account Daily Safety Limit
            from_email = get_setting("FROM_EMAIL", "", user_id=c_user_id)
            safety = check_google_account_safety(from_email)
            if not safety["can_send"]:
                log_event(campaign_id, None, "WARN", f"Google Account Safety Guard: {safety['message']}. Campaign auto-paused to protect account.", user_id=c_user_id)
                self._paused_campaigns.add(campaign_id)
                conn_guard = get_db()
                cur_guard = conn_guard.cursor()
                cur_guard.execute("UPDATE campaigns SET status = 'paused', updated_at = CURRENT_TIMESTAMP WHERE id = ?", (campaign_id,))
                conn_guard.commit()
                conn_guard.close()
                break

            contact_dict = dict(r)
            contact_email = contact_dict["email"]
            cc_id = contact_dict["cc_id"]

            # Personalize subject & body
            personalized_subject = personalize_template(campaign["subject"], contact_dict)
            personalized_body = personalize_template(campaign["body_html"], contact_dict)

            # Unsubscribe URL & Footer
            unsubscribe_url = f"{app_url}/api/unsubscribe/{contact_email}"
            final_html = append_unsubscribe_footer(personalized_body, unsubscribe_url)

            # Open tracking pixel insertion
            if campaign["track_opens"]:
                pixel_url = f"{app_url}/api/track/open/{cc_id}"
                pixel_tag = f'<img src="{pixel_url}" alt="" width="1" height="1" style="display:none !important;" />'
                final_html += pixel_tag

            plain_text_fallback = html_to_plain_text(final_html)

            # Send Email
            success, err_msg = send_single_email(
                recipient_email=contact_email,
                subject=personalized_subject,
                html_body=final_html,
                text_body=plain_text_fallback,
                unsubscribe_url=unsubscribe_url,
                attachment_path=attachment_path,
                attachment_filename=attachment_filename,
                user_id=c_user_id
            )

            conn_local = get_db()
            cur_local = conn_local.cursor()

            if success:
                cur_local.execute("""
                    UPDATE campaign_contacts 
                    SET status = 'sent', sent_at = CURRENT_TIMESTAMP 
                    WHERE id = ?
                """, (cc_id,))
                log_event(campaign_id, contact_dict["id"], "INFO", f"Successfully sent email to {contact_email}")
            else:
                cur_local.execute("""
                    UPDATE campaign_contacts 
                    SET status = 'failed', error_message = ? 
                    WHERE id = ?
                """, (err_msg, cc_id))
                log_event(campaign_id, contact_dict["id"], "ERROR", f"Failed sending to {contact_email}: {err_msg}")

            conn_local.commit()
            conn_local.close()

            # Random anti-spam delay jitter (if more emails remain and not paused/stopped)
            if idx < len(recipients) - 1:
                delay = random.randint(min_delay, max_delay)
                log_event(campaign_id, None, "INFO", f"Anti-Spam Delay: Waiting {delay} seconds before next send...")
                
                # Sleep in short ticks so pause/stop responds immediately!
                for _ in range(delay):
                    if campaign_id not in self._running_campaigns or campaign_id in self._paused_campaigns:
                        break
                    await asyncio.sleep(1)

        # Update final state in database
        conn_final = get_db()
        cur_final = conn_final.cursor()

        cur_final.execute("SELECT COUNT(*) as pending FROM campaign_contacts WHERE campaign_id = ? AND status = 'pending'", (campaign_id,))
        row_pending = cur_final.fetchone()
        pending_left = row_pending["pending"] if row_pending else 0

        if pending_left == 0:
            cur_final.execute("UPDATE campaigns SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = ?", (campaign_id,))
            log_event(campaign_id, None, "INFO", f"Campaign '{campaign['name']}' completed all recipient sends.")
        elif campaign_id in self._paused_campaigns:
            cur_final.execute("UPDATE campaigns SET status = 'paused', updated_at = CURRENT_TIMESTAMP WHERE id = ?", (campaign_id,))
        else:
            cur_final.execute("UPDATE campaigns SET status = 'stopped', updated_at = CURRENT_TIMESTAMP WHERE id = ?", (campaign_id,))

        conn_final.commit()
        conn_final.close()

        self._running_campaigns.discard(campaign_id)
        self._paused_campaigns.discard(campaign_id)

def send_single_email(
    recipient_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    unsubscribe_url: str,
    attachment_path: Optional[str] = None,
    attachment_filename: Optional[str] = None,
    user_id: str = "default",
    smtp_override: Optional[Dict[str, Any]] = None
) -> (bool, str):
    account_id = None
    
    # 1. Check if specific SMTP account is passed via override (e.g. multi-inbox testing)
    if smtp_override:
        account_id = smtp_override.get("id")
        smtp_host = smtp_override.get("smtp_host", "smtp.gmail.com")
        smtp_port = int(smtp_override.get("smtp_port", 587))
        smtp_user = smtp_override.get("smtp_user", "")
        smtp_pass = smtp_override.get("smtp_pass", "")
        from_name = smtp_override.get("from_name") or get_setting("FROM_NAME", "ColdMail Outreach", user_id=user_id)
        from_email = smtp_override.get("from_email") or smtp_user
    else:
        # Check active provider configuration
        email_provider = get_setting("EMAIL_PROVIDER", "smtp", user_id=user_id).lower().strip()
        resend_api_key = get_setting("RESEND_API_KEY", "", user_id=user_id).strip()

        # If user selected Resend API or has Resend API key configured without SMTP user
        primary_smtp_user = get_setting("SMTP_USER", "", user_id=user_id)
        if email_provider == "resend" or (resend_api_key and not primary_smtp_user):
            if not resend_api_key:
                return False, "Resend API Key is missing. Please save your Resend API Key in Settings."
            
            f_name = get_setting("FROM_NAME", "ColdMail Outreach", user_id=user_id)
            f_email = get_setting("FROM_EMAIL", "", user_id=user_id) or "onboarding@resend.dev"

            return send_via_resend_api(
                api_key=resend_api_key,
                from_name=f_name,
                from_email=f_email,
                to_email=recipient_email,
                subject=subject,
                html_body=html_body,
                text_body=text_body,
                unsubscribe_url=unsubscribe_url,
                attachment_path=attachment_path,
                attachment_filename=attachment_filename,
            )

        # Check if user has active multi-inbox SMTP accounts in pool
        conn_pool = get_db()
        cur_pool = conn_pool.cursor()
        try:
            if IS_POSTGRES:
                cur_pool.execute("""
                    SELECT * FROM smtp_accounts 
                    WHERE user_id = %s AND is_active = 1 AND sent_today < daily_limit
                    ORDER BY sent_today ASC, id ASC
                    LIMIT 1
                """, (user_id,))
            else:
                cur_pool.execute("""
                    SELECT * FROM smtp_accounts 
                    WHERE user_id = ? AND is_active = 1 AND sent_today < daily_limit
                    ORDER BY sent_today ASC, id ASC
                    LIMIT 1
                """, (user_id,))
            acc_row = cur_pool.fetchone()
        except Exception:
            acc_row = None
        conn_pool.close()

        if acc_row:
            acc_dict = dict(acc_row)
            account_id = acc_dict["id"]
            smtp_host = acc_dict["smtp_host"]
            smtp_port = int(acc_dict["smtp_port"])
            smtp_user = acc_dict["smtp_user"]
            smtp_pass = acc_dict["smtp_pass"]
            from_name = acc_dict["from_name"]
            from_email = acc_dict["from_email"]
        else:
            # Fallback to primary configured settings
            smtp_host = get_setting("SMTP_HOST", "smtp.gmail.com", user_id=user_id)
            smtp_port = int(get_setting("SMTP_PORT", "587", user_id=user_id))
            smtp_user = get_setting("SMTP_USER", "", user_id=user_id)
            smtp_pass = get_setting("SMTP_PASS", "", user_id=user_id)
            from_name = get_setting("FROM_NAME", "ColdMail Outreach", user_id=user_id)
            from_email = get_setting("FROM_EMAIL", smtp_user, user_id=user_id)

    if not smtp_user or not smtp_pass:
        return False, "SMTP credentials missing in Settings (Username or App Password is empty)."

    # Automatically clean spaces from 16-character App Passwords (e.g. 'abcd efgh ijkl mnop')
    smtp_pass = smtp_pass.strip()
    clean_key = smtp_pass.replace(" ", "")
    if len(clean_key) == 16:
        smtp_pass = clean_key

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{from_name} <{from_email}>"
        msg["To"] = recipient_email

        # Anti-spam RFC 8058 & Unsubscribe headers
        if unsubscribe_url and unsubscribe_url != "#":
            msg["List-Unsubscribe"] = f"<{unsubscribe_url}>"
            msg["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
        msg["X-Report-Abuse-To"] = from_email
        msg["Auto-Submitted"] = "auto-generated"

        # Attach text & html parts
        part_text = MIMEText(text_body, "plain", "utf-8")
        part_html = MIMEText(html_body, "html", "utf-8")

        msg.attach(part_text)
        msg.attach(part_html)

        # PDF Attachment
        if attachment_path and os.path.exists(attachment_path):
            with open(attachment_path, "rb") as f:
                pdf_data = f.read()
            filename = attachment_filename or os.path.basename(attachment_path)
            part_pdf = MIMEApplication(pdf_data, Name=filename)
            part_pdf['Content-Disposition'] = f'attachment; filename="{filename}"'
            
            # Encapsulate as mixed if attachment present
            outer_msg = MIMEMultipart("mixed")
            for k, v in msg.items():
                outer_msg[k] = v
            outer_msg.attach(msg)
            outer_msg.attach(part_pdf)
            final_send_msg = outer_msg
        else:
            final_send_msg = msg

        # Establish SMTP connection with IPv4 priority & diagnostic error catching
        server = create_smtp_client(smtp_host, smtp_port, timeout=15)
        server.login(smtp_user, smtp_pass)
        server.send_message(final_send_msg)
        server.quit()

        if account_id:
            try:
                conn_inc = get_db()
                cur_inc = conn_inc.cursor()
                if IS_POSTGRES:
                    cur_inc.execute("UPDATE smtp_accounts SET sent_today = sent_today + 1 WHERE id = %s", (account_id,))
                else:
                    cur_inc.execute("UPDATE smtp_accounts SET sent_today = sent_today + 1 WHERE id = ?", (account_id,))
                conn_inc.commit()
                conn_inc.close()
            except Exception:
                pass

        return True, ""
    except Exception as e:
        return False, str(e)

# Global Worker Singleton instance
worker = CampaignWorker()

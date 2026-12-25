import asyncio
import smtplib
import ssl
import random
import time
import os
import socket
import json
import base64
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.application import MIMEApplication
from typing import Dict, Any, Optional

from server.database import get_db, get_setting, log_event, IS_POSTGRES
from server.services.attachments import read_attachment
from server.services.anti_spam import html_to_plain_text, personalize_template, append_unsubscribe_footer, check_google_account_safety

# --- IPv4-Prioritized Socket & SMTP Handlers ---
def _connect_ipv4_preferred(host: str, port: int, timeout: Optional[float] = 15.0) -> socket.socket:
    """
    Connects to host:port prioritizing IPv4 (AF_INET) to prevent Linux/Render IPv6 ENETUNREACH errors.
    Iterates across all resolved IPv4 IP addresses before falling back to IPv6.
    """
    last_err = None

    # 1. First attempt: resolve and try all IPv4 addresses
    try:
        ipv4_candidates = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
    except socket.gaierror as ge:
        ipv4_candidates = []
        last_err = ge

    for af, socktype, proto, canonname, sa in ipv4_candidates:
        s = None
        try:
            s = socket.socket(af, socktype, proto)
            if timeout is not None:
                s.settimeout(timeout)
            s.connect(sa)
            return s
        except OSError as e:
            last_err = e
            if s:
                try:
                    s.close()
                except Exception:
                    pass

    # 2. Fallback: if IPv4 DNS yielded nothing, try general AF_UNSPEC
    if not ipv4_candidates:
        try:
            any_candidates = socket.getaddrinfo(host, port, socket.AF_UNSPEC, socket.SOCK_STREAM)
            for af, socktype, proto, canonname, sa in any_candidates:
                s = None
                try:
                    s = socket.socket(af, socktype, proto)
                    if timeout is not None:
                        s.settimeout(timeout)
                    s.connect(sa)
                    return s
                except OSError as e:
                    last_err = e
                    if s:
                        try:
                            s.close()
                        except Exception:
                            pass
        except socket.gaierror as ge:
            raise OSError(f"Could not resolve SMTP server hostname '{host}': {ge}") from ge

    if last_err:
        raise last_err
    raise OSError(f"Could not connect to {host}:{port}")

class IPv4SMTP(smtplib.SMTP):
    """SMTP client strictly using IPv4 to avoid Linux/Render IPv6 ENETUNREACH errors."""
    def _get_socket(self, host, port, timeout):
        return _connect_ipv4_preferred(host, port, timeout)

class IPv4SMTP_SSL(smtplib.SMTP_SSL):
    """SMTP_SSL client strictly using IPv4 to avoid Linux/Render IPv6 ENETUNREACH errors."""
    def _get_socket(self, host, port, timeout):
        raw_sock = _connect_ipv4_preferred(host, port, timeout)
        server_hostname = self._host if self._host else host
        return self.context.wrap_socket(raw_sock, server_hostname=server_hostname)

def create_smtp_client(smtp_host: str, smtp_port: int, timeout: int = 15):
    """
    Establishes an SMTP connection prioritizing IPv4 with automatic STARTTLS/SSL negotiation.
    Provides clear, production-ready diagnostics for cloud deployments like Render.
    """
    smtp_host = str(smtp_host).strip()
    smtp_port = int(smtp_port)

    try:
        if smtp_port == 465:
            # Direct SSL
            server = IPv4SMTP_SSL(smtp_host, smtp_port, timeout=timeout)
            server.ehlo()
        else:
            # Plain or STARTTLS (ports 587, 2525, 25, etc.)
            server = IPv4SMTP(smtp_host, smtp_port, timeout=timeout)
            server.ehlo()
            if server.has_extn("starttls"):
                tls_context = ssl.create_default_context()
                server.starttls(context=tls_context)
                server.ehlo()
        return server
    except OSError as e:
        err_text = str(e).lower()
        is_blocked_or_unreachable = (
            getattr(e, "errno", None) in (101, 110, 111, 113, 10060, 10061) or
            "network is unreachable" in err_text or
            "timed out" in err_text or
            "connection refused" in err_text
        )
        if is_blocked_or_unreachable:
            if smtp_port in (25, 465, 587):
                raise OSError(
                    f"Connection failed to {smtp_host}:{smtp_port} ({e}). "
                    "Notice for Render deployments: Render Free Tier blocks outbound ports 25, 465, and 587. "
                    "To send via SMTP on Render: (1) Use an SMTP relay on Port 2525 (e.g. Brevo at smtp-relay.brevo.com:2525, SendGrid at smtp.sendgrid.net:2525, or Mailjet - Port 2525 is open on Render Free), "
                    "or (2) Upgrade your Render service to Starter ($7/mo) which unblocks ports 587 and 465 for Gmail and Outlook."
                ) from e
            else:
                raise OSError(
                    f"Connection failed to {smtp_host}:{smtp_port} ({e}). "
                    "Please verify that the SMTP host and port are correct and reachable."
                ) from e
        raise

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

            c_user_id = dict(campaign).get("user_id", "default")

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
        return False, "SMTP credentials missing (Username or App Password is not configured in Settings)."

    # Automatically clean whitespace from passwords (e.g. Google's 16-character App Passwords 'abcd efgh ijkl mnop')
    smtp_pass = smtp_pass.strip()
    clean_pass = smtp_pass.replace(" ", "")
    if len(clean_pass) == 16:
        smtp_pass = clean_pass

    if not from_email:
        from_email = smtp_user
    if not from_name:
        from_name = from_email.split("@")[0]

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
        if attachment_path:
            stored_name, pdf_data = read_attachment(attachment_path, user_id)
            filename = attachment_filename or stored_name
            part_pdf = MIMEApplication(pdf_data, Name=filename)
            part_pdf['Content-Disposition'] = f'attachment; filename="{filename}"'
            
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
        try:
            server.login(smtp_user, smtp_pass)
            server.send_message(final_send_msg)
        finally:
            try:
                server.quit()
            except Exception:
                try:
                    server.close()
                except Exception:
                    pass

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
    except smtplib.SMTPAuthenticationError as e:
        err_detail = e.smtp_error.decode('utf-8', errors='ignore') if isinstance(e.smtp_error, bytes) else str(e.smtp_error)
        return False, (
            f"SMTP Authentication Failed ({e.smtp_code}): {err_detail}. "
            "Please check your SMTP Username and Password. "
            "For Gmail: make sure 2-Step Verification is enabled and use a 16-character App Password (not your regular Google password)."
        )
    except smtplib.SMTPSenderRefused as e:
        return False, f"Sender address rejected by SMTP server: {e}"
    except smtplib.SMTPRecipientsRefused as e:
        return False, f"Recipient address rejected by SMTP server: {e}"
    except smtplib.SMTPException as e:
        return False, f"SMTP Protocol Error: {str(e)}"
    except OSError as e:
        return False, f"SMTP Network Error: {str(e)}"
    except Exception as e:
        return False, f"Failed to send email: {str(e)}"

# Global Worker Singleton instance
worker = CampaignWorker()

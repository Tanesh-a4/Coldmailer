import base64
import uuid
from pathlib import Path
from server.database import get_db

MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024

def store_attachment(user_id, filename, data):
    key = uuid.uuid4().hex
    conn = get_db()
    try:
        cur = conn.cursor()
        # Explicit RETURNING prevents the PostgreSQL wrapper adding an extra clause.
        cur.execute("INSERT INTO stored_attachments (id, user_id, filename, content_b64) VALUES (?, ?, ?, ?) RETURNING id", (key, user_id, filename, base64.b64encode(data).decode("ascii")))
        cur.fetchone()
        conn.commit()
        return "db:" + key
    finally:
        conn.close()

def read_attachment(ref, user_id):
    if not ref:
        return None
    if ref.startswith("db:"):
        conn = get_db()
        try:
            cur = conn.cursor()
            cur.execute("SELECT filename, content_b64 FROM stored_attachments WHERE id = ? AND user_id = ?", (ref[3:], user_id))
            row = cur.fetchone()
            if not row:
                raise ValueError("Attachment unavailable; upload it again.")
            return row["filename"], base64.b64decode(row["content_b64"])
        finally:
            conn.close()
    # Legacy uploads: only permit files within the old upload directory.
    root = (Path(__file__).resolve().parents[1] / "data" / "uploads").resolve()
    path = Path(ref).resolve()
    if not path.is_relative_to(root) or not path.is_file() or path.stat().st_size > MAX_ATTACHMENT_BYTES:
        raise ValueError("Attachment unavailable; upload it again.")
    return path.name, path.read_bytes()

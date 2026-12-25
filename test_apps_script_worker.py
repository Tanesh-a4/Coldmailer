import os, tempfile, unittest, datetime
os.environ.update(DATABASE_URL='sqlite', WORKER_SECRET='w'*48, JWT_SECRET='j'*48, ADMIN_USERNAME='admin', ADMIN_PASSWORD='local-test-password', EMAIL_PROVIDER='google_apps_script', APP_URL='https://example.invalid')
from server import database as db
from server.routes import apps_script_worker as w
from server.services.attachments import store_attachment, read_attachment
from server.auth import create_access_token, decode_access_token, verify_authenticated_user
from fastapi import HTTPException
class TestWorker(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(); db.DB_PATH=os.path.join(self.temp.name,'test.db'); db.init_db()
    def tearDown(self): self.temp.cleanup()
    def seed(self, future=False, attachment=None):
        conn=db.get_db(); c=conn.cursor()
        c.execute("INSERT INTO contacts (user_id,email,first_name) VALUES ('admin','test@example.invalid','Test')"); cid=c.lastrowid
        c.execute("INSERT INTO campaigns (user_id,name,subject,body_html,status,scheduled_at,attachment_path) VALUES ('admin','test','Hello','Hello test','scheduled',?,?)", ('2099-01-01 00:00:00' if future else None,attachment)); campaign=c.lastrowid
        c.execute("INSERT INTO campaign_contacts (user_id,campaign_id,contact_id,status) VALUES ('admin',?,?,'pending')", (campaign,cid)); conn.commit();conn.close()
        return campaign
    def test_claim_and_ack(self):
        ref=store_attachment('admin','resume.pdf',b'example'); self.assertEqual(read_attachment(ref,'admin')[1],b'example'); self.seed(attachment=ref)
        job=w.claim('admin')['job']; self.assertEqual(job['to'],'test@example.invalid'); self.assertTrue(job['attachment']['base64']); self.assertIsNone(w.claim('admin')['job']); r=w.Result(id=job['id'],token=job['token'],status='sent'); self.assertEqual(w.result(r,'admin')['status'],'recorded'); self.assertEqual(w.result(r,'admin')['status'],'recorded'); self.assertIsNone(w.claim('admin')['job'])
    def test_future(self):
        self.seed(future=True); self.assertIsNone(w.claim('admin')['job'])
    def test_auth(self):
        with self.assertRaises(HTTPException): w.authenticate('Bearer no')
        self.assertEqual(w.authenticate('Bearer '+'w'*48),'admin'); self.assertIsNone(decode_access_token('bad')); self.assertEqual(decode_access_token(create_access_token('admin'))['sub'],'admin')
    def test_uncertain(self):
        self.seed(); job=w.claim('admin')['job']; w.result(w.Result(id=job['id'],token=job['token'],status='uncertain'),'admin'); self.assertIsNone(w.claim('admin')['job']); conn=db.get_db(); self.assertEqual(conn.execute('SELECT status FROM campaigns').fetchone()['status'],'paused');conn.close()
if __name__=='__main__': unittest.main()

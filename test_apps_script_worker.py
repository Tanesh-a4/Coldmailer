import os, tempfile, unittest, datetime
from unittest.mock import patch, Mock
os.environ.update(CLERK_SECRET_KEY='', CLERK_ISSUER='', CLERK_OWNER_USER_ID='', DATABASE_URL='sqlite', WORKER_SECRET='w'*48, JWT_SECRET='j'*48, ADMIN_USERNAME='admin', ADMIN_PASSWORD='local-test-password', EMAIL_PROVIDER='google_apps_script', APP_URL='https://example.invalid')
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
class TestClerkAuth(unittest.TestCase):
    def setUp(self):
        self.config=patch.dict(os.environ, {'CLERK_ISSUER':'https://test.clerk.accounts.dev','CLERK_OWNER_USER_ID':'user_owner','CLERK_AUTHORIZED_PARTIES':'https://coldmailer-topaz.vercel.app','CLERK_DATA_USER_ID':'admin','WORKER_SECRET':'w'*48})
        self.config.start(); self.addCleanup(self.config.stop)
    def test_missing_config(self):
        from server.auth import verify_clerk_token
        with patch.dict(os.environ, {'CLERK_OWNER_USER_ID':''}):
            with self.assertRaises(HTTPException) as error: verify_clerk_token('token')
            self.assertEqual(error.exception.status_code,503)
    def test_token_checks(self):
        from server import auth
        claims={'sub':'user_owner','azp':'https://coldmailer-topaz.vercel.app','sid':'sess_test'}
        key=Mock(); key.get_signing_key_from_jwt.return_value.key='public-key'
        with patch.object(auth.jwt,'get_unverified_header',return_value={'alg':'RS256','kid':'key'}), patch.object(auth,'clerk_jwks',return_value=key), patch.object(auth.jwt,'decode',return_value=claims.copy()) as decode:
            self.assertEqual(auth.verify_clerk_token('token')['user_id'],'admin')
            self.assertEqual(decode.call_args.kwargs['algorithms'],['RS256'])
            self.assertEqual(decode.call_args.kwargs['issuer'],'https://test.clerk.accounts.dev')
            decode.return_value={**claims,'sub':'user_other'}
            with self.assertRaises(HTTPException) as error: auth.verify_clerk_token('token')
            self.assertEqual(error.exception.status_code,403)
            decode.return_value={**claims,'azp':'https://other.example'}
            with self.assertRaises(HTTPException) as error: auth.verify_clerk_token('token')
            self.assertEqual(error.exception.status_code,401)
        with patch.object(auth.jwt,'get_unverified_header',return_value={'alg':'HS256','kid':'key'}):
            with self.assertRaises(HTTPException): auth.verify_clerk_token('token')
    def test_clerk_worker(self):
        self.assertTrue(w.configured()); self.assertEqual(w.authenticate('Bearer '+'w'*48),'admin')
if __name__=='__main__': unittest.main()

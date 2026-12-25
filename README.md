# 🚀 ColdMail AI — Production-Ready Cold Emailing Platform

ColdMail AI is an anti-spam cold emailing platform designed for safe outreach, dynamic contact list management, PDF attachments, live spam score inspection, domain DNS deliverability diagnostics (SPF/DKIM/DMARC), email scheduling, and open tracking.

---

## 🛠️ Complete `.env` Environment Variables Guide

To send cold emails without getting flagged as spam, configure your environment variables in `.env` in the root folder of the project.

### Sample `.env` File
```env
# ==========================================
# 1. SMTP Credentials (Required for sending)
# ==========================================
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=abcd efgh ijkl mnop
FROM_NAME=Your Name or Company
FROM_EMAIL=your_email@gmail.com

# ==========================================
# 2. Application Base URL (For Tracking & Unsubscribe)
# ==========================================
APP_URL=http://localhost:8000

# ==========================================
# 3. Database URL (Optional for Cloud DB)
# ==========================================
# Leave empty to use local SQLite (coldmail.db)
# Or provide PostgreSQL URL for Render / Supabase / Neon:
# DATABASE_URL=postgresql://username:password@hostname:5432/dbname?sslmode=require

# ==========================================
# 4. Clerk Google OAuth Authentication (Optional)
# ==========================================
# Obtain from https://clerk.com -> API Keys
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

---

## 📋 Variable Explanations

| Variable | Required? | Description | Default / Example |
| :--- | :---: | :--- | :--- |
| `SMTP_HOST` | **YES** | Hostname of your email provider's SMTP server. | `smtp.gmail.com` |
| `SMTP_PORT` | **YES** | Port for sending emails. `587` for STARTTLS, `465` for SSL. | `587` |
| `SMTP_USER` | **YES** | Sender email address / SMTP username. | `alex@gmail.com` |
| `SMTP_PASS` | **YES** | **App Password** generated from your email account (16 chars). | `abcd efgh ijkl mnop` |
| `FROM_NAME` | **YES** | Name shown in recipient's inbox. | `Alex - Founder` |
| `FROM_EMAIL`| **YES** | Sender email address (usually same as `SMTP_USER`). | `alex@gmail.com` |
| `APP_URL` | **YES** | Base URL for one-click unsubscribe links & tracking pixel. | `http://localhost:8000` |
| `DATABASE_URL`| Optional | PostgreSQL URI for cloud production. Defaults to SQLite. | `postgresql://...` |

---

## 🔑 How to Generate a Gmail App Password

If you are using Gmail or Google Workspace, **do NOT use your regular account password**. Google requires an **App Password**:

1. Go to your [Google Account Security Settings](https://myaccount.google.com/security).
2. Ensure **2-Step Verification** is turned **ON**.
3. In the top search bar of Google Account, search for **App Passwords** (or visit `https://myaccount.google.com/apppasswords`).
4. Enter an App Name (e.g., `ColdMail Platform`) and click **Create**.
5. Google will display a **16-character passcode** (e.g., `abcd efgh ijkl mnop`).
6. Copy this 16-character code into your `.env` file as `SMTP_PASS`.

---

## 🏃 How to Run the Application Locally

### Step 1: Install Dependencies
Open your terminal in the project directory:

```bash
# Install Python backend dependencies
python -m pip install -r server/requirements.txt

# Install React frontend dependencies
cd client
npm install
cd ..
```

### Step 2: Start the Backend Server (Python FastAPI)
Run the backend server on port 8000:
```bash
python -m uvicorn server.main:app --port 8000 --reload
```
- API Health Check: [http://localhost:8000/api/health](http://localhost:8000/api/health)

### Step 3: Start the Frontend Application (Vite + React)
In a second terminal window, run:
```bash
cd client
npm run dev
```
- Open Dashboard in browser: [http://localhost:5173](http://localhost:5173)

---

## 🧪 How to Verify Everything Works

1. **Test SMTP Connection**:
   - Navigate to **SMTP Settings** in the dashboard.
   - Enter your email address in the **Test Connection** box and click **Send Test Email**.
   - Verify that you receive the test email in your inbox!

2. **Import CSV Contacts**:
   - Navigate to **Contacts & CSV**.
   - Drag and drop `sample_contacts.csv` or your own contact CSV list.
   - The app will automatically validate recipient domain MX records.

3. **Check Live Spam Meter**:
   - Navigate to **Create Campaign**.
   - Type your subject line and email body.
   - The right sidebar will display a live **Spam Score (0–10)**, flagged trigger words, and actionable deliverability advice.

4. **Attach PDF & Launch Campaign**:
   - Upload any PDF document to attach to outreach emails.
   - Click **Launch Campaign & Start Sending**.
   - Monitor live dispatches and recipient open logs in **Campaigns**.

---

## 🌐 Deploying to Production (Render & Vercel)

### 🚀 Standard SMTP on Render (How It Works):
Render's network environment has two distinct tier rules for outbound SMTP:

1. **Render Free Tier (Port 2525 Relay — 100% Free):**
   - Render's platform firewall blocks outbound connections on ports `25`, `465`, and `587` on Free tier web services.
   - However, standard SMTP on **Port 2525 is UNBLOCKED** and fully functional!
   - To send via pure SMTP on Render Free Tier without upgrading:
     - **Host**: `smtp-relay.brevo.com` (Brevo provides 300 free emails/day via standard SMTP)
     - **Port**: `2525`
     - **Username & Password**: Your Brevo SMTP login credentials (or SendGrid `smtp.sendgrid.net:2525`, Mailjet `in-v3.mailjet.com:2525`).
   - No REST APIs or third-party wrappers needed; it uses native Python `smtplib` over port 2525.

2. **Render Starter / Paid Tier ($7/mo — Direct Gmail & Outlook):**
   - Upgrading your Render Web Service to a paid instance (Starter $7/mo) unblocks outbound ports `587` and `465`.
   - You can connect directly to:
     - **Gmail / Google Workspace**: `smtp.gmail.com`, Port `587` (STARTTLS) with a 16-character Google App Password.
     - **Outlook / Office 365**: `smtp.office365.com`, Port `587` (STARTTLS).

3. **Built-in IPv4 Connection Protection:**
   - Linux cloud containers often have broken IPv6 routes that trigger `[Errno 101] Network is unreachable`. ColdMail strictly prioritizes IPv4 socket routing to guarantee immediate and reliable connections.

### Deploy Backend to Render:
1. Connect your GitHub repository to [Render.com](https://render.com).
2. Render will automatically detect `render.yaml`.
3. Configure the Environment Variables in the Render Dashboard:
   - `SMTP_HOST`: e.g. `smtp-relay.brevo.com` (for port 2525 on Free tier) or `smtp.gmail.com` (on Paid tier)
   - `SMTP_PORT`: `2525` (Free tier) or `587` (Paid tier)
   - `SMTP_USER`: Your SMTP sender email / login
   - `SMTP_PASS`: Your SMTP password or App Password
   - `FROM_NAME`: Your Name or Brand
   - `FROM_EMAIL`: Authorized sender email
   - `APP_URL`: `https://your-backend.onrender.com`
   - `DATABASE_URL`: Optional PostgreSQL database connection string

### Deploy Frontend to Vercel:
1. Import the `client/` directory into [Vercel.com](https://vercel.com).
2. Set Environment Variable: `VITE_API_URL=https://your-backend.onrender.com`.
3. Vercel will build the frontend automatically using `client/vercel.json`.
*(Alternatively, if deploying as a unified single service on Render, build the frontend into `client/dist` and FastAPI will automatically serve the static files).*


## Google Apps Script delivery (free personal Gmail account)

This is an alternative to SMTP. It sends one due recipient per trigger run, checks Google's remaining quota, respects scheduled times and pauses on ambiguous sends. It does not guarantee inbox placement or exact trigger timing. Use only appropriate recipients and comply with Gmail policies.

### Render setup
1. Stop/pause existing campaigns before redeploying and keep `EMAIL_PROVIDER=smtp` until the worker is tested. Set a persistent PostgreSQL `DATABASE_URL` (free-tier limits apply). Existing local-only attachment paths must be re-uploaded. New uploads are stored in the database (5 MB maximum).
2. In Render Environment, generate two **different** values using `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Set `WORKER_SECRET` and `JWT_SECRET`. Set a strong `ADMIN_PASSWORD` (if you previously changed the password in the dashboard, the database value takes precedence). Never put these variables in Vercel or commit them. Set `APP_URL` to the public Render backend URL. Optional: `WORKER_USER_ID` to your dashboard username (otherwise it uses the current admin username).
3. Redeploy backend and frontend. Sign in again; old unsigned or invalid tokens no longer work. If Vercel uses `VITE_CLERK_PUBLISHABLE_KEY`, keep it and configure Clerk as described below. In Email Delivery Settings, choose Google Apps Script, specify your sender display name, Gmail address, and Render URL, and save. Existing active campaigns are paused on provider change. The SMTP account pool is not used in Apps Script mode.

### Google Apps Script
1. Visit https://script.google.com and open your private ColdMail Engine project from the Gmail account that should send. Paste the contents of `google-apps-script.gs` into `Code.gs` (you may retain the earlier manual `testEmail` function separately).
2. Project Settings > Script Properties: add `BACKEND_URL` with the Render backend HTTPS URL (not Vercel) and `WORKER_SECRET` with the identical server secret. Save. Do not share the project or deploy it as a public web app.
3. With no active campaigns, run `processEmailQueue` manually and grant permissions. In ColdMail Email Delivery Settings select Check worker connection; Last poll should update.
4. Create a campaign to your own email and start it. Run `processEmailQueue` manually; verify your inbox and the sent status. Then add one time-driven trigger for `processEmailQueue`, Minutes timer, Every 5 minutes. Do not create duplicate triggers.
5. In Google Apps Script Executions, diagnose failures. `uncertain` means the sender did not confirm outcome: check Gmail Sent before deciding what to do. No automatic resend of uncertain deliveries. A pending result is safely retried without repeating the send. A paused campaign can be resumed after review.

Limitations: one due email per trigger, consumer quota at most 100 recipients/day, trigger timing is approximate, Render cold starts can delay the poll, database storage quotas apply, MailApp cannot set arbitrary MIME unsubscribe headers (the message includes a footer link), and follow-up sequence execution is not implemented in this worker. No real mail is sent by the local tests.

### Troubleshooting Render: No open ports detected
- Use the repository root (leave Root Directory empty), build command `pip install -r server/requirements.txt`, start command `uvicorn server.main:app --host 0.0.0.0 --port $PORT`. If Root Directory is `server`, use `pip install -r requirements.txt` and `uvicorn main:app --host 0.0.0.0 --port $PORT` instead.
- Check the `[STARTUP] Initializing PostgreSQL database` log. If this is followed by a database connection error, verify your active PostgreSQL instance, external connection URL, database credentials and SSL configuration. Do not remove `DATABASE_URL` from an existing deployed app to troubleshoot because SQLite on Render Free is ephemeral.
- The backend now bounds PostgreSQL connection attempts and startup migration locks and reports whether database initialization succeeded. `GET /api/health` should return status `ok` only after startup completes.

### Clerk login (Vercel frontend + Render API)
Keep Vercel `VITE_CLERK_PUBLISHABLE_KEY`. In Clerk Dashboard > API Keys, copy the Frontend API URL (including https://) into Render `CLERK_ISSUER`. In Clerk Dashboard > Users, copy your exact personal user ID (`user_...`) into Render `CLERK_OWNER_USER_ID`. Set `CLERK_AUTHORIZED_PARTIES=https://coldmailer-topaz.vercel.app` (comma-separated origins if you explicitly allow others). Keep a strong `WORKER_SECRET`. This personal workspace maps only the authorized Clerk owner to the existing `admin` data namespace; set `CLERK_DATA_USER_ID` to your previous workspace username only if it was different. Clerk uses a signed session token, checked against its instance JWKS, expiration, issuer and authorized origin. The local password login is disabled when Clerk is configured; JWT_SECRET and ADMIN_PASSWORD are not required for Clerk mode. CLERK_SECRET_KEY is not needed for JWKS-based verification but if set it enables Clerk mode. Do not share its value.
After redeploying both services, sign out and back into Clerk and reload, then check Email Delivery Settings. If `Application Base URL` is localhost, replace it with the Render backend HTTPS URL.

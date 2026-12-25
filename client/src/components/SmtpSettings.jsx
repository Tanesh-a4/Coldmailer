import React, { useEffect, useState } from 'react';
import { 
  Settings, 
  Save, 
  Key, 
  CheckCircle, 
  AlertTriangle, 
  Send, 
  RefreshCw, 
  Lock, 
  UserCheck, 
  ShieldCheck, 
  Plus, 
  Trash2, 
  Loader2, 
  X, 
  Layers,
  Sparkles,
  Server
} from 'lucide-react';

export const SMTP_PRESETS = [
  {
    name: 'Gmail / Google Workspace',
    host: 'smtp.gmail.com',
    port: 587,
    tag: 'Port 587 (App Password)'
  },
  {
    name: 'Brevo (Render Free Tier Ready)',
    host: 'smtp-relay.brevo.com',
    port: 2525,
    tag: 'Port 2525 (300 Free/Day)'
  },
  {
    name: 'SendGrid SMTP',
    host: 'smtp.sendgrid.net',
    port: 2525,
    tag: 'Port 2525 (User: apikey)'
  },
  {
    name: 'Mailjet SMTP',
    host: 'in-v3.mailjet.com',
    port: 2525,
    tag: 'Port 2525'
  },
  {
    name: 'Outlook / Office 365',
    host: 'smtp.office365.com',
    port: 587,
    tag: 'Port 587 STARTTLS'
  }
];

export default function SmtpSettings() {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  // Primary Default SMTP Settings
  const [emailProvider, setEmailProvider] = useState('smtp');
  const [workerStatus, setWorkerStatus] = useState(null);
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [fromName, setFromName] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [appUrl, setAppUrl] = useState('http://localhost:8000');

  // Multi-Inbox Pool Accounts
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newHost, setNewHost] = useState('smtp.gmail.com');
  const [newPort, setNewPort] = useState(587);
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newFromName, setNewFromName] = useState('');
  const [newFromEmail, setNewFromEmail] = useState('');
  const [newLimit, setNewLimit] = useState(150);
  const [addingAccount, setAddingAccount] = useState(false);

  // Testing specific account
  const [testingAccId, setTestingAccId] = useState(null);

  // Admin Credentials state
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState(null);
  const [changingPass, setChangingPass] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    fetchSettings();
    fetchAccounts();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/settings`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Unable to load settings");

      setEmailProvider(data.email_provider || 'smtp');
      const host = data.smtp_host || data.SMTP_HOST;
      const port = data.smtp_port || data.SMTP_PORT;
      const user = data.smtp_user || data.SMTP_USER;
      const pass = data.smtp_pass || data.SMTP_PASS;
      const fName = data.from_name || data.FROM_NAME;
      const fEmail = data.from_email || data.FROM_EMAIL;
      const url = data.app_url || data.APP_URL;

      if (host) setSmtpHost(host);
      if (port) setSmtpPort(Number(port));
      if (user) {
        setSmtpUser(user);
        setTestEmail(user);
      }
      if (pass) setSmtpPass(pass);
      if (fName) setFromName(fName);
      if (fEmail) setFromEmail(fEmail);
      if (url) setAppUrl(url);

      const currentAdmin = localStorage.getItem('coldmail_username') || 'admin';
      setNewUsername(currentAdmin);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const fetchAccounts = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/smtp-accounts`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setAccounts(data);
      }
    } catch (err) {
      console.error('Error fetching smtp accounts:', err);
    } finally {
      setLoadingAccounts(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);

    try {
      const payload = {
        smtp_host: smtpHost,
        smtp_port: Number(smtpPort),
        smtp_user: smtpUser,
        smtp_pass: smtpPass,
        from_name: fromName,
        from_email: fromEmail,
        app_url: appUrl,
        email_provider: emailProvider
      };

      const res = await fetch(`${API_BASE}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) { const result = await res.json(); throw new Error(result.detail || 'Failed to save settings.'); }

      setStatusMsg({ type: 'success', text: 'Email provider settings saved successfully!' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const checkWorker = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/worker/status`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Worker status unavailable');
      setWorkerStatus(data);
    } catch (err) { setStatusMsg({type: 'error', text: err.message}); }
  };

  const handleTestSmtp = async () => {
    if (!testEmail) {
      setStatusMsg({ type: 'error', text: 'Please enter a test recipient email.' });
      return;
    }

    setTesting(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`${API_BASE}/api/smtp/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test_email: testEmail })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Test email failed.');

      setStatusMsg({ type: 'success', text: data.message || 'Test email dispatched successfully!' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setTesting(false);
    }
  };

  const handleAddAccount = async (e) => {
    e.preventDefault();
    setAddingAccount(true);

    try {
      const res = await fetch(`${API_BASE}/api/smtp-accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          smtp_host: newHost,
          smtp_port: Number(newPort),
          smtp_user: newUser,
          smtp_pass: newPass,
          from_name: newFromName || fromName || 'Outreach Team',
          from_email: newFromEmail || newUser,
          daily_limit: Number(newLimit) || 150,
          is_active: 1
        })
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg({ type: 'success', text: 'New sender inbox added to rotation pool!' });
        setShowAddModal(false);
        setNewUser('');
        setNewPass('');
        setNewFromEmail('');
        fetchAccounts();
      } else {
        alert(data.detail || 'Failed to add account');
      }
    } catch (err) {
      alert('Error adding inbox: ' + err.message);
    } finally {
      setAddingAccount(false);
    }
  };

  const handleDeleteAccount = async (id) => {
    if (!window.confirm('Remove this inbox from rotation?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/smtp-accounts/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setAccounts(prev => prev.filter(a => a.id !== id));
        setStatusMsg({ type: 'success', text: 'Inbox removed from pool.' });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleActive = async (account) => {
    const updated = account.is_active ? 0 : 1;
    try {
      const res = await fetch(`${API_BASE}/api/smtp-accounts/${account.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: updated })
      });
      if (res.ok) {
        setAccounts(prev => prev.map(a => a.id === account.id ? { ...a, is_active: updated } : a));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTestAccount = async (acc) => {
    if (!testEmail) {
      alert('Please enter a test recipient email address in the Test Connection section below.');
      return;
    }
    setTestingAccId(acc.id);
    try {
      const res = await fetch(`${API_BASE}/api/smtp-accounts/${acc.id}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test_email: testEmail })
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || 'Test succeeded!');
      } else {
        alert('Test failed: ' + data.detail);
      }
    } catch (err) {
      alert('Error testing: ' + err.message);
    } finally {
      setTestingAccId(null);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setChangingPass(true);
    setPassMsg(null);

    try {
      const res = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          new_username: newUsername,
          new_password: newPassword
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to update credentials.');

      localStorage.setItem('coldmail_username', newUsername);
      setPassMsg({ type: 'success', text: 'Dashboard credentials updated successfully!' });
      setNewPassword('');
    } catch (err) {
      setPassMsg({ type: 'error', text: err.message });
    } finally {
      setChangingPass(false);
    }
  };

  if (loading) {
    return <div style={{ color: '#94a3b8', padding: '24px' }}>Loading SMTP configuration...</div>;
  }

  return (
    <div>
      <div className="top-header">
        <div className="page-title">
          <h1>Email Delivery Settings</h1>
          <p>Configure sender inboxes, daily volume rotation, and admin security</p>
        </div>
      </div>

      {statusMsg && (
        <div className={`alert-toast ${statusMsg.type === 'success' ? 'alert-toast-success' : 'alert-toast-error'}`}>
          {statusMsg.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
          <div style={{ flex: 1 }}>{statusMsg.text}</div>
          <button onClick={() => setStatusMsg(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Multi-Inbox Rotation Section */}
      <div className="glass-card" style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Layers size={20} style={{ color: '#8B9A6E' }} />
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Multi-Inbox Rotation Pool</h2>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '4px' }}>
              Connect multiple sender inboxes. ColdMail automatically rotates sends in round-robin fashion to protect sender reputation.
            </p>
          </div>

          <button 
            type="button" 
            className="btn btn-primary"
            onClick={() => setShowAddModal(true)}
            style={{ fontSize: '0.85rem' }}
          >
            <Plus size={16} /> Add Sender Inbox
          </button>
        </div>

        {accounts.length === 0 ? (
          <div style={{ padding: '24px', background: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', textAlign: 'center', color: '#94a3b8', border: '1px dashed rgba(255, 255, 255, 0.1)' }}>
            <p style={{ fontSize: '0.9rem', marginBottom: '8px', color: '#e2e8f0', fontWeight: 600 }}>No dedicated inboxes in rotation pool yet</p>
            <p style={{ fontSize: '0.8rem', maxWidth: '500px', margin: '0 auto 16px auto' }}>
              Your campaigns currently send via your Primary Default SMTP below. Adding 2 or more inboxes lets you scale daily volume safely across multiple accounts.
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(true)} style={{ fontSize: '0.85rem' }}>
              <Plus size={15} /> Connect First Sender Inbox
            </button>
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Sender Email</th>
                  <th>From Name</th>
                  <th>SMTP Host</th>
                  <th>Daily Volume</th>
                  <th>Rotation Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map(acc => (
                  <tr key={acc.id}>
                    <td style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '0.85rem' }}>
                      {acc.from_email}
                    </td>
                    <td>{acc.from_name}</td>
                    <td style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{acc.smtp_host}:{acc.smtp_port}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{acc.sent_today || 0} / {acc.daily_limit}</span>
                        <div style={{ width: '60px', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{ 
                            width: `${Math.min(100, ((acc.sent_today || 0) / acc.daily_limit) * 100)}%`, 
                            height: '100%', 
                            background: '#8B9A6E' 
                          }} />
                        </div>
                      </div>
                    </td>
                    <td>
                      <button 
                        type="button" 
                        onClick={() => handleToggleActive(acc)}
                        className={`badge ${acc.is_active ? 'badge-green' : 'badge-amber'}`}
                        style={{ cursor: 'pointer', border: 'none' }}
                        title="Click to toggle active state"
                      >
                        {acc.is_active ? 'Active in Rotation' : 'Paused'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => handleTestAccount(acc)}
                          disabled={testingAccId === acc.id}
                          title="Test send via this inbox"
                        >
                          {testingAccId === acc.id ? <Loader2 size={13} className="spin" /> : <Send size={13} />}
                        </button>
                        <button
                          type="button"
                          className="btn-icon-danger"
                          onClick={() => handleDeleteAccount(acc.id)}
                          title="Delete inbox"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Render / Cloud Hosting Alert Banner */}
      <div style={{
        background: '#FAF7EE',
        border: '1.5px solid #D9C8A9',
        borderRadius: 'var(--radius-md)',
        padding: '16px 20px',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '14px'
      }}>
        <ShieldCheck size={22} style={{ color: '#8B9A6E', flexShrink: 0, marginTop: '2px' }} />
        <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: '1.5' }}>
          <strong style={{ color: '#5C6B45', fontSize: '0.9rem' }}>Deploying on Render? Standard SMTP Compatibility Guide:</strong>
          <p style={{ margin: '4px 0 8px 0', color: 'var(--text-muted)' }}>
            ColdMail connects using IPv4-first socket routing to prevent Linux/Render <code>[Errno 101] Network is unreachable</code> errors.
          </p>
          <div style={{ background: '#FFFFFF', padding: '10px 14px', borderRadius: '8px', border: '1px solid rgba(139, 154, 110, 0.2)' }}>
            <strong>How to send via pure SMTP on Render:</strong>
            <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
              <li style={{ marginBottom: '4px' }}>
                <strong>Render Free Tier:</strong> Render blocks outbound ports 25, 465, and 587. To send via standard SMTP for free without upgrading, select an SMTP relay on <strong>Port 2525</strong> (e.g. <strong>Brevo</strong> with 300 free emails/day at <code>smtp-relay.brevo.com:2525</code>, <strong>SendGrid</strong>, or <strong>Mailjet</strong>). Port 2525 is open and reliable on Render Free Tier.
              </li>
              <li>
                <strong>Render Starter / Paid Tier ($7/mo):</strong> Render unblocks all standard SMTP ports (587 & 465). Direct Gmail SMTP (<code>smtp.gmail.com:587</code> with 16-char App Password), Outlook SMTP (<code>smtp.office365.com:587</code>), and private servers work directly.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="smtp-main-grid">
        {/* Primary Default Engine Form */}
        <div className="glass-card">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>Primary SMTP Outreach Engine & Credentials</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
            Configure your standard SMTP credentials for campaign dispatch and verification testing.
          </p>

          <form onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label">Email delivery provider</label>
              <select className="form-select" value={emailProvider} onChange={e => setEmailProvider(e.target.value)}>
                <option value="smtp">SMTP</option>
                <option value="google_apps_script">Google Apps Script (scheduled worker)</option>
              </select>
            </div>
            {emailProvider === 'google_apps_script' && <div className="form-group">
              <p>Set the worker secret on Render and in your private Apps Script project. SMTP credentials are not required. Use the Gmail account that owns the Apps Script trigger.</p>
              <button type="button" className="btn btn-secondary" onClick={checkWorker}>Check worker connection</button>
              {workerStatus && <p>{workerStatus.configured ? 'Server configured' : 'Server configuration missing'} - {workerStatus.enabled ? 'Provider enabled' : 'Save provider first'} - Last poll: {workerStatus.last_seen || 'Not connected yet'}</p>}
            </div>}
            <fieldset disabled={emailProvider !== 'smtp'} style={{ display: emailProvider === 'smtp' ? 'block' : 'none', border: 0, padding: 0, margin: 0 }}>
            {/* Quick SMTP Presets */}
            <div style={{ marginBottom: '20px', padding: '14px', background: 'rgba(139, 154, 110, 0.08)', borderRadius: '8px', border: '1px solid rgba(139, 154, 110, 0.2)' }}>
              <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px', color: '#5C6B45' }}>
                <Sparkles size={15} /> 1-Click SMTP Provider Presets
              </label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {SMTP_PRESETS.map((p, idx) => {
                  const isSelected = smtpHost === p.host && smtpPort === p.port;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => { setSmtpHost(p.host); setSmtpPort(p.port); }}
                      style={{
                        fontSize: '0.78rem',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        background: isSelected ? '#5C6B45' : '#FFFFFF',
                        color: isSelected ? '#FFFFFF' : 'var(--text-main)',
                        border: isSelected ? '1.5px solid #5C6B45' : '1px solid #D9C8A9',
                        fontWeight: isSelected ? 700 : 500,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <Server size={12} />
                      <span>{p.name}</span>
                      <span style={{ opacity: 0.8, fontSize: '0.7rem' }}>({p.port})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="smtp-host-port-grid">
              <div className="form-group">
                <label className="form-label">SMTP Host Server *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={smtpHost} 
                  onChange={e => setSmtpHost(e.target.value)} 
                  placeholder="smtp.gmail.com or smtp-relay.brevo.com" 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">SMTP Port *</label>
                <select className="form-select" value={smtpPort} onChange={e => setSmtpPort(Number(e.target.value))}>
                  <option value={587}>587 (STARTTLS — Gmail, Outlook)</option>
                  <option value={2525}>2525 (Alternative TLS — Unblocked on Render Free Tier)</option>
                  <option value={465}>465 (Direct SSL)</option>
                  <option value={25}>25 (Standard Insecure)</option>
                </select>
              </div>
            </div>

            <div className="smtp-user-pass-grid">
              <div className="form-group">
                <label className="form-label">SMTP Username / Email *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={smtpUser} 
                  onChange={e => setSmtpUser(e.target.value)} 
                  placeholder="your.email@gmail.com (or 'apikey' for SendGrid)" 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">SMTP Password / App Password *</label>
                <input 
                  type="password" 
                  className="form-input" 
                  value={smtpPass} 
                  onChange={e => setSmtpPass(e.target.value)} 
                  placeholder="16-character App Password (spaces auto-trimmed)" 
                  required 
                />
              </div>
            </div>

            </fieldset>
            <div className="smtp-user-pass-grid">
              <div className="form-group">
                <label className="form-label">Sender Display Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={fromName} 
                  onChange={e => setFromName(e.target.value)} 
                  placeholder="Alex - ColdMail Founder" 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">From Email Address</label>
                <input 
                  type="email" 
                  className="form-input" 
                  value={fromEmail} 
                  onChange={e => setFromEmail(e.target.value)} 
                  placeholder="alex@yourcompany.com" 
                  required 
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Application Base URL</label>
              <input 
                type="url" 
                className="form-input" 
                value={appUrl} 
                onChange={e => setAppUrl(e.target.value)} 
                placeholder="http://localhost:8000" 
                required 
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving} style={{ width: '100%' }}>
              {saving ? <RefreshCw size={16} className="spin" /> : <Save size={16} />} Save Engine Settings
            </button>
          </form>
        </div>

        {/* Right Column: Connection Test & Security */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Test SMTP */}
          <div className="glass-card">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '8px' }}>Test Connection</h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '16px' }}>
              {emailProvider === 'smtp' ? 'Send an instant test email to verify authentication.' : 'Use a one-recipient test campaign or run testEmail in Apps Script.'}
            </p>

            <div className="form-group">
              <label className="form-label">Recipient Test Email</label>
              <input 
                type="email" 
                className="form-input" 
                value={testEmail} 
                onChange={e => setTestEmail(e.target.value)} 
                placeholder="your.inbox@example.com" 
              />
            </div>

            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={handleTestSmtp} 
              disabled={testing || emailProvider !== 'smtp'} 
              style={{ width: '100%' }}
            >
              {testing ? <RefreshCw size={16} className="spin" /> : <Send size={16} />} 
              {testing ? 'Sending Test...' : 'Send Test Email'}
            </button>
          </div>

          {/* Change Admin Password (local authentication only) */}
          {!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY && <div className="glass-card">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '8px' }}>Change Admin Credentials</h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '16px' }}>
              Update username & password for dashboard login.
            </p>

            {passMsg && (
              <div className={`alert-toast ${passMsg.type === 'success' ? 'alert-toast-success' : 'alert-toast-error'}`} style={{ padding: '8px 12px', fontSize: '0.8rem' }}>
                {passMsg.text}
              </div>
            )}

            <form onSubmit={handleChangePassword}>
              <div className="form-group">
                <label className="form-label">Admin Username</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={newUsername} 
                  onChange={e => setNewUsername(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">New Password</label>
                <input 
                  type="password" 
                  className="form-input" 
                  value={newPassword} 
                  onChange={e => setNewPassword(e.target.value)} 
                  placeholder="Enter new strong password" 
                  required 
                />
              </div>

              <button type="submit" className="btn btn-secondary" disabled={changingPass} style={{ width: '100%' }}>
                <Key size={16} /> Update Login Credentials
              </button>
            </form>
          </div>}
        </div>
      </div>

      {/* Modal: Add Sender Inbox to Rotation Pool */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => !addingAccount && setShowAddModal(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={20} style={{ color: '#8B9A6E' }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Add Sender Inbox</h3>
              </div>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddAccount} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ gridColumn: 'span 2', background: 'rgba(139, 154, 110, 0.08)', padding: '10px', borderRadius: '6px', border: '1px solid rgba(139, 154, 110, 0.2)' }}>
                <label className="form-label" style={{ fontSize: '0.72rem', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px', color: '#5C6B45' }}>
                  <Sparkles size={13} /> 1-Click Provider Preset
                </label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {SMTP_PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => { setNewHost(p.host); setNewPort(p.port); }}
                      style={{
                        fontSize: '0.72rem',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        background: newHost === p.host && newPort === p.port ? '#5C6B45' : '#FFFFFF',
                        color: newHost === p.host && newPort === p.port ? '#FFFFFF' : 'var(--text-main)',
                        border: '1px solid #D9C8A9',
                        fontWeight: newHost === p.host && newPort === p.port ? 700 : 500
                      }}
                    >
                      {p.name.split(' ')[0]} ({p.port})
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Sender Email / Username *</label>
                <input 
                  type="email" 
                  className="form-input" 
                  placeholder="sales.rep@company.com" 
                  value={newUser} 
                  onChange={e => { setNewUser(e.target.value); if (!newFromEmail) setNewFromEmail(e.target.value); }} 
                  required 
                />
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>App Password *</label>
                <input 
                  type="password" 
                  className="form-input" 
                  placeholder="16-character password" 
                  value={newPass} 
                  onChange={e => setNewPass(e.target.value)} 
                  required 
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>SMTP Host</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={newHost} 
                  onChange={e => setNewHost(e.target.value)} 
                  required 
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>SMTP Port</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={newPort} 
                  onChange={e => setNewPort(Number(e.target.value))} 
                  required 
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>From Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Alex - Sales" 
                  value={newFromName} 
                  onChange={e => setNewFromName(e.target.value)} 
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Daily Send Limit</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={newLimit} 
                  onChange={e => setNewLimit(e.target.value)} 
                  min={10} 
                  max={500} 
                />
              </div>

              <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)} disabled={addingAccount}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={addingAccount}>
                  {addingAccount ? <Loader2 size={16} className="spin" /> : <Plus size={16} />} Add to Rotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

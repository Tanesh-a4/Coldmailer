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
  Layers 
} from 'lucide-react';

export default function SmtpSettings() {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  // Primary Default SMTP Settings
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

      if (data.SMTP_HOST) setSmtpHost(data.SMTP_HOST);
      if (data.SMTP_PORT) setSmtpPort(Number(data.SMTP_PORT));
      if (data.SMTP_USER) {
        setSmtpUser(data.SMTP_USER);
        setTestEmail(data.SMTP_USER);
      }
      if (data.SMTP_PASS) setSmtpPass(data.SMTP_PASS);
      if (data.FROM_NAME) setFromName(data.FROM_NAME);
      if (data.FROM_EMAIL) setFromEmail(data.FROM_EMAIL);
      if (data.APP_URL) setAppUrl(data.APP_URL);

      const currentAdmin = localStorage.getItem('coldmail_username') || 'admin';
      setNewUsername(currentAdmin);
    } catch (err) {
      console.error('Error fetching settings:', err);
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
        app_url: appUrl
      };

      const res = await fetch(`${API_BASE}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error('Failed to save settings.');

      setStatusMsg({ type: 'success', text: 'Primary SMTP settings updated successfully!' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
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
          <h1>SMTP & Multi-Inbox Settings</h1>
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

      <div className="smtp-main-grid">
        {/* Primary Default SMTP Form */}
        <div className="glass-card">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>Primary / Fallback SMTP Configuration</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '24px' }}>
            Default credentials used for single-account dispatch or as fallback when no pool accounts are active.
          </p>

          <form onSubmit={handleSave}>
            <div className="smtp-host-port-grid">
              <div className="form-group">
                <label className="form-label">SMTP Host Server</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={smtpHost} 
                  onChange={e => setSmtpHost(e.target.value)} 
                  placeholder="smtp.gmail.com" 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">Port</label>
                <select className="form-select" value={smtpPort} onChange={e => setSmtpPort(Number(e.target.value))}>
                  <option value={587}>587 (TLS / STARTTLS)</option>
                  <option value={465}>465 (SSL)</option>
                  <option value={25}>25 (Insecure)</option>
                </select>
              </div>
            </div>

            <div className="smtp-user-pass-grid">
              <div className="form-group">
                <label className="form-label">SMTP Username / Email</label>
                <input 
                  type="email" 
                  className="form-input" 
                  value={smtpUser} 
                  onChange={e => setSmtpUser(e.target.value)} 
                  placeholder="your.email@gmail.com" 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">SMTP App Password</label>
                <input 
                  type="password" 
                  className="form-input" 
                  value={smtpPass} 
                  onChange={e => setSmtpPass(e.target.value)} 
                  placeholder="16-character App Password" 
                  required 
                />
              </div>
            </div>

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
              {saving ? <RefreshCw size={16} className="spin" /> : <Save size={16} />} Save Primary Credentials
            </button>
          </form>
        </div>

        {/* Right Column: Connection Test & Security */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Test SMTP */}
          <div className="glass-card">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '8px' }}>Test Connection</h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '16px' }}>
              Send an instant test email to verify authentication.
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
              disabled={testing} 
              style={{ width: '100%' }}
            >
              {testing ? <RefreshCw size={16} className="spin" /> : <Send size={16} />} 
              {testing ? 'Sending Test...' : 'Send Test Email'}
            </button>
          </div>

          {/* Change Admin Password */}
          <div className="glass-card">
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
          </div>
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

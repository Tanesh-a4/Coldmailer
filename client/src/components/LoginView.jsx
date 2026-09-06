import React, { useState } from 'react';
import { 
  Mail, 
  Lock, 
  User, 
  ArrowRight, 
  ShieldCheck, 
  AlertCircle, 
  ArrowLeft,
  Sparkles,
  Repeat,
  Star,
  Zap
} from 'lucide-react';
import { SignIn } from '@clerk/clerk-react';
import './LoginView.css';

export default function LoginView({ onLoginSuccess, isClerkConfigured, onBackToLanding }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  const handleLocalSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || 'Login failed. Invalid username or password.');
      }

      localStorage.setItem('coldmail_auth_token', data.access_token);
      localStorage.setItem('coldmail_username', data.username);
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modern-auth-wrapper">
      {/* Background Ambient Glows */}
      <div className="auth-ambient-orbs">
        <div className="auth-orb auth-orb-1"></div>
        <div className="auth-orb auth-orb-2"></div>
      </div>

      {/* Left Showcase Branding Panel */}
      <div className="auth-showcase-panel">
        <div>
          <div className="auth-brand-badge" onClick={onBackToLanding}>
            <div className="auth-brand-icon">
              <Mail size={24} />
            </div>
            <div className="auth-brand-name">
              ColdMail <span style={{ color: 'var(--palette-sage-dark)' }}>AI</span>
            </div>
          </div>
        </div>

        <div className="auth-hero-content">
          <div className="auth-badge-pill">
            <Sparkles size={14} />
            <span>Autonomous Outbound Engine</span>
          </div>

          <h1 className="auth-hero-heading">
            Scale Outbound Pipeline. <br />
            <span style={{ 
              background: 'linear-gradient(135deg, #42522c 0%, #6E7D53 50%, #8B9A6E 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              Zero Spam Traps.
            </span>
          </h1>

          <p className="auth-hero-desc">
            The multi-provider cold email platform engineered with automated SPF/DKIM verification, 
            algorithmic warmup, and AI-driven sequence personalization.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature-row">
              <div className="auth-feature-icon">
                <Repeat size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}>Multi-Provider SMTP Rotation</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Balances outbound volume across Google, Microsoft, SES & SendGrid.</div>
              </div>
            </div>

            <div className="auth-feature-row">
              <div className="auth-feature-icon">
                <ShieldCheck size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}>Continuous Deliverability Pre-Flight</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>99.4% primary inbox rate with automated DNS cryptographic audits.</div>
              </div>
            </div>

            <div className="auth-feature-row">
              <div className="auth-feature-icon">
                <Zap size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}>Instant Auto-Pause on Reply</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Automatically detects responses and pauses automated follow-ups.</div>
              </div>
            </div>
          </div>

          <div className="auth-quote-card">
            <div style={{ display: 'flex', gap: '4px', color: '#f59e0b', marginBottom: '8px' }}>
              {[...Array(5)].map((_, i) => <Star key={i} size={14} fill="#f59e0b" />)}
            </div>
            <p className="auth-quote-text">
              "ColdMail AI boosted our outbound open rates from 24% to 68% and helped us book 34 qualified demos in month one."
            </p>
            <div className="auth-quote-user">
              <div className="auth-avatar">MS</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Marcus Sterling</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>VP Sales, HyperFlow</div>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-trust-footer">
          <div>✓ 12.4M+ Emails Delivered</div>
          <div>✓ 99.4% Inbox Standard</div>
          <div>✓ SOC-2 Compliant</div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="auth-form-panel">
        {onBackToLanding && (
          <button onClick={onBackToLanding} className="auth-back-btn">
            <ArrowLeft size={16} color="var(--palette-sage-dark)" /> Back to Website
          </button>
        )}

        <div className="auth-card-box">
          {isClerkConfigured ? (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <SignIn 
                appearance={{
                  variables: {
                    colorPrimary: '#6E7D53',
                    colorText: '#242921',
                    colorTextSecondary: '#5C6555',
                    colorBackground: '#ffffff',
                    colorInputBackground: '#FDFBF8',
                    colorInputText: '#242921',
                    borderRadius: '14px',
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                  },
                  elements: {
                    rootBox: {
                      width: '100%',
                      maxWidth: '440px',
                    },
                    card: {
                      border: '1px solid rgba(139, 154, 110, 0.32)',
                      borderRadius: '24px',
                      boxShadow: '0 24px 60px -10px rgba(45, 52, 38, 0.12), 0 6px 18px -4px rgba(139, 154, 110, 0.12), 0 0 0 1px rgba(255, 255, 255, 0.9) inset',
                      padding: '38px 32px',
                      background: 'rgba(255, 255, 255, 0.94)',
                      backdropFilter: 'blur(20px)',
                    },
                    headerTitle: {
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      fontWeight: '800',
                      fontSize: '1.5rem',
                      color: '#242921',
                      letterSpacing: '-0.025em',
                    },
                    headerSubtitle: {
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      color: '#5C6555',
                      fontSize: '0.9rem',
                      marginTop: '4px',
                    },
                    socialButtonsBlockButton: {
                      borderRadius: '12px',
                      border: '1px solid rgba(139, 154, 110, 0.3)',
                      background: '#ffffff',
                      padding: '12px 16px',
                      boxShadow: '0 2px 6px rgba(45, 52, 38, 0.04)',
                      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    },
                    socialButtonsBlockButtonText: {
                      fontWeight: '700',
                      fontSize: '0.92rem',
                      color: '#242921',
                    },
                    dividerLine: {
                      background: 'rgba(139, 154, 110, 0.2)',
                    },
                    dividerText: {
                      color: '#6E7D53',
                      fontSize: '0.78rem',
                      fontWeight: '800',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                    },
                    formFieldLabel: {
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      fontWeight: '700',
                      fontSize: '0.86rem',
                      color: '#242921',
                      marginBottom: '6px',
                    },
                    formFieldInput: {
                      borderRadius: '12px',
                      border: '1px solid rgba(139, 154, 110, 0.3)',
                      background: '#FDFBF8',
                      color: '#242921',
                      fontSize: '0.95rem',
                      padding: '12px 14px',
                    },
                    formButtonPrimary: {
                      background: 'linear-gradient(135deg, #8B9A6E 0%, #6E7D53 100%)',
                      borderRadius: '12px',
                      fontSize: '1rem',
                      fontWeight: '700',
                      padding: '13px',
                      boxShadow: '0 6px 20px rgba(139, 154, 110, 0.38)',
                    },
                    footerActionLink: {
                      color: '#6E7D53',
                      fontWeight: '700',
                    }
                  }
                }}
              />
            </div>
          ) : (
            <div style={{
              background: 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(20px)',
              padding: '40px 36px',
              borderRadius: '24px',
              border: '1px solid rgba(139, 154, 110, 0.3)',
              boxShadow: '0 24px 60px -10px rgba(45, 52, 38, 0.12), 0 6px 18px -4px rgba(139, 154, 110, 0.12), 0 0 0 1px rgba(255, 255, 255, 0.9) inset'
            }}>
              {/* Brand Header for Mobile / Local */}
              <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '56px',
                  height: '56px',
                  borderRadius: '18px',
                  background: 'linear-gradient(135deg, var(--palette-sage) 0%, var(--palette-sage-dark) 100%)',
                  boxShadow: '0 8px 24px rgba(139, 154, 110, 0.38)',
                  marginBottom: '16px',
                  color: '#ffffff'
                }}>
                  <Mail size={28} />
                </div>
                <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em' }}>
                  Sign in to <span style={{ color: 'var(--palette-sage-dark)' }}>ColdMail</span>
                </h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Welcome back! Please sign in to your workspace.
                </p>
              </div>

              {error && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'rgba(209, 90, 90, 0.12)',
                  border: '1px solid rgba(209, 90, 90, 0.3)',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  color: '#D15A5A',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  marginBottom: '20px'
                }}>
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleLocalSubmit} autoComplete="off">
                <div style={{ marginBottom: '18px' }}>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                    Username
                  </label>
                  <div style={{ position: 'relative' }}>
                    <User size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--palette-sage-dark)' }} />
                    <input 
                      type="text" 
                      style={{
                        width: '100%',
                        padding: '12px 14px 12px 42px',
                        borderRadius: '12px',
                        border: '1px solid rgba(139, 154, 110, 0.3)',
                        background: '#FDFBF8',
                        color: 'var(--text-main)',
                        fontSize: '0.95rem',
                        outline: 'none',
                        transition: 'all 0.2s ease',
                        boxSizing: 'border-box'
                      }}
                      value={username}
                      onChange={e => setUsername(e.target.value)}
                      placeholder="Enter username"
                      autoComplete="off"
                      required
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '26px' }}>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                    Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--palette-sage-dark)' }} />
                    <input 
                      type="password" 
                      style={{
                        width: '100%',
                        padding: '12px 14px 12px 42px',
                        borderRadius: '12px',
                        border: '1px solid rgba(139, 154, 110, 0.3)',
                        background: '#FDFBF8',
                        color: 'var(--text-main)',
                        fontSize: '0.95rem',
                        outline: 'none',
                        transition: 'all 0.2s ease',
                        boxSizing: 'border-box'
                      }}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loading}
                  style={{ 
                    width: '100%', 
                    padding: '13px', 
                    fontSize: '1rem', 
                    fontWeight: 700, 
                    color: '#ffffff',
                    background: 'linear-gradient(135deg, var(--palette-sage) 0%, var(--palette-sage-dark) 100%)',
                    border: 'none',
                    borderRadius: '12px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 6px 20px rgba(139, 154, 110, 0.38)',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {loading ? 'Authenticating...' : (
                    <>
                      Sign In to Workspace <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          <div className="auth-shield-badge">
            <ShieldCheck size={16} color="#4E8B65" />
            <span>256-bit Encrypted Enterprise Authentication Shield</span>
          </div>
        </div>
      </div>
    </div>
  );
}

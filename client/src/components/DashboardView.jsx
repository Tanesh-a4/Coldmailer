import React, { useEffect, useState } from 'react';
import { 
  Users, Send, Clock, AlertCircle, Eye, UserX, Play, Plus, 
  ShieldCheck, ShieldAlert, Sparkles, ArrowUpRight, TrendingUp,
  Activity, Layers, ArrowRight, CheckCircle2, ChevronRight, BarChart3
} from 'lucide-react';

export default function DashboardView({ setActiveTab }) {
  const [stats, setStats] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [safety, setSafety] = useState(null);
  const [loading, setLoading] = useState(true);

  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [resAnalytics, resCampaigns, resSafety] = await Promise.all([
        fetch(`${API_BASE}/api/analytics`),
        fetch(`${API_BASE}/api/campaigns`),
        fetch(`${API_BASE}/api/account-safety`)
      ]);
      const dataAnalytics = await resAnalytics.json();
      const dataCampaigns = await resCampaigns.json();
      const dataSafety = await resSafety.json();
      
      setStats(dataAnalytics);
      setCampaigns(Array.isArray(dataCampaigns) ? dataCampaigns : []);
      setSafety(dataSafety);
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', color: '#8B9A6E', gap: '10px', fontSize: '1rem', fontWeight: 600 }}>
        <Sparkles size={20} className="spin" />
        <span>Loading your outreach workspace...</span>
      </div>
    );
  }

  const quotaPct = safety ? Math.min(100, Math.round((safety.sent_24h / safety.max_safe_daily) * 100)) : 0;
  const totalSent = stats?.total_sent || 0;
  const totalOpened = stats?.total_opened || 0;
  const openRate = stats?.open_rate || (totalSent > 0 ? ((totalOpened / totalSent) * 100).toFixed(1) : 0);

  return (
    <div style={{ paddingBottom: '40px' }}>
      {/* Top Header */}
      <div className="top-header" style={{ marginBottom: '28px' }}>
        <div className="page-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <span style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '6px', 
              background: 'rgba(139, 154, 110, 0.14)', 
              border: '1px solid rgba(139, 154, 110, 0.35)',
              borderRadius: '9999px',
              padding: '4px 12px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#6E7D53',
              letterSpacing: '0.04em'
            }}>
              <Sparkles size={13} /> Outreach Intelligence Active
            </span>
          </div>
          <h1>Outreach Performance</h1>
          <p>Real-time campaign analytics, deliverability health, and Google safety protection</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button 
            onClick={() => setActiveTab('contacts')} 
            className="btn btn-secondary"
            style={{ padding: '9px 18px' }}
          >
            <Users size={16} /> Import Contacts
          </button>
          <button 
            onClick={() => setActiveTab('new-campaign')} 
            className="btn btn-primary"
            style={{ padding: '9px 20px' }}
          >
            <Plus size={16} /> Create Campaign
          </button>
        </div>
      </div>

      {/* Google Account Anti-Ban Safety Guard Card */}
      {safety && (
        <div className="glass-card" style={{ 
          marginBottom: '28px', 
          background: '#FFFFFF',
          border: '1.5px solid rgba(139, 154, 110, 0.28)',
          boxShadow: 'var(--shadow-card)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <div style={{ 
                width: '46px',
                height: '46px',
                borderRadius: '14px',
                background: 'rgba(139, 154, 110, 0.15)',
                border: '1px solid rgba(139, 154, 110, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#6E7D53',
                boxShadow: '0 2px 8px rgba(139, 154, 110, 0.15)'
              }}>
                <ShieldCheck size={24} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>Google Account Safety Shield</h3>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(139, 154, 110, 0.12)', color: '#6E7D53', padding: '2px 8px', borderRadius: '4px', border: '1px solid rgba(139, 154, 110, 0.25)', fontWeight: 600 }}>
                    {safety.account_type || 'Standard SMTP'}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Daily Sending Cap: <b style={{ color: 'var(--text-main)' }}>{safety.max_safe_daily} emails/24h</b> • Adaptive velocity throttle active
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className={`badge ${safety.badge_color === 'green' ? 'badge-green' : safety.badge_color === 'amber' ? 'badge-amber' : 'badge-rose'}`} style={{ fontSize: '0.75rem', padding: '6px 14px' }}>
                ● {safety.status}
              </span>
            </div>
          </div>

          {/* Clean Progress Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '8px', flexWrap: 'wrap', gap: '4px' }}>
              <span>
                24h Quota Usage: <b style={{ color: 'var(--text-main)' }}>{safety.sent_24h} of {safety.max_safe_daily}</b> sent 
                <span style={{ color: '#8B9A6E', marginLeft: '6px', fontWeight: 600 }}>({safety.remaining_safe} remaining safe allocation)</span>
              </span>
              <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{quotaPct}% Used</span>
            </div>
            <div style={{ height: '8px', background: '#EAE2D6', borderRadius: '9999px', overflow: 'hidden', padding: '1px' }}>
              <div style={{ 
                width: `${quotaPct}%`, 
                height: '100%', 
                background: quotaPct > 85 ? '#D15A5A' : quotaPct > 65 ? '#D98C3F' : 'linear-gradient(90deg, #A4B387 0%, #8B9A6E 100%)',
                borderRadius: '9999px',
                transition: 'width 0.4s cubic-bezier(0.16, 1, 0.3, 1)' 
              }} />
            </div>
          </div>

          <div style={{ fontSize: '0.76rem', color: 'var(--text-dim)', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity size={14} style={{ color: '#8B9A6E' }} />
            <span>{safety.message}</span>
          </div>
        </div>
      )}

      {/* 5-Column Modern Clean Stat Cards */}
      <div className="stats-grid">
        {/* Card 1: Total Contacts */}
        <div className="stat-card">
          <div className="stat-icon">
            <Users size={22} />
          </div>
          <div>
            <div className="stat-val">{stats?.total_contacts || 0}</div>
            <div className="stat-lbl">Audience Pool</div>
          </div>
        </div>

        {/* Card 2: Emails Sent */}
        <div className="stat-card emerald">
          <div className="stat-icon">
            <Send size={22} />
          </div>
          <div>
            <div className="stat-val">{totalSent}</div>
            <div className="stat-lbl">Dispatched</div>
          </div>
        </div>

        {/* Card 3: Open Rate */}
        <div className="stat-card indigo">
          <div className="stat-icon">
            <Eye size={22} />
          </div>
          <div>
            <div className="stat-val">{openRate}%</div>
            <div className="stat-lbl">Open Rate ({totalOpened})</div>
          </div>
        </div>

        {/* Card 4: Pending Queue */}
        <div className="stat-card amber">
          <div className="stat-icon">
            <Clock size={22} />
          </div>
          <div>
            <div className="stat-val">{stats?.total_pending || 0}</div>
            <div className="stat-lbl">Pending Queue</div>
          </div>
        </div>

        {/* Card 5: Unsubscribed */}
        <div className="stat-card rose">
          <div className="stat-icon">
            <UserX size={22} />
          </div>
          <div>
            <div className="stat-val">{stats?.total_unsubscribes || 0}</div>
            <div className="stat-lbl">Unsubscribed</div>
          </div>
        </div>
      </div>

      {/* Active & Recent Campaigns Section */}
      <div className="glass-card" style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>Active & Recent Campaigns</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Real-time sequence delivery metrics and recipient engagement rates
            </p>
          </div>
          <button 
            onClick={() => setActiveTab('campaigns')} 
            className="btn btn-secondary"
            style={{ padding: '6px 14px', fontSize: '0.78rem' }}
          >
            All Sequences <ArrowRight size={14} />
          </button>
        </div>

        {campaigns.length === 0 ? (
          <div style={{ 
            textAlign: 'center', 
            padding: '48px 20px', 
            background: '#FDFBF8', 
            borderRadius: 'var(--radius-lg)', 
            border: '1.5px dashed rgba(139, 154, 110, 0.3)' 
          }}>
            <div style={{ 
              width: '48px', 
              height: '48px', 
              borderRadius: '16px', 
              background: 'rgba(139, 154, 110, 0.15)', 
              color: '#6E7D53', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              margin: '0 auto 12px auto' 
            }}>
              <Layers size={24} />
            </div>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '4px' }}>No Campaigns Active Yet</h4>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', maxWidth: '400px', margin: '0 auto 16px auto' }}>
              Create your first sequence with AI copy generation, Spintax variations, and multi-step automated drips.
            </p>
            <button 
              onClick={() => setActiveTab('new-campaign')} 
              className="btn btn-primary"
              style={{ padding: '8px 18px', fontSize: '0.85rem' }}
            >
              <Plus size={15} /> Create First Campaign
            </button>
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Campaign Name</th>
                  <th>Status</th>
                  <th>Sent / Total</th>
                  <th>Engagement</th>
                  <th>Created At</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => {
                  const sent = c.sent_count || 0;
                  const total = c.total_contacts || 0;
                  const opens = c.open_count || 0;
                  const rate = sent > 0 ? ((opens / sent) * 100).toFixed(1) : '0.0';

                  let badgeClass = 'badge-blue';
                  if (c.status === 'sending') badgeClass = 'badge-green';
                  if (c.status === 'paused') badgeClass = 'badge-amber';
                  if (c.status === 'completed') badgeClass = 'badge-blue';

                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: c.status === 'sending' ? '#4E8B65' : '#8B9A6E' }} />
                          {c.name}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${badgeClass}`}>{c.status}</span>
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{sent}</span> / {total}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ color: '#6E7D53', fontWeight: 700 }}>{rate}%</span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>({opens} opens)</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>
                        {c.created_at ? new Date(c.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          onClick={() => setActiveTab('campaigns')} 
                          className="btn btn-secondary" 
                          style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Launch & Deliverability Shortcuts Footer Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        <div 
          onClick={() => setActiveTab('new-campaign')}
          className="glass-card" 
          style={{ padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'all 0.2s ease' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(139, 154, 110, 0.16)', color: '#6E7D53', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Plus size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.92rem' }}>Launch Drip Sequence</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Spintax & AI copy personalization</div>
            </div>
          </div>
          <ChevronRight size={18} style={{ color: '#8B9A6E' }} />
        </div>

        <div 
          onClick={() => setActiveTab('queue')}
          className="glass-card" 
          style={{ padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'all 0.2s ease' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(217, 140, 63, 0.15)', color: '#B26A20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.92rem' }}>Inspect Email Outbox</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{stats?.total_pending || 0} scheduled dispatches</div>
            </div>
          </div>
          <ChevronRight size={18} style={{ color: '#8B9A6E' }} />
        </div>

        <div 
          onClick={() => setActiveTab('deliverability')}
          className="glass-card" 
          style={{ padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', transition: 'all 0.2s ease' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(78, 139, 101, 0.15)', color: '#3A7350', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.92rem' }}>Deliverability & SPF Audit</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Verify domain health & DNS records</div>
            </div>
          </div>
          <ChevronRight size={18} style={{ color: '#8B9A6E' }} />
        </div>
      </div>
    </div>
  );
}

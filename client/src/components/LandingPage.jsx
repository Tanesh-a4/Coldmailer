import React, { useState } from 'react';
import {
  Mail,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Sparkles,
  Zap,
  BarChart3,
  Users,
  Repeat,
  Layers,
  ChevronDown,
  ChevronUp,
  Star,
  Play,
  Check,
  Flame,
  TrendingUp,
  Clock,
  DollarSign,
  Award,
  FileSpreadsheet,
  Cpu,
  Lock,
  RefreshCw,
  Menu,
  X
} from 'lucide-react';
import './LandingPage.css';

export default function LandingPage({ onSignIn, onGetStarted, isAuthenticated }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Deliverability Simulator State
  const [simulatorMode, setSimulatorMode] = useState('coldmail'); // 'legacy' or 'coldmail'

  // AI Playground State
  const [selectedIndustry, setSelectedIndustry] = useState('saas');
  const [isGenerating, setIsGenerating] = useState(false);

  // ROI Calculator State
  const [monthlyLeads, setMonthlyLeads] = useState(3000);
  const [dealSize, setDealSize] = useState(2500);

  // Pricing Toggle (Monthly vs Annual)
  const [billingCycle, setBillingCycle] = useState('annual'); // 'monthly' or 'annual'

  // FAQ Accordion State
  const [openFaq, setOpenFaq] = useState(0);

  // AI Cold Email templates for playground
  const emailTemplates = {
    saas: {
      industry: 'B2B SaaS Founders',
      subject: 'Quick question about {{company}}\'s user onboarding drop-off',
      body: `Hey {{firstName}},

Saw that {{company}} recently launched your new product tier on Product Hunt — huge congratulations! 🚀

Most SaaS teams scaling past $50k MRR tell us their biggest bottleneck is trial users dropping off during day 3 before activating core features.

We built an automated workflow that helped companies like Linear and Loom boost trial-to-paid conversions by +34% without spamming their inboxes.

Would you be opposed to checking out a 3-minute video on how this works for {{company}}?

Best,
Alex Vance
Growth Lead, ColdMail AI`
    },
    agency: {
      industry: 'Digital & Growth Agencies',
      subject: 'Acquisition capacity for {{company}} in Q3?',
      body: `Hi {{firstName}},

Came across your case study on the recent campaign for fintech brands — exceptional creative work.

I know most agency executives at {{company}} prefer to spend their time delivering client results rather than spending 20 hours a week chasing qualified discovery calls.

We run a dedicated multi-inbox cold infrastructure that consistently books 18–35 qualified brand meetings each month on 100% pay-on-performance.

Are you open to taking on 2–3 new high-ticket retainers next month?

Cheers,
Jordan Cole
Outreach Partner`
    },
    sales: {
      industry: 'Enterprise B2B Sales Teams',
      subject: 'Idea for {{company}}\'s outbound pipeline targets',
      body: `Hello {{firstName}},

Notice {{company}} is actively expanding your enterprise SDR team this quarter.

When enterprise teams scale outbound, deliverability usually tanks below 70% because Google & Microsoft flag standard mailers, burning primary domains.

With ColdMail AI, our smart multi-provider rotation routes each pitch across warmed IP clusters, guaranteeing 99.4% primary inbox placement and 4.8x higher reply rates.

Open to a brief 7-minute intro this Thursday to see the deliverability audit for {{company}}?

Regards,
Elena Rostova
Enterprise Outbound Director`
    },
    recruiting: {
      industry: 'Tech Recruitment & Talent',
      subject: 'Senior Staff Engineers for {{company}}\'s infra team',
      body: `Hi {{firstName}},

I saw that {{company}} has been hunting for Staff Distributed Systems Engineers for the past 6 weeks.

Passive tier-1 engineering talent ignores generic LinkedIn InMails (sub 6% response rate), but our personalized sequence strategy consistently hits 38% response rates from senior developers.

I have 2 pre-vetted engineers in my network who specialize in high-throughput architecture and are open to conversations this week.

Should I send over their sanitized portfolios?

Best,
Marcus Reed
Technical Talent Lead`
    }
  };

  const currentTemplate = emailTemplates[selectedIndustry];

  const handleGenerateClick = (industryKey) => {
    setSelectedIndustry(industryKey);
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
    }, 450);
  };

  // Calculations for ROI Calculator
  const openRate = 0.68; // 68%
  const replyRate = 0.092; // 9.2%
  const meetingRate = 0.28; // 28% of replies book meetings
  const closeRate = 0.20; // 20% close rate

  const estimatedOpens = Math.round(monthlyLeads * openRate);
  const estimatedReplies = Math.round(monthlyLeads * replyRate);
  const estimatedMeetings = Math.max(1, Math.round(estimatedReplies * meetingRate));
  const estimatedDeals = Math.max(1, Math.round(estimatedMeetings * closeRate));
  const addedPipeline = estimatedMeetings * dealSize;
  const addedRevenue = estimatedDeals * dealSize;

  const faqs = [
    {
      q: 'How does ColdMail AI ensure 99.4% primary inbox deliverability?',
      a: 'We eliminate domain reputation burnout by automatically rotating outgoing messages across multiple verified SMTP providers (Google Workspace, Microsoft 365, Amazon SES, and SendGrid). We also verify SPF, DKIM, DMARC, and MX records before sending any batch, and warm up email inboxes with human-like algorithmic cadences.'
    },
    {
      q: 'Can I import my existing lead lists via CSV?',
      a: 'Yes! Our built-in CSV engine automatically parses headers, removes duplicates, validates email syntax, flags potential honeypots, and lets you map any custom field (e.g. firstName, company, custom icebreaker, painPoint) into personalized template variables.'
    },
    {
      q: 'What happens when a prospect replies to an email in a sequence?',
      a: 'ColdMail AI automatically detects incoming replies and instantly pauses subsequent follow-up steps for that specific contact. This ensures prospects never receive an awkward automated follow-up after they have already responded.'
    },
    {
      q: 'Do I need dedicated technical skills to set up custom SMTP servers?',
      a: 'Not at all. Our SMTP & Deliverability Manager provides 1-click presets for Gmail / Google Workspace App Passwords, Microsoft Office 365, Amazon SES, SendGrid, and custom SMTP servers. Plus, our built-in Deliverability Audit tests your connection in real time.'
    },
    {
      q: 'Can I connect multiple sender accounts to a single campaign?',
      a: 'Absolutely. With smart sender rotation, you can attach 5, 10, or 50 sender inboxes to one unified campaign. ColdMail AI balances the sending queue evenly across all accounts while respecting daily safety limits.'
    },
    {
      q: 'Is there a free trial or starter plan available?',
      a: 'Yes, you can get started for free immediately to connect your accounts, audit your domain deliverability, and run your first 250 outbound personalized messages with zero credit card required.'
    }
  ];

  return (
    <div className="landing-page">
      {/* Background Glowing Mesh & Particles */}
      <div className="landing-glow-bg">
        <div className="glow-orb glow-orb-1"></div>
        <div className="glow-orb glow-orb-2"></div>
        <div className="glow-orb glow-orb-3"></div>
        <div className="grid-mesh-overlay"></div>
      </div>

      {/* Navigation Header */}
      <header className="landing-nav">
        <div className="landing-nav-container">
          <div className="nav-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="nav-logo-box">
              <Mail size={22} />
            </div>
            <div className="nav-brand-title">
              ColdMail <span style={{ color: 'var(--palette-sage-dark)' }}>AI</span>
            </div>
          </div>

          <ul className="nav-links">
            <li><a href="#features" className="nav-link">Features</a></li>
            <li><a href="#deliverability" className="nav-link">Deliverability Simulator</a></li>
            <li><a href="#playground" className="nav-link">AI Playground</a></li>
            <li><a href="#calculator" className="nav-link">ROI Calculator</a></li>
            <li><a href="#pricing" className="nav-link">Pricing</a></li>
            <li><a href="#faq" className="nav-link">FAQ</a></li>
          </ul>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="nav-actions desktop-only-actions">
              {isAuthenticated ? (
                <button onClick={onSignIn} className="btn-nav-cta">
                  Go to Dashboard <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  <button onClick={onSignIn} className="btn-nav-login">
                    Sign In
                  </button>
                  <button onClick={onGetStarted} className="btn-nav-cta">
                    Get Started Free <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>

            <button 
              type="button" 
              className="landing-mobile-menu-btn" 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="landing-mobile-drawer">
            <ul className="landing-mobile-drawer-links">
              <li><a href="#features" className="landing-mobile-drawer-link" onClick={() => setMobileMenuOpen(false)}>Features</a></li>
              <li><a href="#deliverability" className="landing-mobile-drawer-link" onClick={() => setMobileMenuOpen(false)}>Deliverability Simulator</a></li>
              <li><a href="#playground" className="landing-mobile-drawer-link" onClick={() => setMobileMenuOpen(false)}>AI Playground</a></li>
              <li><a href="#calculator" className="landing-mobile-drawer-link" onClick={() => setMobileMenuOpen(false)}>ROI Calculator</a></li>
              <li><a href="#pricing" className="landing-mobile-drawer-link" onClick={() => setMobileMenuOpen(false)}>Pricing</a></li>
              <li><a href="#faq" className="landing-mobile-drawer-link" onClick={() => setMobileMenuOpen(false)}>FAQ</a></li>
            </ul>
            <div className="landing-mobile-drawer-actions">
              {isAuthenticated ? (
                <button onClick={() => { setMobileMenuOpen(false); onSignIn(); }} className="btn-nav-cta" style={{ width: '100%', justifyContent: 'center' }}>
                  Go to Dashboard <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  <button onClick={() => { setMobileMenuOpen(false); onSignIn(); }} className="btn-nav-login" style={{ width: '100%', justifyContent: 'center' }}>
                    Sign In
                  </button>
                  <button onClick={() => { setMobileMenuOpen(false); onGetStarted(); }} className="btn-nav-cta" style={{ width: '100%', justifyContent: 'center' }}>
                    Get Started Free <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-badge-container">
          <div className="hero-pill">
            <span className="section-badge-dot"></span>
            <span>Next-Gen Autonomous Cold Email Engine</span>
            <span style={{ color: 'var(--palette-sage-dark)', fontWeight: 800 }}>• 99.4% Inbox Rate</span>
          </div>
        </div>

        <h1 className="hero-headline">
          Land in the Primary Inbox, <br />
          <span className="hero-gradient-text">Every Single Time.</span>
        </h1>

        <p className="hero-description">
          Supercharge your outbound B2B revenue with AI-powered personalized cold email sequences, 
          multi-provider SMTP smart rotation, automated SPF/DKIM audits, and zero spam-folder burnout.
        </p>

        <div className="hero-cta-group">
          <button onClick={onGetStarted} className="btn-hero-primary">
            <Sparkles size={20} />
            Start Free Campaign
            <ArrowRight size={18} />
          </button>
          <a href="#deliverability" className="btn-hero-secondary">
            <Play size={18} color="#6E7D53" />
            See Live Simulator
          </a>
        </div>

        {/* Live Trust Metrics Bar */}
        <div className="hero-trust-bar">
          <div className="trust-item">
            <div className="trust-item-value">12.4M+</div>
            <div>Emails Delivered Safely</div>
          </div>
          <div className="trust-item">
            <div className="trust-item-value">99.4%</div>
            <div>Primary Inbox Placement</div>
          </div>
          <div className="trust-item">
            <div className="trust-item-value">4.8x</div>
            <div>Average Reply Rate Lift</div>
          </div>
          <div className="trust-item">
            <div className="trust-item-value">0</div>
            <div>Domain Blacklists Triggered</div>
          </div>
        </div>

        {/* Hero Visual Mockup with Floating Interactive Cards */}
        <div className="hero-graphic-wrapper">
          {/* Floating Pill Widget 1: Warmup */}
          <div className="floating-card floating-card-left">
            <div className="float-icon-box" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
              <Flame size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-main)' }}>Warmup Health: 98/100</div>
              <div style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 600 }}>🟢 4 Active SMTP Clusters Optimal</div>
            </div>
          </div>

          {/* Floating Pill Widget 2: Positive Reply */}
          <div className="floating-card floating-card-right">
            <div className="float-icon-box" style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1' }}>
              <Zap size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-main)' }}>Positive Reply Detected</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Auto-paused sequence for Sarah @ Figma</div>
            </div>
          </div>

          {/* Central Mockup Canvas */}
          <div className="hero-app-mockup">
            <div className="mockup-header-bar">
              <div className="mockup-window-controls">
                <span className="control-dot dot-red"></span>
                <span className="control-dot dot-yellow"></span>
                <span className="control-dot dot-green"></span>
              </div>
              <div className="mockup-url-pill">
                <Lock size={12} color="#10b981" /> https://app.coldmail.ai/campaigns/outbound-q3
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981' }}>● LIVE QUEUE ACTIVE</span>
              </div>
            </div>

            <div className="mockup-content">
              {/* Mini Sidebar Preview */}
              <div style={{
                background: '#ffffff',
                border: '1px solid rgba(139, 154, 110, 0.2)',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid #eee' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'var(--palette-sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                    <Mail size={16} />
                  </div>
                  <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>Q3 Outbound</span>
                </div>
                
                <div style={{ padding: '8px', background: 'rgba(139, 154, 110, 0.12)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Sent Today</span>
                  <span style={{ fontWeight: 800, color: 'var(--palette-sage-dark)' }}>1,480 / 2,000</span>
                </div>

                <div style={{ padding: '8px', background: '#fafaf9', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Open Rate</span>
                  <span style={{ fontWeight: 700, color: '#10b981' }}>71.4%</span>
                </div>

                <div style={{ padding: '8px', background: '#fafaf9', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Reply Rate</span>
                  <span style={{ fontWeight: 700, color: 'var(--palette-sage-dark)' }}>11.8%</span>
                </div>

                <div style={{ marginTop: 'auto', padding: '10px', background: 'rgba(78, 139, 101, 0.12)', borderRadius: '8px', fontSize: '0.76rem', color: '#4E8B65', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={16} /> SPF & DKIM Protected
                </div>
              </div>

              {/* Main Mockup Dashboard Canvas */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Stats cards row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                  <div style={{ background: '#ffffff', border: '1px solid rgba(139, 154, 110, 0.2)', padding: '14px', borderRadius: '10px' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Active Inboxes</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px' }}>8 Senders</div>
                    <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 600 }}>Rotating automatically</div>
                  </div>
                  <div style={{ background: '#ffffff', border: '1px solid rgba(139, 154, 110, 0.2)', padding: '14px', borderRadius: '10px' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Delivery Rate</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#10b981', marginTop: '4px' }}>99.6%</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>0.4% hard bounce</div>
                  </div>
                  <div style={{ background: '#ffffff', border: '1px solid rgba(139, 154, 110, 0.2)', padding: '14px', borderRadius: '10px' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Qualified Leads</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--palette-sage-dark)', marginTop: '4px' }}>142 Replies</div>
                    <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 600 }}>+28 booked calls</div>
                  </div>
                </div>

                {/* Live Sequence Activity Stream */}
                <div style={{ background: '#ffffff', border: '1px solid rgba(139, 154, 110, 0.2)', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>Live Sequence Execution Pipeline</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--palette-sage-dark)', fontWeight: 700, background: 'rgba(139, 154, 110, 0.15)', padding: '3px 8px', borderRadius: '6px' }}>
                      ⚡ Smart Delay Cadence
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#FDFBF8', borderRadius: '8px', fontSize: '0.82rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }}></span>
                        <span style={{ fontWeight: 600 }}>David Ross (CTO @ Stripe)</span>
                      </div>
                      <span style={{ color: 'var(--text-muted)' }}>Step 1: Personalized Pitch • Sent via SES #2</span>
                      <span style={{ color: '#10b981', fontWeight: 700 }}>Delivered</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#FDFBF8', borderRadius: '8px', fontSize: '0.82rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#3b82f6' }}></span>
                        <span style={{ fontWeight: 600 }}>Samantha Wu (VP Growth @ Notion)</span>
                      </div>
                      <span style={{ color: 'var(--text-muted)' }}>Step 2: Smart Follow-Up (+3 days)</span>
                      <span style={{ color: '#3b82f6', fontWeight: 700 }}>Queued (14:30 EST)</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px', fontSize: '0.82rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CheckCircle2 size={16} color="#10b981" />
                        <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>Marcus Kane (Head of RevOps)</span>
                      </div>
                      <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>"Send over a calendar link for Friday"</span>
                      <span style={{ color: '#10b981', fontWeight: 800 }}>Sequence Won 🎉</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          INTERACTIVE DELIVERABILITY SIMULATOR SECTION
          ========================================================================== */}
      <section id="deliverability" className="landing-section">
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <ShieldCheck size={16} />
              <span>Deliverability Engine</span>
            </div>
            <h2 className="section-title">
              Why 60% of Cold Emails Land in Spam — And How We Fix It.
            </h2>
            <p className="section-subtitle">
              Compare standard cold mailers against the ColdMail AI deliverability architecture. 
              Toggle the mode below to see how algorithms evaluate your outbound domain.
            </p>
          </div>

          <div className="simulator-card">
            <div className="simulator-toggle-wrapper">
              <div className="simulator-pill-switch">
                <button
                  onClick={() => setSimulatorMode('legacy')}
                  className={`sim-toggle-btn ${simulatorMode === 'legacy' ? 'active' : ''}`}
                >
                  Legacy Mailers (Single SMTP)
                </button>
                <button
                  onClick={() => setSimulatorMode('coldmail')}
                  className={`sim-toggle-btn ${simulatorMode === 'coldmail' ? 'active' : ''}`}
                >
                  ✨ ColdMail AI Protocol (Recommended)
                </button>
              </div>
            </div>

            <div className="sim-grid">
              {/* Circular Gauge Graphic */}
              <div className="gauge-container">
                <div className="gauge-svg-box">
                  <svg className="gauge-svg" viewBox="0 0 100 100">
                    <circle
                      className="gauge-bg-circle"
                      cx="50"
                      cy="50"
                      r="40"
                    />
                    <circle
                      className="gauge-progress-circle"
                      cx="50"
                      cy="50"
                      r="40"
                      stroke={simulatorMode === 'coldmail' ? '#8B9A6E' : '#e11d48'}
                      strokeDasharray="251.2"
                      strokeDashoffset={simulatorMode === 'coldmail' ? '1.5' : '95.4'}
                    />
                  </svg>
                  <div className="gauge-center-text">
                    <span 
                      className="gauge-number"
                      style={{ color: simulatorMode === 'coldmail' ? '#6E7D53' : '#e11d48' }}
                    >
                      {simulatorMode === 'coldmail' ? '99.4%' : '62.0%'}
                    </span>
                    <span className="gauge-label">
                      {simulatorMode === 'coldmail' ? 'Inbox Placement' : 'Spam Trap Risk'}
                    </span>
                  </div>
                </div>

                <div style={{ marginTop: '20px', fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                  {simulatorMode === 'coldmail' ? (
                    <span style={{ color: '#4E8B65', fontWeight: 700 }}>
                      ✓ Whitelisted across Google Workspace, Office 365, & Apple Mail
                    </span>
                  ) : (
                    <span style={{ color: '#e11d48', fontWeight: 700 }}>
                      ⚠️ High probability of landing in junk or promotions tab
                    </span>
                  )}
                </div>
              </div>

              {/* Breakdown Checklist */}
              <div className="sim-check-list">
                {simulatorMode === 'coldmail' ? (
                  <>
                    <div className="sim-check-item">
                      <CheckCircle2 size={20} color="#4E8B65" className="sim-check-icon" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Multi-Provider SMTP Rotation</div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                          Automatically alternates batches between Google, Microsoft, SES, & SendGrid. No single IP or domain is overwhelmed.
                        </div>
                      </div>
                    </div>

                    <div className="sim-check-item">
                      <CheckCircle2 size={20} color="#4E8B65" className="sim-check-icon" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Automated SPF, DKIM & DMARC Verification</div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                          Real-time DNS audit confirms 100% cryptographic authentication before dispatching any campaign.
                        </div>
                      </div>
                    </div>

                    <div className="sim-check-item">
                      <CheckCircle2 size={20} color="#4E8B65" className="sim-check-icon" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Algorithmic Human Warmup & Interval Delays</div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                          Simulates organic human sending patterns with randomized jitter (45–180s) to bypass spam-filter tripwires.
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="sim-check-item" style={{ borderColor: 'rgba(225, 29, 72, 0.25)' }}>
                      <XCircle size={20} color="#e11d48" className="sim-check-icon" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#e11d48' }}>Single Fixed Sending IP</div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                          Blasting hundreds of messages from one mailbox triggers Gmail & Outlook rate-limit filters in minutes.
                        </div>
                      </div>
                    </div>

                    <div className="sim-check-item" style={{ borderColor: 'rgba(225, 29, 72, 0.25)' }}>
                      <XCircle size={20} color="#e11d48" className="sim-check-icon" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#e11d48' }}>Missing or Misconfigured DNS Records</div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                          Without automated SPF/DKIM verification, unauthenticated emails get silently dropped or flagged as phishing.
                        </div>
                      </div>
                    </div>

                    <div className="sim-check-item" style={{ borderColor: 'rgba(225, 29, 72, 0.25)' }}>
                      <XCircle size={20} color="#e11d48" className="sim-check-icon" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#e11d48' }}>Identical Template Fingerprints</div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                          Sending identical copy without dynamic spintax personalization allows spam AI filters to blackball the content.
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          INTERACTIVE AI COLD EMAIL PLAYGROUND
          ========================================================================== */}
      <section id="playground" className="landing-section" style={{ background: '#FAF6EE' }}>
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <Sparkles size={16} />
              <span>Interactive Playground</span>
            </div>
            <h2 className="section-title">
              Generate Hyper-Personalized Pitches in Seconds.
            </h2>
            <p className="section-subtitle">
              Choose an industry below to see how our AI writes tailored, non-spammy cold emails 
              with dynamic custom variables that prospects genuinely reply to.
            </p>
          </div>

          <div className="playground-card">
            <div className="playground-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Cpu size={18} color="var(--palette-sage-dark)" />
                <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>AI Neural Pitch Generator</span>
              </div>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono', background: '#ffffff', padding: '4px 10px', borderRadius: '6px', border: '1px solid #ddd' }}>
                GPT-4o & Claude 3.5 Outbound Prompt Matrix
              </span>
            </div>

            <div className="playground-body">
              {/* Industry Selectors */}
              <div className="industry-selector-grid">
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Select Target Persona
                </div>

                <div
                  onClick={() => handleGenerateClick('saas')}
                  className={`industry-pill ${selectedIndustry === 'saas' ? 'selected' : ''}`}
                >
                  <BarChart3 size={18} />
                  <div>
                    <div>B2B SaaS Founders</div>
                    <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>Trial-to-paid conversion pitch</div>
                  </div>
                </div>

                <div
                  onClick={() => handleGenerateClick('agency')}
                  className={`industry-pill ${selectedIndustry === 'agency' ? 'selected' : ''}`}
                >
                  <Users size={18} />
                  <div>
                    <div>Digital Agencies</div>
                    <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>High-ticket retainer offer</div>
                  </div>
                </div>

                <div
                  onClick={() => handleGenerateClick('sales')}
                  className={`industry-pill ${selectedIndustry === 'sales' ? 'selected' : ''}`}
                >
                  <TrendingUp size={18} />
                  <div>
                    <div>Enterprise VP Sales</div>
                    <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>Outbound deliverability infrastructure</div>
                  </div>
                </div>

                <div
                  onClick={() => handleGenerateClick('recruiting')}
                  className={`industry-pill ${selectedIndustry === 'recruiting' ? 'selected' : ''}`}
                >
                  <Award size={18} />
                  <div>
                    <div>Tech Recruitment</div>
                    <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>Senior Staff engineering talent</div>
                  </div>
                </div>
              </div>

              {/* Email Live Preview */}
              <div className="email-preview-box">
                {isGenerating ? (
                  <div style={{ height: '240px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                    <RefreshCw size={28} className="animate-spin" color="var(--palette-sage)" />
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Synthesizing personalized pitch...</span>
                  </div>
                ) : (
                  <>
                    <div style={{ paddingBottom: '14px', borderBottom: '1px solid rgba(139, 154, 110, 0.2)', marginBottom: '16px' }}>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Subject Line:</div>
                      <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-main)' }}>
                        {currentTemplate.subject.split(/({{.*?}})/g).map((part, i) => 
                          part.startsWith('{{') ? <span key={i} className="var-tag">{part}</span> : part
                        )}
                      </div>
                    </div>

                    <div style={{ whiteSpace: 'pre-line', fontSize: '0.95rem', lineHeight: '1.7', color: 'var(--text-main)' }}>
                      {currentTemplate.body.split(/({{.*?}})/g).map((part, i) => 
                        part.startsWith('{{') ? <span key={i} className="var-tag">{part}</span> : part
                      )}
                    </div>

                    <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid rgba(139, 154, 110, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                        💡 Variables automatically mapped from your uploaded CSV file
                      </span>
                      <button onClick={onGetStarted} className="btn-nav-cta" style={{ fontSize: '0.82rem', padding: '6px 14px' }}>
                        Use This Template in App <ArrowRight size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          INTERACTIVE PIPELINE & ROI CALCULATOR
          ========================================================================== */}
      <section id="calculator" className="landing-section">
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <DollarSign size={16} />
              <span>Pipeline Simulator</span>
            </div>
            <h2 className="section-title">
              Calculate Your Revenue Impact.
            </h2>
            <p className="section-subtitle">
              Adjust your monthly prospect reach and average customer deal value to calculate 
              the pipeline revenue unlocked with ColdMail AI deliverability.
            </p>
          </div>

          <div className="calculator-card">
            <div className="calc-grid">
              {/* Slider Inputs */}
              <div>
                <div className="slider-group">
                  <div className="slider-header">
                    <span className="slider-label">Monthly Prospects Contacted</span>
                    <span className="slider-val-badge">{monthlyLeads.toLocaleString()} Leads</span>
                  </div>
                  <input
                    type="range"
                    min="500"
                    max="25000"
                    step="500"
                    value={monthlyLeads}
                    onChange={(e) => setMonthlyLeads(Number(e.target.value))}
                    className="custom-range-slider"
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                    <span>500 Leads</span>
                    <span>10,000</span>
                    <span>25,000 Leads</span>
                  </div>
                </div>

                <div className="slider-group">
                  <div className="slider-header">
                    <span className="slider-label">Average Customer Deal Value</span>
                    <span className="slider-val-badge">${dealSize.toLocaleString()}</span>
                  </div>
                  <input
                    type="range"
                    min="500"
                    max="15000"
                    step="500"
                    value={dealSize}
                    onChange={(e) => setDealSize(Number(e.target.value))}
                    className="custom-range-slider"
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                    <span>$500</span>
                    <span>$5,000</span>
                    <span>$15,000+</span>
                  </div>
                </div>

                <div style={{ padding: '14px 16px', background: 'rgba(139, 154, 110, 0.12)', borderRadius: '10px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  <strong>Benchmark Metrics:</strong> Assumes 68% Open Rate, 9.2% Positive Reply Rate, and 28% Reply-to-Meeting Conversion Rate verified across 12M+ delivered emails.
                </div>
              </div>

              {/* Dynamic Output Results */}
              <div className="calc-result-box">
                <div className="result-metric-row">
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Estimated Opens</span>
                  <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--text-main)' }}>
                    {estimatedOpens.toLocaleString()}
                  </span>
                </div>

                <div className="result-metric-row">
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Warm Interested Replies</span>
                  <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--palette-sage-dark)' }}>
                    {estimatedReplies.toLocaleString()}
                  </span>
                </div>

                <div className="result-metric-row">
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Qualified Sales Meetings Booked</span>
                  <span style={{ fontWeight: 800, fontSize: '1.2rem', color: '#10b981' }}>
                    ~{estimatedMeetings} Calls / mo
                  </span>
                </div>

                <div className="result-total-box">
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Added Monthly Sales Pipeline
                  </div>
                  <div className="total-money">
                    ${addedPipeline.toLocaleString()}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--palette-sage-dark)', fontWeight: 700, marginTop: '4px' }}>
                    Estimated Won Revenue: ${addedRevenue.toLocaleString()}/mo
                  </div>
                </div>

                <button onClick={onGetStarted} className="btn-hero-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }}>
                  Unlock This Pipeline with ColdMail AI
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          CORE FEATURES GRID
          ========================================================================== */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <Layers size={16} />
              <span>Full Outbound Stack</span>
            </div>
            <h2 className="section-title">
              Engineered for Highest Deliverability & Scale.
            </h2>
            <p className="section-subtitle">
              Every tool and safeguard you need to safely prospect at scale without risking your domain reputation.
            </p>
          </div>

          <div className="features-grid">
            {/* Feature 1 */}
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <Repeat size={26} />
              </div>
              <h3 className="feature-card-title">Multi-Provider SMTP Rotation</h3>
              <p className="feature-card-desc">
                Seamlessly distribute outgoing emails across Google Workspace, Microsoft 365, Amazon SES, and custom SMTP servers. Prevents individual provider throttling.
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <span className="var-tag">Google Workspace</span>
                <span className="var-tag">Outlook 365</span>
                <span className="var-tag">Amazon SES</span>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <ShieldCheck size={26} />
              </div>
              <h3 className="feature-card-title">Automated Deliverability & SPF Audit</h3>
              <p className="feature-card-desc">
                Continuous background health check tests your DNS records (SPF, DKIM, DMARC, MX) before launching campaigns, ensuring zero authentication failures.
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <span className="var-tag">SPF Check</span>
                <span className="var-tag">DKIM 2048-bit</span>
                <span className="var-tag">DMARC Policy</span>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <Clock size={26} />
              </div>
              <h3 className="feature-card-title">Behavioral Sequence Cadences</h3>
              <p className="feature-card-desc">
                Build multi-step automated follow-up sequences. When a prospect replies, the app instantly halts pending follow-ups to preserve relationship rapport.
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <span className="var-tag">Auto-Pause on Reply</span>
                <span className="var-tag">Timezone Sending</span>
              </div>
            </div>

            {/* Feature 4 */}
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <FileSpreadsheet size={26} />
              </div>
              <h3 className="feature-card-title">Smart CSV Lead Enrichment</h3>
              <p className="feature-card-desc">
                Drag-and-drop CSV upload with instant syntax cleaning, duplicate purge, role tagging, and custom column mapping for zero bounce rates.
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <span className="var-tag">Deduplication</span>
                <span className="var-tag">Syntax Validation</span>
              </div>
            </div>

            {/* Feature 5 */}
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <Sparkles size={26} />
              </div>
              <h3 className="feature-card-title">AI Spintax & Personalization</h3>
              <p className="feature-card-desc">
                Generate high-converting personalized intros and subject lines at scale using intelligent variable interpolation and AI copy suggestions.
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <span className="var-tag">&#123;&#123;company&#125;&#125;</span>
                <span className="var-tag">&#123;&#123;recentNews&#125;&#125;</span>
              </div>
            </div>

            {/* Feature 6 */}
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <BarChart3 size={26} />
              </div>
              <h3 className="feature-card-title">Real-Time Queue & Telemetry</h3>
              <p className="feature-card-desc">
                Live monitoring of open rates, click tracking, reply sentiment, and sending speed with immediate fail-safe pauses if bounce rate exceeds 2%.
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto' }}>
                <span className="var-tag">Live Queue</span>
                <span className="var-tag">Safety Circuit Breaker</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          COMPARISON TABLE (Traditional vs ColdMail AI)
          ========================================================================== */}
      <section className="landing-section" style={{ background: '#FAF6EE' }}>
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <Check size={16} />
              <span>The ColdMail AI Advantage</span>
            </div>
            <h2 className="section-title">
              Why Top Growth Teams Switch to Us.
            </h2>
            <p className="section-subtitle">
              Traditional email blasters treat cold email like newsletters. We treat it like precision inbox engineering.
            </p>
          </div>

          <div className="comparison-table-wrapper">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th style={{ width: '40%' }}>Core Outbound Capabilities</th>
                  <th className="highlight-col" style={{ width: '30%' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sparkles size={18} /> ColdMail AI
                    </div>
                  </th>
                  <th style={{ width: '30%' }}>Traditional Mailers (Mailchimp/Lemlist)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Multi-Provider SMTP Smart Rotation</strong></td>
                  <td className="highlight-col">
                    <span style={{ color: '#4E8B65', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={16} /> Included (Unlimited Accounts)
                    </span>
                  </td>
                  <td><span style={{ color: '#e11d48' }}>✕ Single Provider or Extra Add-on</span></td>
                </tr>

                <tr>
                  <td><strong>Automated SPF / DKIM / DMARC Verification</strong></td>
                  <td className="highlight-col">
                    <span style={{ color: '#4E8B65', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={16} /> Real-Time Pre-Flight Check
                    </span>
                  </td>
                  <td><span style={{ color: '#e11d48' }}>✕ Manual Third-party DNS Setup</span></td>
                </tr>

                <tr>
                  <td><strong>AI Context-Aware Personalization</strong></td>
                  <td className="highlight-col">
                    <span style={{ color: '#4E8B65', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={16} /> Native Neural Pitch Engine
                    </span>
                  </td>
                  <td><span>Basic Name & Company Merge Tags</span></td>
                </tr>

                <tr>
                  <td><strong>Human Jitter Sending Delays (45–180s)</strong></td>
                  <td className="highlight-col">
                    <span style={{ color: '#4E8B65', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={16} /> Organic Algorithmic Cadence
                    </span>
                  </td>
                  <td><span style={{ color: '#e11d48' }}>✕ Uniform Robot Bursts</span></td>
                </tr>

                <tr>
                  <td><strong>Auto-Halt Sequences on Reply</strong></td>
                  <td className="highlight-col">
                    <span style={{ color: '#4E8B65', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={16} /> Instant Sub-Second Detection
                    </span>
                  </td>
                  <td><span>Delayed Webhook Sync</span></td>
                </tr>

                <tr>
                  <td><strong>Average Inbox Placement Rate</strong></td>
                  <td className="highlight-col">
                    <span style={{ color: '#4E8B65', fontWeight: 800 }}>99.4% Primary Inbox</span>
                  </td>
                  <td><span style={{ color: '#d97706' }}>60% – 72% Average</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          TESTIMONIALS & SOCIAL PROOF
          ========================================================================== */}
      <section className="landing-section">
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <Star size={16} />
              <span>Proven Results</span>
            </div>
            <h2 className="section-title">
              Trusted by 1,400+ Founders & Sales Leaders.
            </h2>
            <p className="section-subtitle">
              Here is how modern revenue teams are scaling outbound pipeline with ColdMail AI.
            </p>
          </div>

          <div className="testimonials-grid">
            <div className="testimonial-card">
              <div>
                <div className="testimonial-stars">
                  {[...Array(5)].map((_, i) => <Star key={i} size={16} fill="#f59e0b" />)}
                </div>
                <p className="testimonial-quote">
                  "Before ColdMail AI, our open rates hovered around 22% because our single Google Workspace domain was quietly throttled. After switching to their multi-provider rotation, open rates jumped to 68% and we booked 34 qualified demos in our first month."
                </p>
              </div>
              <div className="testimonial-author">
                <div className="author-avatar">MS</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Marcus Sterling</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>VP of Sales @ HyperFlow SaaS</div>
                </div>
              </div>
            </div>

            <div className="testimonial-card">
              <div>
                <div className="testimonial-stars">
                  {[...Array(5)].map((_, i) => <Star key={i} size={16} fill="#f59e0b" />)}
                </div>
                <p className="testimonial-quote">
                  "The automated deliverability and SPF/DKIM audit saved our agency from burning our client's primary domain. We now manage 45 sending inboxes without a single DNS headache. Best investment for our outbound stack."
                </p>
              </div>
              <div className="testimonial-author">
                <div className="author-avatar">SL</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Sophie Lin</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Founder @ Apex Media Agency</div>
                </div>
              </div>
            </div>

            <div className="testimonial-card">
              <div>
                <div className="testimonial-stars">
                  {[...Array(5)].map((_, i) => <Star key={i} size={16} fill="#f59e0b" />)}
                </div>
                <p className="testimonial-quote">
                  "The AI pitch generator with dynamic variables genuinely reads like a thoughtful email written by a human. Our reply rates nearly quadrupled from 2.4% to 11.2%. We closed two $25k contracts directly from cold outreach."
                </p>
              </div>
              <div className="testimonial-author">
                <div className="author-avatar">DK</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Derrick Kovacs</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Head of Outbound @ Nexus Cloud</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          PRICING SECTION
          ========================================================================== */}
      <section id="pricing" className="landing-section" style={{ background: '#FAF6EE' }}>
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <Award size={16} />
              <span>Simple, Transparent Pricing</span>
            </div>
            <h2 className="section-title">
              Invest in Deliverability. Reap Consistent Meetings.
            </h2>
            <p className="section-subtitle">
              All plans include multi-provider rotation, deliverability audits, and AI personalization. No hidden fees.
            </p>

            {/* Monthly / Annual Billing Toggle */}
            <div className="pricing-billing-toggle" style={{ marginTop: '28px' }}>
              <span style={{ fontWeight: billingCycle === 'monthly' ? 700 : 500, color: 'var(--text-main)', fontSize: '0.92rem' }}>
                Monthly Billing
              </span>
              <div 
                onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'annual' : 'monthly')}
                style={{
                  width: '52px',
                  height: '28px',
                  background: 'var(--palette-sage)',
                  borderRadius: '20px',
                  padding: '3px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: billingCycle === 'annual' ? 'flex-end' : 'flex-start',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{ width: '22px', height: '22px', background: '#fff', borderRadius: '50%', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}></div>
              </div>
              <span style={{ fontWeight: billingCycle === 'annual' ? 700 : 500, color: 'var(--text-main)', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                Annual Billing <span style={{ background: '#10b981', color: '#fff', fontSize: '0.72rem', padding: '2px 8px', borderRadius: '12px', fontWeight: 800 }}>SAVE 20%</span>
              </span>
            </div>
          </div>

          <div className="pricing-cards-grid">
            {/* Starter Plan */}
            <div className="pricing-card">
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Starter</h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                Perfect for early-stage founders & solo outbound consultants.
              </p>
              <div className="pricing-price">
                ${billingCycle === 'annual' ? '29' : '39'}<span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 500 }}>/mo</span>
              </div>
              <ul className="pricing-features-list">
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> 5,000 Verified Outbound / mo</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> 3 Connected SMTP Inboxes</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Automated SPF & DKIM Audits</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> AI Pitch Generator (50 runs/mo)</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Auto-Pause Sequence on Reply</li>
              </ul>
              <button onClick={onGetStarted} className="btn-hero-secondary" style={{ width: '100%', justifyContent: 'center' }}>
                Start 14-Day Trial
              </button>
            </div>

            {/* Growth Plan (Popular) */}
            <div className="pricing-card popular">
              <div className="popular-badge">Most Popular</div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--palette-sage-dark)' }}>Growth</h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                For scaling SaaS companies & agencies booking 20+ meetings/mo.
              </p>
              <div className="pricing-price">
                ${billingCycle === 'annual' ? '69' : '89'}<span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 500 }}>/mo</span>
              </div>
              <ul className="pricing-features-list">
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> <strong>25,000 Verified Outbound / mo</strong></li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> <strong>15 Connected SMTP Accounts</strong></li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Multi-Provider Smart Rotation</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Unlimited AI Personalization</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Priority Support & Warmup Guide</li>
              </ul>
              <button onClick={onGetStarted} className="btn-hero-primary" style={{ width: '100%', justifyContent: 'center' }}>
                Scale with Growth
              </button>
            </div>

            {/* Enterprise / Agency Plan */}
            <div className="pricing-card">
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Agency Pro</h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                For high-volume lead agencies managing multiple client brands.
              </p>
              <div className="pricing-price">
                ${billingCycle === 'annual' ? '149' : '189'}<span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 500 }}>/mo</span>
              </div>
              <ul className="pricing-features-list">
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> 100,000+ Verified Outbound / mo</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Unlimited Sender Inboxes</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Multi-Client Workspace Switching</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> Custom Dedicated IP Warmup</li>
                <li className="pricing-feature-item"><Check size={16} color="#4E8B65" /> 1-on-1 Outbound Strategy Consult</li>
              </ul>
              <button onClick={onGetStarted} className="btn-hero-secondary" style={{ width: '100%', justifyContent: 'center' }}>
                Contact Agency Sales
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          INTERACTIVE FAQ SECTION
          ========================================================================== */}
      <section id="faq" className="landing-section">
        <div className="landing-container">
          <div className="section-header">
            <div className="section-badge">
              <ShieldCheck size={16} />
              <span>Got Questions?</span>
            </div>
            <h2 className="section-title">
              Frequently Asked Questions.
            </h2>
            <p className="section-subtitle">
              Everything you need to know about setting up, deliverability, and scaling your outbound pipeline.
            </p>
          </div>

          <div className="faq-accordion">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div key={index} className="faq-item">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    className="faq-question-btn"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? <ChevronUp size={20} color="var(--palette-sage-dark)" /> : <ChevronDown size={20} color="var(--text-dim)" />}
                  </button>
                  {isOpen && (
                    <div className="faq-answer">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==========================================================================
          BOTTOM HIGH-CONVERTING CTA BANNER
          ========================================================================== */}
      <section className="landing-section" style={{ paddingBottom: '30px' }}>
        <div className="landing-container">
          <div className="bottom-cta-banner">
            <div style={{ maxWidth: '640px', margin: '0 auto' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.1)', padding: '6px 14px', borderRadius: '20px', fontSize: '0.82rem', marginBottom: '16px' }}>
                <Sparkles size={16} color="#8B9A6E" />
                <span>Zero Technical Setup Barrier</span>
              </div>
              <h2 style={{ fontSize: '2.4rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.2, marginBottom: '16px' }}>
                Ready to 4x Your Cold Email Response Rate?
              </h2>
              <p style={{ fontSize: '1.05rem', color: '#cbd5e1', marginBottom: '32px', lineHeight: 1.6 }}>
                Join 1,400+ top revenue teams landing straight in the primary inbox. 
                Start your first campaign free in less than 3 minutes.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <button onClick={onGetStarted} className="btn-hero-primary" style={{ background: 'linear-gradient(135deg, #8B9A6E, #6E7D53)' }}>
                  Launch Free Campaign <ArrowRight size={18} />
                </button>
                <button onClick={onSignIn} className="btn-hero-secondary" style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}>
                  Sign In to Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          MODERN FOOTER
          ========================================================================== */}
      <footer className="landing-footer">
        <div className="footer-grid">
          <div>
            <div className="nav-brand" style={{ marginBottom: '16px' }}>
              <div className="nav-logo-box">
                <Mail size={20} />
              </div>
              <div className="nav-brand-title">
                ColdMail <span style={{ color: 'var(--palette-sage-dark)' }}>AI</span>
              </div>
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: '320px' }}>
              The autonomous B2B cold email deliverability platform. Built for founders, agencies, and outbound sales teams who demand primary inbox placement.
            </p>
          </div>

          <div className="footer-col">
            <h4>Product</h4>
            <ul className="footer-links">
              <li><a href="#features" className="footer-link">SMTP Rotation</a></li>
              <li><a href="#deliverability" className="footer-link">Deliverability Audit</a></li>
              <li><a href="#playground" className="footer-link">AI Personalization</a></li>
              <li><a href="#calculator" className="footer-link">ROI Calculator</a></li>
              <li><a href="#pricing" className="footer-link">Pricing Plans</a></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Resources</h4>
            <ul className="footer-links">
              <li><a href="#faq" className="footer-link">SPF / DKIM Guide</a></li>
              <li><a href="#deliverability" className="footer-link">Spam Avoidance Checklist</a></li>
              <li><a href="#faq" className="footer-link">Cold Outreach Playbook</a></li>
              <li><a href="#faq" className="footer-link">API Documentation</a></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Security & Status</h4>
            <ul className="footer-links">
              <li><span className="status-indicator"><span className="status-dot"></span> All Systems Normal</span></li>
              <li><a href="#faq" className="footer-link">SOC2 Type II Compliant</a></li>
              <li><a href="#faq" className="footer-link">GDPR & CAN-SPAM Certified</a></li>
              <li><a href="#faq" className="footer-link">Privacy Policy</a></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <div>
            © {new Date().getFullYear()} ColdMail AI Inc. All rights reserved.
          </div>
          <div style={{ display: 'flex', gap: '20px' }}>
            <span>Built for high-performance outbound</span>
            <span>•</span>
            <span style={{ color: 'var(--palette-sage-dark)', fontWeight: 700 }}>99.4% Inbox Standard</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

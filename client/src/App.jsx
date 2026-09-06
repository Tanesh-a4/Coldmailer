import React, { useState, useEffect } from 'react';
import { ClerkProvider, SignedIn, SignedOut } from '@clerk/clerk-react';
import { Menu, MailCheck } from 'lucide-react';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import CampaignsView from './components/CampaignsView';
import QueueView from './components/QueueView';
import CampaignEditor from './components/CampaignEditor';
import ContactsManager from './components/ContactsManager';
import DeliverabilityAudit from './components/DeliverabilityAudit';
import SmtpSettings from './components/SmtpSettings';
import LoginView from './components/LoginView';
import LandingPage from './components/LandingPage';
import './index.css';

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

const TAB_TITLES = {
  'dashboard': 'Dashboard',
  'campaigns': 'Campaigns',
  'queue': 'Email Queue',
  'new-campaign': 'New Sequence',
  'contacts': 'Contacts',
  'deliverability': 'Deliverability',
  'settings': 'SMTP Settings'
};

function MainAppContent() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentView, setCurrentView] = useState('landing'); // 'landing', 'login', 'app'
  const [activeTab, setActiveTab] = useState('dashboard');
  const [editingCampaignId, setEditingCampaignId] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    // Intercept native fetch to attach Authorization header automatically for /api/ backend requests
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      let [resource, config] = args;
      const urlString = typeof resource === 'string' 
        ? resource 
        : resource instanceof URL 
        ? resource.href 
        : resource?.url || '';

      // Only attach internal JWT token to backend /api/ requests
      if (urlString.includes('/api/') && !urlString.includes('/api/auth/login')) {
        const token = localStorage.getItem('coldmail_auth_token');
        if (token) {
          config = config || {};
          config.headers = config.headers || {};
          if (config.headers instanceof Headers) {
            if (!config.headers.has('Authorization')) {
              config.headers.append('Authorization', `Bearer ${token}`);
            }
          } else if (Array.isArray(config.headers)) {
            config.headers.push(['Authorization', `Bearer ${token}`]);
          } else {
            config.headers['Authorization'] = `Bearer ${token}`;
          }
        }
      }

      const response = await originalFetch(resource, config);
      if (response.status === 401 && urlString.includes('/api/') && !urlString.includes('/api/auth/login')) {
        localStorage.removeItem('coldmail_auth_token');
        setIsAuthenticated(false);
        setCurrentView('landing');
      }
      return response;
    };

    const token = localStorage.getItem('coldmail_auth_token');
    if (token) {
      setIsAuthenticated(true);
      // If user navigated directly to #landing, honor it; otherwise show app
      if (window.location.hash !== '#landing') {
        setCurrentView('app');
      }
    }
  }, []);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setCurrentView('app');
  };

  const handleLogout = () => {
    localStorage.removeItem('coldmail_auth_token');
    localStorage.removeItem('coldmail_username');
    setIsAuthenticated(false);
    setCurrentView('landing');
  };

  const handleEditCampaign = (id) => {
    setEditingCampaignId(id);
    setActiveTab('new-campaign');
  };

  const handleNavTab = (tab) => {
    setIsMobileNavOpen(false);
    if (tab === 'landing') {
      setCurrentView('landing');
      return;
    }
    if (tab !== 'new-campaign') {
      setEditingCampaignId(null);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderWorkspace = () => (
    <div className="app-container">
      {/* Mobile Drawer Backdrop */}
      {isMobileNavOpen && (
        <div 
          className="sidebar-backdrop" 
          onClick={() => setIsMobileNavOpen(false)} 
          aria-hidden="true"
        />
      )}
      
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={handleNavTab} 
        onLogout={handleLogout}
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
      />
      
      <div className="app-main-wrapper">
        {/* Sticky Mobile Top Bar */}
        <header className="mobile-top-bar">
          <button 
            type="button" 
            className="mobile-menu-trigger" 
            onClick={() => setIsMobileNavOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>
          
          <div className="mobile-brand-title" onClick={() => handleNavTab('dashboard')}>
            <MailCheck size={18} className="mobile-brand-icon" />
            <span>ColdMail AI</span>
          </div>

          <div className="mobile-top-bar-actions">
            <span className="mobile-active-tab-badge">
              {TAB_TITLES[activeTab] || 'Dashboard'}
            </span>
          </div>
        </header>

        <main className="main-content">
          {activeTab === 'dashboard' && <DashboardView setActiveTab={handleNavTab} />}
          {activeTab === 'campaigns' && <CampaignsView onEditCampaign={handleEditCampaign} />}
          {activeTab === 'queue' && <QueueView />}
          {activeTab === 'new-campaign' && (
            <CampaignEditor 
              setActiveTab={handleNavTab} 
              editingCampaignId={editingCampaignId}
              setEditingCampaignId={setEditingCampaignId}
            />
          )}
          {activeTab === 'contacts' && <ContactsManager />}
          {activeTab === 'deliverability' && <DeliverabilityAudit />}
          {activeTab === 'settings' && <SmtpSettings />}
        </main>
      </div>
    </div>
  );

  if (CLERK_PUBLISHABLE_KEY) {
    return (
      <>
        <SignedIn>
          {currentView === 'landing' ? (
            <LandingPage 
              isAuthenticated={true}
              onSignIn={() => setCurrentView('app')}
              onGetStarted={() => setCurrentView('app')}
            />
          ) : (
            renderWorkspace()
          )}
        </SignedIn>
        <SignedOut>
          {currentView === 'login' ? (
            <LoginView 
              onLoginSuccess={handleLoginSuccess} 
              isClerkConfigured={true} 
              onBackToLanding={() => setCurrentView('landing')}
            />
          ) : (
            <LandingPage 
              isAuthenticated={false}
              onSignIn={() => setCurrentView('login')}
              onGetStarted={() => setCurrentView('login')}
            />
          )}
        </SignedOut>
      </>
    );
  }

  // Non-Clerk / Local Auth Mode
  if (currentView === 'landing') {
    return (
      <LandingPage 
        isAuthenticated={isAuthenticated}
        onSignIn={() => {
          if (isAuthenticated) {
            setCurrentView('app');
          } else {
            setCurrentView('login');
          }
        }}
        onGetStarted={() => {
          if (isAuthenticated) {
            setCurrentView('app');
          } else {
            setCurrentView('login');
          }
        }}
      />
    );
  }

  if (currentView === 'login' || !isAuthenticated) {
    return (
      <LoginView 
        onLoginSuccess={handleLoginSuccess} 
        isClerkConfigured={false} 
        onBackToLanding={() => setCurrentView('landing')}
      />
    );
  }

  return renderWorkspace();
}

export default function App() {
  if (CLERK_PUBLISHABLE_KEY) {
    return (
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
        <MainAppContent />
      </ClerkProvider>
    );
  }

  return <MainAppContent />;
}

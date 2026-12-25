import React, { useState, useEffect, useLayoutEffect } from 'react';
import { ClerkProvider, SignedIn, SignedOut, useAuth } from '@clerk/clerk-react';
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

const getInitialTab = () => {
  if (typeof window === 'undefined') return 'dashboard';
  const hash = window.location.hash.replace('#', '').trim();
  if (hash && TAB_TITLES[hash]) {
    return hash;
  }
  const saved = localStorage.getItem('coldmail_active_tab');
  if (saved && TAB_TITLES[saved]) {
    return saved;
  }
  return 'dashboard';
};

const getInitialView = () => {
  if (typeof window === 'undefined') return 'app';
  if (window.location.hash === '#landing') return 'landing';
  if (window.location.hash === '#login') return 'login';
  const saved = localStorage.getItem('coldmail_current_view');
  if (saved === 'landing' || saved === 'login') return saved;
  return 'app';
};

function MainAppContent({ getClerkToken = null }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return !!localStorage.getItem('coldmail_auth_token');
  });
  const [currentView, setCurrentView] = useState(getInitialView);
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [editingCampaignId, setEditingCampaignId] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useLayoutEffect(() => {
    const originalFetch = window.fetch;
    const backend = new URL(import.meta.env.VITE_API_URL || 'http://localhost:8000', window.location.href);
    const wrappedFetch = async (resource, config) => {
      const url = new URL(typeof resource === 'string' ? resource : resource instanceof URL ? resource.href : resource.url, window.location.href);
      const isApi = url.origin === backend.origin && url.pathname.startsWith('/api/') && url.pathname !== '/api/auth/login';
      if (isApi) {
        // Fresh Clerk tokens expire quickly, so retrieve one on each request.
        const token = getClerkToken ? await getClerkToken() : localStorage.getItem('coldmail_auth_token');
        if (token) {
          const headers = new Headers(config?.headers || (resource instanceof Request ? resource.headers : undefined));
          headers.set('Authorization', `Bearer ${token}`);
          config = { ...config, headers };
        }
      }
      const response = await originalFetch.call(window, resource, config);
      if (response.status === 401 && isApi && !getClerkToken) {
        localStorage.removeItem('coldmail_auth_token');
        setIsAuthenticated(false);
        setCurrentView('login');
        window.location.hash = '#login';
      }
      return response;
    };
    window.fetch = wrappedFetch;
    return () => { if (window.fetch === wrappedFetch) window.fetch = originalFetch; };
  }, [getClerkToken]);

  useEffect(() => {
    const token = localStorage.getItem('coldmail_auth_token');
    if (token) {
      setIsAuthenticated(true);
    }

    // Keep activeTab and view in sync with URL hash changes (browser Back/Forward)
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').trim();
      if (hash === 'landing') {
        setCurrentView('landing');
      } else if (hash === 'login') {
        setCurrentView('login');
      } else if (TAB_TITLES[hash]) {
        setCurrentView('app');
        setActiveTab(hash);
        localStorage.setItem('coldmail_active_tab', hash);
        localStorage.setItem('coldmail_current_view', 'app');
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setCurrentView('app');
    localStorage.setItem('coldmail_current_view', 'app');
    const tab = getInitialTab();
    window.location.hash = '#' + tab;
  };

  const handleLogout = () => {
    localStorage.removeItem('coldmail_auth_token');
    localStorage.removeItem('coldmail_username');
    localStorage.removeItem('coldmail_active_tab');
    localStorage.setItem('coldmail_current_view', 'landing');
    setIsAuthenticated(false);
    setCurrentView('landing');
    window.location.hash = '#landing';
  };

  const handleEditCampaign = (id) => {
    setEditingCampaignId(id);
    setActiveTab('new-campaign');
    localStorage.setItem('coldmail_active_tab', 'new-campaign');
    localStorage.setItem('coldmail_current_view', 'app');
    window.location.hash = '#new-campaign';
  };

  const handleNavTab = (tab) => {
    setIsMobileNavOpen(false);
    if (tab === 'landing') {
      setCurrentView('landing');
      localStorage.setItem('coldmail_current_view', 'landing');
      window.location.hash = '#landing';
      return;
    }
    setEditingCampaignId(null);
    setActiveTab(tab);
    localStorage.setItem('coldmail_active_tab', tab);
    localStorage.setItem('coldmail_current_view', 'app');
    window.location.hash = '#' + tab;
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
          {currentView === 'landing' && window.location.hash === '#landing' ? (
            <LandingPage 
              isAuthenticated={true}
              onSignIn={() => {
                setCurrentView('app');
                localStorage.setItem('coldmail_current_view', 'app');
                window.location.hash = '#' + activeTab;
              }}
              onGetStarted={() => {
                setCurrentView('app');
                localStorage.setItem('coldmail_current_view', 'app');
                window.location.hash = '#' + activeTab;
              }}
            />
          ) : (
            renderWorkspace()
          )}
        </SignedIn>
        <SignedOut>
          {currentView === 'login' || window.location.hash === '#login' ? (
            <LoginView 
              onLoginSuccess={handleLoginSuccess} 
              isClerkConfigured={true} 
              onBackToLanding={() => {
                setCurrentView('landing');
                localStorage.setItem('coldmail_current_view', 'landing');
                window.location.hash = '#landing';
              }}
            />
          ) : (
            <LandingPage 
              isAuthenticated={false}
              onSignIn={() => {
                setCurrentView('login');
                window.location.hash = '#login';
              }}
              onGetStarted={() => {
                setCurrentView('login');
                window.location.hash = '#login';
              }}
            />
          )}
        </SignedOut>
      </>
    );
  }

  // Non-Clerk / Local Auth Mode
  if (isAuthenticated && window.location.hash !== '#landing' && currentView !== 'landing') {
    return renderWorkspace();
  }

  if (currentView === 'login' || window.location.hash === '#login') {
    return (
      <LoginView 
        onLoginSuccess={handleLoginSuccess} 
        isClerkConfigured={false} 
        onBackToLanding={() => {
          setCurrentView('landing');
          localStorage.setItem('coldmail_current_view', 'landing');
          window.location.hash = '#landing';
        }}
      />
    );
  }

  return (
    <LandingPage 
      isAuthenticated={isAuthenticated}
      onSignIn={() => {
        if (isAuthenticated) {
          setCurrentView('app');
          localStorage.setItem('coldmail_current_view', 'app');
          window.location.hash = '#' + activeTab;
        } else {
          setCurrentView('login');
          window.location.hash = '#login';
        }
      }}
      onGetStarted={() => {
        if (isAuthenticated) {
          setCurrentView('app');
          localStorage.setItem('coldmail_current_view', 'app');
          window.location.hash = '#' + activeTab;
        } else {
          setCurrentView('login');
          window.location.hash = '#login';
        }
      }}
    />
  );
}

function ClerkWorkspace() {
  const { getToken, isLoaded } = useAuth();
  if (!isLoaded) return <div style={{ padding: 24 }}>Loading sign-in...</div>;
  return <MainAppContent getClerkToken={getToken} />;
}

export default function App() {
  if (CLERK_PUBLISHABLE_KEY) {
    return (
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
        <ClerkWorkspace />
      </ClerkProvider>
    );
  }

  return <MainAppContent />;
}

import React from 'react';
import { UserButton, useUser } from '@clerk/clerk-react';
import { 
  LayoutDashboard, 
  Send, 
  PlusCircle, 
  Users, 
  ShieldCheck, 
  Settings,
  MailCheck,
  ListOrdered,
  LogOut,
  UserCheck,
  X
} from 'lucide-react';

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

function ClerkUserProfile() {
  const { user } = useUser();
  if (!user) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
      <UserButton 
        showName 
        appearance={{ 
          elements: { 
            userButtonBox: { 
              flexDirection: 'row-reverse',
              color: 'var(--text-main)',
              fontWeight: 600,
            },
            userButtonOuterIdentifier: {
              color: 'var(--text-main)',
              fontWeight: 700,
              fontSize: '0.88rem'
            }
          } 
        }} 
      />
    </div>
  );
}

export default function Sidebar({ activeTab, setActiveTab, onLogout, isOpen, onClose }) {
  const username = localStorage.getItem('coldmail_username') || 'Admin';

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'campaigns', label: 'Campaigns', icon: Send },
    { id: 'queue', label: 'Email Queue', icon: ListOrdered },
    { id: 'new-campaign', label: 'Create Campaign', icon: PlusCircle },
    { id: 'contacts', label: 'Contacts & CSV', icon: Users },
    { id: 'deliverability', label: 'Deliverability & SPF', icon: ShieldCheck },
    { id: 'settings', label: 'SMTP Settings', icon: Settings },
  ];

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div>
        <div className="brand" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div 
            style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }} 
            onClick={() => { setActiveTab('landing'); if (onClose) onClose(); }}
          >
            <div className="brand-icon">
              <MailCheck size={24} />
            </div>
            <div className="brand-text">
              <h2>ColdMail AI</h2>
            </div>
          </div>
          {onClose && (
            <button 
              type="button" 
              onClick={onClose} 
              className="mobile-sidebar-close-btn"
              aria-label="Close sidebar menu"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="nav-menu">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (onClose) onClose();
                }}
                className={`nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Profile & Logout Button */}
      <div style={{
        padding: '16px 12px',
        borderTop: '1px solid var(--border-color)',
        marginTop: 'auto'
      }}>
        {CLERK_PUBLISHABLE_KEY ? (
          <ClerkUserProfile />
        ) : (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                <div style={{ padding: '6px', background: 'rgba(139, 154, 110, 0.15)', borderRadius: '50%', color: '#6E7D53' }}>
                  <UserCheck size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{username}</div>
                  <div style={{ fontSize: '0.7rem', color: '#4E8B65', fontWeight: 600 }}>Authenticated</div>
                </div>
              </div>
            </div>

            <button 
              onClick={onLogout}
              className="btn btn-secondary" 
              style={{ width: '100%', padding: '6px 10px', fontSize: '0.8rem', justifyContent: 'center', gap: '6px', color: '#D15A5A', borderColor: 'rgba(209, 90, 90, 0.3)' }}
            >
              <LogOut size={14} /> Log Out
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

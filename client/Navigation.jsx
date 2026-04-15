/**
 * Navigation Component
 * Sidebar navigation with professional colored icons
 */

import React from 'react';
import { useAuth } from './AuthContext';
import './App.css';

const NAV_ITEMS = [
  {
    id: 'dashboard', label: 'Dashboard', color: '#6366f1',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'myhealth', label: 'My Health', color: '#ec4899',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.42 4.58a5.4 5.4 0 0 0-7.65 0L12 5.36l-.77-.78a5.4 5.4 0 0 0-7.65 7.65l1.06 1.06L12 20.71l7.36-7.42 1.06-1.06a5.4 5.4 0 0 0 0-7.65Z" />
        <path d="M3.5 12h4l1.5-3 3 6 1.5-3h4" />
      </svg>
    ),
  },
  {
    id: 'weekly-report', label: 'Weekly Report', color: '#0ea5e9',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="8" y1="2.5" x2="8" y2="6" />
        <line x1="16" y1="2.5" x2="16" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <path d="M8 14h3" />
        <path d="M8 18h4" />
        <path d="M15 18l1.5 1.5L19 17" />
      </svg>
    ),
  },
  {
    id: 'doctors', label: 'Doctor Finder', color: '#14b8a6',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
        <path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
        <path d="M15.5 6.5h3m-1.5-1.5v3" />
      </svg>
    ),
  },
  {
    id: 'medicine', label: 'Medicine Search', color: '#f59e0b',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.5 1.5H8C4.69 1.5 2 4.19 2 7.5v9C2 19.81 4.69 22.5 8 22.5h2.5" />
        <path d="M13.5 1.5H16c3.31 0 6 2.69 6 6v9c0 3.31-2.69 6-6 6h-2.5" />
        <line x1="12" y1="1.5" x2="12" y2="22.5" />
        <line x1="7" y1="8" x2="12" y2="8" />
        <line x1="7" y1="12" x2="17" y2="12" />
        <line x1="12" y1="16" x2="17" y2="16" />
      </svg>
    ),
  },
  {
    id: 'symptoms', label: 'Symptom Analyzer', color: '#ef4444',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 2h6l.5 2H15a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h.5L9 2Z" />
        <line x1="9" y1="10" x2="15" y2="10" />
        <line x1="12" y1="7" x2="12" y2="13" />
        <line x1="9" y1="16" x2="15" y2="16" />
      </svg>
    ),
  },
  {
    id: 'fitness', label: 'Fitness & Tracking', color: '#22c55e',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 20V10" /><path d="M12 20V4" /><path d="M6 20v-6" />
      </svg>
    ),
  },
  {
    id: 'notifications', label: 'Notifications', color: '#ea580c',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5" />
        <path d="M9 17a3 3 0 0 0 6 0" />
      </svg>
    ),
  },
  {
    id: 'feedback', label: 'Feedback & Query', color: '#ec4899',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    id: 'profile', label: 'Profile', color: '#7bdcb5',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21v-1a7 7 0 0 1 14 0v1" />
      </svg>
    ),
  },
  {
    id: 'admin', label: 'Admin', color: '#0ea5e9', adminOnly: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 4 7v6c0 4.5 3.2 7.7 8 8 4.8-.3 8-3.5 8-8V7l-8-4Z" />
        <path d="M9 12h6" />
        <path d="M12 9v6" />
      </svg>
    ),
  },
];

const ADMIN_NAV_ITEMS = [
  {
    id: 'admin-dashboard', label: 'Dashboard', color: '#6366f1',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'admin-users', label: 'Users', color: '#0ea5e9',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <path d="M20 8v6" />
        <path d="M17 11h6" />
      </svg>
    ),
  },
  {
    id: 'admin-reports', label: 'Reports', color: '#2563eb',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 3 3 5-5" />
      </svg>
    ),
  },
  {
    id: 'admin-notifications', label: 'Notifications', color: '#ea580c',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5" />
        <path d="M9 17a3 3 0 0 0 6 0" />
      </svg>
    ),
  },
  {
    id: 'admin-analytics', label: 'Analytics', color: '#22c55e',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <line x1="4" y1="20" x2="4" y2="12" />
        <line x1="10" y1="20" x2="10" y2="8" />
        <line x1="16" y1="20" x2="16" y2="4" />
        <line x1="22" y1="20" x2="22" y2="10" />
      </svg>
    ),
  },
  {
    id: 'admin-settings', label: 'Settings', color: '#8b5cf6',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.65 1.65 0 0 0 15 19.4a1.65 1.65 0 0 0-1 .6 1.65 1.65 0 0 0-.33 1V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-.33-1A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-.6-1 1.65 1.65 0 0 0-1-.33H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1-.33A1.65 1.65 0 0 0 4.6 8a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 8 4.6a1.65 1.65 0 0 0 1-.6 1.65 1.65 0 0 0 .33-1V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 .33 1 1.65 1.65 0 0 0 1 .6 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 8c.2.3.48.52.82.6.33.08.67.19 1 .33H21a2 2 0 1 1 0 4h-.09c-.34.14-.67.25-1 .33-.34.08-.62.3-.82.6Z" />
      </svg>
    ),
  },
  {
    id: 'admin-feedback', label: 'Feedback', color: '#ec4899',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    id: 'admin-security', label: 'Security Logs', color: '#ef4444',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 4 7v6c0 4.5 3.2 7.7 8 8 4.8-.3 8-3.5 8-8V7l-8-4Z" />
        <path d="M9 12h6" />
      </svg>
    ),
  },
];

const Navigation = ({ onNavigate, currentPage, isCollapsed, onToggle }) => {
  const { isAuthenticated, logout, user } = useAuth();
  const isAdmin = ['admin', 'super_admin'].includes(user?.role);
  const visibleNavItems = isAdmin
    ? ADMIN_NAV_ITEMS
    : NAV_ITEMS.filter((item) => !item.adminOnly);

  const handleLogout = () => {
    logout();
    onNavigate('login');
  };

  return (
    <>
      {/* Mobile backdrop overlay */}
      {!isCollapsed && (
        <div 
          className="sidebar-backdrop" 
          onClick={onToggle}
          aria-label="Close menu"
        />
      )}
      <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <button className="sidebar-toggle" onClick={onToggle} aria-label="Toggle sidebar">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        {!isCollapsed && <span className="sidebar-brand-text">Healthify</span>}
      </div>

      {isAuthenticated ? (
        <div className="nav-menu">
          {visibleNavItems.map((item) => (
            <button
              key={item.id}
              className={`nav-button${currentPage === item.id ? ' active' : ''}`}
              onClick={() => onNavigate(item.id)}
              title={isCollapsed ? item.label : undefined}
            >
              <span className="nav-icon" style={{ '--icon-color': item.color }}>
                {item.icon}
              </span>
              <span className="nav-text">{item.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="nav-menu">
          <button className="nav-button primary" onClick={() => onNavigate('login')}>
            <span className="nav-icon" style={{ '--icon-color': '#6366f1' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <span className="nav-text">Login</span>
          </button>
          <button className="nav-button primary" onClick={() => onNavigate('register')}>
            <span className="nav-icon" style={{ '--icon-color': '#22c55e' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" />
              </svg>
            </span>
            <span className="nav-text">Register</span>
          </button>
        </div>
      )}
    </aside>
    </>
  );
};

export default Navigation;

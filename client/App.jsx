/**
 * Main App Component
 * Routes between different pages based on authentication state
 */

import React, { useState, useEffect, useRef } from 'react';
import Navigation from './Navigation';
import { useAuth } from './AuthContext';
import LandingPage from './LandingPage';
import AuthPage from './AuthPage';
import DashboardPage from './DashboardPage';
import MyHealthPage from './MyHealthPage';
import RecordDataPage from './RecordDataPage';
import ProfilePage from './ProfilePage';
import MedicineSearchPage from './MedicineSearchPage';
import SymptomAnalyzerPage from './SymptomAnalyzerPage';
import RiskDashboardPage from './RiskDashboardPage';
import MedicationTrackerPage from './MedicationTrackerPage';
import DoctorFinderPage from './DoctorFinderPage';
import FitnessPage from './FitnessPage';
import NotificationsPage from './NotificationsPage';
import WeeklyReportPage from './WeeklyReportPage';
import FeedbackPage from './FeedbackPage';
import AdminPage from './AdminPage';
import ChatWidget from './ChatWidget';
import healthApiService from './healthApiService';
import './App.css';

function App() {
  const { isAuthenticated, loading, user } = useAuth();
  const [currentPage, setCurrentPage] = useState('home');
  const [navCollapsed, setNavCollapsed] = useState(() => window.innerWidth < 768);
  const [headerNotifications, setHeaderNotifications] = useState([]);
  const [headerUnreadCount, setHeaderUnreadCount] = useState(0);
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = useState(false);
  const notificationMenuRef = useRef(null);
  const isAdminSession = Boolean(user && ['admin', 'super_admin'].includes(user.role));
  const adminPageMap = {
    'admin-dashboard': 'dashboard',
    'admin-users': 'users',
    'admin-reports': 'reports',
    'admin-notifications': 'notifications',
    'admin-analytics': 'analytics',
    'admin-settings': 'settings',
    'admin-feedback': 'feedback',
    'admin-security': 'security',
  };
  const adminSectionToPage = {
    dashboard: 'admin-dashboard',
    users: 'admin-users',
    reports: 'admin-reports',
    notifications: 'admin-notifications',
    analytics: 'admin-analytics',
    settings: 'admin-settings',
    feedback: 'admin-feedback',
    security: 'admin-security',
  };
  const adminPages = Object.keys(adminPageMap);

  useEffect(() => {
    if (isAuthenticated) {
      if (user && ['admin', 'super_admin'].includes(user.role)) {
        setCurrentPage('admin-dashboard');
      } else if (user && !user.profileCompleted) {
        setCurrentPage('profile');
      } else {
        setCurrentPage('dashboard');
      }
    }
  }, [isAuthenticated, user]);

  const handleNavigate = (page) => {
    // Block navigation if profile not completed
    const isAdmin = user && ['admin', 'super_admin'].includes(user.role);
    if (user && !user.profileCompleted && page !== 'profile' && !isAdmin) return;
    if (adminPages.includes(page) && !isAdmin) return;
    if (isAdmin && !adminPages.includes(page)) return;
    setCurrentPage(page);
    if (window.innerWidth < 768) setNavCollapsed(true);
  };

  const handleAdminSectionNavigate = (section) => {
    const targetPage = adminSectionToPage[section] || 'admin-dashboard';
    handleNavigate(targetPage);
  };

  useEffect(() => {
    if (!isAuthenticated || isAdminSession) return;

    let isMounted = true;
    const loadHeaderNotifications = async() => {
      try {
        const response = await healthApiService.getMyNotifications({ limit: 8 });
        if (!isMounted) return;
        const list = Array.isArray(response?.data) ? response.data : [];
        setHeaderNotifications(list);
        setHeaderUnreadCount(typeof response?.unreadCount === 'number' ? response.unreadCount : list.filter((item) => !item.isRead).length);
      } catch (error) {
        if (!isMounted) return;
        setHeaderNotifications([]);
        setHeaderUnreadCount(0);
      }
    };

    loadHeaderNotifications();
    const intervalId = window.setInterval(loadHeaderNotifications, 45000);
    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, isAdminSession, user?.id, user?._id]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!notificationMenuRef.current) return;
      if (!notificationMenuRef.current.contains(event.target)) {
        setIsNotificationMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openNotificationsPage = () => {
    setIsNotificationMenuOpen(false);
    handleNavigate('notifications');
  };

  const openNotificationTarget = (item) => {
    const route = item?.meta?.route;
    setIsNotificationMenuOpen(false);
    if (route === 'weekly-report') {
      handleNavigate('weekly-report');
      return;
    }
    handleNavigate('notifications');
  };

  const markNotificationFromHeader = async(notificationId) => {
    if (!notificationId) return;
    try {
      await healthApiService.markNotificationRead(notificationId);
      setHeaderNotifications((prev) => prev.map((item) => (
        item._id === notificationId ? { ...item, isRead: true } : item
      )));
      setHeaderUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      // Keep header interaction non-blocking even if mark-read fails
    }
  };

  const markAllHeaderNotifications = async() => {
    try {
      await healthApiService.markAllNotificationsRead();
      setHeaderNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setHeaderUnreadCount(0);
    } catch (error) {
      // Keep header interaction non-blocking if request fails
    }
  };

  if (loading) {
    return <div className="loading-container">Loading...</div>;
  }

  const showLanding = !isAuthenticated && currentPage === 'home';

  if (showLanding) {
    return <LandingPage onNavigate={handleNavigate} />;
  }

  if (!isAuthenticated) {
    return (
      <div className="app auth-only">
        <main>
          {(currentPage === 'login' || currentPage === 'register' || currentPage === 'admin-login') && (
            <AuthPage onNavigate={handleNavigate} initialMode={currentPage} />
          )}
        </main>
      </div>
    );
  }

  if (isAdminSession) {
    return (
      <div className={`app ${navCollapsed ? 'nav-collapsed' : ''}`}>
        {!navCollapsed && (
          <div className="mobile-backdrop" onClick={() => setNavCollapsed(true)} />
        )}

        <Navigation
          onNavigate={handleNavigate}
          currentPage={currentPage}
          isCollapsed={navCollapsed}
          onToggle={() => setNavCollapsed((prev) => !prev)}
        />

        <header className="modern-header">
          <div className="modern-header-left">
            <button
              className="mobile-hamburger"
              onClick={() => setNavCollapsed((prev) => !prev)}
              aria-label="Toggle menu"
            >
              <span /><span /><span />
            </button>
            <span className="brand-icon" style={{background: 'rgba(123, 220, 181, 0.14)', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, color: '#5ee6a6'}}>
              <svg className="nav-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 20.5c-4.5-2.6-7.5-5.6-7.5-9.1A4.4 4.4 0 0 1 9 6.9c1.2 0 2.3.5 3 1.3.7-.8 1.8-1.3 3-1.3a4.4 4.4 0 0 1 4.5 4.5c0 3.5-3 6.5-7.5 9.1Z" /></svg>
            </span>
            <span className="modern-header-title">Healthify</span>
          </div>
          <div className="modern-header-center">
            <span className="welcome-text">Welcome, {user?.name || 'Admin'}</span>
            <span className="profile-icon modern-avatar" tabIndex="-1">
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="16" fill="#e3f0fa"/>
                <circle cx="16" cy="13" r="6" fill="#fff"/>
                <ellipse cx="16" cy="23.5" rx="8.5" ry="5.5" fill="#fff"/>
                <path d="M16 19c-4.5 0-8 2.2-8 4.5V26h16v-2.5c0-2.3-3.5-4.5-8-4.5z" fill="#b3c6e0"/>
                <circle cx="16" cy="13" r="5" fill="#b3c6e0"/>
                <ellipse cx="16" cy="23.5" rx="7.5" ry="4.5" fill="#e3f0fa"/>
              </svg>
            </span>
          </div>
          <button
            className="modern-header-logout-btn"
            onClick={() => {
              window.localStorage.clear();
              window.location.reload();
            }}
          >
            <span style={{marginRight: 8, display: 'inline-block', verticalAlign: 'middle'}}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M10 5h9a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-9v-2h8V7h-8Zm-4.5 2.5L9 11H3v2h6l-3.5 3.5 1.4 1.4L12 12 6.9 7Z" fill="#fff"/></svg>
            </span>
            Logout
          </button>
        </header>

        <div className="app-content">
          <main>
            <AdminPage
              activeSection={adminPageMap[currentPage] || 'dashboard'}
              onSectionNavigate={handleAdminSectionNavigate}
            />
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className={`app ${navCollapsed ? 'nav-collapsed' : ''}`}>
      {/* Mobile backdrop overlay */}
      {!navCollapsed && (
        <div className="mobile-backdrop" onClick={() => setNavCollapsed(true)} />
      )}

      <Navigation
        onNavigate={handleNavigate}
        currentPage={currentPage}
        isCollapsed={navCollapsed}
        onToggle={() => setNavCollapsed((prev) => !prev)}
      />

      {/* Modern Dashboard Header */}
      <header className="modern-header">
        <div className="modern-header-left">
          {/* Mobile hamburger button */}
          <button
            className="mobile-hamburger"
            onClick={() => setNavCollapsed((prev) => !prev)}
            aria-label="Toggle menu"
          >
            <span /><span /><span />
          </button>
          <span className="brand-icon" style={{background: 'rgba(123, 220, 181, 0.14)', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, color: '#5ee6a6'}}>
            <svg className="nav-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 20.5c-4.5-2.6-7.5-5.6-7.5-9.1A4.4 4.4 0 0 1 9 6.9c1.2 0 2.3.5 3 1.3.7-.8 1.8-1.3 3-1.3a4.4 4.4 0 0 1 4.5 4.5c0 3.5-3 6.5-7.5 9.1Z" /></svg>
          </span>
          <span className="modern-header-title">Healthify</span>
        </div>
        <div className="modern-header-center">
          <span className="welcome-text">Welcome, {user?.name || 'User'}</span>
          <span className="profile-icon modern-avatar" tabIndex="-1">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="16" fill="#e3f0fa"/>
              <circle cx="16" cy="13" r="6" fill="#fff"/>
              <ellipse cx="16" cy="23.5" rx="8.5" ry="5.5" fill="#fff"/>
              <path d="M16 19c-4.5 0-8 2.2-8 4.5V26h16v-2.5c0-2.3-3.5-4.5-8-4.5z" fill="#b3c6e0"/>
              <circle cx="16" cy="13" r="5" fill="#b3c6e0"/>
              <ellipse cx="16" cy="23.5" rx="7.5" ry="4.5" fill="#e3f0fa"/>
            </svg>
          </span>
        </div>
        <div className="modern-header-actions">
          <div className="header-notification-wrapper" ref={notificationMenuRef}>
            <button
              className="header-notification-btn"
              aria-label="Open notifications"
              onClick={() => setIsNotificationMenuOpen((prev) => !prev)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5" />
                <path d="M9 17a3 3 0 0 0 6 0" />
              </svg>
              {headerUnreadCount > 0 && (
                <span className="header-notification-badge">
                  {headerUnreadCount > 99 ? '99+' : headerUnreadCount}
                </span>
              )}
            </button>

            {isNotificationMenuOpen && (
              <div className="header-notification-dropdown">
                <div className="header-notification-dropdown-head">
                  <strong>Notifications</strong>
                  <button onClick={markAllHeaderNotifications} disabled={!headerUnreadCount}>Mark all read</button>
                </div>

                <div className="header-notification-dropdown-body">
                  {!headerNotifications.length && (
                    <div className="header-notification-empty">No notifications yet.</div>
                  )}

                  {headerNotifications.map((item) => (
                    <button
                      key={item._id}
                      className={`header-notification-item ${item.isRead ? 'is-read' : 'is-unread'}`}
                      onClick={() => {
                        markNotificationFromHeader(item._id);
                        openNotificationTarget(item);
                      }}
                    >
                      <div className="header-notification-title">{item.title || 'Untitled notification'}</div>
                      <div className="header-notification-message">{item.message || 'No message'}</div>
                    </button>
                  ))}
                </div>

                <button className="header-notification-view-all" onClick={openNotificationsPage}>
                  View all notifications
                </button>
              </div>
            )}
          </div>

          <button
            className="modern-header-logout-btn"
            onClick={() => {
              window.localStorage.clear();
              window.location.reload();
            }}
          >
            <span style={{marginRight: 8, display: 'inline-block', verticalAlign: 'middle'}}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M10 5h9a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-9v-2h8V7h-8Zm-4.5 2.5L9 11H3v2h6l-3.5 3.5 1.4 1.4L12 12 6.9 7Z" fill="#fff"/></svg>
            </span>
            Logout
          </button>
        </div>
      </header>

      <div className="app-content">
        <main>
          {currentPage === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
          {currentPage === 'myhealth' && <MyHealthPage onSelect={handleNavigate} />}
          {currentPage === 'record' && <RecordDataPage onNavigate={handleNavigate} />}
          {currentPage === 'profile' && (
            <ProfilePage
              isSetup={user && !user.profileCompleted}
              onComplete={() => setCurrentPage('dashboard')}
            />
          )}
          {currentPage === 'medicine' && <MedicineSearchPage />}
          {currentPage === 'symptoms' && <SymptomAnalyzerPage />}
          {currentPage === 'risk' && <RiskDashboardPage />}
          {currentPage === 'medications' && <MedicationTrackerPage />}
          {currentPage === 'doctors' && <DoctorFinderPage />}
          {currentPage === 'fitness' && <FitnessPage />}
          {currentPage === 'healthresources' && <HealthResourcesPage />}
          {currentPage === 'notifications' && <NotificationsPage onNavigate={handleNavigate} />}
          {currentPage === 'weekly-report' && <WeeklyReportPage onNavigate={handleNavigate} />}
          {currentPage === 'feedback' && <FeedbackPage />}
          {currentPage === 'admin' && <AdminPage activeSection="users" />}
        </main>

        <footer className="app-footer">
          <p>
            &copy; 2026 Digital Health Guidance Platform. This platform provides general health guidance only. Not a substitute for professional medical advice.
          </p>
        </footer>
      </div>

      {/* Floating Chat Widget */}
      <ChatWidget />
    </div>
  );
}

export default App;

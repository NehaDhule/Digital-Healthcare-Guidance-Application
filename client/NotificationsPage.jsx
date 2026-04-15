import React, { useEffect, useMemo, useState } from 'react';
import healthApiService from './healthApiService';
import './App.css';

const formatTime = (value) => {
  if (!value) return 'Unknown time';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return 'Unknown time';
  return dt.toLocaleString();
};

const NotificationsPage = ({ onNavigate }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await healthApiService.getMyNotifications({ limit: 100 });
      setItems(Array.isArray(response?.data) ? response.data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load notifications.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const unreadCount = useMemo(() => items.filter((item) => !item.isRead).length, [items]);

  const markOneAsRead = async (id) => {
    if (!id) return;
    try {
      await healthApiService.markNotificationRead(id);
      setItems((prev) => prev.map((item) => (item._id === id ? { ...item, isRead: true } : item)));
    } catch (err) {
      setError(err?.message || 'Unable to mark this notification as read.');
    }
  };

  const openTarget = async(item) => {
    if (!item) return;
    if (!item.isRead) {
      await markOneAsRead(item._id);
    }

    if (item?.meta?.route === 'weekly-report' && onNavigate) {
      onNavigate('weekly-report');
      return;
    }
  };

  const markAllAsRead = async () => {
    try {
      setUpdating(true);
      setError('');
      await healthApiService.markAllNotificationsRead();
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    } catch (err) {
      setError(err?.message || 'Unable to mark all as read.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="np-page">
      <div className="page-banner" style={{ '--banner-accent': '#ea580c' }}>
        <span className="page-banner-icon">🔔</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Notifications</h2>
          <p className="page-banner-sub">Announcements and alerts shared by the admin team.</p>
        </div>
        <div className="np-banner-actions">
          <span className="np-unread-pill">Unread: {unreadCount}</span>
          <button className="np-action-btn" onClick={markAllAsRead} disabled={updating || unreadCount === 0}>
            {updating ? 'Marking...' : 'Mark All Read'}
          </button>
        </div>
      </div>

      {loading && <div className="np-empty">Loading notifications...</div>}
      {!loading && error && <div className="np-error">{error}</div>}

      {!loading && !items.length && (
        <div className="np-empty">No notifications yet.</div>
      )}

      {!loading && items.length > 0 && (
        <div className="np-list">
          {items.map((item) => (
            <div key={item._id} className={`np-item ${item.isRead ? 'is-read' : 'is-unread'}`}>
              <div className="np-item-head">
                <h3>{item.title || 'Untitled notification'}</h3>
                <span>{formatTime(item.createdAt)}</span>
              </div>
              <p>{item.message || 'No message provided.'}</p>
              {item?.meta?.route === 'weekly-report' && (
                <button className="np-mark-btn" onClick={() => openTarget(item)}>
                  Open Weekly Report
                </button>
              )}
              {!item.isRead && (
                <button className="np-mark-btn" onClick={() => markOneAsRead(item._id)}>
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;

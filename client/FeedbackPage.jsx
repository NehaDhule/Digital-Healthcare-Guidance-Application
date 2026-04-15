import React, { useEffect, useMemo, useState } from 'react';
import healthApiService from './healthApiService';
import './App.css';

const FeedbackPage = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    type: 'feedback',
    subject: '',
    message: '',
  });

  const loadMine = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await healthApiService.getMyFeedback();
      setItems(Array.isArray(response?.data) ? response.data : []);
    } catch (err) {
      setItems([]);
      setError(err?.message || 'Unable to load your feedback history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMine();
  }, []);

  const counts = useMemo(() => ({
    total: items.length,
    open: items.filter((x) => ['open', 'in_progress'].includes(x.status)).length,
    resolved: items.filter((x) => x.status === 'resolved').length,
  }), [items]);

  const submit = async () => {
    if (!form.subject.trim() || !form.message.trim()) {
      setError('Subject and message are required.');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      setNotice('');
      await healthApiService.submitFeedback({
        type: form.type,
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setForm({ type: 'feedback', subject: '', message: '' });
      setNotice('Submitted successfully. Admin will review and respond.');
      await loadMine();
    } catch (err) {
      setError(err?.message || 'Unable to submit right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ width: '100%', padding: '32px 40px 48px', boxSizing: 'border-box' }}>
      <div className="page-banner" style={{ '--banner-accent': '#ec4899' }}>
        <span className="page-banner-icon">💬</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Feedback & Queries</h2>
          <p className="page-banner-sub">Share platform feedback or send a query to admin. You can track responses below.</p>
        </div>
      </div>

      {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: 10, marginBottom: 12 }}>{error}</div>}
      {notice && <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: '10px 12px', borderRadius: 10, marginBottom: 12 }}>{notice}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 14 }}>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#fff', padding: 12 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>Total Tickets</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#0f172a' }}>{counts.total}</div>
        </div>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#fff', padding: 12 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>Open / In Progress</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#b45309' }}>{counts.open}</div>
        </div>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#fff', padding: 12 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>Resolved</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#166534' }}>{counts.resolved}</div>
        </div>
      </div>

      <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#fff', padding: 14, marginBottom: 14 }}>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Send Feedback / Query</div>
        <div style={{ display: 'grid', gap: 10, maxWidth: 760 }}>
          <select value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
            <option value="feedback">Feedback</option>
            <option value="complaint">Query / Complaint</option>
          </select>
          <input value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))} placeholder="Subject" style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }} />
          <textarea value={form.message} onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))} placeholder="Describe your feedback or query" rows={5} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontFamily: 'inherit' }} />
          <button onClick={submit} disabled={submitting} style={{ border: 0, width: 'fit-content', background: '#ec4899', color: '#fff', borderRadius: 8, padding: '8px 12px', cursor: submitting ? 'not-allowed' : 'pointer' }}>
            {submitting ? 'Submitting...' : 'Submit to Admin'}
          </button>
        </div>
      </div>

      <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#fff', padding: 14 }}>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Your Previous Queries & Feedback</div>
        {loading ? (
          <div style={{ color: '#64748b' }}>Loading history...</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {items.map((item) => (
              <div key={item._id} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 700 }}>{item.subject || 'Untitled'}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</div>
                </div>
                <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>{item.type || 'feedback'} | status: {item.status || 'open'}</div>
                <div style={{ marginTop: 6, color: '#334155' }}>{item.message || 'No message'}</div>
                {item.adminResponse ? (
                  <div style={{ marginTop: 8, border: '1px solid #bfdbfe', background: '#eff6ff', borderRadius: 8, padding: 8 }}>
                    <div style={{ fontSize: 12, color: '#1d4ed8', marginBottom: 4 }}>Admin Response</div>
                    <div style={{ color: '#1e3a8a' }}>{item.adminResponse}</div>
                  </div>
                ) : (
                  <div style={{ marginTop: 8, color: '#64748b', fontSize: 13 }}>Awaiting admin response.</div>
                )}
              </div>
            ))}
            {!items.length && <div style={{ color: '#64748b' }}>No feedback submitted yet.</div>}
          </div>
        )}
      </div>
    </div>
  );
};

export default FeedbackPage;

import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import healthApiService from './healthApiService';
import './App.css';

const DASH = '-';

const formatValue = (value, suffix = '') => {
  if (typeof value !== 'number' || Number.isNaN(value)) return DASH;
  return `${value}${suffix}`;
};

const formatDateLabel = (value) => {
  if (!value) return 'Unknown';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return 'Unknown';
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

const WeeklyReportPage = ({ onNavigate }) => {
  const [latestReport, setLatestReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadWeeklyReports = async () => {
    setLoading(true);
    setError('');

    try {
      const [latestResponse, historyResponse] = await Promise.all([
        healthApiService.getLatestWeeklyReport({ autoGenerate: true }),
        healthApiService.getWeeklyReportHistory({ limit: 16 }),
      ]);

      setLatestReport(latestResponse?.data || null);
      setHistory(Array.isArray(historyResponse?.data) ? historyResponse.data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load weekly reports.');
      setLatestReport(null);
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeeklyReports();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');

    try {
      await healthApiService.generateWeeklyReport({ force: true });
      await loadWeeklyReports();
    } catch (err) {
      setError(err?.message || 'Unable to generate weekly report.');
    } finally {
      setGenerating(false);
    }
  };

  const insightRows = useMemo(() => {
    if (!latestReport?.aiInsights) return [];
    const ai = latestReport.aiInsights;
    return [
      { title: 'Wins', items: Array.isArray(ai.wins) ? ai.wins : [] },
      { title: 'Concerns', items: Array.isArray(ai.concerns) ? ai.concerns : [] },
      { title: 'Recommendations', items: Array.isArray(ai.recommendations) ? ai.recommendations : [] },
      { title: 'Next Week Goals', items: Array.isArray(ai.nextWeekGoals) ? ai.nextWeekGoals : [] },
    ];
  }, [latestReport]);

  const handleDownloadPdf = () => {
    if (!latestReport) return;

    const doc = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
    let y = 40;
    const lineGap = 16;

    const addLine = (text = '', size = 11, isBold = false) => {
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setFontSize(size);
      const lines = doc.splitTextToSize(String(text), 520);
      doc.text(lines, 40, y);
      y += lines.length * lineGap;
      if (y > 760) {
        doc.addPage();
        y = 40;
      }
    };

    addLine('Weekly Health Analysis Report', 18, true);
    addLine(`Week: ${latestReport.weekLabel || DASH}`, 11, false);
    addLine(`Score: ${latestReport.weeklyScore ?? DASH}/100 | Risk: ${latestReport.riskLevel || DASH}`, 11, false);
    addLine('', 10, false);

    addLine('AI Summary', 13, true);
    addLine(latestReport.aiInsights?.summary || 'No summary available.');
    addLine('', 10, false);

    addLine('7-Day Timeline', 13, true);
    (latestReport.dailyTimeline || []).forEach((day) => {
      addLine(
        `${formatDateLabel(day.date)} | Steps: ${formatValue(day.steps)} | HR: ${formatValue(day.heartRate, ' bpm')} | Sleep: ${formatValue(day.sleepHours, ' h')} | Exercise: ${formatValue(day.exerciseMinutes, ' min')}`
      );
    });

    addLine('', 10, false);

    insightRows.forEach((section) => {
      addLine(section.title, 12, true);
      if (!section.items.length) {
        addLine('No points available.');
      } else {
        section.items.forEach((item) => addLine(`- ${item}`));
      }
      addLine('', 10, false);
    });

    doc.save(`weekly-report-${latestReport.weekStart?.slice(0, 10) || 'report'}.pdf`);
  };

  const openReport = async (reportId) => {
    if (!reportId) return;
    try {
      const response = await healthApiService.getWeeklyReportById(reportId);
      setLatestReport(response?.data || null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err?.message || 'Unable to open selected report.');
    }
  };

  return (
    <div className="wr-page">
      <div className="page-banner" style={{ '--banner-accent': '#0ea5e9' }}>
        <span className="page-banner-icon">🗓️</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Weekly Report</h2>
          <p className="page-banner-sub">AI-assisted weekly analysis with all 7-day health data, trends, actions, and downloadable PDF.</p>
        </div>
        <div className="wr-banner-actions">
          <button className="wr-btn secondary" onClick={handleGenerate} disabled={generating}>
            {generating ? 'Generating...' : 'Generate This Week Report'}
          </button>
          <button className="wr-btn" onClick={handleDownloadPdf} disabled={!latestReport}>
            Download PDF
          </button>
        </div>
      </div>

      {error && <div className="wr-error">{error}</div>}
      {loading && <div className="wr-empty">Loading weekly report...</div>}

      {!loading && latestReport && (
        <>
          <div className="wr-top-grid">
            <div className="wr-card">
              <h3>This Week Health Score</h3>
              <div className="wr-score-row">
                <div className="wr-score">{latestReport.weeklyScore ?? DASH}<span>/100</span></div>
                <div className={`wr-risk risk-${String(latestReport.riskLevel || '').toLowerCase()}`}>{latestReport.riskLevel || DASH}</div>
              </div>
              <p className="wr-week-label">{latestReport.weekLabel || DASH}</p>
              <p className="wr-source-count">Data entries used: {latestReport.sourceRecordsCount ?? 0}</p>
            </div>

            <div className="wr-card">
              <h3>AI Weekly Summary</h3>
              <p>{latestReport.aiInsights?.summary || 'No summary available for this week.'}</p>
              <button className="wr-link-btn" onClick={() => onNavigate && onNavigate('dashboard')}>Go to Dashboard</button>
            </div>
          </div>

          <div className="wr-card">
            <h3>All 7 Days Data Timeline</h3>
            <div className="wr-timeline">
              {(latestReport.dailyTimeline || []).map((day) => (
                <div key={day.date} className="wr-day">
                  <h4>{formatDateLabel(day.date)}</h4>
                  <div>Steps: <b>{formatValue(day.steps)}</b></div>
                  <div>Heart Rate: <b>{formatValue(day.heartRate, ' bpm')}</b></div>
                  <div>Sleep: <b>{formatValue(day.sleepHours, ' hrs')}</b></div>
                  <div>Exercise: <b>{formatValue(day.exerciseMinutes, ' min')}</b></div>
                  <div>Water: <b>{formatValue(day.waterIntake, ' L')}</b></div>
                  <div>Stress: <b>{formatValue(day.stressLevel)}</b></div>
                  <div>SpO2: <b>{formatValue(day.bloodOxygenLevel, '%')}</b></div>
                  <div>Temp: <b>{formatValue(day.bodyTemperature, ' °')}</b></div>
                  <div>Weight: <b>{formatValue(day.weight, ' kg')}</b></div>
                </div>
              ))}
            </div>
          </div>

          <div className="wr-insights-grid">
            {insightRows.map((section) => (
              <div key={section.title} className="wr-card">
                <h3>{section.title}</h3>
                {!section.items.length && <p className="wr-empty">No items available.</p>}
                {section.items.length > 0 && (
                  <ul className="wr-list">
                    {section.items.map((item, idx) => <li key={`${section.title}-${idx}`}>{item}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {!loading && history.length > 0 && (
        <div className="wr-card">
          <h3>Past Weekly Reports</h3>
          <div className="wr-history-list">
            {history.map((item) => (
              <button key={item._id} className="wr-history-item" onClick={() => openReport(item._id)}>
                <span>{item.weekLabel || DASH}</span>
                <span>Score: {item.weeklyScore ?? DASH}/100</span>
                <span className={`wr-chip risk-${String(item.riskLevel || '').toLowerCase()}`}>{item.riskLevel || DASH}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default WeeklyReportPage;

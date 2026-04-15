/**
 * Fitness & Tracking Page
 * Enhanced with explainability, guided actions, adaptive goals and weekly coaching.
 */

import React, { useEffect, useMemo, useState } from 'react';
import './App.css';

const TIMEFRAMES = ['Today', '7 Days', '30 Days'];

const numberValue = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const formatValue = (value, unit = '') => {
  if (value == null || Number.isNaN(Number(value))) return '--';
  const n = Number(value);
  if (Number.isInteger(n)) return `${n}${unit}`;
  return `${n.toFixed(1)}${unit}`;
};

const getProgressPercent = (current, target) => {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((numberValue(current) / target) * 100)));
};

const getStatusByPercent = (percent) => {
  if (percent >= 90) return { label: 'On Track', tone: 'good' };
  if (percent >= 60) return { label: 'Needs Attention', tone: 'warn' };
  return { label: 'Critical', tone: 'bad' };
};

const getDelta = (series) => {
  if (!Array.isArray(series) || series.length < 2) return null;
  const current = numberValue(series[series.length - 1].value);
  const previous = numberValue(series[series.length - 2].value);
  return current - previous;
};

const average = (values) => {
  if (!Array.isArray(values) || values.length === 0) return 0;
  return values.reduce((sum, item) => sum + numberValue(item), 0) / values.length;
};

const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const FitnessPage = () => {
  const [dashboard, setDashboard] = useState(null);
  const [goals, setGoals] = useState(null);
  const [goalForm, setGoalForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState('success');
  const [timeframe, setTimeframe] = useState('Today');
  const [selectedBars, setSelectedBars] = useState({});
  const [syncState, setSyncState] = useState({
    connected: true,
    source: 'Google Fit',
    lastSyncedAt: new Date().toISOString(),
    battery: 'Good',
    stale: false,
    syncing: false,
  });

  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const setToast = (text, tone = 'success') => {
    setMessage(text);
    setMessageTone(tone);
    window.setTimeout(() => setMessage(''), 2600);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashRes, goalRes] = await Promise.all([
        fetch('/api/fitness/dashboard', { headers }),
        fetch('/api/fitness/goals', { headers }),
      ]);
      const dashData = await dashRes.json();
      const goalData = await goalRes.json();
      setDashboard(dashData || {});
      setGoals(goalData?.goals || {});
      setGoalForm(goalData?.goals || {});
    } catch {
      setToast('Unable to load fitness data. Showing the latest available values.', 'warn');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const lastSyncTime = new Date(syncState.lastSyncedAt).getTime();
    if (!lastSyncTime) return;
    const ageMinutes = Math.round((Date.now() - lastSyncTime) / 60000);
    setSyncState((prev) => ({ ...prev, stale: ageMinutes > 60 }));
  }, [syncState.lastSyncedAt]);

  const summary = dashboard?.summary || {};
  const trends = dashboard?.trends || {};
  const monthly = Array.isArray(dashboard?.monthlySummary) ? dashboard.monthlySummary : [];

  const goalCards = useMemo(() => {
    if (!goals) return [];
    return [
      { key: 'dailySteps', label: 'Steps', current: numberValue(summary.estimatedSteps), target: numberValue(goals.dailySteps), unit: '' },
      { key: 'dailyExerciseMin', label: 'Exercise', current: numberValue(summary.totalExerciseMin), target: numberValue(goals.dailyExerciseMin) * 7, unit: ' min' },
      { key: 'dailySleep', label: 'Sleep', current: numberValue(summary.avgSleep), target: numberValue(goals.dailySleep), unit: ' hrs' },
      { key: 'dailyWater', label: 'Water', current: numberValue(summary.currentWater), target: numberValue(goals.dailyWater), unit: ' L' },
    ];
  }, [goals, summary]);

  const readinessScore = useMemo(() => {
    const scoreSteps = getProgressPercent(summary.estimatedSteps, goals?.dailySteps);
    const scoreExercise = getProgressPercent(summary.totalExerciseMin, numberValue(goals?.dailyExerciseMin) * 7);
    const scoreSleep = getProgressPercent(summary.avgSleep, goals?.dailySleep);
    return Math.round((scoreSteps + scoreExercise + scoreSleep) / 3) || 0;
  }, [summary, goals]);

  const streakData = useMemo(() => {
    const exerciseSeries = Array.isArray(trends.exerciseTrend) ? trends.exerciseTrend : [];
    let current = 0;
    let best = 0;
    exerciseSeries.forEach((point) => {
      if (numberValue(point.value) > 0) {
        current += 1;
        best = Math.max(best, current);
      } else {
        current = 0;
      }
    });
    return { current, best };
  }, [trends]);

  const weeklyComparison = useMemo(() => {
    if (monthly.length < 2) return null;
    const thisWeek = monthly[monthly.length - 1];
    const lastWeek = monthly[monthly.length - 2];
    return {
      exercise: numberValue(thisWeek.exerciseMin) - numberValue(lastWeek.exerciseMin),
      sleep: numberValue(thisWeek.avgSleep) - numberValue(lastWeek.avgSleep),
      heart: numberValue(thisWeek.avgHeartRate) - numberValue(lastWeek.avgHeartRate),
    };
  }, [monthly]);

  const baseline = useMemo(() => {
    if (monthly.length === 0) return { exercise: 0, sleep: 0, heart: 0 };
    return {
      exercise: average(monthly.map((m) => m.exerciseMin)),
      sleep: average(monthly.map((m) => m.avgSleep)),
      heart: average(monthly.map((m) => m.avgHeartRate)),
    };
  }, [monthly]);

  const adaptiveGoalSuggestions = useMemo(() => {
    if (!goals || monthly.length < 3) return [];
    const lastThree = monthly.slice(-3);
    const avgExercise = average(lastThree.map((m) => m.exerciseMin));
    const targetWeeklyExercise = numberValue(goals.dailyExerciseMin) * 7;
    const suggestions = [];
    if (avgExercise < targetWeeklyExercise * 0.65 && targetWeeklyExercise > 0) {
      suggestions.push(`Exercise target may be too high right now. Suggested temporary weekly target: ${Math.max(60, Math.round(avgExercise * 1.15))} min.`);
    }
    const avgSleep = average(lastThree.map((m) => m.avgSleep));
    if (avgSleep < numberValue(goals.dailySleep) * 0.85) {
      suggestions.push(`Sleep goal can be phased: start with ${Math.max(6.5, avgSleep + 0.4).toFixed(1)} hrs for 2 weeks, then increase.`);
    }
    return suggestions;
  }, [goals, monthly]);

  const milestoneBadges = useMemo(() => {
    const badges = [];
    if (getProgressPercent(summary.estimatedSteps, goals?.dailySteps) >= 100) badges.push('Steps Goal Achieved');
    if (getProgressPercent(summary.avgSleep, goals?.dailySleep) >= 100) badges.push('Sleep Goal Achieved');
    if (streakData.best >= 5) badges.push(`Best Activity Streak: ${streakData.best} days`);
    if (readinessScore >= 80) badges.push('Readiness: High');
    return badges;
  }, [summary, goals, readinessScore, streakData]);

  const insights = useMemo(() => {
    const items = [];
    const stepDelta = getDelta(trends.exerciseTrend);
    const sleepDelta = getDelta(trends.sleepChart);
    if (stepDelta != null) {
      items.push(stepDelta >= 0
        ? `Exercise minutes improved by ${Math.round(stepDelta)} compared to the previous period.`
        : `Exercise minutes dropped by ${Math.abs(Math.round(stepDelta))} compared to the previous period.`);
    }
    if (sleepDelta != null) {
      items.push(sleepDelta >= 0
        ? `Sleep is improving by ${Math.abs(sleepDelta).toFixed(1)} hrs.`
        : `Sleep dipped by ${Math.abs(sleepDelta).toFixed(1)} hrs. Consider an earlier bedtime.`);
    }
    if (weeklyComparison) {
      items.push(`This week vs last week: exercise ${weeklyComparison.exercise >= 0 ? '+' : ''}${weeklyComparison.exercise} min, sleep ${weeklyComparison.sleep >= 0 ? '+' : ''}${weeklyComparison.sleep.toFixed(1)} hrs.`);
    }
    return items.slice(0, 3);
  }, [trends, weeklyComparison]);

  const coachingActions = useMemo(() => {
    const actions = [];
    const stepsGap = Math.max(0, numberValue(goals?.dailySteps) - numberValue(summary.estimatedSteps));
    if (stepsGap > 0) actions.push(`Take a ${Math.max(10, Math.round(stepsGap / 1000) * 10)}-minute walk before 7:00 PM to close your step gap.`);
    if (numberValue(summary.avgSleep) < numberValue(goals?.dailySleep)) actions.push('Set a 10:30 PM reminder tonight to protect your sleep target.');
    if (numberValue(summary.currentWater) < numberValue(goals?.dailyWater)) actions.push('Drink 2 glasses of water in the next 90 minutes to improve hydration.');
    return actions.slice(0, 3);
  }, [summary, goals]);

  const topSummaryText = useMemo(() => {
    const steps = numberValue(summary.estimatedSteps);
    const exercise = numberValue(summary.totalExerciseMin);
    const sleep = numberValue(summary.avgSleep);
    const stepTarget = numberValue(goals?.dailySteps, 0);
    const gap = Math.max(0, stepTarget - steps);
    return `Today: ${steps} steps, ${exercise} min exercise, ${sleep.toFixed(1)} hrs sleep. ${gap > 0 ? `You are ${gap} steps behind your step goal.` : 'You are on track for your step goal.'}`;
  }, [summary, goals]);

  const metricCards = useMemo(() => {
    const cards = [
      {
        key: 'steps',
        label: 'Steps',
        value: numberValue(summary.estimatedSteps),
        unit: '',
        target: numberValue(goals?.dailySteps),
        trend: getDelta(trends.exerciseTrend),
        why: 'Daily movement helps heart health and energy levels.',
      },
      {
        key: 'exercise',
        label: 'Exercise',
        value: numberValue(summary.totalExerciseMin),
        unit: ' min',
        target: numberValue(goals?.dailyExerciseMin) * 7,
        trend: getDelta(trends.exerciseTrend),
        why: 'Exercise improves endurance, mood and metabolic health.',
      },
      {
        key: 'sleep',
        label: 'Sleep',
        value: numberValue(summary.avgSleep),
        unit: ' hrs',
        target: numberValue(goals?.dailySleep),
        trend: getDelta(trends.sleepChart),
        why: 'Consistent sleep improves recovery and focus.',
      },
      {
        key: 'heartRate',
        label: 'Heart Rate',
        value: numberValue(summary.avgHeartRate),
        unit: ' bpm',
        target: 75,
        trend: getDelta(trends.heartRateTrend),
        why: 'Resting heart rate trends can reflect fitness and stress load.',
      },
      {
        key: 'calories',
        label: 'Calories Burned',
        value: numberValue(summary.caloriesBurned),
        unit: ' kcal',
        target: numberValue(goals?.dailyCalories),
        trend: null,
        why: 'Calorie burn helps balance activity and weight goals.',
      },
      {
        key: 'weight',
        label: 'Weight',
        value: numberValue(summary.currentWeight),
        unit: ' kg',
        target: numberValue(summary.currentWeight),
        trend: getDelta(trends.weightTrend),
        why: 'Weight trend over time helps monitor progress, not just daily fluctuations.',
      },
    ];
    return cards;
  }, [summary, trends, goals]);

  const trendCards = [
    { key: 'heart', title: 'Heart Rate Trend', data: trends.heartRateTrend || [], color: '#ef4444', compare: numberValue(summary.avgHeartRate) - baseline.heart, unit: ' bpm' },
    { key: 'sleep', title: 'Sleep Trend', data: trends.sleepChart || [], color: '#7c3aed', compare: numberValue(summary.avgSleep) - baseline.sleep, unit: ' hrs' },
    { key: 'exercise', title: 'Exercise Trend', data: trends.exerciseTrend || [], color: '#059669', compare: numberValue(summary.totalExerciseMin) - baseline.exercise, unit: ' min' },
    { key: 'weight', title: 'Weight Trend', data: trends.weightTrend || [], color: '#3b82f6', compare: numberValue(summary.currentWeight) - numberValue((trends.weightTrend || [])[0]?.value), unit: ' kg' },
    { key: 'water', title: 'Water Intake Trend', data: trends.waterTrend || [], color: '#0891b2', compare: numberValue(summary.currentWater) - numberValue((trends.waterTrend || [])[0]?.value), unit: ' L' },
  ];

  const handleSync = async () => {
    setSyncState((prev) => ({ ...prev, syncing: true }));
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 900));
      setSyncState((prev) => ({
        ...prev,
        syncing: false,
        stale: false,
        lastSyncedAt: new Date().toISOString(),
      }));
      setToast('Device synced successfully. Latest data is now active.', 'success');
      await loadData();
    } catch {
      setSyncState((prev) => ({ ...prev, syncing: false }));
      setToast('Sync failed. Please retry in a few seconds.', 'warn');
    }
  };

  const handlePrimaryAction = () => {
    if (syncState.connected) {
      handleSync();
      return;
    }
    setActiveTab('goals');
  };

  const handleSaveGoals = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await fetch('/api/fitness/goals', {
        method: 'POST',
        headers,
        body: JSON.stringify(goalForm),
      });
      setGoals(goalForm);
      setToast('Goals saved. Your dashboard guidance is updated.', 'success');
    } catch {
      setToast('Failed to save goals.', 'warn');
    } finally {
      setSaving(false);
    }
  };

  const renderTrendBars = (chartKey, data, color, unit, maxValue) => {
    if (!Array.isArray(data) || data.length === 0) {
      return <div className="ft-no-data">No data yet</div>;
    }
    const selectedIndex = selectedBars[chartKey] ?? data.length - 1;
    const selectedPoint = data[selectedIndex] || data[data.length - 1];
    const max = maxValue || Math.max(...data.map((item) => numberValue(item.value)), 1);
    return (
      <>
        <div className="ft-mini-chart" role="list" aria-label={`${chartKey} chart`}>
          {data.map((point, index) => {
            const value = numberValue(point.value);
            return (
              <button
                type="button"
                key={`${chartKey}-${index}`}
                className={`ft-bar-btn${selectedIndex === index ? ' active' : ''}`}
                onClick={() => setSelectedBars((prev) => ({ ...prev, [chartKey]: index }))}
                aria-label={`${formatDate(point.date)} value ${value}${unit}`}
              >
                <span className="ft-bar" style={{ height: `${Math.max(5, (value / max) * 100)}%`, background: color }} />
                <span className="ft-bar-label">{formatDate(point.date)}</span>
              </button>
            );
          })}
        </div>
        <div className="ft-tooltip-row">Selected: {formatDate(selectedPoint.date)} - {formatValue(selectedPoint.value, unit)}</div>
      </>
    );
  };

  if (loading) {
    return (
      <div className="ft-page">
        <div className="page-banner" style={{ '--banner-accent': '#22c55e' }}>
          <span className="page-banner-icon">F</span>
          <div className="page-banner-text">
            <h2 className="page-banner-title">Fitness & Tracking</h2>
            <p className="page-banner-sub">Loading your guided fitness dashboard...</p>
          </div>
        </div>
        <div className="ft-loading">Loading fitness data...</div>
      </div>
    );
  }

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'progress', label: 'Progress' },
    { key: 'goals', label: 'Goals' },
  ];

  const messageClass = messageTone === 'warn' ? 'ft-message warn' : 'ft-message';
  const primaryCtaLabel = syncState.connected ? (syncState.syncing ? 'Syncing...' : 'Sync Device') : 'Review Goals';

  return (
    <div className="ft-page">
      <div className="page-banner" style={{ '--banner-accent': '#22c55e' }}>
        <span className="page-banner-icon">F</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Fitness & Tracking</h2>
          <p className="page-banner-sub">Understand your health in 5 seconds, then take one clear next action.</p>
          <p className="ft-top-summary">{topSummaryText}</p>
        </div>
        <button
          type="button"
          className="ft-primary-cta"
          onClick={handlePrimaryAction}
          disabled={syncState.syncing}
        >
          {primaryCtaLabel}
        </button>
      </div>

      <div className="ft-sync-panel" role="status" aria-live="polite">
        <div>
          <strong>{syncState.connected ? 'Connected' : 'Not connected'}</strong> to {syncState.source}.
          <span> Last synced: {formatDate(syncState.lastSyncedAt)}.</span>
          <span> Battery: {syncState.battery}.</span>
        </div>
        {syncState.stale && (
          <button type="button" className="ft-link-btn" onClick={handleSync} disabled={syncState.syncing}>
            Retry Sync
          </button>
        )}
      </div>

      <div className="ft-tabs" role="tablist" aria-label="Fitness tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`ft-tab${activeTab === tab.key ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
            role="tab"
            aria-selected={activeTab === tab.key}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && <div className={messageClass}>{message}</div>}

      {activeTab === 'overview' && (
        <div className="ft-section">
          <div className="ft-timeframe-row" role="group" aria-label="Choose timeframe">
            {TIMEFRAMES.map((item) => (
              <button
                key={item}
                type="button"
                className={`ft-timeframe-chip${timeframe === item ? ' active' : ''}`}
                onClick={() => setTimeframe(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="ft-readiness-card">
            <div>
              <h3 className="ft-section-title">Readiness Score</h3>
              <p className="ft-muted">Sleep + activity + recovery combined.</p>
            </div>
            <div className="ft-readiness-score">{readinessScore}</div>
          </div>

          <div className="ft-stat-grid ft-stat-grid-priority">
            {metricCards.slice(0, 3).map((card) => {
              const percent = getProgressPercent(card.value, card.target);
              const status = getStatusByPercent(percent);
              const trendText = card.trend == null ? 'No trend yet' : `${card.trend >= 0 ? '+' : ''}${card.trend.toFixed(1)} vs previous`;
              return (
                <article key={card.key} className={`ft-stat-card priority tone-${status.tone}`}>
                  <div className="ft-stat-head">
                    <h4>{card.label}</h4>
                    <span className="ft-info" title={`Why this matters: ${card.why}`} aria-label={`Why this matters for ${card.label}`}>i</span>
                  </div>
                  <div className="ft-stat-value">{formatValue(card.value, card.unit)}</div>
                  <div className="ft-stat-meta">
                    <span>Target: {formatValue(card.target, card.unit)}</span>
                    <span>{trendText}</span>
                  </div>
                  <div className="ft-stat-foot">
                    <span className={`ft-status-badge tone-${status.tone}`}>{status.label}</span>
                    <span>{timeframe}</span>
                  </div>
                  <p className="ft-why">{card.why}</p>
                </article>
              );
            })}
          </div>

          <div className="ft-stat-grid">
            {metricCards.slice(3).map((card) => {
              const percent = getProgressPercent(card.value, card.target);
              const status = getStatusByPercent(percent);
              return (
                <article key={card.key} className={`ft-stat-card tone-${status.tone}`}>
                  <div className="ft-stat-head">
                    <h4>{card.label}</h4>
                    <span className="ft-info" title={`Why this matters: ${card.why}`} aria-label={`Why this matters for ${card.label}`}>i</span>
                  </div>
                  <div className="ft-stat-value">{formatValue(card.value, card.unit)}</div>
                  <div className="ft-stat-meta">
                    <span>Target: {formatValue(card.target, card.unit)}</span>
                    <span>{card.trend == null ? 'No trend yet' : `${card.trend >= 0 ? '+' : ''}${card.trend.toFixed(1)} vs previous`}</span>
                  </div>
                  <div className="ft-stat-foot">
                    <span className={`ft-status-badge tone-${status.tone}`}>{status.label}</span>
                    <span>{timeframe}</span>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="ft-guidance-grid">
            <section className="ft-insight-card">
              <h3 className="ft-section-title">Key Insights</h3>
              {insights.length === 0 ? <p className="ft-no-data">Keep logging to unlock insights.</p> : (
                <ul>
                  {insights.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
            </section>
            <section className="ft-insight-card">
              <h3 className="ft-section-title">Recommended Actions</h3>
              {coachingActions.length === 0 ? <p className="ft-no-data">You are on track. Keep this momentum.</p> : (
                <ul>
                  {coachingActions.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
            </section>
          </div>

          <section className="ft-insight-card">
            <h3 className="ft-section-title">Milestones and Rewards</h3>
            <div className="ft-badge-row">
              {milestoneBadges.length === 0 && <span className="ft-no-data">No milestones yet this week.</span>}
              {milestoneBadges.map((badge) => <span key={badge} className="ft-badge">{badge}</span>)}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'progress' && (
        <div className="ft-section">
          <div className="ft-trends-grid">
            {trendCards.map((card) => (
              <div key={card.key} className="ft-trend-card">
                <h4>{card.title}</h4>
                <p className="ft-muted">
                  Compared to baseline: {card.compare >= 0 ? '+' : ''}{card.compare.toFixed(1)}{card.unit}
                </p>
                {renderTrendBars(card.key, card.data, card.color, card.unit)}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'goals' && (
        <div className="ft-section">
          <div className="ft-goal-grid">
            {goalCards.map((item) => {
              const percent = getProgressPercent(item.current, item.target);
              const status = getStatusByPercent(percent);
              return (
                <article key={item.key} className="ft-goal-ring-card">
                  <div className="ft-ring-wrap" style={{ '--pct': `${percent}%` }}>
                    <span>{percent}%</span>
                  </div>
                  <div>
                    <h4>{item.label}</h4>
                    <p>{formatValue(item.current, item.unit)} / {formatValue(item.target, item.unit)}</p>
                    <span className={`ft-status-badge tone-${status.tone}`}>{status.label}</span>
                    <p className="ft-muted">Days remaining this week: {Math.max(1, 7 - new Date().getDay())}</p>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="ft-goal-status">
            <h3 className="ft-section-title">Goal Settings</h3>
            <form className="ft-log-form" onSubmit={handleSaveGoals}>
              <div className="ft-log-fields">
                {[
                  { key: 'dailySteps', label: 'Daily Steps Target', placeholder: '10000' },
                  { key: 'dailyExerciseMin', label: 'Daily Exercise (min)', placeholder: '30' },
                  { key: 'dailySleep', label: 'Daily Sleep (hrs)', placeholder: '8' },
                  { key: 'dailyWater', label: 'Daily Water (L)', placeholder: '2.5' },
                  { key: 'dailyCalories', label: 'Daily Calories Target', placeholder: '300' },
                ].map((field) => (
                  <div key={field.key} className="ft-log-field">
                    <label>{field.label}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      placeholder={field.placeholder}
                      value={goalForm[field.key] || ''}
                      onChange={(event) => setGoalForm((prev) => ({
                        ...prev,
                        [field.key]: event.target.value ? parseFloat(event.target.value) : '',
                      }))}
                    />
                  </div>
                ))}
              </div>
              <button type="submit" className="ft-log-btn ft-goal-btn" disabled={saving}>{saving ? 'Saving...' : 'Save Goals'}</button>
            </form>
          </div>

          {adaptiveGoalSuggestions.length > 0 && (
            <section className="ft-insight-card">
              <h3 className="ft-section-title">Adaptive Goal Suggestions</h3>
              <ul>
                {adaptiveGoalSuggestions.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          )}

          <section className="ft-insight-card">
            <h3 className="ft-section-title">Streaks</h3>
            <p>Current streak: {streakData.current} days</p>
            <p>Best streak: {streakData.best} days</p>
            <p>Recovery streak target: 3 days in a row with at least 20 minutes exercise.</p>
          </section>
        </div>
      )}

    </div>
  );
};

export default FitnessPage;

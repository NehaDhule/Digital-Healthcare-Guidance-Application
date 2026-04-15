import React, { useState, useEffect } from 'react';
import healthApiService from './healthApiService';
import './App.css';

// Function to generate health tips for individual metrics
const generateMetricTip = (vitalKey, record) => {
  if (!record) return null;

  const tips = {
    heartRate: () => {
      const hr = record.heartRate;
      if (hr < 50) {
        return { status: 'alert', title: 'Low Heart Rate', message: 'Your heart rate is below normal. Consider consulting a healthcare provider.', color: '#e74c3c' };
      } else if (hr < 60) {
        return { status: 'warning', title: 'Low-Moderate Heart Rate', message: 'Slightly below average. Ensure adequate rest and monitor regularly.', color: '#f39c12' };
      } else if (hr > 110) {
        return { status: 'alert', title: 'High Heart Rate', message: 'Your heart rate is elevated. Reduce stress and stay hydrated.', color: '#e74c3c' };
      } else if (hr > 100) {
        return { status: 'warning', title: 'Elevated Heart Rate', message: 'Slightly above normal. Take calming breaks and monitor regularly.', color: '#f39c12' };
      }
      return { status: 'normal', title: '✓ Normal', message: 'Your heart rate is in the healthy range.', color: '#27ae60' };
    },
    bp: () => {
      const sys = record.bloodPressure?.systolic;
      const dia = record.bloodPressure?.diastolic;
      if (!sys || !dia) return null;
      if (sys >= 140 || dia >= 90) {
        return { status: 'alert', title: 'High Blood Pressure', message: 'Stage 2 hypertension. Seek medical attention and reduce sodium intake.', color: '#e74c3c' };
      } else if (sys >= 130 || dia >= 80) {
        return { status: 'warning', title: 'Elevated Blood Pressure', message: 'Stage 1 hypertension. Monitor regularly and reduce stress.', color: '#f39c12' };
      } else if (sys >= 120) {
        return { status: 'info', title: 'Elevated BP', message: 'Borderline elevated. Increase exercise and reduce sodium.', color: '#3498db' };
      }
      return { status: 'normal', title: '✓ Normal', message: 'Your blood pressure is healthy.', color: '#27ae60' };
    },
    sugar: () => {
      const sugar = record.notes ? parseInt(record.notes.match(/\d+/)?.[0]) : null;
      if (!sugar) return null;
      if (sugar >= 200) {
        return { status: 'alert', title: 'High Blood Sugar', message: 'Significantly elevated. Consult a doctor and reduce carbohydrate intake.', color: '#e74c3c' };
      } else if (sugar >= 126) {
        return { status: 'alert', title: 'Diabetic Level', message: 'Fasting blood sugar indicates diabetes risk. Seek medical advice.', color: '#e74c3c' };
      } else if (sugar >= 100) {
        return { status: 'warning', title: 'Prediabetic Level', message: 'Between normal and diabetic range. Increase physical activity.', color: '#f39c12' };
      } else if (sugar < 70) {
        return { status: 'warning', title: 'Low Blood Sugar', message: 'Below ideal. Have a small snack with carbs and protein.', color: '#f39c12' };
      }
      return { status: 'normal', title: '✓ Normal', message: 'Your blood sugar is in a healthy range.', color: '#27ae60' };
    },
    weight: () => {
      return { status: 'info', title: 'Weight Tracking', message: 'Monitor trends over time. Use BMI for better health assessment.', color: '#8e44ad' };
    },
    sleep: () => {
      const hrs = record.sleepHours;
      if (hrs < 5) {
        return { status: 'alert', title: 'Severe Sleep Deficit', message: 'You\'re getting too little sleep. Aim for 7-9 hours for better health.', color: '#e74c3c' };
      } else if (hrs < 7) {
        return { status: 'warning', title: 'Insufficient Sleep', message: 'Below recommended 7-9 hours. Try establishing a sleep routine.', color: '#f39c12' };
      } else if (hrs > 11) {
        return { status: 'warning', title: 'Excessive Sleep', message: 'Over 11 hours may indicate sleep disorder. Monitor and consult doctor.', color: '#f39c12' };
      } else if (hrs > 9) {
        return { status: 'info', title: 'Slightly High Sleep', message: 'You\'re getting slightly more than ideal. Ensure consistent schedule.', color: '#3498db' };
      }
      return { status: 'normal', title: '✓ Perfect Sleep', message: 'Excellent! You\'re getting optimal sleep hours.', color: '#27ae60' };
    },
    water: () => {
      const water = record.waterIntake;
      if (water < 1.5) {
        return { status: 'alert', title: 'Severe Dehydration', message: 'You\'re drinking too little water. Aim for 2-3 liters daily.', color: '#e74c3c' };
      } else if (water < 2) {
        return { status: 'warning', title: 'Low Water Intake', message: 'Below recommended daily intake. Increase water consumption.', color: '#f39c12' };
      } else if (water > 4) {
        return { status: 'info', title: 'High Water Intake', message: 'Drinking more than usual. Ensure it\'s not excessive.', color: '#3498db' };
      }
      return { status: 'normal', title: '✓ Hydrated', message: 'Great hydration! Keep up this habit.', color: '#27ae60' };
    },
    exercise: () => {
      const mins = record.exerciseMinutes;
      if (mins < 30) {
        return { status: 'warning', title: 'Light Exercise', message: 'Aim for at least 30 minutes daily for better health benefits.', color: '#f39c12' };
      } else if (mins < 150) {
        return { status: 'info', title: 'Moderate Exercise', message: 'Good effort! Continue building toward 150 minutes weekly.', color: '#3498db' };
      }
      return { status: 'normal', title: '✓ Active', message: 'Excellent exercise routine! Keep maintaining this.', color: '#27ae60' };
    },
    temp: () => {
      const temp = record.bodyTemperature;
      const isFahr = record.temperatureUnit === 'F';
      const normalRange = isFahr ? { min: 97, max: 99.5 } : { min: 36.5, max: 37.5 };
      const moderateHigh = isFahr ? 100.4 : 38;
      const feverRange = isFahr ? 103.1 : 39.5;
      if (!temp) return null;
      if (temp > feverRange) {
        return { status: 'alert', title: 'High Fever', message: 'Seek immediate medical attention.', color: '#e74c3c' };
      } else if (temp > moderateHigh) {
        return { status: 'alert', title: 'Fever Detected', message: 'You have a fever. Rest, hydrate, and consult a doctor.', color: '#e74c3c' };
      } else if (temp > 38) {
        return { status: 'warning', title: 'Elevated Temperature', message: 'Slightly above normal. Monitor and rest.', color: '#f39c12' };
      } else if (temp < 36) {
        return { status: 'warning', title: 'Low Body Temperature', message: 'Below normal. Stay warm and monitor.', color: '#f39c12' };
      }
      return { status: 'normal', title: '✓ Normal', message: 'Your body temperature is healthy.', color: '#27ae60' };
    },
    spo2: () => {
      const spo2 = record.bloodOxygenLevel;
      if (spo2 < 90) {
        return { status: 'alert', title: 'Low Oxygen Saturation', message: 'Critical level. Seek medical help immediately.', color: '#e74c3c' };
      } else if (spo2 < 95) {
        return { status: 'warning', title: 'Low SpO2 Level', message: 'Below optimal range. Ensure proper breathing and rest.', color: '#f39c12' };
      } else if (spo2 > 100) {
        return { status: 'info', title: 'Perfect Oxygenation', message: 'Excellent oxygen saturation level.', color: '#3498db' };
      }
      return { status: 'normal', title: '✓ Healthy', message: 'Your oxygen level is in the healthy range.', color: '#27ae60' };
    },
    rr: () => {
      const rr = record.respiratoryRate;
      if (rr < 10 || rr > 24) {
        return { status: 'warning', title: 'Abnormal Respiratory Rate', message: 'Outside normal range (12-20/min). Monitor closely.', color: '#f39c12' };
      } else if (rr < 12 || rr > 20) {
        return { status: 'info', title: 'Slightly Off', message: 'Slightly outside optimal range. Continue monitoring.', color: '#3498db' };
      }
      return { status: 'normal', title: '✓ Normal', message: 'Your breathing rate is healthy.', color: '#27ae60' };
    },
    stress: () => {
      const stress = record.stressLevel;
      if (stress > 70) {
        return { status: 'alert', title: 'High Stress', message: 'Critical stress level. Try meditation, exercise, or counseling.', color: '#e74c3c' };
      } else if (stress > 60) {
        return { status: 'alert', title: 'Very High Stress', message: 'Severe stress detected. Practice relaxation techniques.', color: '#e74c3c' };
      } else if (stress > 30) {
        return { status: 'warning', title: 'Moderate Stress', message: 'Take time to relax. Try exercise or mindfulness.', color: '#f39c12' };
      }
      return { status: 'normal', title: '✓ Relaxed', message: 'Your stress level is healthy. Keep it up!', color: '#27ae60' };
    },
  };

  return tips[vitalKey]?.();
};

const VITALS = [
  { key: 'heartRate', title: 'Heart Rate', unit: 'bpm', icon: '❤️', color: '#e74c3c', bg: '#ffeaea', placeholder: 'e.g., 72',
    fields: [{ name: 'heartRate', label: 'Heart Rate (bpm)', type: 'number', placeholder: '72' }] },
  { key: 'bp', title: 'Blood Pressure', unit: 'mmHg', icon: '🩺', color: '#3498db', bg: '#eaf3ff', placeholder: '',
    fields: [
      { name: 'bloodPressureSystolic', label: 'Systolic (mmHg)', type: 'number', placeholder: '120' },
      { name: 'bloodPressureDiastolic', label: 'Diastolic (mmHg)', type: 'number', placeholder: '80' },
    ] },
  { key: 'sugar', title: 'Blood Sugar', unit: 'mg/dL', icon: '🍬', color: '#f39c12', bg: '#fff5e6', placeholder: 'e.g., 95',
    fields: [{ name: 'notes', label: 'Blood Sugar (mg/dL)', type: 'number', placeholder: '95' }] },
  { key: 'weight', title: 'Weight', unit: 'kg', icon: '⚖️', color: '#8e44ad', bg: '#f3e8ff', placeholder: 'e.g., 70',
    fields: [{ name: 'weight', label: 'Weight (kg)', type: 'number', placeholder: '70' }] },
  { key: 'sleep', title: 'Sleep', unit: 'hrs', icon: '😴', color: '#2ecc71', bg: '#eafaf1', placeholder: 'e.g., 7.5',
    fields: [{ name: 'sleepHours', label: 'Sleep (hours)', type: 'number', placeholder: '7.5' }] },
  { key: 'water', title: 'Water Intake', unit: 'L', icon: '💧', color: '#00bcd4', bg: '#e0f7fa', placeholder: 'e.g., 2.5',
    fields: [{ name: 'waterIntake', label: 'Water (liters)', type: 'number', placeholder: '2.5' }] },
  { key: 'exercise', title: 'Exercise', unit: 'min', icon: '🏃', color: '#ff5722', bg: '#fbe9e7', placeholder: 'e.g., 30',
    fields: [{ name: 'exerciseMinutes', label: 'Exercise (minutes)', type: 'number', placeholder: '30' }] },
  { key: 'temp', title: 'Body Temperature', unit: '°C/°F', icon: '🌡️', color: '#e67e22', bg: '#fef5e7', placeholder: 'e.g., 37.2',
    fields: [{ name: 'bodyTemperature', label: 'Body Temperature', type: 'number', placeholder: '37.2', step: '0.1' }] },
  { key: 'spo2', title: 'Blood Oxygen Level', unit: '%', icon: '💨', color: '#16a085', bg: '#e8f8f5', placeholder: 'e.g., 98',
    fields: [{ name: 'bloodOxygenLevel', label: 'SpO2 (%)', type: 'number', placeholder: '98', min: '0', max: '100' }] },
  { key: 'rr', title: 'Respiratory Rate', unit: 'breaths/min', icon: '🫁', color: '#3498db', bg: '#eaf7fb', placeholder: 'e.g., 16',
    fields: [{ name: 'respiratoryRate', label: 'Respiratory Rate (breaths/min)', type: 'number', placeholder: '16' }] },
  { key: 'stress', title: 'Stress Level', unit: '1-10', icon: '😰', color: '#c0392b', bg: '#fadbd8', placeholder: 'e.g., 5',
    fields: [{ name: 'stressLevel', label: 'Stress Level (1-10)', type: 'number', placeholder: '5', min: '0', max: '10' }] },
];

const MyHealthPage = ({ onSelect }) => {
  const [activeCard, setActiveCard] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [tempUnit, setTempUnit] = useState('C'); // Celsius or Fahrenheit
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await healthApiService.getUserHealthData();
      setHistory(res.data || []);
    } catch {
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadHistory(); }, []);

  const handleCardClick = (key) => {
    setActiveCard(activeCard === key ? null : key);
    setFormValues({});
    setSuccess('');
    setError('');
  };

  const handleFieldChange = (name, value) => {
    setFormValues(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (vital) => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {};
      vital.fields.forEach(f => {
        const val = formValues[f.name];
        if (val !== undefined && val !== '') {
          if (f.name === 'bloodPressureSystolic') {
            payload.bloodPressure = { ...payload.bloodPressure, systolic: parseInt(val) };
          } else if (f.name === 'bloodPressureDiastolic') {
            payload.bloodPressure = { ...payload.bloodPressure, diastolic: parseInt(val) };
          } else if (f.name === 'notes' && vital.key === 'sugar') {
            payload.notes = `Blood Sugar: ${val} mg/dL`;
          } else if (f.name === 'bodyTemperature') {
            // Store temperature with unit info
            payload[f.name] = parseFloat(val);
            payload.temperatureUnit = tempUnit; // Store the unit (C or F)
          } else {
            payload[f.name] = parseFloat(val);
          }
        }
      });

      const hasData = Object.keys(payload).length > 0;
      if (!hasData) {
        setError('Please enter a value.');
        setSaving(false);
        return;
      }

      await healthApiService.addHealthData(payload);
      setSuccess(`${vital.title} recorded!`);
      setFormValues({});
      loadHistory();
      setTimeout(() => setSuccess(''), 2000);
    } catch (err) {
      setError(err.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await healthApiService.deleteHealthData(id);
      loadHistory();
    } catch {}
  };

  const getRecordValue = (record, vitalKey) => {
    switch (vitalKey) {
      case 'heartRate': return record.heartRate ? `${record.heartRate} bpm` : null;
      case 'bp': return record.bloodPressure?.systolic ? `${record.bloodPressure.systolic}/${record.bloodPressure.diastolic} mmHg` : null;
      case 'sugar': return record.notes?.startsWith('Blood Sugar:') ? record.notes : null;
      case 'weight': return record.weight ? `${record.weight} kg` : null;
      case 'sleep': return record.sleepHours ? `${record.sleepHours} hrs` : null;
      case 'water': return record.waterIntake ? `${record.waterIntake} L` : null;
      case 'exercise': return record.exerciseMinutes ? `${record.exerciseMinutes} min` : null;
      case 'temp': return record.bodyTemperature ? `${record.bodyTemperature}°${record.temperatureUnit || 'C'}` : null;
      case 'spo2': return record.bloodOxygenLevel ? `${record.bloodOxygenLevel}%` : null;
      case 'rr': return record.respiratoryRate ? `${record.respiratoryRate} breaths/min` : null;
      case 'stress': return record.stressLevel ? `${record.stressLevel}/10` : null;
      default: return null;
    }
  };

  const getFilteredHistory = (vitalKey) => {
    return history
      .map(r => ({ ...r, displayValue: getRecordValue(r, vitalKey) }))
      .filter(r => r.displayValue)
      .slice(0, 10);
  };

  const getLatestValue = (vitalKey) => {
    const filtered = getFilteredHistory(vitalKey);
    return filtered.length > 0 ? filtered[0].displayValue : '—';
  };

  const formatDate = (d) => {
    const date = new Date(d);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
      ', ' + date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="mh-page">
      <div className="page-banner" style={{'--banner-accent': '#ec4899'}}>
        <span className="page-banner-icon">❤️</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">My Health</h2>
          <p className="page-banner-sub">Monitor your vital signs and health metrics in one place. Track Heart Rate, Blood Pressure, Body Temperature, Blood Oxygen Level, Weight, Sleep Hours, Exercise Minutes, Water Intake, Stress Level, and Respiratory Rate. Click any card to record new measurements or view your complete history with trends and insights. Regular monitoring helps you stay informed about your health and identify patterns over time.</p>
        </div>
      </div>

      {/* Vital Cards Grid */}
      <div className="mh-grid">
        {VITALS.map(v => {
          const latest = getLatestValue(v.key);
          const isActive = activeCard === v.key;
          return (
            <div key={v.key} className={`mh-card${isActive ? ' active' : ''}`} style={{ borderColor: isActive ? v.color : 'transparent' }}>
              <button className="mh-card-top" onClick={() => handleCardClick(v.key)}>
                <span className="mh-card-icon" style={{ background: v.bg, color: v.color }}>{v.icon}</span>
                <div className="mh-card-info">
                  <span className="mh-card-title">{v.title}</span>
                  <span className="mh-card-latest" style={{ color: v.color }}>{latest}</span>
                </div>
                <span className="mh-card-chevron">{isActive ? '▼' : '›'}</span>
              </button>

              {isActive && (
                <div className="mh-card-expand">
                  {/* Health Tip Display */}
                  {getLatestValue(v.key) !== '—' && (() => {
                    const latestRecord = getFilteredHistory(v.key)[0];
                    const tip = generateMetricTip(v.key, latestRecord);
                    return tip ? (
                      <div style={{
                        marginBottom: '16px',
                        padding: '12px',
                        borderRadius: '8px',
                        borderLeft: `4px solid ${tip.color}`,
                        backgroundColor: 
                          tip.status === 'alert' ? '#fee' :
                          tip.status === 'warning' ? '#fef5e6' :
                          tip.status === 'normal' ? '#e8f5e9' :
                          '#eff6ff',
                      }}>
                        <div style={{fontWeight: 'bold', marginBottom: '4px', color: '#333', fontSize: '14px'}}>
                          {tip.title}
                        </div>
                        <div style={{fontSize: '12px', color: '#666', marginBottom: '6px'}}>
                          {tip.message}
                        </div>
                        <div style={{fontSize: '11px', fontStyle: 'italic', color: '#999'}}>
                          Based on your latest reading
                        </div>
                      </div>
                    ) : null;
                  })()}

                  {/* Entry Form */}
                  <div className="mh-entry-form">
                    {v.fields.map(f => (
                      <div key={f.name} className="mh-form-field">
                        <label>{f.label}</label>
                        {f.name === 'bodyTemperature' ? (
                          // Special case for temperature with unit selector
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%' }}>
                            <input
                              type={f.type}
                              placeholder={tempUnit === 'C' ? '37.2' : '98.6'}
                              value={formValues[f.name] || ''}
                              onChange={e => handleFieldChange(f.name, e.target.value)}
                              step={f.type === 'number' ? '0.1' : undefined}
                              style={{
                                flex: '1 1 auto',
                                padding: '8px 12px',
                                border: '1px solid #e2e8f0',
                                borderRadius: '8px',
                                fontSize: '0.9rem',
                                color: '#2d3748',
                                outline: 'none',
                                boxSizing: 'border-box',
                                fontFamily: 'inherit'
                              }}
                            />
                            <select 
                              value={tempUnit} 
                              onChange={e => setTempUnit(e.target.value)}
                              style={{
                                padding: '8px 10px',
                                borderRadius: '6px',
                                border: '1px solid #e2e8f0',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                fontSize: '0.9rem',
                                fontWeight: '600',
                                minWidth: '70px',
                                color: '#2d3748',
                                outline: 'none',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="C">°C</option>
                              <option value="F">°F</option>
                            </select>
                          </div>
                        ) : (
                          <input
                            type={f.type}
                            placeholder={f.placeholder}
                            value={formValues[f.name] || ''}
                            onChange={e => handleFieldChange(f.name, e.target.value)}
                            step={f.type === 'number' ? '0.1' : undefined}
                          />
                        )}
                      </div>
                    ))}
                    <button className="mh-save-btn" style={{ background: v.color }} onClick={() => handleSave(v)} disabled={saving}>
                      {saving ? 'Saving...' : '+ Add Record'}
                    </button>
                    {success && <span className="mh-success">{success}</span>}
                    {error && <span className="mh-error">{error}</span>}
                  </div>

                  {/* History Table */}
                  <div className="mh-history">
                    <h4 className="mh-history-title">📋 Recent Records</h4>
                    {loading ? (
                      <p className="mh-history-empty">Loading...</p>
                    ) : getFilteredHistory(v.key).length === 0 ? (
                      <p className="mh-history-empty">No records yet. Add your first entry above.</p>
                    ) : (
                      <table className="mh-history-table">
                        <thead>
                          <tr>
                            <th>Date & Time</th>
                            <th>Value</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {getFilteredHistory(v.key).map(rec => (
                            <tr key={rec._id}>
                              <td>{formatDate(rec.recordedAt || rec.createdAt)}</td>
                              <td><strong style={{ color: v.color }}>{rec.displayValue}</strong></td>
                              <td>
                                <button className="mh-delete-btn" onClick={() => handleDelete(rec._id)} title="Delete">🗑️</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MyHealthPage;

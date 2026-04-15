/**
 * Risk Dashboard Page
 * Rule-based risk evaluation
 */

import React, { useState } from 'react';
import healthApiService from './healthApiService';
import './App.css';

const RiskDashboardPage = () => {
  const [formData, setFormData] = useState({
    bmi: '',
    age: '',
    sleepHours: '',
    calories: '',
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEvaluate = async (event) => {
    event.preventDefault();
    setError('');
    setResult(null);

    setLoading(true);
    try {
      const response = await healthApiService.evaluateRisk({
        bmi: formData.bmi ? Number(formData.bmi) : undefined,
        age: formData.age ? Number(formData.age) : undefined,
        sleepHours: formData.sleepHours ? Number(formData.sleepHours) : undefined,
        calories: formData.calories ? Number(formData.calories) : undefined,
      });
      setResult(response);
    } catch (err) {
      setError(err.message || 'Unable to evaluate risk.');
    } finally {
      setLoading(false);
    }
  };

  const riskClass = result?.riskLevel ? `risk-badge ${result.riskLevel.toLowerCase()}` : '';

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Health Risk Dashboard</h2>
        <p className="subtitle">Evaluate risk using lifestyle and wellness inputs.</p>
      </div>

      <form className="form-card" onSubmit={handleEvaluate}>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="bmi">BMI</label>
            <input
              id="bmi"
              name="bmi"
              type="number"
              value={formData.bmi}
              onChange={handleChange}
              step="0.1"
              placeholder="e.g., 23.5"
            />
          </div>
          <div className="form-group">
            <label htmlFor="age">Age</label>
            <input
              id="age"
              name="age"
              type="number"
              value={formData.age}
              onChange={handleChange}
              placeholder="e.g., 35"
            />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="sleepHours">Sleep Hours</label>
            <input
              id="sleepHours"
              name="sleepHours"
              type="number"
              value={formData.sleepHours}
              onChange={handleChange}
              step="0.1"
              placeholder="e.g., 7"
            />
          </div>
          <div className="form-group">
            <label htmlFor="calories">Daily Calories</label>
            <input
              id="calories"
              name="calories"
              type="number"
              value={formData.calories}
              onChange={handleChange}
              placeholder="e.g., 2200"
            />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Evaluating...' : 'Evaluate Risk'}
        </button>
      </form>

      {error && <div className="error-message">{error}</div>}

      {result && (
        <div className="result-card">
          <h3>Risk Result</h3>
          <div className={riskClass}>{result.riskLevel}</div>
          <h4>Contributing Factors</h4>
          <ul>
            {result.factors?.length
              ? result.factors.map((factor) => <li key={factor}>{factor}</li>)
              : <li>No significant risk indicators detected.</li>}
          </ul>
          <p className="result-note">
            Focus on preventive habits such as balanced nutrition, quality sleep, and regular activity.
          </p>
        </div>
      )}

      <div className="page-disclaimer">
        <p>This platform provides general health guidance only.</p>
      </div>
    </div>
  );
};

export default RiskDashboardPage;

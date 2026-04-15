/**
 * Record Health Data Page
 * Form to record health information
 */

import React, { useState } from 'react';
import healthApiService from './healthApiService';
import './App.css';

const RecordDataPage = ({ onNavigate }) => {
  const [formData, setFormData] = useState({
    weight: '',
    height: '',
    bloodPressureSystolic: '',
    bloodPressureDiastolic: '',
    heartRate: '',
    sleepHours: '',
    exerciseMinutes: '',
    waterIntake: '',
    symptoms: [],
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const dataToSubmit = {
        weight: formData.weight ? parseFloat(formData.weight) : undefined,
        height: formData.height ? parseFloat(formData.height) : undefined,
        bloodPressure:
          formData.bloodPressureSystolic || formData.bloodPressureDiastolic
            ? {
                systolic: formData.bloodPressureSystolic ? parseInt(formData.bloodPressureSystolic) : undefined,
                diastolic: formData.bloodPressureDiastolic ? parseInt(formData.bloodPressureDiastolic) : undefined,
              }
            : undefined,
        heartRate: formData.heartRate ? parseInt(formData.heartRate) : undefined,
        sleepHours: formData.sleepHours ? parseFloat(formData.sleepHours) : undefined,
        exerciseMinutes: formData.exerciseMinutes ? parseInt(formData.exerciseMinutes) : undefined,
        waterIntake: formData.waterIntake ? parseFloat(formData.waterIntake) : undefined,
        symptoms: formData.symptoms,
        notes: formData.notes,
      };

      await healthApiService.addHealthData(dataToSubmit);
      setSuccess('Health data recorded successfully!');
      setFormData({
        weight: '',
        height: '',
        bloodPressureSystolic: '',
        bloodPressureDiastolic: '',
        heartRate: '',
        sleepHours: '',
        exerciseMinutes: '',
        waterIntake: '',
        symptoms: [],
        notes: '',
      });
      setTimeout(() => onNavigate('dashboard'), 1500);
    } catch (err) {
      setError(err.message || 'Failed to record health data');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="record-container">
      <h2>Record Health Data</h2>
      <p className="subtitle">
        Track your health metrics to receive personalized wellness guidance
      </p>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      <form onSubmit={handleSubmit} className="record-form">
        <div className="form-section">
          <h3>Physical Measurements</h3>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="weight">Weight (kg)</label>
              <input
                type="number"
                id="weight"
                name="weight"
                value={formData.weight}
                onChange={handleChange}
                step="0.1"
                placeholder="e.g., 75"
              />
            </div>

            <div className="form-group">
              <label htmlFor="height">Height (cm)</label>
              <input
                type="number"
                id="height"
                name="height"
                value={formData.height}
                onChange={handleChange}
                step="0.1"
                placeholder="e.g., 180"
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Vital Signs</h3>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="bloodPressureSystolic">Blood Pressure Systolic (mmHg)</label>
              <input
                type="number"
                id="bloodPressureSystolic"
                name="bloodPressureSystolic"
                value={formData.bloodPressureSystolic}
                onChange={handleChange}
                placeholder="e.g., 120"
              />
            </div>

            <div className="form-group">
              <label htmlFor="bloodPressureDiastolic">Blood Pressure Diastolic (mmHg)</label>
              <input
                type="number"
                id="bloodPressureDiastolic"
                name="bloodPressureDiastolic"
                value={formData.bloodPressureDiastolic}
                onChange={handleChange}
                placeholder="e.g., 80"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="heartRate">Resting Heart Rate (bpm)</label>
            <input
              type="number"
              id="heartRate"
              name="heartRate"
              value={formData.heartRate}
              onChange={handleChange}
              placeholder="e.g., 72"
            />
          </div>
        </div>

        <div className="form-section">
          <h3>Lifestyle</h3>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="sleepHours">Sleep Last Night (hours)</label>
              <input
                type="number"
                id="sleepHours"
                name="sleepHours"
                value={formData.sleepHours}
                onChange={handleChange}
                step="0.5"
                min="0"
                max="24"
                placeholder="e.g., 8"
              />
            </div>

            <div className="form-group">
              <label htmlFor="exerciseMinutes">Exercise This Week (minutes)</label>
              <input
                type="number"
                id="exerciseMinutes"
                name="exerciseMinutes"
                value={formData.exerciseMinutes}
                onChange={handleChange}
                placeholder="e.g., 150"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="waterIntake">Water Intake Today (liters)</label>
            <input
              type="number"
              id="waterIntake"
              name="waterIntake"
              value={formData.waterIntake}
              onChange={handleChange}
              step="0.1"
              placeholder="e.g., 2.5"
            />
          </div>
        </div>

        <div className="form-section">
          <h3>Additional Information</h3>

          <div className="form-group">
            <label htmlFor="notes">Notes</label>
            <textarea
              id="notes"
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Any symptoms, concerns, or additional notes..."
              rows="4"
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Recording...' : 'Record Health Data'}
        </button>
      </form>

      <div className="disclaimer">
        <p>
          <strong>Note:</strong> This is a self-tracking tool for general wellness information only.
          For medical concerns, please consult with a healthcare professional.
        </p>
      </div>
    </div>
  );
};

export default RecordDataPage;

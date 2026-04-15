/**
 * Medication Tracker Page
 * Tracks user medication usage
 */

import React, { useEffect, useState } from 'react';
import healthApiService from './healthApiService';
import './App.css';

const MedicationTrackerPage = () => {
  const [formData, setFormData] = useState({
    medicineName: '',
    startDate: '',
    dosageSchedule: '',
    sideEffectsExperienced: '',
  });
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadMedications = async () => {
    try {
      const response = await healthApiService.getUserMedications();
      setMedications(response.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load medications.');
    }
  };

  useEffect(() => {
    loadMedications();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    const sideEffectsList = formData.sideEffectsExperienced
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    try {
      await healthApiService.addUserMedication({
        medicineName: formData.medicineName,
        startDate: formData.startDate || undefined,
        dosageSchedule: formData.dosageSchedule,
        sideEffectsExperienced: sideEffectsList,
      });

      setSuccess('Medication entry saved.');
      setFormData({
        medicineName: '',
        startDate: '',
        dosageSchedule: '',
        sideEffectsExperienced: '',
      });
      await loadMedications();
    } catch (err) {
      setError(err.message || 'Unable to save medication entry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Medication Tracker</h2>
        <p className="subtitle">Track medications and note how you feel over time.</p>
      </div>

      <form className="form-card" onSubmit={handleSubmit}>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="medicineName">Medicine Name</label>
            <input
              id="medicineName"
              name="medicineName"
              type="text"
              value={formData.medicineName}
              onChange={handleChange}
              placeholder="e.g., Vitamin D"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="startDate">Start Date</label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              value={formData.startDate}
              onChange={handleChange}
            />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="dosageSchedule">Dosage Schedule</label>
          <input
            id="dosageSchedule"
            name="dosageSchedule"
            type="text"
            value={formData.dosageSchedule}
            onChange={handleChange}
            placeholder="e.g., 1 tablet after breakfast"
          />
        </div>
        <div className="form-group">
          <label htmlFor="sideEffectsExperienced">Side Effects Experienced (comma separated)</label>
          <input
            id="sideEffectsExperienced"
            name="sideEffectsExperienced"
            type="text"
            value={formData.sideEffectsExperienced}
            onChange={handleChange}
            placeholder="e.g., nausea, dizziness"
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Saving...' : 'Save Medication Entry'}
        </button>
      </form>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      <div className="result-card">
        <h3>Tracked Medications</h3>
        {medications.length === 0 ? (
          <p className="empty-state">No medication entries yet.</p>
        ) : (
          <div className="tracking-list">
            {medications.map((entry) => (
              <div key={entry._id} className="tracking-item">
                <div>
                  <h4>{entry.medicineName}</h4>
                  <p>Start Date: {entry.startDate ? new Date(entry.startDate).toLocaleDateString() : 'N/A'}</p>
                  <p>Dosage: {entry.dosageSchedule || 'Not specified'}</p>
                </div>
                <div>
                  <p className="tracking-label">Side Effects</p>
                  <ul>
                    {entry.sideEffectsExperienced?.length
                      ? entry.sideEffectsExperienced.map((item) => <li key={item}>{item}</li>)
                      : <li>None reported</li>}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="page-disclaimer">
        <p>This platform provides general health guidance only.</p>
      </div>
    </div>
  );
};

export default MedicationTrackerPage;

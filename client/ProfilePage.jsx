/**
 * Profile Page — Multi-step profile with personal, location & medical info
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import authService from './authService';
import './App.css';

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['', 'Male', 'Female', 'Other', 'Prefer not to say'];

const DEFAULTS = {
  name: '', phone: '', dateOfBirth: '', age: '', gender: '',
  bloodGroup: '', height: '', weight: '',
  address: '', city: '', state: '', pincode: '', country: 'India',
  allergies: '', chronicConditions: '', currentMedications: '',
};

const ProfilePage = ({ isSetup, onComplete }) => {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ ...DEFAULTS });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (user) {
      setForm((prev) => {
        const next = { ...prev };
        Object.keys(DEFAULTS).forEach((k) => {
          if (user[k] !== undefined && user[k] !== null) next[k] = String(user[k]);
        });
        return next;
      });
    }
  }, [user]);

  const set = (key, val) => setForm((p) => ({ ...p, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.name.trim()) return setError('Full name is required.');
    if (!form.phone.trim()) return setError('Phone number is required.');
    if (!form.dateOfBirth.trim()) return setError('Date of birth is required.');
    if (!form.age.trim()) return setError('Age is required.');
    if (!form.gender) return setError('Please select your gender.');
    if (!form.bloodGroup) return setError('Please select your blood group.');
    if (!form.height.trim()) return setError('Height is required.');
    if (!form.weight.trim()) return setError('Weight is required.');
    if (!form.address.trim()) return setError('Address is required.');
    if (!form.city.trim()) return setError('City is required.');
    if (!form.state.trim()) return setError('State is required.');
    if (!form.pincode.trim()) return setError('Pincode is required.');
    if (!form.allergies.trim()) return setError('Please specify allergies or enter "None".');
    if (!form.chronicConditions.trim()) return setError('Please specify chronic conditions or enter "None".');
    if (!form.currentMedications.trim()) return setError('Please specify current medications or enter "None".');

    setLoading(true);
    try {
      const payload = {
        ...form,
        age: form.age ? Number(form.age) : undefined,
        height: form.height ? Number(form.height) : undefined,
        weight: form.weight ? Number(form.weight) : undefined,
      };
      const res = await authService.updateProfile(payload);
      setUser(res.user);
      setSuccess('Profile saved successfully!');
      if (isSetup && onComplete) setTimeout(() => onComplete(), 600);
    } catch (err) {
      setError(err.message || 'Failed to save profile.');
    } finally {
      setLoading(false);
    }
  };

  const sections = [
    {
      icon: '👤', title: 'Personal Information', subtitle: 'Basic details about yourself',
      fields: (
        <>
          <div className="pp-row">
            <PField label="Full Name *" value={form.name} onChange={(v) => set('name', v)} placeholder="John Doe" />
            <PField label="Phone Number *" value={form.phone} onChange={(v) => set('phone', v)} placeholder="+91 98765 43210" type="tel" />
          </div>
          <div className="pp-row">
            <PField label="Date of Birth *" value={form.dateOfBirth} onChange={(v) => set('dateOfBirth', v)} type="date" />
            <PField label="Age *" value={form.age} onChange={(v) => set('age', v)} type="number" placeholder="25" min="0" max="150" />
          </div>
          <div className="pp-row">
            <PSelect label="Gender *" value={form.gender} onChange={(v) => set('gender', v)} options={GENDERS} placeholder="Select gender" />
            <PSelect label="Blood Group *" value={form.bloodGroup} onChange={(v) => set('bloodGroup', v)} options={BLOOD_GROUPS} placeholder="Select blood group" />
          </div>
          <div className="pp-row">
            <PField label="Height (cm) *" value={form.height} onChange={(v) => set('height', v)} type="number" placeholder="170" min="0" />
            <PField label="Weight (kg) *" value={form.weight} onChange={(v) => set('weight', v)} type="number" placeholder="70" min="0" />
          </div>
        </>
      ),
    },
    {
      icon: '📍', title: 'Location Details', subtitle: 'Your address and location information',
      fields: (
        <>
          <PField label="Address *" value={form.address} onChange={(v) => set('address', v)} placeholder="House No, Street Name, Area" full />
          <div className="pp-row">
            <PField label="City *" value={form.city} onChange={(v) => set('city', v)} placeholder="Mumbai" />
            <PField label="State *" value={form.state} onChange={(v) => set('state', v)} placeholder="Maharashtra" />
          </div>
          <div className="pp-row">
            <PField label="Pincode *" value={form.pincode} onChange={(v) => set('pincode', v)} placeholder="400001" />
            <PField label="Country" value={form.country} onChange={(v) => set('country', v)} placeholder="India" />
          </div>
        </>
      ),
    },
    {
      icon: '🏥', title: 'Health Conditions', subtitle: 'Your health conditions and medications',
      fields: (
        <>
          <PField label="Known Allergies *" value={form.allergies} onChange={(v) => set('allergies', v)} placeholder="e.g. Penicillin, Peanuts, Dust (or enter 'None')" full />
          <PField label="Chronic Conditions *" value={form.chronicConditions} onChange={(v) => set('chronicConditions', v)} placeholder="e.g. Diabetes, Hypertension, Asthma (or enter 'None')" full />
          <PField label="Current Medications *" value={form.currentMedications} onChange={(v) => set('currentMedications', v)} placeholder="e.g. Metformin 500mg, Amlodipine 5mg (or enter 'None')" full />
        </>
      ),
    },
  ];

  return (
    <div className="pp-page">
      {isSetup && (
        <div className="pp-setup-banner">
          <div className="pp-setup-icon">🩺</div>
          <div>
            <h2 className="pp-setup-title">Complete Your Profile</h2>
            <p className="pp-setup-subtitle">To unlock all features and get personalized health guidance, you must complete your entire profile. All fields marked with * are mandatory and must be filled before you can use the app.</p>
          </div>
        </div>
      )}

      {!isSetup && (
        <div className="pp-header">
          <h2 className="pp-title">My Profile</h2>
          <p className="pp-subtitle">Manage your personal, location and medical information.</p>
        </div>
      )}

      {/* Step progress */}
      <div className="pp-progress">
        {sections.map((s, i) => (
          <button
            key={i}
            className={`pp-progress-step${step === i ? ' active' : ''}${i < step ? ' done' : ''}`}
            onClick={() => setStep(i)}
            type="button"
          >
            <span className="pp-step-num">{i < step ? '✓' : i + 1}</span>
            <span className="pp-step-label">{s.title}</span>
          </button>
        ))}
      </div>

      {error && <div className="pp-message error">{error}</div>}
      {success && <div className="pp-message success">{success}</div>}

      {!isSetup && user && (
        <div className="pp-account-card">
          <div className="pp-avatar">{(user.name || 'U').charAt(0).toUpperCase()}</div>
          <div className="pp-account-info">
            <span className="pp-account-name">{user.name || 'User'}</span>
            <span className="pp-account-email">{user.email}</span>
            <span className="pp-account-since">Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="pp-section">
          <h3 className="pp-section-title">{sections[step].icon} {sections[step].title}</h3>
          <p className="pp-section-subtitle">{sections[step].subtitle}</p>
          <div className="pp-fields">{sections[step].fields}</div>
        </div>

        <div className="pp-nav-buttons">
          {step > 0 && (
            <button type="button" className="pp-btn-back" onClick={() => setStep(step - 1)}>← Previous</button>
          )}
          {step < sections.length - 1 && (
            <button type="button" className="pp-btn-next" onClick={() => setStep(step + 1)}>Next →</button>
          )}
          {step === sections.length - 1 && (
            <button type="submit" className="pp-btn-save" disabled={loading}>
              {loading ? 'Saving...' : isSetup ? '✅ Complete Setup' : '💾 Save Profile'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

/* Reusable input field */
const PField = ({ label, value, onChange, placeholder, type = 'text', full, min, max }) => (
  <div className={`pp-field${full ? ' full' : ''}`}>
    <label className="pp-label">{label}</label>
    <input
      className="pp-input"
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      min={min}
      max={max}
    />
  </div>
);

/* Reusable select field */
const PSelect = ({ label, value, onChange, options, placeholder }) => (
  <div className="pp-field">
    <label className="pp-label">{label}</label>
    <select className="pp-input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options.filter(Boolean).map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  </div>
);

export default ProfilePage;

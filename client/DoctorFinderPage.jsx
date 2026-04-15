/**
 * Doctor Finder Page
 * Search doctors by symptom, specialization, location with filtering and sorting
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import './App.css';

const DoctorFinderPage = () => {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [locations, setLocations] = useState([]);
  const [symptom, setSymptom] = useState('');
  const [specialization, setSpecialization] = useState('All Specializations');
  const [location, setLocation] = useState('All Locations');
  const [area, setArea] = useState('');
  const [sortBy, setSortBy] = useState('rating');
  const [sortOrder, setSortOrder] = useState('desc');
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cityApplied, setCityApplied] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [isNearbySearch, setIsNearbySearch] = useState(false);

  const normalizeLocation = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

  const buildLocationOptions = (apiLocations, userCity) => {
    const deduped = [];
    const seen = new Set();
    const add = (value) => {
      if (!value || typeof value !== 'string') return;
      const trimmed = value.trim();
      if (!trimmed) return;
      const key = normalizeLocation(trimmed);
      if (seen.has(key)) return;
      seen.add(key);
      deduped.push(trimmed);
    };

    (apiLocations || []).forEach(add);
    add(userCity);
    return deduped;
  };

  useEffect(() => {
    const userCity = user?.city || '';
    fetch('/api/doctors/meta')
      .then(r => r.json())
      .then(data => {
        setSpecializations(data.specializations || []);
        setLocations(buildLocationOptions(data.locations || [], userCity));
      })
      .catch(() => {});
  }, [user?.city]);

  useEffect(() => {
    if (cityApplied) return;

    const userCity = user?.city?.trim();
    if (!userCity) {
      setCityApplied(true);
      return;
    }

    if (locations.length === 0) return;

    const matched = locations.find((loc) => normalizeLocation(loc) === normalizeLocation(userCity));
    if (matched) {
      setLocation(matched);
    }
    setCityApplied(true);
  }, [cityApplied, locations, user?.city]);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (symptom.trim()) params.set('symptom', symptom.trim());
      if (specialization !== 'All Specializations') params.set('specialization', specialization);
      if (location !== 'All Locations') params.set('location', location);
      if (area.trim()) params.set('area', area.trim());
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);

      const res = await fetch(`/api/doctors/search?${params}`);
      const data = await res.json();
      setDoctors(data.doctors || []);
      setSearchMessage(data.message || '');
      setIsNearbySearch(data.nearbyAreaResult || false);
      setSearched(true);
    } catch {
      setDoctors([]);
      setSearchMessage('');
      setIsNearbySearch(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searched) handleSearch();
  }, [sortBy, sortOrder]);

  const openMap = (doctor) => {
    const query = doctor.latitude && doctor.longitude
      ? `${doctor.latitude},${doctor.longitude}`
      : doctor.address;
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`, '_blank', 'noopener');
  };

  const renderStars = (rating) => {
    const full = Math.floor(rating);
    const half = rating - full >= 0.5;
    const stars = [];
    for (let i = 0; i < full; i++) stars.push(<span key={i} className="df-star filled">★</span>);
    if (half) stars.push(<span key="half" className="df-star half">★</span>);
    for (let i = stars.length; i < 5; i++) stars.push(<span key={`e${i}`} className="df-star empty">☆</span>);
    return stars;
  };

  return (
    <div className="df-page">
      <div className="page-banner" style={{'--banner-accent': '#14b8a6'}}>
        <span className="page-banner-icon">🩺</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Doctor Finder</h2>
          <p className="page-banner-sub">Search and discover qualified doctors near you by specialty and location.</p>
        </div>
      </div>

      <form className="df-search-bar" onSubmit={handleSearch}>
        <div className="df-search-fields">
          <div className="df-field">
            <span className="df-field-icon">🔍</span>
            <input
              type="text"
              className="df-input"
              placeholder="Symptom"
              value={symptom}
              onChange={e => setSymptom(e.target.value)}
            />
          </div>
          <div className="df-field">
            <span className="df-field-icon">🩺</span>
            <select className="df-select" value={specialization} onChange={e => setSpecialization(e.target.value)}>
              <option>All Specializations</option>
              {specializations.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="df-field">
            <span className="df-field-icon">📍</span>
            <select className="df-select" value={location} onChange={e => setLocation(e.target.value)}>
              <option>All Locations</option>
              {locations.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div className="df-field">
            <span className="df-field-icon">🏘️</span>
            <input
              type="text"
              className="df-input"
              placeholder="Area / Locality (e.g. Andheri West)"
              value={area}
              onChange={e => setArea(e.target.value)}
            />
          </div>
          <button type="submit" className="df-search-btn" disabled={loading}>
            🔍 Search
          </button>
        </div>

        <div className="df-filters">
          <span className="df-filter-label">Filter by:</span>
          <select className="df-filter-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
            <option value="rating">Rating</option>
            <option value="experience">Experience</option>
            <option value="distance">Distance</option>
          </select>
          <select className="df-filter-select" value={sortOrder} onChange={e => setSortOrder(e.target.value)}>
            <option value="desc">High to Low</option>
            <option value="asc">Low to High</option>
          </select>
        </div>
      </form>

      {searched && (
        <div className="df-results-section">
          <h3 className="df-results-title">Results</h3>
          {isNearbySearch && searchMessage && (
            <div className="df-nearby-notice" style={{
              padding: '12px 16px',
              marginBottom: '16px',
              backgroundColor: '#f0fdf4',
              border: '1px solid #86efac',
              borderRadius: '8px',
              color: '#16a34a',
              fontSize: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <span>📍</span>
              <span>{searchMessage}</span>
            </div>
          )}
          {doctors.length === 0 ? (
            <div className="df-no-results">No doctors found matching your criteria. Try adjusting your search.</div>
          ) : (
            <div className="df-results-grid">
              {doctors.map(doc => (
                <div key={doc.id} className="df-card">
                  <div className="df-card-header">
                    <div className="df-avatar">
                      <svg viewBox="0 0 64 64" width="56" height="56">
                        <circle cx="32" cy="32" r="32" fill="#e3f0fa"/>
                        <circle cx="32" cy="24" r="12" fill="#b3c6e0"/>
                        <ellipse cx="32" cy="50" rx="18" ry="12" fill="#b3c6e0"/>
                      </svg>
                    </div>
                    <div className="df-card-info">
                      <h4 className="df-doc-name">{doc.name}</h4>
                      <span className="df-doc-spec">{doc.specialization}</span>
                      <div className="df-doc-rating">
                        {renderStars(doc.rating)}
                        <span className="df-rating-num">{doc.rating}</span>
                        <span className="df-reviews">({doc.reviews} reviews)</span>
                      </div>
                    </div>
                  </div>
                  <div className="df-card-body">
                    <div className="df-detail">
                      <span className="df-detail-icon">📍</span>
                      <span>{doc.address}</span>
                    </div>
                    {typeof doc.distanceKm === 'number' && (
                      <div className="df-detail">
                        <span className="df-detail-icon">📏</span>
                        <span>{doc.distanceKm} km away</span>
                      </div>
                    )}
                    <div className="df-detail">
                      <span className="df-detail-icon">📞</span>
                      <span>{doc.phone}</span>
                    </div>
                    <div className="df-detail">
                      <span className="df-detail-icon">🏥</span>
                      <span>{doc.experience ? `${doc.experience} years experience` : 'Experience not listed'}</span>
                    </div>
                    {doc.website && (
                      <div className="df-detail">
                        <span className="df-detail-icon">🌐</span>
                        <a href={doc.website} target="_blank" rel="noreferrer">Website</a>
                      </div>
                    )}
                  </div>
                  <button className="df-map-btn" onClick={() => openMap(doc)}>
                    View on Map 🗺️
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!searched && (
        <div className="df-placeholder">
          <div className="df-placeholder-icon">🔍</div>
          <p>Search for doctors by symptom, specialization, or location</p>
        </div>
      )}
    </div>
  );
};

export default DoctorFinderPage;

/**
 * Symptom Analyzer Page
 * Provides educational symptom recommendations
 */

import React, { useState, useEffect } from 'react';
import healthApiService from './healthApiService';
import './App.css';

const SymptomAnalyzerPage = () => {
  const [symptoms, setSymptoms] = useState('');
  const [age, setAge] = useState('');
  const [conditions, setConditions] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(true);
  const [selectedHistory, setSelectedHistory] = useState(null);

  const parseCommaList = (value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

  // Load symptom analysis history on component mount
  useEffect(() => {
    loadSymptomHistory();
  }, []);

  const loadSymptomHistory = async () => {
    try {
      const historyData = await healthApiService.getSymptomAnalysisHistory();
      setHistory(historyData.analyses || []);
      console.log('📚 Loaded symptom analyses:', historyData.analyses?.length || 0);
    } catch (err) {
      console.error('❌ Failed to load symptom history:', err);
    }
  };

  const handleDeleteAnalysis = async (id, event) => {
    event.stopPropagation();
    try {
      await healthApiService.deleteSymptomAnalysis(id);
      console.log('🗑️ Symptom analysis deleted:', id);
      loadSymptomHistory();
    } catch (err) {
      console.error('❌ Failed to delete symptom analysis:', err);
    }
  };

  const handleOpenAnalysis = (analysis) => {
    setSelectedHistory(analysis);
    setShowHistory(false);
  };

  const handleCloseAnalysis = () => {
    setSelectedHistory(null);
    setShowHistory(true);
  };

  const handleAnalyze = async (event) => {
    event.preventDefault();
    setError('');
    setResult(null);

    const symptomList = parseCommaList(symptoms);
    if (symptomList.length === 0) {
      setError('Please enter at least one symptom.');
      return;
    }

    setLoading(true);
    try {
      const response = await healthApiService.analyzeSymptoms({
        symptoms: symptomList,
        age: age ? Number(age) : undefined,
        existingConditions: parseCommaList(conditions),
      });
      console.log('🔍 Symptom analysis response:', response);
      setResult(response);

      // Save analysis to database with new AI structure
      try {
        const saveResponse = await healthApiService.saveSymptomAnalysis({
          symptoms: symptomList,
          age: age ? Number(age) : null,
          existingConditions: parseCommaList(conditions),
          analysis: {
            symptomSummary: response.analysis?.symptomSummary || '',
            possibleCategories: response.analysis?.possibleCategories || [],
            severityLevel: response.analysis?.severityLevel || 'mild',
            educationalGuidance: response.analysis?.educationalGuidance || [],
            recommendedSpecialists: response.analysis?.recommendedSpecialists || [],
            immediateActions: response.analysis?.immediateActions || [],
            warningFlags: response.analysis?.warningFlags || [],
            commonAssociations: response.analysis?.commonAssociations || [],
            emergencyWarning: response.emergencyWarning || null,
          },
        });
        console.log('✅ Symptom analysis saved:', saveResponse);
        // Reload history to show the newly saved analysis
        setTimeout(() => loadSymptomHistory(), 500);
      } catch (err) {
        console.error('❌ Failed to save symptom analysis:', err);
        // Don't show error to user - analysis still succeeded
      }
    } catch (err) {
      setError(err.message || 'Unable to analyze symptoms.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-banner" style={{'--banner-accent': '#ef4444'}}>
        <span className="page-banner-icon">🔬</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">Symptom Analyzer</h2>
          <p className="page-banner-sub">Describe your symptoms to receive personalized health insights and guidance. Simply enter details about what you're experiencing, including symptom type, duration, severity, and when they started. Our AI-powered analyzer provides educational information about possible conditions, risk factors, and recommended next steps. Get personalized suggestions on whether you should rest at home, monitor specific metrics, or seek professional medical care. This tool helps you understand your symptoms better and guides you on appropriate actions to take. Remember, this is for educational purposes only and not a substitute for professional medical diagnosis or treatment.</p>
        </div>
      </div>

      <form className="form-card" onSubmit={handleAnalyze}>
        <div className="form-group">
          <label htmlFor="symptoms">Symptoms (comma separated)</label>
          <input
            id="symptoms"
            type="text"
            value={symptoms}
            onChange={(event) => setSymptoms(event.target.value)}
            placeholder="e.g., headache, fatigue"
          />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="age">Age</label>
            <input
              id="age"
              type="number"
              value={age}
              onChange={(event) => setAge(event.target.value)}
              min="0"
              max="120"
              placeholder="e.g., 32"
            />
          </div>
          <div className="form-group">
            <label htmlFor="conditions">Existing Conditions</label>
            <input
              id="conditions"
              type="text"
              value={conditions}
              onChange={(event) => setConditions(event.target.value)}
              placeholder="e.g., asthma, high blood pressure"
            />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Analyzing...' : 'Analyze Symptoms'}
        </button>
      </form>

      {error && <div className="error-message">{error}</div>}

      {result && (
        <div className="result-card">
          <h3>📋 Symptom Analysis</h3>
          {result.emergencyWarning && (
            <div className="warning-banner" style={{backgroundColor: '#fff3cd', borderLeft: '4px solid #ffc107', padding: '12px', borderRadius: '4px', marginBottom: '20px'}}>
              <strong>⚠️ Important:</strong> {result.emergencyWarning}
            </div>
          )}

          <div style={{marginBottom: '20px', padding: '16px', backgroundColor: '#f0f8ff', borderRadius: '8px', borderLeft: '4px solid #3498db'}}>
            <h4 style={{margin: '0 0 10px 0', color: '#333'}}>Summary</h4>
            <p style={{margin: 0, color: '#666', lineHeight: '1.6'}}>
              {result.analysis?.symptomSummary || 'Analyzing your symptoms...'}
            </p>
          </div>

          <div className="result-grid" style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', marginBottom: '20px'}}>
            <div style={{padding: '16px', border: '1px solid #e0e0e0', borderRadius: '8px'}}>
              <h4 style={{margin: '0 0 12px 0', color: '#333'}}>💡 Educational Guidance</h4>
              <ul style={{margin: 0, paddingLeft: '20px'}}>
                {result.analysis?.educationalGuidance?.length
                  ? result.analysis.educationalGuidance.slice(0, 4).map((item, i) => <li key={i} style={{marginBottom: '8px', color: '#666'}}>{item}</li>)
                  : <li style={{color: '#999'}}>No guidance available</li>}
              </ul>
            </div>

            <div style={{padding: '16px', border: '1px solid #e0e0e0', borderRadius: '8px'}}>
              <h4 style={{margin: '0 0 12px 0', color: '#333'}}>🏥 Recommended Specialists</h4>
              <ul style={{margin: 0, paddingLeft: '20px'}}>
                {result.analysis?.recommendedSpecialists?.length
                  ? result.analysis.recommendedSpecialists.slice(0, 4).map((item, i) => <li key={i} style={{marginBottom: '8px', color: '#666'}}>{item}</li>)
                  : <li style={{color: '#999'}}>General Physician</li>}
              </ul>
            </div>

            <div style={{padding: '16px', border: '1px solid #e0e0e0', borderRadius: '8px'}}>
              <h4 style={{margin: '0 0 12px 0', color: '#333'}}>⚡ Severity Level</h4>
              <p style={{margin: 0, fontSize: '18px', fontWeight: 'bold', color: result.analysis?.severityLevel === 'severe' ? '#e74c3c' : result.analysis?.severityLevel === 'moderate' ? '#f39c12' : '#27ae60'}}>
                {(result.analysis?.severityLevel || 'mild').toUpperCase()}
              </p>
            </div>
          </div>

          <div style={{padding: '16px', backgroundColor: '#f9f9f9', borderRadius: '8px', marginBottom: '20px', border: '1px solid #ddd'}}>
            <h4 style={{margin: '0 0 12px 0', color: '#333'}}>📌 Immediate Actions</h4>
            <ul style={{margin: 0, paddingLeft: '20px'}}>
              {result.analysis?.immediateActions?.length
                ? result.analysis.immediateActions.slice(0, 5).map((item, i) => <li key={i} style={{marginBottom: '8px', color: '#666'}}>{item}</li>)
                : <li style={{color: '#999'}}>Consult with a healthcare professional</li>}
            </ul>
          </div>

          <div style={{padding: '14px', backgroundColor: '#fff3cd', border: '1px solid #ffc107', borderRadius: '6px', color: '#856404'}}>
            <strong>⚠️ Disclaimer:</strong> {result.disclaimer}
          </div>
        </div>
      )}

      <div style={{marginTop: '30px', display: 'flex', gap: '10px', marginBottom: '20px'}}>
        <button
          onClick={() => setShowHistory(false)}
          style={{
            padding: '12px 20px',
            backgroundColor: !showHistory ? '#4169E1' : '#e0e0e0',
            color: !showHistory ? 'white' : '#333',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 'bold',
            transition: 'all 0.3s',
          }}
        >
          📋 New Analysis
        </button>
        <button
          onClick={() => setShowHistory(true)}
          style={{
            padding: '12px 20px',
            backgroundColor: showHistory ? '#4169E1' : '#e0e0e0',
            color: showHistory ? 'white' : '#333',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 'bold',
            transition: 'all 0.3s',
          }}
        >
          📚 History ({history.length})
        </button>
      </div>

      {showHistory && (
        <div className="history-section">
          <h3 style={{marginBottom: '20px'}}>📂 Analysis History</h3>
          {history.length === 0 ? (
            <p style={{color: '#999', textAlign: 'center', padding: '40px 20px'}}>No previous analyses. Start by analyzing your symptoms above.</p>
          ) : (
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '15px'}}>
              {history.map((item) => (
                <div
                  key={item._id}
                  onClick={() => handleOpenAnalysis(item)}
                  style={{
                    padding: '16px',
                    border: '1px solid #ddd',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    backgroundColor: '#f9f9f9',
                    transition: 'all 0.3s ease',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = '0 6px 12px rgba(0,0,0,0.15)';
                    e.currentTarget.style.transform = 'translateY(-4px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'start'}}>
                    <div>
                      <p style={{margin: '0 0 8px 0', fontWeight: 'bold', color: '#333'}}>
                        🩺 {item.symptoms?.slice(0, 2).join(', ')}
                        {item.symptoms?.length > 2 ? '...' : ''}
                      </p>
                      <p style={{margin: '0 0 8px 0', fontSize: '14px', color: '#666'}}>
                        Age: {item.age || 'Not provided'}
                      </p>
                      <p style={{margin: '0', fontSize: '12px', color: '#999'}}>
                        {new Date(item.analyzedAt).toLocaleDateString()} {new Date(item.analyzedAt).toLocaleTimeString()}
                      </p>
                    </div>
                    <button
                      onClick={(e) => handleDeleteAnalysis(item._id, e)}
                      style={{
                        padding: '8px 12px',
                        backgroundColor: '#ff6b6b',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '14px',
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                  <div style={{marginTop: '10px'}}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        fontWeight: 'bold',
                        color: 'white',
                        backgroundColor:
                          item.analysis?.severityLevel === 'severe'
                            ? '#e74c3c'
                            : item.analysis?.severityLevel === 'moderate'
                            ? '#f39c12'
                            : '#27ae60',
                      }}
                    >
                      {(item.analysis?.severityLevel || 'mild').toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedHistory && !showHistory && (
        <div className="result-card">
          <button
            onClick={handleCloseAnalysis}
            style={{
              padding: '8px 16px',
              marginBottom: '20px',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            ← Back to History
          </button>
          <h3>📋 Previous Analysis Details</h3>
          {selectedHistory.analysis?.emergencyWarning && (
            <div className="warning-banner" style={{backgroundColor: '#fff3cd', borderLeft: '4px solid #ffc107', padding: '12px', borderRadius: '4px', marginBottom: '20px'}}>
              <strong>⚠️ Important:</strong> {selectedHistory.analysis.emergencyWarning}
            </div>
          )}

          <div style={{marginBottom: '20px', padding: '16px', backgroundColor: '#f0f8ff', borderRadius: '8px', borderLeft: '4px solid #3498db'}}>
            <h4 style={{margin: '0 0 10px 0', color: '#333'}}>Summary</h4>
            <p style={{margin: '0', color: '#666', lineHeight: '1.6'}}>
              {selectedHistory.analysis?.symptomSummary || 'No summary available'}
            </p>
          </div>

          <div className="result-grid" style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', marginBottom: '20px'}}>
            <div style={{padding: '16px', border: '1px solid #e0e0e0', borderRadius: '8px'}}>
              <h4 style={{margin: '0 0 12px 0', color: '#333'}}>💡 Educational Guidance</h4>
              <ul style={{margin: 0, paddingLeft: '20px'}}>
                {selectedHistory.analysis?.educationalGuidance?.length
                  ? selectedHistory.analysis.educationalGuidance.slice(0, 4).map((item, i) => <li key={i} style={{marginBottom: '8px', color: '#666'}}>{item}</li>)
                  : <li style={{color: '#999'}}>No guidance available</li>}
              </ul>
            </div>

            <div style={{padding: '16px', border: '1px solid #e0e0e0', borderRadius: '8px'}}>
              <h4 style={{margin: '0 0 12px 0', color: '#333'}}>🏥 Recommended Specialists</h4>
              <ul style={{margin: 0, paddingLeft: '20px'}}>
                {selectedHistory.analysis?.recommendedSpecialists?.length
                  ? selectedHistory.analysis.recommendedSpecialists.slice(0, 4).map((item, i) => <li key={i} style={{marginBottom: '8px', color: '#666'}}>{item}</li>)
                  : <li style={{color: '#999'}}>General Physician</li>}
              </ul>
            </div>

            <div style={{padding: '16px', border: '1px solid #e0e0e0', borderRadius: '8px'}}>
              <h4 style={{margin: '0 0 12px 0', color: '#333'}}>⚡ Severity Level</h4>
              <p style={{margin: 0, fontSize: '18px', fontWeight: 'bold', color: selectedHistory.analysis?.severityLevel === 'severe' ? '#e74c3c' : selectedHistory.analysis?.severityLevel === 'moderate' ? '#f39c12' : '#27ae60'}}>
                {(selectedHistory.analysis?.severityLevel || 'mild').toUpperCase()}
              </p>
            </div>
          </div>

          <div style={{padding: '16px', backgroundColor: '#f9f9f9', borderRadius: '8px', marginBottom: '20px', border: '1px solid #ddd'}}>
            <h4 style={{margin: '0 0 12px 0', color: '#333'}}>📌 Immediate Actions</h4>
            <ul style={{margin: 0, paddingLeft: '20px'}}>
              {selectedHistory.analysis?.immediateActions?.length
                ? selectedHistory.analysis.immediateActions.slice(0, 5).map((item, i) => <li key={i} style={{marginBottom: '8px', color: '#666'}}>{item}</li>)
                : <li style={{color: '#999'}}>Consult with a healthcare professional</li>}
            </ul>
          </div>

          <div style={{padding: '14px', backgroundColor: '#fff3cd', border: '1px solid #ffc107', borderRadius: '6px', color: '#856404'}}>
            <strong>ℹ️ Analyzed:</strong> {new Date(selectedHistory.analyzedAt).toLocaleString()}
          </div>
        </div>
      )}

      <div className="page-disclaimer">
        <p>This platform provides general health guidance only.</p>
      </div>
    </div>
  );
};

export default SymptomAnalyzerPage;

/**
 * AI Assistant Page
 * Chat-style health assistant with quick help cards
 */

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from './AuthContext';
import './App.css';

const CATEGORIES = [
  { key: 'health', label: 'Ask Health Questions', icon: '🩺', color: '#e8f5e9', accent: '#43a047' },
  { key: 'lifestyle', label: 'Lifestyle Advice', icon: '🌿', color: '#e8f5e9', accent: '#66bb6a' },
  { key: 'diet', label: 'Diet Suggestions', icon: '🍏', color: '#e8f5e9', accent: '#43a047' },
  { key: 'exercise', label: 'Exercise Recommendations', icon: '🏃', color: '#e3f2fd', accent: '#1e88e5' },
];

const QUICK_HELP = [
  { key: 'health', title: 'Ask Health Questions', desc: 'Get answers to your health concerns', icon: '🩺', bg: '#e8f5e9' },
  { key: 'lifestyle', title: 'Lifestyle Advice', desc: 'Receive tips on wellness and habits', icon: '🌿', bg: '#e8f5e9' },
  { key: 'diet', title: 'Diet Suggestions', desc: 'Personalized nutrition and diet tips', icon: '🍏', bg: '#e8f5e9' },
  { key: 'exercise', title: 'Exercise Recommendations', desc: 'Best exercises for your health', icon: '🏃', bg: '#e3f2fd' },
  { key: 'risk', title: 'Risk Explanation', desc: 'Understand health risks and warnings', icon: '⚠️', bg: '#fff3e0' },
  { key: 'doctor', title: 'Doctor Suggestion', desc: 'Find a doctor based on your symptoms', icon: '👨‍⚕️', bg: '#fce4ec' },
];

const AIAssistantPage = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text, category) => {
    const question = text || input.trim();
    if (!question) return;

    const userMsg = { role: 'user', text: question };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question, category }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: 'assistant', text: data.answer, disclaimer: data.disclaimer }]);
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', text: 'Sorry, something went wrong. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryClick = (cat) => {
    const prompts = {
      health: 'What are some general tips to maintain good health?',
      lifestyle: 'Give me lifestyle advice for a healthy routine.',
      diet: 'Suggest a balanced diet plan for overall wellness.',
      exercise: 'What exercises do you recommend for daily fitness?',
      risk: 'Explain common health risk factors I should be aware of.',
      doctor: 'What type of doctor should I consult for general wellness?',
    };
    sendMessage(prompts[cat] || 'Tell me about ' + cat, cat);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <div className="ai-assistant-page">
      <div className="page-banner" style={{'--banner-accent': '#8b5cf6'}}>
        <span className="page-banner-icon">🤖</span>
        <div className="page-banner-text">
          <h2 className="page-banner-title">AI Assistant</h2>
          <p className="page-banner-sub">Get instant health guidance powered by AI. Ask any health-related question.</p>
        </div>
      </div>

      {/* Chat intro */}
      <div className="ai-chat-intro">
        <div className="ai-bot-avatar">
          <svg width="120" height="140" viewBox="0 0 120 140" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Background */}
            <rect x="10" y="10" width="100" height="120" rx="28" fill="#dce9f3"/>
            <rect x="14" y="14" width="92" height="112" rx="24" fill="#e8f0f7"/>

            {/* Antenna stem */}
            <rect x="57" y="18" width="6" height="14" rx="3" fill="#b0bec5"/>
            {/* Antenna ball */}
            <circle cx="60" cy="16" r="5" fill="#b0bec5"/>
            <circle cx="60" cy="15" r="2.5" fill="#e0e0e0"/>

            {/* Head */}
            <rect x="28" y="32" width="64" height="46" rx="18" fill="#eceff1"/>
            <rect x="30" y="34" width="60" height="42" rx="16" fill="#f5f5f5"/>
            {/* Head shadow/highlight */}
            <rect x="32" y="36" width="56" height="8" rx="4" fill="#fff" opacity="0.5"/>

            {/* Face screen */}
            <rect x="34" y="42" width="52" height="28" rx="12" fill="#37474f"/>
            <rect x="36" y="44" width="48" height="24" rx="10" fill="#455a64"/>

            {/* Eyes */}
            <circle cx="48" cy="55" r="6" fill="#4dd0e1"/>
            <circle cx="72" cy="55" r="6" fill="#4dd0e1"/>
            {/* Eye shine */}
            <circle cx="50" cy="53" r="2.2" fill="#fff" opacity="0.8"/>
            <circle cx="74" cy="53" r="2.2" fill="#fff" opacity="0.8"/>

            {/* Smile */}
            <path d="M52 63 Q60 69 68 63" stroke="#4dd0e1" strokeWidth="2.2" strokeLinecap="round" fill="none"/>

            {/* Ear left */}
            <rect x="18" y="46" width="12" height="18" rx="6" fill="#4dd0e1"/>
            <rect x="20" y="49" width="8" height="12" rx="4" fill="#80deea"/>
            {/* Ear right */}
            <rect x="90" y="46" width="12" height="18" rx="6" fill="#4dd0e1"/>
            <rect x="92" y="49" width="8" height="12" rx="4" fill="#80deea"/>

            {/* Body */}
            <rect x="36" y="80" width="48" height="36" rx="14" fill="#eceff1"/>
            <rect x="38" y="82" width="44" height="32" rx="12" fill="#f5f5f5"/>

            {/* Chest emblem - heart/shield */}
            <path d="M60 90 C60 88 57 86 55 86 C52.5 86 51 87.5 51 89.5 C51 93 60 97 60 97 C60 97 69 93 69 89.5 C69 87.5 67.5 86 65 86 C63 86 60 88 60 90Z" fill="#4dd0e1"/>
            <path d="M60 91 C60 89.8 58.2 88.5 56.8 88.5 C55.2 88.5 54 89.5 54 90.8 C54 93 60 95.5 60 95.5 C60 95.5 66 93 66 90.8 C66 89.5 64.8 88.5 63.2 88.5 C61.8 88.5 60 89.8 60 91Z" fill="#80deea"/>

            {/* Arms */}
            <rect x="22" y="84" width="16" height="10" rx="5" fill="#eceff1"/>
            <rect x="24" y="86" width="12" height="6" rx="3" fill="#f5f5f5"/>
            <rect x="82" y="84" width="16" height="10" rx="5" fill="#eceff1"/>
            <rect x="84" y="86" width="12" height="6" rx="3" fill="#f5f5f5"/>

            {/* Hands */}
            <circle cx="24" cy="89" r="5" fill="#eceff1"/>
            <circle cx="24" cy="89" r="3.5" fill="#f5f5f5"/>
            <circle cx="96" cy="89" r="5" fill="#eceff1"/>
            <circle cx="96" cy="89" r="3.5" fill="#f5f5f5"/>
          </svg>
        </div>
        <div className="ai-chat-intro-text">
          <span><strong>Hi {firstName}!</strong> I'm here to assist you with your health questions and provide personalized advice. What can I help you with today?</span>
        </div>
      </div>

      {/* Chat messages */}
      {messages.length > 0 && (
        <div className="ai-chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`ai-chat-bubble ${msg.role}`}>
              {msg.role === 'assistant' && (
                <div className="ai-bubble-avatar">💚</div>
              )}
              <div className="ai-bubble-content">
                <p>{msg.text}</p>
                {msg.disclaimer && <p className="ai-disclaimer">{msg.disclaimer}</p>}
              </div>
            </div>
          ))}
          {loading && (
            <div className="ai-chat-bubble assistant">
              <div className="ai-bubble-avatar">💚</div>
              <div className="ai-bubble-content">
                <div className="ai-typing"><span></span><span></span><span></span></div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
      )}

      {/* Input bar */}
      <form className="ai-input-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          className="ai-input"
          placeholder="Type your health question..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <button type="submit" className="ai-ask-btn" disabled={loading || !input.trim()}>
          Ask
        </button>
      </form>

      {/* Category pills */}
      <div className="ai-category-pills">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            className="ai-category-pill"
            onClick={() => handleCategoryClick(cat.key)}
            disabled={loading}
          >
            <span className="ai-pill-icon">{cat.icon}</span> {cat.label}
          </button>
        ))}
      </div>

      {/* Quick Help */}
      <div className="ai-quick-help">
        <h3 className="ai-quick-help-title">Quick Help</h3>
        <div className="ai-quick-help-grid">
          {QUICK_HELP.map((item) => (
            <button
              key={item.key}
              className="ai-quick-card"
              onClick={() => handleCategoryClick(item.key)}
              disabled={loading}
            >
              <span className="ai-quick-card-icon" style={{ background: item.bg }}>{item.icon}</span>
              <div className="ai-quick-card-text">
                <strong>{item.title}</strong>
                <span>{item.desc}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AIAssistantPage;

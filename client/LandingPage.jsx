/**
 * Landing Page
 * Public-facing landing page with overview and call-to-action
 */

import React from 'react';
import './App.css';

const LandingPage = ({ onNavigate }) => {
  const icons = {
    heart: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 22l7.8-8.6 1-1a5.5 5.5 0 0 0 0-7.8z" />
      </svg>
    ),
    grid: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="3" width="8" height="8" rx="1.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" />
        <rect x="13" y="13" width="8" height="8" rx="1.5" />
      </svg>
    ),
    chat: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
      </svg>
    ),
    signIn: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M3 12h12" />
        <path d="M11 7l4 5-4 5" />
        <path d="M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
      </svg>
    ),
    userPlus: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6" />
        <path d="M16 11h6" />
      </svg>
    ),
    home: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M3 11l9-8 9 8" />
        <path d="M5 10v10h14V10" />
      </svg>
    ),
    mail: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />
        <path d="m22 8-10 6L2 8" />
      </svg>
    ),
    clock: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6l4 2" />
      </svg>
    ),
    shield: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 2l8 4v6c0 5-3.5 9.5-8 10-4.5-.5-8-5-8-10V6l8-4z" />
        <path d="M12 8v5" />
        <path d="M12 16h.01" />
      </svg>
    ),
    target: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v3" />
        <path d="M12 19v3" />
        <path d="M2 12h3" />
        <path d="M19 12h3" />
      </svg>
    ),
    rocket: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M5 19c1.5-4.5 5-8 9.5-9.5L20 4l-2 5.5C16.5 14 13 17.5 8.5 19L5 19z" />
        <path d="M9 15l-2 2" />
        <path d="M14 10l-2-2" />
      </svg>
    ),
    chart: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 19h16" />
        <rect x="6" y="10" width="3" height="7" rx="1" />
        <rect x="11" y="6" width="3" height="11" rx="1" />
        <rect x="16" y="12" width="3" height="5" rx="1" />
      </svg>
    ),
    bulb: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M8 14a6 6 0 1 1 8 0" />
        <path d="M9 18h6" />
        <path d="M10 21h4" />
      </svg>
    )
  };

  return (
    <div className="landing-page">
      {/* Header */}
      <header className="landing-header">
        <div className="header-container">
          <div className="header-brand">
            <h1>
              <span className="inline-icon" aria-hidden="true">{icons.heart}</span>
              Digital Health Guidance Platform
            </h1>
            <p className="tagline">Your wellness journey starts here</p>
          </div>
          <nav className="header-nav">
            <button className="nav-button" onClick={() => onNavigate('login')}>
              Sign In
            </button>
            <button className="nav-button" onClick={() => onNavigate('admin-login')}>
              Admin Login
            </button>
            <button className="nav-button primary" onClick={() => onNavigate('register')}>
              Get Started Free
            </button>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-background">
          <div className="blob blob-1"></div>
          <div className="blob blob-2"></div>
          <div className="blob blob-3"></div>
        </div>
        <div className="hero-content">
          <span className="badge">
            <span className="badge-icon" aria-hidden="true">{icons.target}</span>
            Smart Health Tracking
          </span>
          <h2>Track Your Health, Transform Your Life</h2>
          <p>
            Monitor your vital signs, get personalized wellness recommendations, and take control of your health journey with our AI-powered guidance system. No diagnosis—just smart insights.
          </p>
          <div className="hero-buttons">
            <button className="cta-button primary" onClick={() => onNavigate('register')}>
              <span className="inline-icon" aria-hidden="true">{icons.rocket}</span>
              Start Free Today
            </button>
            <button className="cta-button secondary" onClick={() => onNavigate('login')}>
              → Already have an account?
            </button>
          </div>
        </div>
        <div className="hero-visual">
          <div className="visual-container">
            <div className="stat-card">
              <span className="stat-icon" aria-hidden="true">{icons.chart}</span>
              <p>Real-time Tracking</p>
            </div>
            <div className="stat-card">
              <span className="stat-icon" aria-hidden="true">{icons.bulb}</span>
              <p>Smart Insights</p>
            </div>
            <div className="stat-card">
              <span className="stat-icon" aria-hidden="true">{icons.target}</span>
              <p>Wellness Goals</p>
            </div>
          </div>
        </div>
      </section>


      {/* How It Works Section */}
      <section className="how-it-works">
        <div className="section-inner">
          <h2>How It Works</h2>
          <p className="section-subtitle">Get started in 3 simple steps</p>
          <div className="steps">
            <div className="step">
              <div className="step-number">1</div>
              <h3>Register / Login</h3>
              <p>Create your free account in seconds</p>
            </div>
            <div className="step">
              <div className="step-number">2</div>
              <h3>Enter Health Concerns</h3>
              <p>Share symptoms or health data</p>
            </div>
            <div className="step">
              <div className="step-number">3</div>
              <h3>Get Guidance & Insights</h3>
              <p>Receive personalized recommendations</p>
            </div>
          </div>
        </div>
      </section>


      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-content">
          <div className="footer-section">
            <h4>
              <span className="footer-icon" aria-hidden="true">{icons.heart}</span>
              About Platform
            </h4>
            <p>
              Digital Health Guidance Platform empowers you to take charge of your wellness journey with evidence-based health tracking and personalized recommendations—all in one secure place.
            </p>
          </div>
          <div className="footer-section">
            <h4>
              <span className="footer-icon" aria-hidden="true">{icons.grid}</span>
              Quick Access
            </h4>
            <ul>
              <li>
                <button onClick={() => onNavigate('login')} className="link-button">
                  <span className="footer-icon" aria-hidden="true">{icons.signIn}</span>
                  Sign In
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('register')} className="link-button">
                  <span className="footer-icon" aria-hidden="true">{icons.userPlus}</span>
                  Create Account
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('home')} className="link-button">
                  <span className="footer-icon" aria-hidden="true">{icons.home}</span>
                  Back to Home
                </button>
              </li>
            </ul>
          </div>
          <div className="footer-section">
            <h4>
              <span className="footer-icon" aria-hidden="true">{icons.chat}</span>
              Get In Touch
            </h4>
            <p className="footer-line">
              <span className="footer-icon" aria-hidden="true">{icons.mail}</span>
              Email: support@healthguidance.com
            </p>
            <p className="footer-line" style={{ marginTop: '0.5rem' }}>
              <span className="footer-icon" aria-hidden="true">{icons.clock}</span>
              Available 24/7 for questions
            </p>
          </div>
        </div>

        <div className="footer-disclaimer">
          <p>
            <strong>
              <span className="footer-icon" aria-hidden="true">{icons.shield}</span>
              Important Disclaimer:
            </strong>{' '}This platform is designed for general health tracking and educational purposes only. 
            It is <strong>NOT</strong> intended to diagnose, treat, cure, or prevent any medical condition. 
            The guidance provided is based on general wellness principles and should never replace professional medical advice. 
            Always consult with a qualified healthcare professional before making any health decisions.
          </p>
        </div>

        <div className="footer-bottom">
          <p>&copy; 2026 Digital Health Guidance Platform. All rights reserved. | Privacy Policy | Terms of Service</p>
        </div>
      </footer>
    </div>
  );
};
export default LandingPage;

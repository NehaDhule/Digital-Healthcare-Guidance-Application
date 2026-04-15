import React, { useEffect, useRef, useState } from 'react';
import authService from './authService';
import { useAuth } from './AuthContext';
import './App.css';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const AuthPage = ({ onNavigate, initialMode = 'login' }) => {
  const { login } = useAuth();
  const isAdminLoginMode = initialMode === 'admin-login';
  const [mode, setMode] = useState(isAdminLoginMode ? 'login' : initialMode); // 'login' or 'register'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    age: '',
    gender: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const googleButtonRef = useRef(null);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !window.google?.accounts?.id || !googleButtonRef.current) {
      return;
    }

    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (googleResponse) => {
        if (!googleResponse?.credential) {
          setError('Google sign-in failed. Please try again.');
          return;
        }

        setError('');
        setGoogleLoading(true);
        try {
          const response = await authService.googleLogin(googleResponse.credential);
          login(response.user);
          onNavigate('dashboard');
        } catch (err) {
          setError(err.message || 'Google sign-in failed. Please try again.');
        } finally {
          setGoogleLoading(false);
        }
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });

    googleButtonRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(googleButtonRef.current, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      width: '320',
      text: 'continue_with',
      shape: 'pill',
    });
  }, [login, onNavigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await authService.login(formData.email, formData.password);
      const role = response?.user?.role;
      const isAdmin = role === 'admin' || role === 'super_admin';

      if (isAdminLoginMode && !isAdmin) {
        authService.logout();
        setError('This account does not have admin access. Please use user sign in.');
        return;
      }

      login(response.user);
      onNavigate(isAdmin ? 'admin' : 'dashboard');
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (!formData.age || isNaN(formData.age) || Number(formData.age) < 16) {
      setError('Age must be 16 or older');
      return;
    }
    if (!formData.gender) {
      setError('Please select a gender');
      return;
    }
    setLoading(true);
    try {
      const response = await authService.register(
        formData.name,
        formData.email,
        formData.password,
        formData.confirmPassword,
        formData.age,
        formData.gender
      );
      login(response.user);
      onNavigate('dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-form">
        <button className="auth-back" onClick={() => onNavigate('home')}>
          ← Back
        </button>
        {mode === 'register' ? (
          <>
            <h2>Create Account</h2>
            <p className="auth-subtitle">Join our health guidance community</p>
          </>
        ) : (
          <>
            <h2>{isAdminLoginMode ? 'Admin Login' : 'Login'}</h2>
            <p className="auth-subtitle">
              {isAdminLoginMode ? 'Admin access only' : 'Access your health guidance platform'}
            </p>
          </>
        )}
        {error && <div className="error-message">{error}</div>}
        {GOOGLE_CLIENT_ID ? (
          <>
            <div className="google-auth-wrap" aria-busy={googleLoading}>
              <div ref={googleButtonRef} className="google-auth-button" />
            </div>
            <div className="auth-divider" role="separator" aria-label="or use manual entry">
              <span>or use manual entry</span>
            </div>
          </>
        ) : (
          <p className="google-auth-missing">Google sign-in is not configured yet. Add VITE_GOOGLE_CLIENT_ID in your frontend environment.</p>
        )}
        <form onSubmit={mode === 'register' ? handleRegister : handleLogin}>
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="Your full name"
                />
              </div>
              <div className="form-group">
                <label htmlFor="age">Age</label>
                <input
                  type="number"
                  id="age"
                  name="age"
                  value={formData.age}
                  onChange={handleChange}
                  required
                  min="16"
                  placeholder="Your age (16+)"
                />
              </div>
              <div className="form-group">
                <label htmlFor="gender">Gender</label>
                <select
                  id="gender"
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
            </>
          )}
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="your@email.com"
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              placeholder={mode === 'register' ? 'Create a password' : 'Enter your password'}
              minLength="6"
            />
          </div>
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                placeholder="Confirm your password"
                minLength="6"
              />
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? (mode === 'register' ? 'Creating account...' : 'Logging in...') : (mode === 'register' ? 'Register' : 'Login')}
          </button>
        </form>
        <p className="auth-link">
          {isAdminLoginMode ? (
            <>
              User account?{' '}
              <button onClick={() => onNavigate('login')} className="link-button">
                Login here
              </button>
            </>
          ) : mode === 'register' ? (
            <>
              Already have an account?{' '}
              <button onClick={() => setMode('login')} className="link-button">
                Login here
              </button>
            </>
          ) : (
            <>
              Don't have an account?{' '}
              <button onClick={() => setMode('register')} className="link-button">
                Register here
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
};

export default AuthPage;

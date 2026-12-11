/**
 * Auth modal: login form (default) with a link to a register form.
 * Opened from the header sign-in button. Emits `onLogin` on success so the
 * parent can store the user/tokens via the auth context.
 */

import React, { useState } from 'react';

export default function AuthModal({ isOpen, onClose, onLogin }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setServerError(null);
    try {
      if (mode === 'login') {
        const data = await onLogin(email, password);
        onClose();
      } else {
        const res = await fetch(`${getApiBase()}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            displayName: displayName || null,
          }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.title || body.detail || 'Register failed');
        }
        setMode('login');
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setDisplayName('');
        setServerError(null);
      }
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    isOpen ? (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 200,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.45)',
        }}
      >
        <div
          style={{
            backgroundColor: '#ffffff',
            color: '#0f172a',
            borderRadius: '16px',
            padding: '28px 32px',
            minWidth: '360px',
            boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
          }}
        >
          <h2 style={{ margin: '0 0 4px 0', fontSize: '20px', fontWeight: 800 }}>
            {mode === 'login' ? 'Sign in to SolarX' : 'Create your account'}
          </h2>
          <p style={{ margin: '0 0 18px 0', fontSize: '13px', color: '#64748b' }}>
            {mode === 'login'
              ? 'Enter your email and password to access dataset uploads and audits.'
              : 'New here? Create an account, then sign in.'}
          </p>

          {serverError && (
            <div
              style={{
                color: '#e11d48',
                fontSize: '12.5px',
                fontWeight: 600,
                marginBottom: '14px',
                padding: '8px',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '6px',
              }}
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{
                padding: '8px 10px',
                fontSize: '13px',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                outline: 'none',
              }}
            />

            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                padding: '8px 10px',
                fontSize: '13px',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                outline: 'none',
              }}
            />

            {mode === 'register' && (
              <>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                  Confirm password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{
                    padding: '8px 10px',
                    fontSize: '13px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    outline: 'none',
                  }}
                />

                <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                  Display name (optional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  style={{
                    padding: '8px 10px',
                    fontSize: '13px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    outline: 'none',
                  }}
                />
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: '10px',
                fontSize: '14px',
                fontWeight: 700,
                border: 'none',
                borderRadius: '10px',
                background: '#0284c7',
                color: '#ffffff',
                cursor: submitting ? 'not-allowed' : 'pointer',
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting ? 'Working…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p style={{ margin: '16px 0 0 0', fontSize: '13px', color: '#475569', textAlign: 'center' }}>
            {mode === 'login'
              ? `Don't have an account? <span style="color:#0284c7; cursor:pointer; font-weight:700; text-decoration:underline" onClick={() => setMode('register')}>Create one</span>`
              : `Already have an account? <span style="color:#0284c7; cursor:pointer; font-weight:700; text-decoration:underline" onClick={() => setMode('login')}>Sign in</span>`}
          </p>
          <p
            style={{
              margin: '8px 0 0 0',
              fontSize: '12px',
              color: '#94a3b8',
              cursor: 'pointer',
              textAlign: 'center',
              textDecoration: 'underline',
              onClick: onClose,
            }}
          >
            Cancel
          </p>
        </div>
      </div>
    ) : null
  );
}

function getApiBase() {
  const raw = (import.meta.env.VITE_API_URL || '').trim();
  if (!raw) return '/api/v2';
  const trimmed = raw.replace(/\/+$/, '');
  if (trimmed.endsWith('/api/v2')) return trimmed;
  if (trimmed.endsWith('/api')) return `${trimmed}/v2`;
  return `${trimmed}/api/v2`;
}

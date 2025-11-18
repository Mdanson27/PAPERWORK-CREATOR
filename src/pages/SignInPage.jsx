// src/pages/SignInPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function SignInPage() {
  const { signIn } = useAuth();
  const nav = useNavigate();

  // form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPw, setShowPw] = useState(false);

  // ui state
  const [error, setError] = useState(null);
  const [capsOn, setCapsOn] = useState(false);
  const [loading, setLoading] = useState(false);

  // restore remembered email
  useEffect(() => {
    const saved = localStorage.getItem('pc_last_email') || '';
    if (saved) {
      setEmail(saved);
      setRemember(true);
    }
  }, []);

  // simple validity so we don’t submit empty/obviously wrong inputs
  const canSubmit = useMemo(() => {
    if (!email || !password) return false;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return false;
    if (password.length < 6) return false;
    return true;
  }, [email, password]);

  // friendlier Firebase messages
  function friendlyAuthMessage(err) {
    const code = err?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) return 'Incorrect email or password.';
    if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
    if (code === 'auth/network-request-failed') return 'Network error. Check your internet and try again.';
    return err?.message || 'Failed to sign in.';
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (loading || !canSubmit) return;
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      if (remember) localStorage.setItem('pc_last_email', email.trim());
      else localStorage.removeItem('pc_last_email');
      nav('/dashboard', { replace: true });
    } catch (err) {
      setError(friendlyAuthMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <div className="card fade-up" style={{ width: '100%', maxWidth: 460 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <span className="badge badge-mini" style={{ background:'#10b98122', borderColor:'#10b98155', color:'#065f46' }}>
            Secure Sign-In
          </span>
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, margin: '6px 0 2px' }}>
          Welcome back
        </h1>
        <p className="text-sm text-muted">Sign in to manage invoices, receipts, credit notes & contracts.</p>

        {/* Error */}
        {error && (
          <div className="notice" role="alert" aria-live="polite" style={{ marginTop: 12, marginBottom: 10 }}>
            {error}
          </div>
        )}

        {/* CapsLock warning */}
        {capsOn && (
          <div className="badge badge-muted" style={{ marginTop: 10 }}>
            ⚠️ Caps Lock is ON
          </div>
        )}

        {/* Form */}
        <form onSubmit={onSubmit} style={{ marginTop: 12 }} aria-busy={loading}>
          {/* Email */}
          <div style={{ marginBottom: 12 }}>
            <label htmlFor="email" style={{ display:'block', fontSize:13, fontWeight:700, marginBottom: 8 }}>
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              placeholder="you@company.com"
              autoComplete="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }}
              aria-invalid={!!error}
              required
            />
          </div>

          {/* Password */}
          <div style={{ marginBottom: 8 }}>
            <label htmlFor="password" style={{ display:'block', fontSize:13, fontWeight:700, marginBottom: 8 }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="password"
                className="input"
                type={showPw ? 'text' : 'password'}
                placeholder="••••••••"
                autoComplete="current-password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
                onKeyUp={(e) => setCapsOn(e.getModifierState && e.getModifierState('CapsLock'))}
                onKeyDown={(e) => setCapsOn(e.getModifierState && e.getModifierState('CapsLock'))}
                style={{ paddingRight: 46 }}
                required
              />
              <button
                type="button"
                className="btn btn-ghost btn-small"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw((s) => !s)}
                style={{ position: 'absolute', right: 6, top: 6 }}
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>

            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop: 8 }}>
              <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:12, color:'var(--muted)' }}>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                /> Remember me
              </label>
              <a href="mailto:info@automindsafrica.com?subject=Password%20Reset%20Help">Forgot password?</a>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!canSubmit || loading}
            style={{ width: '100%', opacity: loading ? 0.9 : 1 }}
          >
            {loading ? (<><span className="spinner" /> Signing in…</>) : 'Sign in'}
          </button>

          <div className="divider"><span>or</span></div>

          <Link to="/signup" style={{ textDecoration: 'none' }}>
            <button type="button" className="btn btn-ghost" style={{ width: '100%' }}>
              Create an account
            </button>
          </Link>

          <div className="text-xs text-muted" style={{ marginTop: 8 }}>
            Tip: Use your work email to access your companies faster.
          </div>
        </form>

        {/* Promo */}
        <div
          style={{
            marginTop: 18,
            padding: '12px 14px',
            borderRadius: 14,
            background: 'linear-gradient(90deg, rgba(22,163,74,0.12), rgba(22,163,74,0.06))',
            border: '1px solid rgba(22,163,74,0.25)'
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>🚀 Automate your paperwork</div>
          <div className="text-xs">
            Invoices, receipts, credit notes & contracts — generated in seconds.{' '}
            <a href="https://automindsafrica.com" target="_blank" rel="noreferrer">Learn more</a>
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-muted" style={{ marginTop: 16, textAlign: 'center' }}>
          Crafted with 💚 by <a href="https://automindsafrica.com" target="_blank" rel="noreferrer">AutoMinds Africa</a>
        </div>
      </div>

      {/* Help FAB */}
      <a
        className="fab"
        href="https://wa.me/256783025667?text=Hello%20AutoMinds%20Africa%2C%20I%20need%20help%20signing%20in."
        target="_blank"
        rel="noreferrer"
        title="Need help? Chat on WhatsApp"
      >
        Need help?
      </a>
    </div>
  );
}

// src/pages/SignUpPage.jsx
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function SignUpPage() {
  const { signUp } = useAuth();
  const nav = useNavigate();

  // form state
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [agree, setAgree] = useState(false);

  // UI state
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // --- helpers ---
  const isEmail = useMemo(
    () => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()),
    [email]
  );

  // password policy (fast, client-only)
  const policy = useMemo(() => {
    const s = pw;
    return {
      len8: s.length >= 8,
      mix: /[A-Z]/.test(s) && /[a-z]/.test(s),
      num: /\d/.test(s),
      sym: /[^A-Za-z0-9]/.test(s),
      len12: s.length >= 12,
    };
  }, [pw]);

  const strengthScore = useMemo(() => {
    let score = 0;
    if (policy.len8) score++;
    if (policy.mix) score++;
    if (policy.num) score++;
    if (policy.sym) score++;
    if (policy.len12) score++;
    return Math.min(score, 4); // 0..4
  }, [policy]);

  const strengthLabel = ['Very weak', 'Weak', 'Okay', 'Good', 'Strong'][strengthScore];
  const strengthColor  = ['#ef4444','#f97316','#eab308','#22c55e','#16a34a'][strengthScore];

  const match = pw && pw2 && pw === pw2;

  const canSubmit =
    !loading &&
    isEmail &&
    agree &&
    pw.length >= 6 &&
    match;

  function prettyAuthError(err) {
    const code = err?.code || '';
    switch (code) {
      case 'auth/email-already-in-use':
        return 'That email is already registered. Try signing in instead.';
      case 'auth/invalid-email':
        return 'Enter a valid email address.';
      case 'auth/weak-password':
        return 'Password should be at least 6 characters.';
      case 'auth/network-request-failed':
        return 'Network error — check your connection and try again.';
      case 'auth/too-many-requests':
        return 'Too many attempts — please wait and try again.';
      case 'auth/operation-not-allowed':
        return 'Email/password sign-ups are disabled for this project.';
      default:
        return err?.message || 'Failed to create account.';
    }
  }

  // quick strong password generator
  function generateStrongPw(len = 14) {
    const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const b = 'abcdefghijkmnopqrstuvwxyz';
    const n = '23456789';
    const s = '!@#$%^&*_+-=';
    const pool = a + b + n + s;
    let out = '';
    for (let i = 0; i < len; i++) {
      out += pool.charAt(Math.floor(Math.random() * pool.length));
    }
    // ensure at least one of each bucket
    if (!/[A-Z]/.test(out)) out = 'A' + out.slice(1);
    if (!/[a-z]/.test(out)) out = out.slice(0, 1) + 'a' + out.slice(2);
    if (!/\d/.test(out)) out = out.slice(0, 2) + '4' + out.slice(3);
    if (!/[^A-Za-z0-9]/.test(out)) out = out.slice(0, 3) + '!' + out.slice(4);
    setPw(out);
    setPw2(out);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setLoading(true);
    try {
      await signUp(email.trim(), pw);
      // optional: remember email for Sign-In page convenience
      localStorage.setItem('pc_last_email', email.trim());
      nav('/dashboard', { replace: true });
    } catch (err) {
      setError(prettyAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  // --- styles (reuses your global CSS tokens) ---
  const brand = { primary: '#16a34a', dark: '#111827' };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: `radial-gradient(1200px 600px at 20% -10%, rgba(22,163,74,0.18), transparent 60%),
                     radial-gradient(900px 500px at 110% 10%, rgba(17,24,39,0.12), transparent 60%),
                     linear-gradient(180deg, #ffffff, #f6f8fb)`,
        padding: 24,
      }}
    >
      <style>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }
        [data-ui="field"]:focus { border-color: ${brand.primary}; box-shadow: 0 0 0 4px rgba(22,163,74,.12); }
        [data-ui="btn"]:active, [data-ui="btn-ghost"]:active { transform: translateY(1px); }
        .pw-bar { height:8px; border-radius:999px; background:#e5e7eb; overflow:hidden; }
        .pw-fill { height:100%; width:0%; transition: width .25s ease, background .25s ease; }
        .small-link { color:${brand.primary}; text-decoration:none; font-weight:800 }
        .small-link:hover { text-decoration:underline }
      `}</style>

      <div className="card fade-up" style={{ width: '100%', maxWidth: 520 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
          <span
            className="badge badge-mini"
            style={{ background: '#10b981', color: '#fff', borderColor: '#10b981', boxShadow: '0 4px 16px rgba(16,185,129,0.35)' }}
          >
            Create Your Account
          </span>
        </div>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28, lineHeight: 1.15, color: brand.dark, fontWeight: 900 }}>
          Let’s get you started
        </h1>
        <p className="text-sm text-muted">Generate professional invoices, receipts, credit notes & contracts in minutes.</p>

        {/* Error */}
        {error && (
          <div className="notice" role="alert" aria-live="polite" style={{ marginTop: 12, marginBottom: 10 }}>
            {error}
          </div>
        )}

        {/* CapsLock hint */}
        {capsOn && (
          <div className="badge badge-muted" style={{ marginTop: 6 }}>
            ⚠️ Caps Lock is ON
          </div>
        )}

        {/* Form */}
        <form onSubmit={onSubmit} style={{ marginTop: 14 }} aria-busy={loading}>
          {/* Email */}
          <div style={{ marginBottom: 12 }}>
            <label htmlFor="email" style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 8 }}>
              Work email
            </label>
            <input
              id="email"
              data-ui="field"
              className="input"
              type="email"
              placeholder="you@company.com"
              autoComplete="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }}
              aria-invalid={email ? !isEmail : false}
              aria-describedby="emailHelp"
              required
            />
            <div id="emailHelp" className="text-xs" style={{ color: isEmail || !email ? '#64748b' : '#b91c1c', marginTop: 6 }}>
              {email
                ? (isEmail ? 'Looks good.' : 'Please enter a valid email address.')
                : 'Use your work email for faster company access.'}
            </div>
          </div>

          {/* Password */}
          <div style={{ marginBottom: 10 }}>
            <label htmlFor="pw" style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 8 }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="pw"
                data-ui="field"
                className="input"
                type={showPw ? 'text' : 'password'}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                value={pw}
                onChange={(e) => { setPw(e.target.value); if (error) setError(null); }}
                onKeyUp={(e) => setCapsOn(e.getModifierState?.('CapsLock'))}
                onKeyDown={(e) => setCapsOn(e.getModifierState?.('CapsLock'))}
                style={{ paddingRight: 98 }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPw(v => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="btn btn-ghost btn-small"
                style={{ position: 'absolute', right: 6, top: 6 }}
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
              <button
                type="button"
                onClick={() => generateStrongPw()}
                title="Generate strong password"
                className="btn btn-ghost btn-small"
                style={{ position: 'absolute', right: 58, top: 6 }}
              >
                Suggest
              </button>
            </div>

            {/* Strength meter + checklist */}
            <div style={{ marginTop: 8 }}>
              <div className="pw-bar">
                <div
                  className="pw-fill"
                  style={{ width: `${(strengthScore / 4) * 100}%`, background: strengthColor }}
                />
              </div>
              <div className="text-xs" style={{ marginTop: 6, fontWeight: 700, color: '#475569' }}>
                Strength: <span style={{ color: strengthColor }}>{strengthLabel}</span>
              </div>

              <ul className="text-xs" style={{ marginTop: 6, color: '#475569', listStyle: 'none', paddingLeft: 0, display:'grid', gap:4 }}>
                <li>{policy.len8 ? '✅' : '⬜'} 8+ characters</li>
                <li>{policy.mix ? '✅' : '⬜'} Upper & lower case</li>
                <li>{policy.num ? '✅' : '⬜'} At least one number</li>
                <li>{policy.sym ? '✅' : '⬜'} At least one symbol</li>
              </ul>
            </div>
          </div>

          {/* Confirm Password */}
          <div style={{ marginBottom: 10 }}>
            <label htmlFor="pw2" style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 8 }}>
              Confirm password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="pw2"
                data-ui="field"
                className="input"
                type={showPw2 ? 'text' : 'password'}
                placeholder="Repeat your password"
                autoComplete="new-password"
                value={pw2}
                onChange={(e) => setPw2(e.target.value)}
                onKeyUp={(e) => setCapsOn(e.getModifierState?.('CapsLock'))}
                onKeyDown={(e) => setCapsOn(e.getModifierState?.('CapsLock'))}
                style={{ paddingRight: 46 }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPw2(v => !v)}
                aria-label={showPw2 ? 'Hide confirm password' : 'Show confirm password'}
                className="btn btn-ghost btn-small"
                style={{ position: 'absolute', right: 6, top: 6 }}
              >
                {showPw2 ? 'Hide' : 'Show'}
              </button>
            </div>
            {pw2 && (
              <div className="text-xs" style={{ marginTop: 6, color: match ? '#16a34a' : '#b91c1c', fontWeight: 700 }}>
                {match ? 'Passwords match.' : 'Passwords do not match.'}
              </div>
            )}
          </div>

          {/* Terms */}
          <label
            style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#475569', margin: '8px 0 12px' }}
          >
            <input type="checkbox" className="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I
            agree to the{' '}
            <a className="small-link" href="https://automindsafrica.com" target="_blank" rel="noreferrer">
              Terms & Privacy
            </a>
          </label>

          {/* Submit */}
          <button
            data-ui="btn"
            type="submit"
            className="btn btn-primary"
            disabled={!canSubmit}
            style={{ width: '100%', opacity: loading ? 0.85 : 1 }}
          >
            {loading ? (<><span className="spinner" /> Creating account…</>) : 'Create account'}
          </button>

          <div className="divider"><span>or</span></div>

          <Link to="/signin" style={{ textDecoration: 'none' }}>
            <button type="button" data-ui="btn-ghost" className="btn btn-ghost" style={{ width: '100%' }}>
              Sign in instead
            </button>
          </Link>
        </form>

        {/* Promo */}
        <div
          style={{
            marginTop: 18,
            padding: '12px 14px',
            borderRadius: 14,
            background: `linear-gradient(90deg, rgba(22,163,74,0.12), rgba(22,163,74,0.06))`,
            border: '1px solid rgba(22,163,74,0.25)',
          }}
        >
          <div style={{ fontWeight: 900, color: brand.dark, fontSize: 14, marginBottom: 4 }}>
            🎯 Ready to automate client billing?
          </div>
          <div className="text-xs" style={{ color: '#475569' }}>
            Branded invoices, receipts, credit notes & contracts in minutes.{' '}
            <a className="small-link" href="https://automindsafrica.com" target="_blank" rel="noreferrer">
              Explore AutoMinds Africa
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-muted" style={{ marginTop: 16, textAlign: 'center' }}>
          Built by <a className="small-link" href="https://automindsafrica.com" target="_blank" rel="noreferrer">AutoMinds Africa</a> — Practical AI for East African businesses.
        </div>
      </div>

      {/* Help FAB */}
      <a
        className="fab"
        href="https://wa.me/256783025667?text=Hello%20AutoMinds%20Africa%2C%20I%20need%20help%20with%20sign%20up."
        target="_blank"
        rel="noreferrer"
        title="Need help? Chat on WhatsApp"
      >
        Need help?
      </a>
    </div>
  );
}

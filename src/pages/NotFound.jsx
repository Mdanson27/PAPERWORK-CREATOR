// src/pages/NotFound.jsx
import React, { useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';

export default function NotFound() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = '404 — Page not found';
  }, []);

  const goBack = () => {
    // If there’s no meaningful history, send home.
    if (window.history.length <= 1) navigate('/');
    else navigate(-1);
  };

  const s = {
    page: {
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: '24px',
      background: '#f8fafc',
    },
    card: {
      width: 'min(680px, 100%)',
      border: '1px solid #e5e7eb',
      borderRadius: 16,
      background: '#fff',
      padding: '28px',
      boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
      textAlign: 'center',
    },
    badge: {
      display: 'inline-block',
      padding: '4px 10px',
      borderRadius: 999,
      background: '#ecfdf5',
      color: '#065f46',
      border: '1px solid #16a34a',
      fontWeight: 700,
      fontSize: 12,
      letterSpacing: 0.2,
      marginBottom: 10,
    },
    title: { fontSize: 36, fontWeight: 800, margin: '6px 0 8px' },
    subtitle: { color: '#6b7280', marginBottom: 18, lineHeight: 1.6 },
    pathBox: {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      fontSize: 13,
      background: '#f3f4f6',
      border: '1px solid #e5e7eb',
      color: '#374151',
      padding: '8px 12px',
      borderRadius: 8,
      display: 'inline-block',
      marginBottom: 18,
      maxWidth: '100%',
      wordBreak: 'break-all',
    },
    actions: {
      display: 'flex',
      gap: 12,
      justifyContent: 'center',
      flexWrap: 'wrap',
      marginTop: 8,
    },
    btnPrimary: {
      padding: '10px 16px',
      borderRadius: 12,
      border: '1px solid #16a34a',
      background: '#16a34a',
      color: '#fff',
      fontWeight: 700,
      cursor: 'pointer',
      textDecoration: 'none',
      display: 'inline-block',
    },
    btnGhost: {
      padding: '10px 16px',
      borderRadius: 12,
      border: '1px solid #d1d5db',
      background: '#fff',
      color: '#111827',
      fontWeight: 700,
      cursor: 'pointer',
      textDecoration: 'none',
      display: 'inline-block',
    },
    svgWrap: { margin: '8px auto 14px', width: 120, height: 120, opacity: 0.9 },
    tiny: { fontSize: 12, color: '#9ca3af', marginTop: 16 },
  };

  return (
    <div style={s.page}>
      <div style={s.card}>

        {/* Friendly illustration */}
        <div style={s.svgWrap} aria-hidden>
          <svg viewBox="0 0 200 200" width="100%" height="100%">
            <defs>
              <linearGradient id="g" x1="0" x2="1">
                <stop offset="0" stopColor="#d1fae5" />
                <stop offset="1" stopColor="#a7f3d0" />
              </linearGradient>
            </defs>
            <circle cx="100" cy="100" r="90" fill="url(#g)" />
            <g stroke="#059669" strokeWidth="6" fill="none">
              <circle cx="85" cy="90" r="28" />
              <line x1="104" y1="112" x2="140" y2="148" />
            </g>
            <text x="100" y="170" textAnchor="middle" fontSize="28" fontWeight="800" fill="#065f46">404</text>
          </svg>
        </div>

        <div style={s.badge}>Not found</div>
        <h1 style={s.title}>This page doesn’t exist</h1>
        <p style={s.subtitle}>
          The URL you entered might be incorrect, moved, or removed. If you think this is a mistake,
          please go back or head to the dashboard.
        </p>

        <div style={s.pathBox}>Missing path: <strong>{pathname}</strong></div>

        <div style={s.actions}>
          <Link to="/" style={s.btnPrimary}>Go home</Link>
          <button type="button" onClick={goBack} style={s.btnGhost}>Go back</button>
        </div>

        <div style={s.tiny}>
          Tip: check the address bar or navigate from your company dashboard.
        </div>
      </div>
    </div>
  );
}

// src/components/AppHeader.jsx
import React from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import PlanBadge from './PlanBadge.jsx';

export default function AppHeader() {
  const { user, profile, profileLoading, signOut } = useAuth();

  const status = profile?.status || 'active';
  const role = profile?.role || 'user';
  const email = user?.email || '—';

  const dotColor = status === 'active' ? '#16a34a' : '#ef4444';
  const roleBg = role === 'admin' ? '#111827' : '#e5e7eb';
  const roleColor = role === 'admin' ? '#ffffff' : '#111827';

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        padding: '12px 16px',
        background:
          'linear-gradient(180deg, rgba(248,250,252,0.92), rgba(255,255,255,0.92))',
        backdropFilter: 'blur(8px)',
        borderBottom: '1px solid #e5e7eb',
        boxShadow: '0 2px 10px rgba(0,0,0,.04)',
      }}
      aria-label="Application header"
    >
      {/* Brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          aria-hidden="true"
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            background:
              'conic-gradient(from 180deg at 50% 50%, #16a34a, #22c55e, #86efac, #16a34a)',
            boxShadow: '0 6px 16px rgba(22,163,74,.25) inset',
          }}
        />
        <div
          style={{
            fontWeight: 900,
            letterSpacing: '.2px',
            color: '#0f172a',
            lineHeight: 1,
          }}
        >
          Paperwork Creator
        </div>
      </div>

      {/* Right side: account info */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* Plan badge (always visible like ChatGPT Plus) */}
        <PlanBadge plan={profile?.plan} status={status} loading={profileLoading} />

        {/* Vertical divider */}
        <div style={{ width: 1, height: 24, background: '#e5e7eb' }} />

        {/* Account block */}
        <div style={{ textAlign: 'right', lineHeight: 1.2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end' }}>
            {/* Status dot */}
            <span
              title={status === 'active' ? 'Active' : 'Deactivated'}
              aria-label={status === 'active' ? 'Active' : 'Deactivated'}
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: dotColor,
                boxShadow: `0 0 0 3px ${dotColor}20`,
              }}
            />
            <span style={{ fontWeight: 800, color: '#111827', fontSize: 13 }}>
              {email}
            </span>
            {/* Role chip */}
            <span
              title={`Role: ${role}`}
              style={{
                fontSize: 11,
                fontWeight: 800,
                padding: '4px 8px',
                borderRadius: 999,
                background: roleBg,
                color: roleColor,
                border: role === 'admin' ? '1px solid #0b1220' : '1px solid #e5e7eb',
              }}
            >
              {role}
            </span>
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
            {status === 'deactivated' ? (
              <span style={{ color: '#ef4444', fontWeight: 700 }}>
                Account deactivated
              </span>
            ) : (
              <span>Signed in</span>
            )}
          </div>
        </div>

        {/* Sign out */}
        <button
          onClick={signOut}
          type="button"
          aria-label="Sign out"
          style={{
            marginLeft: 8,
            padding: '8px 12px',
            borderRadius: 10,
            border: '1px solid #e5e7eb',
            background: '#ffffff',
            color: '#0f172a',
            fontWeight: 800,
            cursor: 'pointer',
            transition: 'box-shadow .15s, transform .04s',
          }}
          onMouseDown={(e) => (e.currentTarget.style.transform = 'translateY(1px)')}
          onMouseUp={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          Sign out
        </button>
      </div>
    </header>
  );
}

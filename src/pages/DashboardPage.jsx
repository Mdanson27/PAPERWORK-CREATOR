// src/pages/DashboardPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  doc,
  getDoc,
  serverTimestamp,
  orderBy
} from 'firebase/firestore';

/* --------------------------------- helpers -------------------------------- */
const safe = (v) => (v == null ? '' : String(v));
const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('') || 'C';

const fmtDate = (ts) => {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
};

/* ---------------------------------- styles -------------------------------- */
const ui = {
  shell: {
    maxWidth: 1120,
    margin: '24px auto',
    padding: '0 16px',
    fontFamily:
      'Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji","Segoe UI Emoji"',
  },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10,
  },
  h1: { margin: 0, fontSize: 28, fontWeight: 900, color: '#0f172a', letterSpacing: '.2px' },
  sub: { margin: 0, color: '#475569' },
  row: { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' },

  hero: {
    position: 'relative',
    border: '1px solid #e5e7eb',
    borderRadius: 16,
    background: 'linear-gradient(180deg,#ffffff,#f8fafc)',
    padding: 16,
    overflow: 'hidden',
  },
  heroStripe: {
    position: 'absolute',
    inset: 0,
    background:
      'radial-gradient(800px 240px at 10% -10%, rgba(22,163,74,0.10), transparent 60%), radial-gradient(600px 220px at 110% 0%, rgba(17,24,39,0.08), transparent 60%)',
    pointerEvents: 'none',
  },
  planChip: (bg, fg, border = 'transparent') => ({
    display: 'inline-flex', alignItems: 'center', gap: 8,
    padding: '6px 10px', borderRadius: 999,
    background: bg, color: fg, border: `1px solid ${border}`,
    fontSize: 12, fontWeight: 900, letterSpacing: '.25px'
  }),
  planDot: (color) => ({
    width: 8, height: 8, borderRadius: '50%', background: color,
    boxShadow: `0 0 0 2px ${color}20`
  }),

  card: {
    border: '1px solid #e5e7eb',
    borderRadius: 14,
    padding: 14,
    background: '#fff',
    boxShadow: '0 10px 24px rgba(0,0,0,0.04)',
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
    gap: 16,
  },

  company: {
    border: '1px solid #e5e7eb',
    borderRadius: 12,
    background: '#fff',
    display: 'grid',
    gap: 12,
    padding: 14,
    transition: 'transform .06s ease, box-shadow .2s ease, border-color .2s ease',
  },
  companyHover: `
    .company:hover { transform: translateY(-2px); border-color: #dbeafe; box-shadow: 0 12px 28px rgba(30,64,175,.08) }
  `,
  logoWrap: {
    height: 90,
    borderRadius: 10,
    background: '#f8fafc',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    border: '1px solid #eef2f7',
  },
  logoImg: { maxHeight: 68, maxWidth: '92%', objectFit: 'contain' },
  avatar: {
    height: 68, width: 68, borderRadius: 12,
    background: '#eef2ff', color: '#3730a3', fontWeight: 900, fontSize: 20,
    display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e0e7ff',
  },
  name: { margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' },
  meta: { margin: 0, fontSize: 12, color: '#64748b' },

  input: {
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid #e5e7eb',
    outline: 'none',
    minWidth: 240,
    background: '#fff',
  },

  btn: {
    padding: '10px 14px',
    borderRadius: 10,
    border: '1px solid transparent',
    background: 'linear-gradient(180deg,#16a34a,#0e9f6e)',
    color: '#fff',
    fontWeight: 800,
    cursor: 'pointer',
    boxShadow: '0 10px 22px rgba(22,163,74,.22)',
    transition: 'transform .04s ease',
  },
  btnGhost: {
    padding: '10px 14px',
    borderRadius: 10,
    border: '1px solid #e5e7eb',
    background: '#fff',
    color: '#111827',
    fontWeight: 700,
    cursor: 'pointer',
  },

  badge: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: 999,
    fontSize: 12,
    background: '#ecfeff',
    color: '#155e75',
    border: '1px solid #cffafe',
    fontWeight: 800,
  },

  subtle: { color: '#6b7280' },
  error: { color: '#b91c1c', background: '#fee2e2', padding: '8px 12px', borderRadius: 8 },
  small: { fontSize: 12, color: '#64748b' },

  skeleton: {
    base: {
      border: '1px solid #e5e7eb', borderRadius: 12, padding: 14,
      background: 'linear-gradient(90deg,#f8fafc,#f1f5f9,#f8fafc)',
      backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
    },
    block: { height: 14, borderRadius: 6, background: '#e5e7eb' },
  },

  footerAd: {
    marginTop: 8,
    padding: '10px 12px',
    borderRadius: 12,
    background: 'linear-gradient(90deg, rgba(22,163,74,0.10), rgba(22,163,74,0.05))',
    border: '1px solid rgba(22,163,74,0.20)',
    fontSize: 12,
    color: '#475569'
  },
  link: { color: '#16a34a', fontWeight: 800, textDecoration: 'none' },
};

/* ------------------------------- component -------------------------------- */
export default function DashboardPage() {
  const { user, signOut } = useAuth();

  const [profile, setProfile] = useState(null); // plan/status/role (from users/{uid})
  const [companies, setCompanies] = useState([]);
  const [rolesByCompany, setRolesByCompany] = useState({});
  const [newName, setNewName] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [error, setError] = useState(null);

  /* ---------- load profile (plan/status) ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user?.uid) { setProfile(null); return; }
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (!cancelled) setProfile(snap.exists() ? snap.data() : {});
      } catch {
        if (!cancelled) setProfile({});
      }
    })();
    return () => { cancelled = true; };
  }, [user?.uid]);

  /* ---------- load membership + companies ---------- */
  useEffect(() => {
    const load = async () => {
      if (!user?.uid) return;
      setLoadingCompanies(true);
      setError(null);
      try {
        // memberships (sorted newest first for UX)
        const qCU = query(
          collection(db, 'companyUsers'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const cuSnap = await getDocs(qCU);
        const companyIds = cuSnap.docs.map((d) => d.data().companyId);
        const roles = Object.fromEntries(
          cuSnap.docs.map((d) => [d.data().companyId, d.data().role || 'member'])
        );
        setRolesByCompany(roles);

        // fetch companies in parallel
        const companyDocs = await Promise.all(
          companyIds.map(async (id) => {
            const ref = doc(db, 'companies', id);
            const snap = await getDoc(ref);
            return snap.exists() ? { id: snap.id, ...snap.data() } : null;
          })
        );
        setCompanies(companyDocs.filter(Boolean));
      } catch (e) {
        console.error(e);
        setError(e?.message || 'Failed to load companies.');
      } finally {
        setLoadingCompanies(false);
      }
    };
    load();
  }, [user?.uid]);

  /* ---------- derived ---------- */
  const canCreate = useMemo(() => !!user?.uid && newName.trim().length > 0, [user?.uid, newName]);

  const filteredCompanies = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return companies;
    return companies.filter((c) =>
      safe(c.name).toLowerCase().includes(term)
      || safe(rolesByCompany[c.id]).toLowerCase().includes(term)
    );
  }, [companies, rolesByCompany, search]);

  /* ---------- actions ---------- */
  const createCompany = async (e) => {
    e?.preventDefault?.();
    if (!canCreate) return;

    setLoading(true);
    setError(null);
    const name = newName.trim();

    try {
      const comp = await addDoc(collection(db, 'companies'), {
        name,
        ownerUid: user.uid,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'companyUsers'), {
        companyId: comp.id,
        userId: user.uid,
        role: 'owner',
        createdAt: serverTimestamp(),
      });

      setCompanies((prev) => [{ id: comp.id, name }, ...prev]);
      setRolesByCompany((prev) => ({ ...prev, [comp.id]: 'owner' }));
      setNewName('');
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Failed to create company.');
      alert(`Failed to create company:\n${e?.code || ''} ${e?.message || ''}`);
    } finally {
      setLoading(false);
    }
  };

  /* ---------- plan chip palette ---------- */
  const plan = (profile?.plan || 'basic').toLowerCase();
  const planChip = (() => {
    switch (plan) {
      case 'standard':
        return { bg: '#eff6ff', fg: '#1e40af', border: '#bfdbfe', dot: '#1e40af', label: 'Standard' };
      case 'premium':
        return { bg: '#ecfeff', fg: '#155e75', border: '#99f6e4', dot: '#0e7490', label: 'Premium' };
      case 'exclusive':
        return { bg: '#fef9c3', fg: '#78350f', border: '#fde68a', dot: '#a16207', label: 'Exclusive' };
      default:
        return { bg: '#f1f5f9', fg: '#0f172a', border: '#e2e8f0', dot: '#64748b', label: 'Basic' };
    }
  })();

  /* --------------------------------- render -------------------------------- */
  return (
    <div style={ui.shell}>
      <style>{`
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
        ${ui.companyHover}
        .pressable:active { transform: translateY(1px) }
      `}</style>

      {/* Page header */}
      <div style={ui.header}>
        <div>
          <h1 style={ui.h1}>Dashboard</h1>
          <p style={ui.sub}>Manage your organizations and get to work fast.</p>
        </div>
        <div className="pressable">
          <button onClick={signOut} style={ui.btnGhost}>Sign out</button>
        </div>
      </div>

      {/* Hero / plan summary */}
      <section style={ui.hero}>
        <div style={ui.heroStripe} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={ui.planChip(planChip.bg, planChip.fg, planChip.border)}>
              <span style={ui.planDot(planChip.dot)} />
              {planChip.label}
            </span>
            {profile?.status === 'deactivated' ? (
              <span style={ui.planChip('#fee2e2','#7f1d1d','#fecaca')}>Account deactivated</span>
            ) : (
              <span style={{ ...ui.small }}>Signed in as <strong style={{ color:'#0f172a' }}>{user?.email || '—'}</strong></span>
            )}
          </div>

          <form onSubmit={createCompany} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              style={ui.input}
              placeholder="New company name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={loading}
            />
            <button type="submit" onClick={createCompany} disabled={!canCreate || loading} style={ui.btn}>
              {loading ? 'Creating…' : 'Create company'}
            </button>
          </form>
        </div>

        <div style={ui.footerAd}>
          Built by <a href="https://automindsafrica.com" target="_blank" rel="noreferrer" style={ui.link}>AutoMinds Africa</a>.
          Generate branded invoices, receipts & contracts in seconds.
        </div>
      </section>

      {/* Search + stats */}
      <section style={{ ...ui.card, marginTop: 16 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            style={{ ...ui.input, minWidth: 300 }}
            placeholder="Search organizations by name or role…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span style={{ ...ui.small, marginLeft: 'auto' }}>
            You belong to <strong>{companies.length}</strong> organization{companies.length === 1 ? '' : 's'}.
          </span>
        </div>
      </section>

      {/* Companies list */}
      <section>
        {error && <div style={ui.error}>{error}</div>}

        {loadingCompanies ? (
          <div style={ui.grid}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={ui.skeleton.base}>
                <div style={{ height: 90, borderRadius: 10, background: '#e5e7eb', marginBottom: 10 }} />
                <div style={{ ...ui.skeleton.block, width: '60%', marginBottom: 6 }} />
                <div style={{ ...ui.skeleton.block, width: '40%', marginBottom: 10 }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ ...ui.skeleton.block, width: 80 }} />
                  <div style={{ ...ui.skeleton.block, width: 100 }} />
                </div>
              </div>
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div style={ui.card}>
            <p style={{ ...ui.sub, margin: 0 }}>
              You don’t belong to any company yet. Create one above to get started.
            </p>
          </div>
        ) : filteredCompanies.length === 0 ? (
          <div style={ui.card}>
            <p style={{ ...ui.sub, margin: 0 }}>
              No organizations match “<strong>{search}</strong>”.
            </p>
          </div>
        ) : (
          <div style={ui.grid}>
            {filteredCompanies.map((c) => {
              const logo = c?.assets?.logo?.dataUrl;
              const role = rolesByCompany[c.id] || 'member';
              return (
                <div key={c.id} className="company" style={ui.company}>
                  <div style={ui.logoWrap}>
                    {logo ? (
                      <img src={logo} alt={`${safe(c.name)} logo`} style={ui.logoImg} />
                    ) : (
                      <div style={ui.avatar}>{initials(c.name)}</div>
                    )}
                  </div>
                  <h3 style={ui.name}>{safe(c.name)}</h3>
                  <p style={ui.meta}>
                    Role: <span style={ui.badge}>{role}</span>
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Link to={`/company/${c.id}`} style={{ ...ui.btnGhost, textDecoration: 'none', textAlign: 'center' }}>
                      Open
                    </Link>
                    <span style={ui.subtle}>{fmtDate(c.createdAt)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

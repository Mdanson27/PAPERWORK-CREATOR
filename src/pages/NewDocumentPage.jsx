// src/pages/NewDocumentPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db } from '../lib/firebase';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { DOCUMENT_TEMPLATES } from '../documents/templates';
import { PLANS } from '../plans.js';
import DocumentForm from '../components/DocumentForm';

/* ------------------------------- styles -------------------------------- */
const ui = {
  page: { maxWidth: 1100, margin: '24px auto', padding: '0 12px', display: 'grid', gap: 16, fontFamily: 'Inter, system-ui' },
  card: {
    border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, background: '#fff',
    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
  },
  headRow: { display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 12 },
  titleWrap: { display: 'flex', alignItems: 'center', gap: 12 },
  title: { margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: '.2px', color: '#0f172a' },
  back: { fontSize: 14, color: '#2563eb', textDecoration: 'none', fontWeight: 700 },
  subtle: { color: '#6b7280' },

  companyWrap: { display: 'flex', alignItems: 'center', gap: 10 },
  companyLogo: { height: 36, width: 36, objectFit: 'contain', borderRadius: 8, border: '1px solid #eef2f7' },
  chip: (bg, fg, bd = 'transparent') => ({
    display: 'inline-flex', alignItems: 'center', gap: 8,
    padding: '6px 10px', borderRadius: 999, background: bg, color: fg, border: `1px solid ${bd}`,
    fontSize: 12, fontWeight: 900,
  }),
  dot: (c) => ({ width: 8, height: 8, borderRadius: '50%', background: c }),

  rowBetween: { display: 'flex', alignItems: 'start', justifyContent: 'space-between', gap: 12 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chipBtn: {
    padding: '8px 12px', borderRadius: 999, border: '1px solid #d1d5db',
    background: '#fff', cursor: 'pointer', fontWeight: 700,
  },
  chipActive: {
    padding: '8px 12px', borderRadius: 999, border: '1px solid #16a34a',
    background: '#ecfdf5', color: '#065f46', cursor: 'pointer', fontWeight: 800,
  },
  chipLocked: {
    padding: '8px 12px', borderRadius: 999, border: '1px dashed #e5e7eb',
    background: '#f8fafc', color: '#9ca3af', cursor: 'not-allowed', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8,
  },

  select: { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #d1d5db', background: '#fff' },
  btnUpgrade: {
    padding: '8px 10px', borderRadius: 10, border: '1px solid transparent',
    background: 'linear-gradient(180deg,#16a34a,#0e9f6e)', color: '#fff', fontWeight: 800,
    boxShadow: '0 8px 20px rgba(22,163,74,.22)', cursor: 'pointer'
  },

  error: { color: '#b91c1c', background: '#fee2e2', padding: '8px 12px', borderRadius: 8 },
};

/* ------------------------------- helpers ------------------------------- */
const PLAN_ORDER = { basic: 0, standard: 1, premium: 2, exclusive: 3 };

// Optional gating by template type (adjust freely as your pricing evolves)
function minPlanForType(type) {
  switch ((type || '').toLowerCase()) {
    case 'contract':        return 'premium';
    case 'credit_note':     return 'premium';
    case 'quote':           return 'standard';
    case 'receipt':         return 'basic';
    case 'invoice':
    default:                return 'basic';
  }
}
const canUseType = (plan, type) => PLAN_ORDER[(plan || 'basic')] >= PLAN_ORDER[minPlanForType(type)];

// Find first allowed template for the user’s plan
function firstAllowedType(plan) {
  for (const t of DOCUMENT_TEMPLATES) {
    if (canUseType(plan, t.type)) return t.type;
  }
  return DOCUMENT_TEMPLATES[0]?.type || 'invoice';
}

const findTemplate = (type) =>
  DOCUMENT_TEMPLATES.find((t) => t.type === type) || DOCUMENT_TEMPLATES[0] || { type: 'invoice', title: 'Invoice' };

const cap = (s = '') => s.slice(0, 1).toUpperCase() + s.slice(1);

/* -------------------------------- page --------------------------------- */
export default function NewDocumentPage() {
  const { id } = useParams();
  const nav = useNavigate();

  const [company, setCompany] = useState(null);
  const [clients, setClients] = useState([]);

  const [plan, setPlan] = useState('basic');
  const [type, setType] = useState(DOCUMENT_TEMPLATES[0]?.type || 'invoice');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load company, clients, and user plan
  useEffect(() => {
    const load = async () => {
      if (!id) return;
      setLoading(true);
      setError(null);
      try {
        // company
        const cSnap = await getDoc(doc(db, 'companies', id));
        if (!cSnap.exists()) throw new Error('Company not found.');
        const cData = { id: cSnap.id, ...cSnap.data() };

        // clients
        const qClients = query(collection(db, 'clients'), where('companyId', '==', id));
        const cs = await getDocs(qClients);
        const clientList = cs.docs.map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        // plan from current user profile
        // (We keep this local to avoid changing AuthContext API)
        const uid = window?.firebaseAuthCurrentUser?.uid || null; // optional hint (if you ever expose it)
        let userPlan = 'basic';
        try {
          // Derive current signed-in uid from Firebase directly if available
          // or rely on a stored session (AuthContext already exists in the app).
          const authUserId = uid || (window?.__auth_user_uid__ ?? null);
          if (authUserId) {
            const uSnap = await getDoc(doc(db, 'users', authUserId));
            if (uSnap.exists()) userPlan = (uSnap.data()?.plan || 'basic').toLowerCase();
          }
        } catch {
          // swallow — default to basic
        }

        setCompany(cData);
        setClients(clientList);
        setPlan(userPlan);
      } catch (e) {
        console.error(e);
        setError(e?.message || 'Failed to load data.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  // Ensure selection is always an allowed type for the plan
  useEffect(() => {
    if (!canUseType(plan, type)) {
      setType(firstAllowedType(plan));
    }
  }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps

  // Make sure DocumentForm gets a logoURL even when stored as Base64 under assets.logo.dataUrl
  const derivedCompany = useMemo(() => {
    if (!company) return null;
    const assetLogo = company?.assets?.logo?.dataUrl || '';
    return {
      ...company,
      logoURL: assetLogo || company.logoURL || '',
      // Surface brand/defaults to the form (it can ignore if unused)
      _defaults: {
        currency: company?.currency || 'UGX',
        defaultTaxPct: company?.defaultTaxPct ?? null,
        defaultTerms: company?.defaultTerms || '',
        brand: company?.brand || { primary: '#16a34a', accent: '#111827' },
        numbering: company?.numbering || { invoicePrefix: 'INV-', receiptPrefix: 'RCPT-', quotePrefix: 'QTE-' },
      },
    };
  }, [company]);

  const tpl = useMemo(() => findTemplate(type), [type]);

  const planMeta = useMemo(() => {
    const p = PLANS[plan] || PLANS.basic;
    // derive a small feature set the form can use for gating advanced knobs
    const features = {
      canMultiLanguage: PLAN_ORDER[plan] >= PLAN_ORDER.standard,
      advancedBranding: PLAN_ORDER[plan] >= PLAN_ORDER.premium,   // custom brand accents, watermark, etc.
      customFonts: PLAN_ORDER[plan] >= PLAN_ORDER.exclusive,
      apiAccess: !!p.api,
    };
    return { p, features };
  }, [plan]);

  const planPill = useMemo(() => {
    switch (plan) {
      case 'standard':  return { bg: '#eff6ff', fg: '#1e40af', bd: '#bfdbfe', dot: '#1e40af', label: 'Standard' };
      case 'premium':   return { bg: '#ecfeff', fg: '#155e75', bd: '#99f6e4', dot: '#0e7490', label: 'Premium' };
      case 'exclusive': return { bg: '#fef9c3', fg: '#78350f', bd: '#fde68a', dot: '#a16207', label: 'Exclusive' };
      default:          return { bg: '#f1f5f9', fg: '#0f172a', bd: '#e2e8f0', dot: '#64748b', label: 'Basic' };
    }
  }, [plan]);

  /* -------------------------------- render -------------------------------- */
  return (
    <div style={ui.page}>
      <div style={ui.headRow}>
        <div className="left">
          <div style={ui.titleWrap}>
            <Link to={company ? `/company/${company.id}` : '/'} style={ui.back}>← Back</Link>
            <h1 style={ui.title}>New Document</h1>
          </div>
          <div style={ui.subtle}>
            Choose a type, fill the details, then preview or download a polished PDF.
          </div>
        </div>

        {derivedCompany && (
          <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {derivedCompany.logoURL ? <img src={derivedCompany.logoURL} alt="logo" style={ui.companyLogo} /> : null}
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, color: '#0f172a' }}>{derivedCompany.name}</div>
                <div style={ui.subtle}>Company</div>
              </div>
            </div>
            <div style={ui.chip(planPill.bg, planPill.fg, planPill.bd)}>
              <span style={ui.dot(planPill.dot)} /> {planPill.label}
            </div>
          </div>
        )}
      </div>

      {error && <div style={ui.error}>{error}</div>}

      {/* Template selector */}
      <section style={ui.card}>
        <div style={ui.rowBetween}>
          <div>
            <div style={{ fontWeight: 800, marginBottom: 6 }}>Type</div>
            <div style={ui.subtle}>
              {tpl?.title || 'Document'} — layouts are tailored (e.g., <b>Contracts</b> & <b>Credit notes</b> include
              extra sections).
            </div>
          </div>
          <div style={{ minWidth: 260 }}>
            {/* Select for accessibility/small screens */}
            <select
              value={type}
              onChange={(e) => {
                const next = e.target.value;
                if (!canUseType(plan, next)) {
                  const need = cap(minPlanForType(next));
                  alert(`“${DOCUMENT_TEMPLATES.find(t => t.type === next)?.title || cap(next)}” requires ${need} plan or higher.`);
                  return;
                }
                setType(next);
              }}
              style={ui.select}
            >
              {DOCUMENT_TEMPLATES.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.title}{!canUseType(plan, t.type) ? ` (Locked — ${cap(minPlanForType(t.type))}+ )` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Chip picker with lock states */}
        <div style={ui.chips}>
          {DOCUMENT_TEMPLATES.map((t) => {
            const allowed = canUseType(plan, t.type);
            const active = t.type === type;
            if (!allowed) {
              return (
                <span
                  key={t.type}
                  title={`Locked — ${cap(minPlanForType(t.type))} plan`}
                  style={ui.chipLocked}
                >
                  {t.title} 🔒
                </span>
              );
            }
            return (
              <button
                type="button"
                key={t.type}
                onClick={() => setType(t.type)}
                style={active ? ui.chipActive : ui.chipBtn}
                title={t.title}
              >
                {t.title}
              </button>
            );
          })}
        </div>

        {/* Gentle upgrade nudge if their current choice is the highest allowed */}
        {!canUseType(plan, 'contract') && (
          <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={ui.subtle}>
              Need <b>Contracts</b> or <b>Credit notes</b>? Upgrade to <b>Premium</b>.
            </div>
            <Link to="/plans" style={ui.btnUpgrade}>See plans</Link>
          </div>
        )}
      </section>

      {/* Form */}
      <section>
        {loading ? (
          <div style={ui.card}><div style={ui.subtle}>Loading…</div></div>
        ) : derivedCompany ? (
          <DocumentForm
            companyId={derivedCompany.id}
            company={derivedCompany}
            clients={clients}
            type={type}
            // Pass plan + features; the form can choose to use or ignore them.
            plan={plan}
            features={planMeta.features}
            onComplete={() => nav(`/company/${derivedCompany.id}`)}
          />
        ) : (
          <div style={ui.card}><div style={ui.subtle}>Company not found.</div></div>
        )}
      </section>
    </div>
  );
}

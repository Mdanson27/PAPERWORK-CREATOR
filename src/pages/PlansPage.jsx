// src/pages/PlansPage.jsx
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PLANS } from '../plans';
import PlanBadge from '../components/PlanBadge';

const PLAN_KEYS = ['basic', 'standard', 'premium', 'exclusive'];
const PLAN_ORDER = { basic: 0, standard: 1, premium: 2, exclusive: 3 };

const COLORS = {
  basic:     { tint:'#ecfeff', bd:'#a5f3fc', text:'#0e7490', glow:'rgba(14,116,144,0.14)' },
  standard:  { tint:'#eef2ff', bd:'#c7d2fe', text:'#3730a3', glow:'rgba(55,48,163,0.14)' },
  premium:   { tint:'#fff7ed', bd:'#fed7aa', text:'#b45309', glow:'rgba(180,83,9,0.14)' },
  exclusive: { tint:'#f0fdf4', bd:'#bbf7d0', text:'#166534', glow:'rgba(22,101,52,0.16)' },
  fallback:  { tint:'#f8fafc', bd:'#e5e7eb', text:'#111827', glow:'rgba(2,6,23,0.08)' },
};

const S = {
  page: { maxWidth: 1100, margin: '24px auto', padding: '0 12px', display: 'grid', gap: 16, fontFamily: 'Inter, system-ui' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 28, fontWeight: 900, margin: 0, letterSpacing: '.2px', color: '#0f172a' },
  subtle: { color: '#64748b' },

  topBar: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  toggle: { display:'inline-flex', border:'1px solid #e5e7eb', borderRadius: 999, overflow:'hidden' },
  tBtn: { padding:'6px 12px', fontWeight:800, fontSize:12, cursor:'pointer', border:'none', background:'#fff' },
  tBtnActive: { background:'#111827', color:'#fff' },

  grid: { display: 'grid', gap: 18, gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' },

  card: (key) => {
    const c = COLORS[key] || COLORS.fallback;
    return {
      position: 'relative',
      border: `1px solid ${c.bd}`,
      borderRadius: 16,
      padding: 18,
      background: '#fff',
      boxShadow: `0 18px 40px ${c.glow}`,
      display: 'grid',
      gap: 12,
      transition: 'transform .12s ease, box-shadow .2s ease',
    };
  },

  ribbon: (key) => {
    const c = COLORS[key] || COLORS.fallback;
    return {
      position:'absolute', top: 14, right: 14,
      background: c.tint, color: c.text, border: `1px solid ${c.bd}`,
      fontSize: 11, fontWeight: 900, padding:'4px 8px', borderRadius: 999
    };
  },

  headRow: { display:'flex', alignItems:'center', justifyContent:'space-between', gap: 10 },
  left: { display:'flex', alignItems:'center', gap: 8 },

  priceRow: { display:'flex', alignItems:'baseline', gap:6 },
  price: { fontSize: 30, fontWeight: 900 },
  per: { fontSize: 12, color:'#6b7280' },
  save: { fontSize: 11, color:'#16a34a', fontWeight:800, marginLeft: 6 },

  hr: { margin:'6px 0 10px', border:0, borderTop:'1px solid #eef2f7' },
  name: { fontWeight: 900, color:'#0f172a' },
  desc: { color:'#64748b' },

  ul: { margin: 0, paddingLeft: 18, display: 'grid', gap: 6, color: '#0f172a' },
  quotas: { color:'#64748b', fontSize:12 },

  actions: { display:'grid', gap:8, marginTop: 6 },
  btn: (key) => {
    const c = COLORS[key] || COLORS.fallback;
    return {
      padding:'11px 14px',
      borderRadius:12,
      border:'1px solid transparent',
      background:`linear-gradient(180deg, ${c.text}, ${shade(c.text, -20)})`,
      color:'#fff',
      fontWeight:900,
      cursor:'pointer',
      boxShadow:'0 12px 24px rgba(0,0,0,.12)'
    };
  },
  ghost: {
    padding:'10px 14px',
    borderRadius:12,
    border:'1px solid #e5e7eb',
    background:'#fff',
    color:'#111827',
    fontWeight:800,
    cursor:'pointer'
  },

  backLink: { padding:'10px 14px', borderRadius: 12, border:'1px solid #e5e7eb', background:'#fff', color:'#111827', fontWeight:800, textDecoration:'none' },

  /* --- compare modal --- */
  overlay: {
    position:'fixed', inset:0, background:'rgba(2,6,23,.48)', backdropFilter:'blur(4px)',
    display:'grid', placeItems:'center', zIndex: 60, padding:'24px'
  },
  modal: {
    width:'min(1200px, 100%)', maxHeight:'85vh', overflow:'auto',
    background:'#fff', borderRadius:18, border:'1px solid #e5e7eb', boxShadow:'0 30px 70px rgba(0,0,0,.25)'
  },
  modalHead: {
    position:'sticky', top:0, zIndex:1,
    background:'linear-gradient(180deg,#f8fafc,#fff)', borderBottom:'1px solid #e5e7eb',
    padding:'14px 18px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:12
  },
  modalTitle: { margin:0, fontSize:20, fontWeight:900, color:'#0f172a' },
  closeBtn: { padding:'8px 12px', borderRadius:10, border:'1px solid #e5e7eb', background:'#fff', fontWeight:800, cursor:'pointer' },

  tableWrap: { padding:'12px 18px 18px' },
  table: { width:'100%', borderCollapse:'separate', borderSpacing:0, fontSize:14 },
  thFeat: { position:'sticky', left:0, background:'#fff', zIndex:2, top:0, textAlign:'left', padding:'10px 12px', borderBottom:'1px solid #e5e7eb', fontWeight:900 },
  thPlan: (k) => {
    const c = COLORS[k] || COLORS.fallback;
    return { top:0, position:'sticky', background:c.tint, color:c.text, borderBottom:`1px solid ${c.bd}`, padding:'10px 12px', textAlign:'center', fontWeight:900 };
  },
  tdFeat: { position:'sticky', left:0, background:'#fff', zIndex:1, padding:'10px 12px', borderBottom:'1px solid #f1f5f9', fontWeight:700 },
  td: { padding:'10px 12px', borderBottom:'1px solid #f1f5f9', textAlign:'center' },
  sect: { background:'#f8fafc', color:'#334155', fontSize:12, textTransform:'uppercase', letterSpacing:'.06em', padding:'8px 12px', borderTop:'1px solid #e5e7eb', borderBottom:'1px solid #e5e7eb', position:'sticky', left:0, zIndex:1, fontWeight:900 },
};

function shade(hex, amt) {
  try{
    const n = parseInt(hex.replace('#',''),16); if (Number.isNaN(n)) return hex;
    let r = (n>>16)+amt, g = ((n>>8)&0x00FF)+amt, b = (n&0x0000FF)+amt;
    r=Math.max(0,Math.min(255,r)); g=Math.max(0,Math.min(255,g)); b=Math.max(0,Math.min(255,b));
    return '#' + ((1<<24) + (r<<16) + (g<<8) + b).toString(16).slice(1);
  }catch{ return hex; }
}

const formatMoney = (v) => (typeof v === 'number' ? v.toLocaleString() : (v ?? '0'));

const DOC_REQUIRE = {
  invoice:        'basic',
  receipt:        'basic',
  quotation:      'standard',
  proforma:       'standard',
  purchase_order: 'standard',
  delivery_note:  'standard',
  credit_note:    'premium',
  contract:       'premium',
};

const FEATURE_LABELS = {
  watermark:        'Watermark on PDFs',
  csvExport:        'CSV export',
  multilang:        'Multi-language documents',
  catalog:          'Item/Product catalog',
  versioning:       'Document versioning',
  auditLog:         'Audit log',
  approvals2Step:   '2-step approvals',
  webhooks:         'Webhooks',
  restApi:          'REST API',
  sdk:              'SDK access',
  sso:              'SSO (SAML/OIDC)',
  analytics:        'Analytics dashboard',
  customFonts:      'Custom PDF fonts',
  customDomains:    'Custom domains',
  unlimitedTemplates:'Unlimited templates',
};

const QUOTA_LABELS = {
  docsPerMonth: 'Docs / month',
  seats:        'Seats',
  companies:    'Companies',
};

export default function PlansPage() {
  const [billing, setBilling] = useState('monthly');
  const [showCompare, setShowCompare] = useState(false);

  const entries = useMemo(
    () => PLAN_KEYS.filter(k => PLANS[k]).map(k => [k, PLANS[k]]),
    []
  );

  return (
    <div style={S.page}>
      <style>{`.plancard:hover{ transform: translateY(-2px); box-shadow: 0 22px 48px rgba(0,0,0,0.12) }`}</style>

      <div style={S.head}>
        <div>
          <h1 style={S.title}>Plans & Pricing</h1>
          <p style={S.subtle}>Choose the plan that fits your workflow. Upgrade any time—your data stays intact.</p>
        </div>

        <div style={S.topBar}>
          <div style={S.toggle}>
            <button type="button" onClick={() => setBilling('monthly')} style={{ ...S.tBtn, ...(billing === 'monthly' ? S.tBtnActive : {}) }}>Monthly</button>
            <button type="button" onClick={() => setBilling('yearly')}   style={{ ...S.tBtn, ...(billing === 'yearly'   ? S.tBtnActive : {}) }}>Yearly</button>
          </div>
          <Link to="/dashboard" style={S.backLink}>Back to dashboard</Link>
        </div>
      </div>

      <div style={S.grid}>
        {entries.map(([key, plan]) => {
          const c = COLORS[key] || COLORS.fallback;
          const monthly = Number(plan?.priceUSD ?? 0);
          const price   = billing === 'monthly' ? monthly : Math.round((monthly * 10) / 12); // 2 months free on yearly
          const perLbl  = billing === 'monthly' ? 'mo' : 'mo (billed yearly)';
          const save    = billing === 'yearly' && monthly > 0 ? 'Save 2 months' : null;

          return (
            <div key={key} className="plancard" style={S.card(key)}>
              {plan?.recommended && <div style={S.ribbon(key)}>Recommended</div>}

              <div style={S.headRow}>
                <div style={S.left}>
                  <PlanBadge plan={key} />
                  <div style={{ fontWeight: 900, color:'#0f172a' }}>{plan?.name || key}</div>
                </div>

                <div style={S.priceRow}>
                  <span style={{ ...S.price, color: c.text }}>{formatMoney(price)}</span>
                  <span style={S.per}>/ {perLbl}</span>
                  {save ? <span style={S.save}>{save}</span> : null}
                </div>
              </div>

              <hr style={S.hr} />
              <div style={S.name}>{plan?.subtitle || plan?.description}</div>

              {Array.isArray(plan?.bullets) && plan.bullets.length > 0 && (
                <ul style={S.ul}>{plan.bullets.map((b, i) => <li key={i}>✔ {b}</li>)}</ul>
              )}

              {plan?.quotas && (
                <div style={S.quotas}>
                  Quotas: {Object.entries(plan.quotas).map(([k, v]) => `${k}: ${v}`).join(' • ')}
                </div>
              )}

              <div style={S.actions}>
                <button style={S.btn(key)} onClick={() => alert(`Upgrade to ${plan?.name || key} — hook up billing in your handler.`)}>
                  {key === 'basic' ? 'Stay on Basic' : `Upgrade to ${plan?.name || key}`}
                </button>
                <button style={S.ghost} onClick={() => setShowCompare(true)}>
                  Compare features
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ---------- Compare Modal ---------- */}
      {showCompare && (
        <div style={S.overlay} onClick={() => setShowCompare(false)}>
          <div style={S.modal} onClick={(e) => e.stopPropagation()}>
            <div style={S.modalHead}>
              <h3 style={S.modalTitle}>Compare features</h3>
              <button style={S.closeBtn} onClick={() => setShowCompare(false)}>Close</button>
            </div>

            <div style={S.tableWrap}>
              <table style={S.table}>
                <thead>
                  <tr>
                    <th style={S.thFeat}>Feature</th>
                    {entries.map(([k]) => (
                      <th key={k} style={S.thPlan(k)}>
                        <div style={{ display:'flex', gap:8, alignItems:'center', justifyContent:'center' }}>
                          <PlanBadge plan={k} />
                          <span style={{ fontWeight:900, textTransform:'capitalize' }}>{k}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* Section: Pricing (quick glance) */}
                  <tr><td colSpan={entries.length + 1} style={S.sect}>Pricing (monthly equivalent)</td></tr>
                  <tr>
                    <td style={S.tdFeat}>Price</td>
                    {entries.map(([k, p]) => {
                      const monthly = Number(p?.priceUSD ?? 0);
                      const moEq = billing === 'monthly' ? monthly : Math.round((monthly * 10) / 12);
                      return <td key={k} style={S.td}><b>{formatMoney(moEq)}</b> / mo</td>;
                    })}
                  </tr>

                  {/* Section: Document Types */}
                  <tr><td colSpan={entries.length + 1} style={S.sect}>Document types included</td></tr>
                  {Object.entries({
                    Invoice: 'invoice',
                    Receipt: 'receipt',
                    Quotation: 'quotation',
                    'Proforma invoice': 'proforma',
                    'Purchase order': 'purchase_order',
                    'Delivery note': 'delivery_note',
                    'Credit note': 'credit_note',
                    Contract: 'contract',
                  }).map(([label, code]) => (
                    <tr key={code}>
                      <td style={S.tdFeat}>{label}</td>
                      {entries.map(([k]) => {
                        const allowed = PLAN_ORDER[k] >= PLAN_ORDER[ DOC_REQUIRE[code] ];
                        return (
                          <td key={k} style={S.td}>{allowed ? '✔' : '—'}</td>
                        );
                      })}
                    </tr>
                  ))}

                  {/* Section: Quotas */}
                  <tr><td colSpan={entries.length + 1} style={S.sect}>Quotas</td></tr>
                  {Object.entries(QUOTA_LABELS).map(([qKey, qLabel]) => (
                    <tr key={qKey}>
                      <td style={S.tdFeat}>{qLabel}</td>
                      {entries.map(([k, p]) => (
                        <td key={k} style={S.td}>{p?.quotas?.[qKey] ?? '—'}</td>
                      ))}
                    </tr>
                  ))}

                  {/* Section: Platform features */}
                  <tr><td colSpan={entries.length + 1} style={S.sect}>Platform features</td></tr>
                  {Object.entries(FEATURE_LABELS).map(([fKey, fLabel]) => (
                    <tr key={fKey}>
                      <td style={S.tdFeat}>{fLabel}</td>
                      {entries.map(([k, p]) => {
                        const val = p?.features?.[fKey];
                        if (typeof val === 'boolean') return <td key={k} style={S.td}>{val ? '✔' : '—'}</td>;
                        if (val === null || val === undefined) return <td key={k} style={S.td}>—</td>;
                        return <td key={k} style={S.td}>{String(val)}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

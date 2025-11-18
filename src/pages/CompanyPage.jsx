// src/pages/CompanyPage.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';

/* --------------------------- small helpers --------------------------- */
const toNum = (v) => {
  if (v === '' || v === null || v === undefined) return 0;
  const n = Number(String(v).replace(/[, ]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const fmt = (n) =>
  new Intl.NumberFormat('en-UG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);

const dateISO = (d) => {
  if (!d) return '—';
  // Firestore Timestamp?
  if (typeof d?.toDate === 'function') return d.toDate().toISOString().slice(0, 10);
  // string 'YYYY-MM-DD'
  if (typeof d === 'string') return d.slice(0, 10);
  // Date
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return '—';
};

const safe = (v) => (v == null ? '' : String(v));
const cap = (s = '') => s.slice(0, 1).toUpperCase() + s.slice(1);

/** Compress file → dataURL (fits comfortably in a Firestore doc). */
async function fileToDataURL(
  file,
  { maxW = 800, maxH = 800, mime = 'image/png', quality = 0.92 } = {},
) {
  const img = await new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = fr.result;
    };
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });

  const { width: w, height: h } = img;
  const ratio = Math.min(1, maxW / w, maxH / h);
  const cw = Math.max(1, Math.round(w * ratio));
  const ch = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, cw, ch);

  const dataUrl = canvas.toDataURL(mime, quality);
  if (dataUrl.length > 850_000) {
    throw new Error('Image too large after compression. Please choose a smaller file.');
  }
  return dataUrl;
}

/* ------------------------------- styles ------------------------------ */
const ui = {
  page: {
    maxWidth: 1140,
    margin: '24px auto',
    padding: '0 16px',
    display: 'grid',
    gap: 16,
    fontFamily:
      'Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji","Segoe UI Emoji"',
  },
  headerRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
  },
  titleWrap: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  h1: { fontSize: 28, fontWeight: 900, margin: 0, color: '#0f172a', letterSpacing: '.2px' },
  chip: (bg, fg, bd = 'transparent') => ({
    display: 'inline-flex', alignItems: 'center', gap: 8,
    padding: '6px 10px', borderRadius: 999, background: bg, color: fg, border: `1px solid ${bd}`,
    fontSize: 12, fontWeight: 900, letterSpacing: '.25px'
  }),
  chipDot: (c) => ({ width: 8, height: 8, borderRadius: '50%', background: c }),
  subtle: { color: '#64748b' },

  actionsRow: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  btn: {
    padding: '10px 14px', borderRadius: 10, border: '1px solid transparent',
    background: 'linear-gradient(180deg,#16a34a,#0e9f6e)', color: '#fff', fontWeight: 800,
    boxShadow: '0 10px 22px rgba(22,163,74,.22)', cursor: 'pointer', textDecoration: 'none'
  },
  ghost: {
    padding: '10px 14px', borderRadius: 10, border: '1px solid #e5e7eb',
    background: '#fff', color: '#111827', fontWeight: 700, cursor: 'pointer', textDecoration: 'none'
  },

  tabs: {
    bar: {
      display: 'flex', borderBottom: '1px solid #e5e7eb', gap: 4, position: 'sticky', top: 0, zIndex: 30, background: '#fff'
    },
    tab: (active) => ({
      padding: '10px 12px',
      borderRadius: active ? '10px 10px 0 0' : 10,
      border: active ? '1px solid #dbeafe' : '1px solid transparent',
      borderBottom: active ? '1px solid #fff' : '1px solid transparent',
      background: active ? '#fff' : 'transparent',
      color: active ? '#0f172a' : '#475569',
      fontWeight: 800,
      cursor: 'pointer',
    }),
    panel: { border: '1px solid #e5e7eb', borderTop: 'none', borderRadius: '0 0 14px 14px', padding: 16, background: '#fff' }
  },

  grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  gridAuto: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 },

  label: { display: 'block', fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 6 },
  input: { padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', outline: 'none', width: '100%', background: '#fff' },
  area: { padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', outline: 'none', width: '100%', minHeight: 84, background: '#fff' },
  select: { padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', background: '#fff', width: '100%' },

  table: { width: '100%', borderCollapse: 'collapse', fontSize: 14 },
  th: { textAlign: 'left', borderBottom: '1px solid #e5e7eb', padding: '10px 8px', fontWeight: 800, color: '#475569' },
  td: { padding: '10px 8px', borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' },

  tag: {
    display: 'inline-block', padding: '2px 8px', borderRadius: 999,
    fontSize: 12, background: '#eef2ff', color: '#3730a3', border: '1px solid #e0e7ff', fontWeight: 800,
  },

  dropArea: {
    border: '1.5px dashed #cbd5e1', borderRadius: 12, padding: 16, background: '#f8fafc',
    textAlign: 'center', transition: 'border-color .2s, background .2s'
  },
  dropActive: { borderColor: '#16a34a', background: '#f0fdf4' },

  error: { color: '#b91c1c', background: '#fee2e2', padding: '8px 12px', borderRadius: 8 },
};

/* ------------------------------ component ---------------------------- */
export default function CompanyPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [company, setCompany] = useState(null);
  const [clients, setClients] = useState([]);
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState(null);

  // user meta (plan/role/status) — lightweight page-local fetch
  const [plan, setPlan] = useState('basic');
  const [role, setRole] = useState('member');

  // tabs
  const [tab, setTab] = useState('overview'); // overview | assets | clients | documents | settings

  // assets
  const kinds = useMemo(() => ['logo', 'stamp', 'signature'], []);
  const [busyField, setBusyField] = useState(null);
  const dropRefs = useRef({}); // per-kind drop zones

  // search/sort
  const [clientQuery, setClientQuery] = useState('');
  const [docQuery, setDocQuery] = useState('');
  const [docType, setDocType] = useState('all'); // invoice | receipt | quote | contract | all
  const [docSort, setDocSort] = useState('date_desc'); // date_desc | date_asc | total_desc | total_asc

  /* ------------------------ initial load (company) ------------------------ */
  useEffect(() => {
    (async () => {
      if (!id) return;
      try {
        setError(null);

        // company
        const c = await getDoc(doc(db, 'companies', id));
        if (c.exists()) setCompany({ id: c.id, ...c.data() });

        // role (from membership)
        if (user?.uid) {
          const qCU = query(collection(db, 'companyUsers'), where('companyId', '==', id), where('userId', '==', user.uid));
          const cuSnap = await getDocs(qCU);
          const r = cuSnap.docs[0]?.data()?.role || 'member';
          setRole(r);
        }

        // clients
        const qClients = query(collection(db, 'clients'), where('companyId', '==', id));
        const cs = await getDocs(qClients);
        setClients(cs.docs.map((d) => ({ id: d.id, ...d.data() })));

        // documents
        const qDocs = query(collection(db, 'documents'), where('companyId', '==', id), orderBy('createdAt', 'desc'));
        const ds = await getDocs(qDocs);
        setDocs(ds.docs.map((d) => ({ id: d.id, ...d.data() })));

      } catch (e) {
        console.error(e);
        setError(e?.message || 'Failed to load company');
      }
    })();
  }, [id, user?.uid]);

  /* -------------------------- load plan (profile) ------------------------- */
  useEffect(() => {
    (async () => {
      if (!user?.uid) { setPlan('basic'); return; }
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        setPlan((snap.exists() ? (snap.data()?.plan || 'basic') : 'basic').toLowerCase());
      } catch {
        setPlan('basic');
      }
    })();
  }, [user?.uid]);

  /* ---------------------------- assets helpers ---------------------------- */
  const onDrop = async (kind, file) => {
    if (!company || !file) return;
    try {
      setBusyField(kind);
      setError(null);
      const dataUrl = await fileToDataURL(file, { maxW: 1000, maxH: 1000, mime: 'image/png', quality: 0.92 });
      await updateDoc(doc(db, 'companies', company.id), {
        [`assets.${kind}`]: { dataUrl, updatedAt: serverTimestamp() },
      });
      setCompany((prev) => {
        const next = { ...(prev || {}), assets: { ...(prev?.assets || {}) } };
        next.assets[kind] = { dataUrl, updatedAt: new Date() };
        return next;
      });
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Failed to save image');
    } finally {
      setBusyField(null);
    }
  };

  const removeAsset = async (kind) => {
    if (!company) return;
    if (!confirm(`Remove ${kind}?`)) return;
    try {
      setBusyField(kind);
      await updateDoc(doc(db, 'companies', company.id), { [`assets.${kind}`]: null });
      setCompany((prev) => {
        const next = { ...(prev || {}), assets: { ...(prev?.assets || {}) } };
        delete next.assets?.[kind];
        return next;
      });
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Failed to remove image');
    } finally {
      setBusyField(null);
    }
  };

  const handlePaste = (kind, e) => {
    const item = Array.from(e.clipboardData?.items || []).find((it) => it.type.startsWith('image/'));
    if (item) {
      const file = item.getAsFile();
      if (file) onDrop(kind, file);
    }
  };

  /* --------------------------- clients filtering -------------------------- */
  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) =>
      safe(c.name).toLowerCase().includes(q) ||
      safe(c.email).toLowerCase().includes(q) ||
      safe(c.phone).toLowerCase().includes(q)
    );
  }, [clients, clientQuery]);

  /* ---------------------------- docs filtering ---------------------------- */
  const filteredDocs = useMemo(() => {
    let rows = docs;
    if (docType !== 'all') {
      rows = rows.filter((d) => (d.type || '').toLowerCase() === docType);
    }
    const q = docQuery.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (d) =>
          safe(d.docNo).toLowerCase().includes(q) ||
          safe(d.clientName).toLowerCase().includes(q) ||
          safe(d.type).toLowerCase().includes(q)
      );
    }
    rows = [...rows].sort((a, b) => {
      const aDate = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
      const bDate = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
      const aTot = toNum(a?.totals?.total);
      const bTot = toNum(b?.totals?.total);
      switch (docSort) {
        case 'date_asc': return aDate - bDate;
        case 'date_desc': return bDate - aDate;
        case 'total_asc': return aTot - bTot;
        case 'total_desc': return bTot - aTot;
        default: return bDate - aDate;
      }
    });
    return rows;
  }, [docs, docQuery, docType, docSort]);

  /* ------------------------------ CSV exports ----------------------------- */
  const exportClientsCSV = () => {
    const rows = [['Name','Email','Phone']];
    filteredClients.forEach(c => rows.push([safe(c.name), safe(c.email), safe(c.phone)]));
    downloadCSV(rows, `${safe(company?.name || 'company')}_clients.csv`);
  };

  const exportDocsCSV = () => {
    const rows = [['DocNo','Type','Client','IssueDate','Total','PDF']];
    filteredDocs.forEach(d => rows.push([
      safe(d.docNo), safe(d.type).toUpperCase(), safe(d.clientName || d.clientId),
      dateISO(d.issueDate || d.createdAt), String(toNum(d?.totals?.total)), safe(d.pdfURL)
    ]));
    downloadCSV(rows, `${safe(company?.name || 'company')}_docs.csv`);
  };

  const downloadCSV = (rows, filename) => {
    const csv = rows.map(r => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };

  /* ------------------------------- renderers ------------------------------ */
  const renderOverview = () => (
    <div style={ui.tabs.panel}>
      <div style={ui.grid2}>
        <div>
          <label style={ui.label}>Legal name</label>
          <input
            style={ui.input}
            defaultValue={company?.legalName || company?.name || ''}
            placeholder="Company legal name"
            onBlur={(e) => saveField('legalName', e.target.value)}
          />
        </div>
        <div>
          <label style={ui.label}>Website</label>
          <input
            style={ui.input}
            defaultValue={company?.website || ''}
            placeholder="https://example.com"
            onBlur={(e) => saveField('website', e.target.value)}
          />
        </div>
        <div>
          <label style={ui.label}>Email</label>
          <input
            style={ui.input}
            defaultValue={company?.email || ''}
            placeholder="info@company.com"
            onBlur={(e) => saveField('email', e.target.value)}
          />
        </div>
        <div>
          <label style={ui.label}>Phone</label>
          <input
            style={ui.input}
            defaultValue={company?.phone || ''}
            placeholder="+256 …"
            onBlur={(e) => saveField('phone', e.target.value)}
          />
        </div>
      </div>

      <div style={{ ...ui.grid2, marginTop: 12 }}>
        <div>
          <label style={ui.label}>Address</label>
          <textarea
            style={ui.area}
            defaultValue={company?.address || ''}
            placeholder={'Street\nCity, Region\nCountry'}
            onBlur={(e) => saveField('address', e.target.value)}
          />
        </div>
        <div>
          <label style={ui.label}>Tax Registration / TIN</label>
          <input
            style={ui.input}
            defaultValue={company?.taxId || ''}
            placeholder="e.g., TIN / VAT No."
            onBlur={(e) => saveField('taxId', e.target.value)}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
            <div>
              <label style={ui.label}>Currency</label>
              <select
                style={ui.select}
                defaultValue={company?.currency || 'UGX'}
                onBlur={(e) => saveField('currency', e.target.value)}
              >
                <option>UGX</option>
                <option>USD</option>
                <option>KES</option>
                <option>TZS</option>
                <option>RWF</option>
              </select>
            </div>
            <div>
              <label style={ui.label}>Default tax (%)</label>
              <input
                style={ui.input}
                type="number"
                step="0.01"
                defaultValue={company?.defaultTaxPct ?? ''}
                placeholder="e.g., 18"
                onBlur={(e) => saveField('defaultTaxPct', Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      </div>

      <div style={{ ...ui.grid2, marginTop: 12 }}>
        <div>
          <label style={ui.label}>Numbering (Invoice prefix)</label>
          <input
            style={ui.input}
            defaultValue={company?.numbering?.invoicePrefix || 'INV-'}
            onBlur={(e) => saveNested('numbering.invoicePrefix', e.target.value)}
          />
        </div>
        <div>
          <label style={ui.label}>Numbering (Receipt prefix)</label>
          <input
            style={ui.input}
            defaultValue={company?.numbering?.receiptPrefix || 'RCPT-'}
            onBlur={(e) => saveNested('numbering.receiptPrefix', e.target.value)}
          />
        </div>
        <div>
          <label style={ui.label}>Numbering (Quote prefix)</label>
          <input
            style={ui.input}
            defaultValue={company?.numbering?.quotePrefix || 'QTE-'}
            onBlur={(e) => saveNested('numbering.quotePrefix', e.target.value)}
          />
        </div>
        <div>
          <label style={ui.label}>Default Terms (shows on docs)</label>
          <textarea
            style={ui.area}
            defaultValue={company?.defaultTerms || ''}
            placeholder="Payment due within 7 days…"
            onBlur={(e) => saveField('defaultTerms', e.target.value)}
          />
        </div>
      </div>
    </div>
  );

  const renderAssets = () => (
    <div style={ui.tabs.panel}>
      <p style={{ ...ui.subtle, marginTop: 0, marginBottom: 12 }}>
        Upload a <strong>logo</strong>, <strong>stamp</strong>, and <strong>signature</strong>. PNG with transparent background works best.
        You can <strong>drag & drop</strong> an image or <strong>paste</strong> from your clipboard.
      </p>

      <div style={ui.gridAuto}>
        {kinds.map((kind) => {
          const src = company?.assets?.[kind]?.dataUrl || '';
          const active = busyField === kind;
          return (
            <div key={kind} style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ fontWeight: 800, color: '#0f172a', textTransform: 'capitalize' }}>{kind}</div>
                {src
                  ? <span style={ui.tag}>Saved</span>
                  : <span style={{ ...ui.tag, background: '#fff7ed', color: '#9a3412', borderColor: '#ffedd5' }}>Empty</span>}
              </div>

              <div
                ref={(el) => (dropRefs.current[kind] = el)}
                onDragOver={(e) => { e.preventDefault(); elToggle(kind, true); }}
                onDragLeave={() => elToggle(kind, false)}
                onDrop={(e) => {
                  e.preventDefault();
                  elToggle(kind, false);
                  const file = e.dataTransfer?.files?.[0];
                  if (file) onDrop(kind, file);
                }}
                onPaste={(e) => handlePaste(kind, e)}
                style={{
                  ...ui.dropArea,
                  ...(active ? ui.dropActive : {}),
                  marginTop: 10,
                }}
              >
                {src ? (
                  <img src={src} alt={kind} style={{ maxHeight: 120, maxWidth: '100%', objectFit: 'contain' }} />
                ) : (
                  <div style={{ color: '#64748b' }}>
                    Drop or paste an image here •{' '}
                    <label style={{ textDecoration: 'underline', cursor: 'pointer' }}>
                      browse<input type="file" accept="image/*" style={{ display: 'none' }}
                       onChange={(e) => {
                         const f = e.target.files?.[0];
                         if (f) onDrop(kind, f);
                         e.target.value = '';
                       }} />
                    </label>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <label className="pressable" style={ui.ghost}>
                  Replace
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    disabled={active}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onDrop(kind, f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {src && (
                  <button type="button" style={ui.ghost} disabled={active} onClick={() => removeAsset(kind)}>
                    Remove
                  </button>
                )}
                {active && <span style={{ ...ui.subtle, alignSelf: 'center' }}>Saving…</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderClients = () => (
    <div style={ui.tabs.panel}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <input
          style={{ ...ui.input, maxWidth: 360 }}
          placeholder="Search clients by name/email/phone…"
          value={clientQuery}
          onChange={(e) => setClientQuery(e.target.value)}
        />
        <button type="button" style={ui.ghost} onClick={exportClientsCSV}>Export CSV</button>
        <span style={{ marginLeft: 'auto', ...ui.subtle }}>{filteredClients.length} of {clients.length}</span>
      </div>

      {clients.length === 0 ? (
        <p style={ui.subtle}>No clients yet.</p>
      ) : filteredClients.length === 0 ? (
        <p style={ui.subtle}>No clients match your search.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Client</th>
                <th style={ui.th}>Email</th>
                <th style={ui.th}>Phone</th>
              </tr>
            </thead>
            <tbody>
              {filteredClients.map((c) => (
                <tr key={c.id}>
                  <td style={ui.td}>{safe(c.name)}</td>
                  <td style={ui.td}>{safe(c.email)}</td>
                  <td style={ui.td}>{safe(c.phone)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderDocuments = () => (
    <div style={ui.tabs.panel}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <input
          style={{ ...ui.input, maxWidth: 360 }}
          placeholder="Search documents by number, client, type…"
          value={docQuery}
          onChange={(e) => setDocQuery(e.target.value)}
        />
        <select style={ui.select} value={docType} onChange={(e) => setDocType(e.target.value)}>
          <option value="all">All types</option>
          <option value="invoice">Invoice</option>
          <option value="receipt">Receipt</option>
          <option value="quote">Quote</option>
          <option value="contract">Contract</option>
        </select>
        <select style={{ ...ui.select, maxWidth: 180 }} value={docSort} onChange={(e) => setDocSort(e.target.value)}>
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="total_desc">Total (high → low)</option>
          <option value="total_asc">Total (low → high)</option>
        </select>
        <button type="button" style={ui.ghost} onClick={exportDocsCSV}>Export CSV</button>
        <span style={{ marginLeft: 'auto', ...ui.subtle }}>{filteredDocs.length} of {docs.length}</span>
      </div>

      {docs.length === 0 ? (
        <p style={ui.subtle}>No documents yet.</p>
      ) : filteredDocs.length === 0 ? (
        <p style={ui.subtle}>No documents match your filters.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Doc No</th>
                <th style={ui.th}>Type</th>
                <th style={ui.th}>Client</th>
                <th style={ui.th}>Issue Date</th>
                <th style={{ ...ui.th, textAlign: 'right' }}>Total</th>
                <th style={{ ...ui.th, textAlign: 'center' }}>PDF</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocs.map((d) => (
                <tr key={d.id}>
                  <td style={ui.td}>{safe(d.docNo) || '—'}</td>
                  <td style={ui.td}>
                    <span style={ui.tag}>{safe(d.type || '').toUpperCase() || 'DOC'}</span>
                  </td>
                  <td style={ui.td}>{safe(d.clientName || d.clientId || '—')}</td>
                  <td style={ui.td}>{dateISO(d.issueDate || d.createdAt)}</td>
                  <td style={{ ...ui.td, textAlign: 'right' }}>{fmt(toNum(d?.totals?.total))}</td>
                  <td style={{ ...ui.td, textAlign: 'center' }}>
                    {d.pdfURL ? (
                      <a href={d.pdfURL} target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>Open</a>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderSettings = () => (
    <div style={ui.tabs.panel}>
      <div style={ui.grid2}>
        <div>
          <label style={ui.label}>Brand color (primary)</label>
          <input
            type="color"
            defaultValue={company?.brand?.primary || '#16a34a'}
            onBlur={(e) => saveNested('brand.primary', e.target.value)}
            style={{ width: 64, height: 40, border: '1px solid #e5e7eb', borderRadius: 8, padding: 0, background: '#fff' }}
          />
        </div>
        <div>
          <label style={ui.label}>Brand color (accent)</label>
          <input
            type="color"
            defaultValue={company?.brand?.accent || '#111827'}
            onBlur={(e) => saveNested('brand.accent', e.target.value)}
            style={{ width: 64, height: 40, border: '1px solid #e5e7eb', borderRadius: 8, padding: 0, background: '#fff' }}
          />
        </div>
      </div>

      <p style={{ ...ui.subtle, marginTop: 12 }}>
        Changes auto-save when a field loses focus. Tidy defaults here to speed up document generation.
      </p>
    </div>
  );

  /* ------------------------------ save helpers ---------------------------- */
  const saveField = async (key, value) => {
    if (!company) return;
    try {
      await updateDoc(doc(db, 'companies', company.id), {
        [key]: value ?? null,
        updatedAt: serverTimestamp(),
      });
      setCompany((prev) => ({ ...(prev || {}), [key]: value ?? null }));
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Failed to save field');
    }
  };

  // dotted path save (e.g., "numbering.invoicePrefix")
  const saveNested = async (path, value) => {
    if (!company) return;
    try {
      await updateDoc(doc(db, 'companies', company.id), {
        [path]: value ?? null,
        updatedAt: serverTimestamp(),
      });
      // update local object
      setCompany((prev) => {
        const next = structuredClone(prev || {});
        setByPath(next, path, value ?? null);
        return next;
      });
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Failed to save field');
    }
  };

  const setByPath = (obj, path, value) => {
    const segs = path.split('.');
    let cur = obj;
    for (let i = 0; i < segs.length - 1; i++) {
      const s = segs[i];
      if (typeof cur[s] !== 'object' || cur[s] === null) cur[s] = {};
      cur = cur[s];
    }
    cur[segs[segs.length - 1]] = value;
  };

  const elToggle = (kind, on) => {
    const el = dropRefs.current[kind];
    if (!el) return;
    Object.assign(el.style, on ? ui.dropActive : {});
    if (!on) {
      // reset inline styles back to base
      Object.assign(el.style, ui.dropArea);
    }
  };

  /* -------------------------------- loading -------------------------------- */
  if (!company) {
    return (
      <div style={ui.page}>
        <div style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, background: '#fff' }}>
          <p style={ui.subtle}>Loading company…</p>
        </div>
      </div>
    );
  }

  /* --------------------------------- plan ui -------------------------------- */
  const planChip = (() => {
    switch (plan) {
      case 'standard': return { bg: '#eff6ff', fg: '#1e40af', bd: '#bfdbfe', dot: '#1e40af', label: 'Standard' };
      case 'premium': return { bg: '#ecfeff', fg: '#155e75', bd: '#99f6e4', dot: '#0e7490', label: 'Premium' };
      case 'exclusive': return { bg: '#fef9c3', fg: '#78350f', bd: '#fde68a', dot: '#a16207', label: 'Exclusive' };
      default: return { bg: '#f1f5f9', fg: '#0f172a', bd: '#e2e8f0', dot: '#64748b', label: 'Basic' };
    }
  })();

  /* ---------------------------------- view ---------------------------------- */
  return (
    <div style={ui.page}>
      <style>{`.pressable:active { transform: translateY(1px) }`}</style>

      {/* Header */}
      <div style={ui.headerRow}>
        <div style={ui.titleWrap}>
          <h1 style={ui.h1}>{safe(company.name)}</h1>
          <span style={ui.chip(planChip.bg, planChip.fg, planChip.bd)}>
            <span style={ui.chipDot(planChip.dot)} /> {planChip.label}
          </span>
          <span style={ui.chip('#ecfeff', '#075985', '#bae6fd')}>
            Role: {cap(role)}
          </span>
        </div>
        <div style={ui.actionsRow}>
          <Link to={`/company/${company.id}/new-document`} style={ui.btn}>Generate Document</Link>
          <a
            className="pressable"
            href="https://automindsafrica.com"
            target="_blank"
            rel="noreferrer"
            style={ui.ghost}
            title="Try more automation"
          >
            Made by AutoMinds Africa
          </a>
        </div>
      </div>
      {error && <div style={ui.error}>{error}</div>}

      {/* Tabs */}
      <div style={ui.tabs.bar}>
        {['overview','assets','clients','documents','settings'].map((t) => (
          <button key={t} type="button" style={ui.tabs.tab(tab === t)} onClick={() => setTab(t)}>
            {cap(t)}
          </button>
        ))}
      </div>

      {/* Panels */}
      {tab === 'overview' && renderOverview()}
      {tab === 'assets' && renderAssets()}
      {tab === 'clients' && renderClients()}
      {tab === 'documents' && renderDocuments()}
      {tab === 'settings' && renderSettings()}
    </div>
  );
}

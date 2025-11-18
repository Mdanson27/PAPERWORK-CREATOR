// src/pages/AdminDashboardPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/firebase';
import {
  collection, getDocs, query, orderBy, updateDoc, doc, serverTimestamp
} from 'firebase/firestore';
import { PLANS } from '../plans.js';

/* ------------------------------ tiny utils ------------------------------ */
function daysAgo(ts) {
  if (!ts) return null;
  const ms = ts?.seconds ? ts.seconds * 1000 : Number(ts) || Date.parse(ts);
  if (!ms) return null;
  return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
}
function shortDate(ts) {
  const ms = ts?.seconds ? ts.seconds * 1000 : Number(ts) || Date.parse(ts);
  if (!ms) return '—';
  const d = new Date(ms);
  return d.toISOString().slice(0, 10);
}
const fmtNum = (n) => new Intl.NumberFormat('en-US').format(n);

/* ------------------------------ base styles ----------------------------- */
const ui = {
  page: { maxWidth: 1200, margin: '24px auto', padding: '0 16px', fontFamily: 'Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial' },
  h1:   { fontSize: 28, fontWeight: 900, letterSpacing: '.2px', color: '#0f172a', margin: '0 0 4px' },
  sub:  { color: '#475569', margin: '0 0 18px' },
  row:  { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 },
  kpis: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 12, marginBottom: 12 },
  card: { border: '1px solid #e5e7eb', borderRadius: 14, padding: 14, background: '#fff', boxShadow: '0 8px 22px rgba(2,6,23,.04)' },
  pill: (bg, color='#0f172a') => ({ padding:'4px 10px', borderRadius: 999, background:bg, color, fontSize:12, fontWeight:800 }),
  btn:  { padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer', fontWeight: 700 },
  primary: { padding: '10px 12px', borderRadius: 10, border: '1px solid transparent', background: 'linear-gradient(180deg,#16a34a,#0e9f6e)', color: '#fff', fontWeight: 800, boxShadow: '0 8px 18px rgba(22,163,74,.25)', cursor: 'pointer' },
  danger:  { padding: '10px 12px', borderRadius: 10, border: '1px solid #fecaca', background: '#fee2e2', color: '#7f1d1d', fontWeight: 800, cursor: 'pointer' },
  input: { padding:'10px 12px', borderRadius:10, border:'1px solid #e5e7eb', minWidth:220, outline:'none' },
  select:{ padding:'10px 12px', borderRadius:10, border:'1px solid #e5e7eb', minWidth:180, outline:'none', background:'#fff' },
  tableWrap: { overflowX: 'auto', borderRadius: 12, border: '1px solid #e5e7eb' },
  table:{ width:'100%', borderCollapse:'separate', borderSpacing:0 },
  th:   { position:'sticky', top:0, background:'#f8fafc', textAlign:'left', padding:'10px 12px', borderBottom:'1px solid #e5e7eb', fontSize:12, color:'#475569', fontWeight:800 },
  td:   { padding:'12px 12px', borderBottom:'1px solid #f1f5f9', fontSize:14, verticalAlign:'top' },
  tag:  { fontSize: 11, color:'#64748b' },
  badge: (bg,color) => ({ display:'inline-block', padding:'4px 8px', borderRadius:999, background:bg, color, fontSize:11, fontWeight:800 }),
};

/* --------------------------------- page --------------------------------- */
export default function AdminDashboardPage() {
  /* server data */
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  /* UI state */
  const [qstr, setQstr] = useState('');
  const [ageFilter, setAgeFilter] = useState(0);     // 0 | 30 | 60 | 90
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | deactivated
  const [planFilter, setPlanFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');     // all | user | admin
  const [sortKey, setSortKey] = useState('createdAtDesc'); // createdAtDesc | lastActiveDesc | planAsc | emailAsc
  const [sel, setSel] = useState({}); // bulk selection map {uid: true}

  /* toast (inline) */
  const [toast, setToast] = useState(null);
  const showToast = (msg, tone='ok') => {
    setToast({ msg, tone }); setTimeout(() => setToast(null), 2400);
  };

  /* load all users (baseline: orderBy createdAt desc to use index-light query) */
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
        setRows(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (e) {
        console.error('[admin] load users failed:', e);
        showToast('Failed to load users', 'err');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  /* derived counts / KPIs */
  const kpis = useMemo(() => {
    const total = rows.length;
    const active = rows.filter(r => r.status !== 'deactivated').length;
    const deact = total - active;
    const planCounts = Object.keys(PLANS).reduce((acc, k) => {
      acc[k] = rows.filter(r => (r.plan || 'basic') === k).length;
      return acc;
    }, {});
    return { total, active, deact, planCounts };
  }, [rows]);

  /* filtered + sorted */
  const filtered = useMemo(() => {
    let out = rows;

    if (qstr) {
      const s = qstr.toLowerCase();
      out = out.filter(r =>
        (r.email || '').toLowerCase().includes(s) ||
        (r.name || '').toLowerCase().includes(s) ||
        (r.id || '').toLowerCase().includes(s)
      );
    }
    if (statusFilter !== 'all') {
      out = out.filter(r => (statusFilter === 'active' ? r.status !== 'deactivated' : r.status === 'deactivated'));
    }
    if (planFilter !== 'all') {
      out = out.filter(r => (r.plan || 'basic') === planFilter);
    }
    if (roleFilter !== 'all') {
      out = out.filter(r => (r.role || 'user') === roleFilter);
    }
    if (ageFilter > 0) {
      out = out.filter(r => {
        const d = daysAgo(r.lastActiveAt || r.updatedAt || r.createdAt);
        return d != null && d >= ageFilter;
      });
    }

    // sort locally to avoid composite index requirements
    out = [...out].sort((a, b) => {
      const aLA = (a.lastActiveAt || a.updatedAt || a.createdAt);
      const bLA = (b.lastActiveAt || b.updatedAt || b.createdAt);
      const aLAms = aLA?.seconds ? aLA.seconds : Date.parse(aLA) / 1000 || 0;
      const bLAms = bLA?.seconds ? bLA.seconds : Date.parse(bLA) / 1000 || 0;
      const aCAms = a.createdAt?.seconds || 0;
      const bCAms = b.createdAt?.seconds || 0;

      switch (sortKey) {
        case 'lastActiveDesc': return bLAms - aLAms;
        case 'planAsc': {
          const aP = a.plan || 'basic', bP = b.plan || 'basic';
          return aP.localeCompare(bP);
        }
        case 'emailAsc': {
          const aE = (a.email || '').toLowerCase(), bE = (b.email || '').toLowerCase();
          return aE.localeCompare(bE);
        }
        case 'createdAtDesc':
        default: return (bCAms - aCAms);
      }
    });

    return out;
  }, [rows, qstr, statusFilter, planFilter, roleFilter, ageFilter, sortKey]);

  /* selection helpers */
  const allChecked = filtered.length > 0 && filtered.every(u => sel[u.id]);
  const toggleAll = () => {
    if (allChecked) {
      const next = { ...sel }; filtered.forEach(u => { delete next[u.id]; }); setSel(next);
    } else {
      const next = { ...sel }; filtered.forEach(u => { next[u.id] = true; }); setSel(next);
    }
  };

  /* single updates */
  const updatePlan = async (uid, plan) => {
    try {
      await updateDoc(doc(db, 'users', uid), { plan, planUpdatedAt: serverTimestamp() });
      setRows(prev => prev.map(r => (r.id === uid ? { ...r, plan } : r)));
      showToast(`Plan → ${plan}`, 'ok');
    } catch (e) {
      console.error(e); showToast('Failed to update plan', 'err');
    }
  };
  const setStatus = async (uid, status) => {
    try {
      await updateDoc(doc(db, 'users', uid), {
        status,
        statusUpdatedAt: serverTimestamp(),
        deactivatedAt: status === 'deactivated' ? serverTimestamp() : null,
      });
      setRows(prev => prev.map(r => (r.id === uid ? { ...r, status } : r)));
      showToast(status === 'deactivated' ? 'User deactivated' : 'User reactivated', 'ok');
    } catch (e) {
      console.error(e); showToast('Failed to update status', 'err');
    }
  };
  const setRole = async (uid, role) => {
    try {
      await updateDoc(doc(db, 'users', uid), { role, roleUpdatedAt: serverTimestamp() });
      setRows(prev => prev.map(r => (r.id === uid ? { ...r, role } : r)));
      showToast(`Role → ${role}`, 'ok');
    } catch (e) {
      console.error(e); showToast('Failed to update role', 'err');
    }
  };

  /* bulk actions */
  const selectedIds = useMemo(() => Object.keys(sel).filter(id => sel[id]), [sel]);
  const bulkSetPlan = async (plan) => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(selectedIds.map(uid =>
        updateDoc(doc(db, 'users', uid), { plan, planUpdatedAt: serverTimestamp() })
      ));
      setRows(prev => prev.map(r => (sel[r.id] ? { ...r, plan } : r)));
      showToast(`Updated ${selectedIds.length} → ${plan}`, 'ok');
    } catch (e) { console.error(e); showToast('Bulk plan update failed', 'err'); }
  };
  const bulkDeactivate = async () => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(selectedIds.map(uid =>
        updateDoc(doc(db, 'users', uid), {
          status: 'deactivated',
          statusUpdatedAt: serverTimestamp(),
          deactivatedAt: serverTimestamp(),
        })
      ));
      setRows(prev => prev.map(r => (sel[r.id] ? { ...r, status: 'deactivated' } : r)));
      showToast(`Deactivated ${selectedIds.length} user(s)`, 'ok');
    } catch (e) { console.error(e); showToast('Bulk deactivate failed', 'err'); }
  };
  const bulkReactivate = async () => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(selectedIds.map(uid =>
        updateDoc(doc(db, 'users', uid), {
          status: 'active',
          statusUpdatedAt: serverTimestamp(),
          deactivatedAt: null,
        })
      ));
      setRows(prev => prev.map(r => (sel[r.id] ? { ...r, status: 'active' } : r)));
      showToast(`Reactivated ${selectedIds.length} user(s)`, 'ok');
    } catch (e) { console.error(e); showToast('Bulk reactivate failed', 'err'); }
  };

  /* export */
  const exportCsv = () => {
    const headers = ['uid','email','role','plan','status','createdAt','lastActiveAt'];
    const lines = [headers.join(',')];
    filtered.forEach(u => {
      const row = [
        JSON.stringify(u.id || ''),
        JSON.stringify(u.email || ''),
        JSON.stringify(u.role || 'user'),
        JSON.stringify(u.plan || 'basic'),
        JSON.stringify(u.status || 'active'),
        JSON.stringify(shortDate(u.createdAt)),
        JSON.stringify(shortDate(u.lastActiveAt || u.updatedAt)),
      ].join(',');
      lines.push(row);
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'users_export.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={ui.page}>
      {/* top bar */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', gap:12 }}>
        <div>
          <h1 style={ui.h1}>Admin Console</h1>
          <p style={ui.sub}>Plans • Roles • Account status • Inactivity insights • CSV export</p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button style={ui.btn} onClick={exportCsv}>Export CSV</button>
        </div>
      </div>

      {/* KPIs */}
      <div style={ui.kpis}>
        <div style={ui.card}>
          <div style={{ fontSize:12, color:'#64748b' }}>Total users</div>
          <div style={{ fontSize:24, fontWeight:900, color:'#0f172a' }}>{fmtNum(kpis.total)}</div>
        </div>
        <div style={ui.card}>
          <div style={{ fontSize:12, color:'#64748b' }}>Active</div>
          <div style={{ fontSize:24, fontWeight:900, color:'#065f46' }}>{fmtNum(kpis.active)}</div>
        </div>
        <div style={ui.card}>
          <div style={{ fontSize:12, color:'#64748b' }}>Deactivated</div>
          <div style={{ fontSize:24, fontWeight:900, color:'#7f1d1d' }}>{fmtNum(kpis.deact)}</div>
        </div>
        <div style={ui.card}>
          <div style={{ fontSize:12, color:'#64748b' }}>Top plan</div>
          <div style={{ fontSize:24, fontWeight:900, color:'#0f172a' }}>
            {Object.entries(kpis.planCounts).sort((a,b)=>b[1]-a[1])[0]?.[0] || '—'}
          </div>
        </div>
      </div>

      {/* filters + bulk actions */}
      <div style={{ ...ui.card, marginBottom: 12 }}>
        <div style={{ ...ui.row, marginBottom: 8 }}>
          <input style={ui.input} placeholder="Search by email/name/UID…" value={qstr} onChange={e=>setQstr(e.target.value)} />
          <select style={ui.select} value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
          </select>
          <select style={ui.select} value={planFilter} onChange={e=>setPlanFilter(e.target.value)}>
            <option value="all">All plans</option>
            {Object.keys(PLANS).map(k => <option key={k} value={k}>{k}</option>)}
          </select>
          <select style={ui.select} value={roleFilter} onChange={e=>setRoleFilter(e.target.value)}>
            <option value="all">All roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
          <select style={ui.select} value={ageFilter} onChange={e=>setAgeFilter(Number(e.target.value))}>
            <option value={0}>All activity</option>
            <option value={30}>Inactive ≥ 30 days</option>
            <option value={60}>Inactive ≥ 60 days</option>
            <option value={90}>Inactive ≥ 90 days</option>
          </select>
          <select style={ui.select} value={sortKey} onChange={e=>setSortKey(e.target.value)}>
            <option value="createdAtDesc">Sort: Newest first</option>
            <option value="lastActiveDesc">Sort: Recently active</option>
            <option value="planAsc">Sort: Plan (A→Z)</option>
            <option value="emailAsc">Sort: Email (A→Z)</option>
          </select>
          <div style={{ marginLeft:'auto', display:'flex', gap:8, alignItems:'center' }}>
            <span style={{ fontSize:12, color:'#64748b' }}>{selectedIds.length} selected</span>
            <button style={ui.btn} onClick={toggleAll}>{selectedIds.length ? 'Unselect all' : 'Select all'}</button>
          </div>
        </div>

        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          <button style={ui.primary} onClick={()=>bulkSetPlan('basic')}>Set plan: Basic</button>
          <button style={ui.btn} onClick={()=>bulkSetPlan('standard')}>Set plan: Standard</button>
          <button style={ui.btn} onClick={()=>bulkSetPlan('premium')}>Set plan: Premium</button>
          <button style={ui.btn} onClick={()=>bulkSetPlan('exclusive')}>Set plan: Exclusive</button>
          <div style={{ width:12 }} />
          <button style={ui.danger} onClick={bulkDeactivate}>Deactivate selected</button>
          <button style={ui.primary} onClick={bulkReactivate}>Reactivate selected</button>
        </div>
      </div>

      {/* data table */}
      <div style={ui.tableWrap}>
        <table style={ui.table}>
          <thead>
            <tr>
              <th style={{...ui.th, width:42}}><input type="checkbox" checked={allChecked} onChange={toggleAll} /></th>
              <th style={ui.th}>User</th>
              <th style={ui.th}>Role</th>
              <th style={ui.th}>Plan</th>
              <th style={ui.th}>Status</th>
              <th style={ui.th}>Last active</th>
              <th style={ui.th}>Created</th>
              <th style={ui.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td style={{...ui.td, color:'#64748b'}} colSpan={8}>Loading users…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td style={{...ui.td, color:'#64748b'}} colSpan={8}>No users match your filters.</td></tr>
            ) : filtered.map(u => {
              const ago = daysAgo(u.lastActiveAt || u.updatedAt || u.createdAt);
              const statusBadges = u.status === 'deactivated'
                ? ui.badge('#fee2e2', '#7f1d1d')
                : ui.badge('#dcfce7', '#065f46');
              const roleBadge = (u.role || 'user') === 'admin'
                ? ui.badge('#e0e7ff', '#3730a3')
                : ui.badge('#f1f5f9', '#0f172a');
              return (
                <tr key={u.id} style={{ background: sel[u.id] ? '#f8fafc' : '#fff' }}>
                  <td style={ui.td}><input type="checkbox" checked={!!sel[u.id]} onChange={()=>setSel(prev=>({ ...prev, [u.id]: !prev[u.id] }))} /></td>
                  <td style={ui.td}>
                    <div style={{ fontWeight: 800, color:'#0f172a' }}>{u.email || u.name || u.id}</div>
                    <div style={ui.tag}>
                      UID: <span style={{ color:'#334155' }}>{u.id}</span>
                    </div>
                  </td>
                  <td style={ui.td}>
                    <div style={{ marginBottom:6 }}>
                      <span style={roleBadge}>{(u.role || 'user').toUpperCase()}</span>
                    </div>
                    <select
                      value={u.role || 'user'}
                      onChange={(e)=>setRole(u.id, e.target.value)}
                      style={{ ...ui.select, minWidth: 140 }}
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td style={ui.td}>
                    <div style={{ marginBottom:6, display:'flex', alignItems:'center', gap:8 }}>
                      <span style={ui.pill('#ecfeff', '#075985')}>{(u.plan || 'basic').toUpperCase()}</span>
                      <span style={{ fontSize:12, color:'#64748b' }}>
                        ${PLANS[u.plan || 'basic']?.priceUSD ?? PLANS.basic.priceUSD}/mo
                      </span>
                    </div>
                    <select
                      value={u.plan || 'basic'}
                      onChange={(e)=>updatePlan(u.id, e.target.value)}
                      style={{ ...ui.select, minWidth: 180 }}
                    >
                      {Object.keys(PLANS).map(k => (
                        <option key={k} value={k}>{k} — ${PLANS[k].priceUSD}/mo</option>
                      ))}
                    </select>
                  </td>
                  <td style={ui.td}>
                    <div style={{ marginBottom:6 }}>
                      <span style={statusBadges}>{(u.status || 'active').toUpperCase()}</span>
                    </div>
                    {u.status === 'deactivated' ? (
                      <button onClick={()=>setStatus(u.id, 'active')} style={ui.primary}>Reactivate</button>
                    ) : (
                      <button onClick={()=>setStatus(u.id, 'deactivated')} style={ui.btn}>Deactivate</button>
                    )}
                  </td>
                  <td style={ui.td}>
                    <div style={{ fontWeight:700, color:'#0f172a' }}>{ago == null ? '—' : `${ago}d ago`}</div>
                    <div style={ui.tag}>{shortDate(u.lastActiveAt || u.updatedAt || u.createdAt)}</div>
                  </td>
                  <td style={ui.td}>
                    <div style={{ fontWeight:700, color:'#0f172a' }}>{shortDate(u.createdAt)}</div>
                  </td>
                  <td style={ui.td}>
                    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                      <button style={ui.btn} onClick={()=>navigator.clipboard?.writeText(u.id).then(()=>showToast('UID copied'))}>
                        Copy UID
                      </button>
                      {/* Placeholder for future: open user detail, invoices list, etc. */}
                      <span style={{ fontSize:11, color:'#94a3b8' }}>More actions coming soon</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* footer note */}
      <p style={{ marginTop: 10, color: '#64748b', fontSize: 12 }}>
        Reads <code>users/*</code>. Expected fields: <code>email</code>, <code>role</code> ('user'|'admin'),
        <code>plan</code> ('basic'|'standard'|'premium'|'exclusive'), <code>status</code> ('active'|'deactivated'),
        <code>createdAt</code>, <code>lastActiveAt</code>. Timestamps are maintained by AuthContext on login & heartbeat.
      </p>

      {/* toast */}
      {toast && (
        <div
          style={{
            position:'fixed', bottom:20, right:20, zIndex:50,
            padding:'10px 14px', borderRadius:12,
            background: toast.tone === 'err' ? '#fee2e2' : '#ecfdf5',
            color: toast.tone === 'err' ? '#7f1d1d' : '#065f46',
            border: `1px solid ${toast.tone === 'err' ? '#fecaca' : '#bbf7d0'}`,
            boxShadow:'0 12px 24px rgba(0,0,0,.12)', fontWeight:800
          }}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

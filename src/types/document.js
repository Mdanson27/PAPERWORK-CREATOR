// src/types/document.js
// Central JSDoc types + normalizers and utilities used across the app.
// This file is plain JS so it works in Vite without TS; the typedefs power
// IntelliSense in VS Code.

/** @typedef {'text'|'textarea'|'number'|'date'|'select'|'items'} FieldType */

/**
 * @typedef {Object} DocumentField
 * @property {string} key
 * @property {string} label
 * @property {FieldType} type
 * @property {boolean=} required
 * @property {Array<{label:string,value:string|number}>=} options
 */

/** @typedef {'invoice'|'receipt'|'credit_note'|'credit-note'|'contract'} DocumentKind */

/**
 * @typedef {Object} DocumentTemplate
 * @property {DocumentKind} type
 * @property {string} title
 * @property {DocumentField[]} fields
 * @property {(data:any)=>any=} compute
 */

/**
 * @typedef {Object} DocumentItem
 * @property {string} description
 * @property {number|string} quantity
 * @property {number|string} rate
 */

/**
 * @typedef {Object} DocumentTotals
 * @property {number} sub       // items sum (qty * rate)
 * @property {number} tax       // computed tax amount
 * @property {number} discount  // numeric discount
 * @property {number} total     // sub + tax - discount (or negative for credit)
 */

/**
 * @typedef {Object} DocumentStyle
 * @property {boolean} colored
 * @property {string} accent
 * @property {boolean} showLogo
 */

/**
 * @typedef {Object} DocumentMeta
 * @property {string|null} docNo
 * @property {string|null} clientId
 * @property {string|null} clientName
 * @property {string|null} projectId
 * @property {string|null} issueDate  // ISO yyyy-mm-dd
 * @property {string|null} dueDate    // ISO yyyy-mm-dd (invoice-like only)
 * @property {string} currency        // e.g., 'UGX'
 */

/**
 * @typedef {Object} AppDocument
 * @property {string} companyId
 * @property {DocumentKind} type
 * @property {DocumentMeta} meta
 * @property {DocumentItem[]} items
 * @property {number} taxPct
 * @property {number} discount
 * @property {DocumentTotals} totals
 * @property {string} notes
 * @property {DocumentStyle} style
 */

// --------------------------- Normalizers / Helpers ---------------------------

/** Normalize a document kind to canonical tokens. */
export function normalizeKind(kind) {
  const k = String(kind || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (k === 'creditnote') return 'credit_note';
  if (k === 'credit-note') return 'credit_note';
  return /** @type {DocumentKind} */ (k || 'invoice');
}

/** True for invoice/quote/credit-note style math tables. */
export function isInvoiceLike(kind) {
  const k = normalizeKind(kind);
  return k === 'invoice' || k === 'credit_note';
}

/** Parse any user/DB value to a safe number (NaN → 0). */
export function numberify(v) {
  if (v === '' || v == null) return 0;
  const n = Number(String(v).replace(/[, ]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** Clamp a number to two decimals. */
export function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Format currency in a locale-aware way. */
export function formatMoney(n, currency = 'UGX', locale = 'en-UG') {
  const val = Number.isFinite(n) ? n : 0;
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      currency,
      style: 'currency'
    }).format(val);
  } catch {
    // Fallback without currency style if currency code unsupported
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(val);
  }
}

/** ISO date (yyyy-mm-dd) string for today. */
export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/** Coerce unknown date-ish input to ISO string or null. */
export function coerceISO(d) {
  if (!d) return null;
  if (typeof d === 'string') {
    const s = d.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
  }
  if (typeof d?.toDate === 'function') return d.toDate().toISOString().slice(0, 10);
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return null;
}

/** Create a safe document item from partial input. */
export function sanitizeItem(partial) {
  const desc = String(partial?.description || '').trim() || 'Item';
  const quantity = numberify(partial?.quantity);
  const rate = numberify(partial?.rate);
  return /** @type {DocumentItem} */ ({ description: desc, quantity, rate });
}

/**
 * Compute totals for a set of items.
 * @param {DocumentItem[]} items
 * @param {number} taxPct
 * @param {number} discount
 * @param {boolean} negative  If true (credit note), totals are negated.
 * @returns {DocumentTotals}
 */
export function computeTotals(items, taxPct, discount, negative = false) {
  const sub = round2((items || []).reduce((acc, it) => acc + numberify(it.quantity) * numberify(it.rate), 0));
  const tax = round2(sub * (numberify(taxPct) / 100));
  const disc = round2(numberify(discount));
  const total = round2(sub + tax - disc);

  if (!negative) return { sub, tax, discount: disc, total };
  return { sub: -sub, tax: -tax, discount: -disc, total: -total };
}

/** Prefix used when auto-generating doc numbers. */
export function defaultPrefixByKind(kind) {
  const k = normalizeKind(kind);
  if (k === 'receipt') return 'REC';
  if (k === 'credit_note') return 'CRN';
  if (k === 'invoice') return 'INV';
  return 'DOC';
}

/** Human label for docNo input based on kind. */
export function docLabelByKind(kind) {
  const k = normalizeKind(kind);
  if (k === 'receipt') return 'Receipt No';
  if (k === 'credit_note') return 'Credit Note No';
  if (k === 'invoice') return 'Invoice No';
  return 'Document No';
}

/**
 * Generate a readable document number with date + random sequence.
 * e.g., INV-20251102-037
 */
export function generateDocNo(kind, date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const seq = String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  return `${defaultPrefixByKind(kind)}-${y}${m}${d}-${seq}`;
}

/**
 * Normalize arbitrary user input into a consistent AppDocument shape.
 * Does not touch Firestore; purely in-memory shaping prior to save.
 * @param {Partial<AppDocument> & Partial<DocumentMeta> & {items?:any[], type?:any, notes?:any, taxPct?:any, discount?:any, currency?:string, companyId?:string}} input
 * @returns {AppDocument}
 */
export function normalizeDocument(input) {
  const kind = normalizeKind(input?.type || 'invoice');

  const items = (input?.items || []).map(sanitizeItem);
  const taxPct = numberify(input?.taxPct);
  const discount = numberify(input?.discount);

  const neg = kind === 'credit_note';
  const totals = computeTotals(items, taxPct, discount, neg);

  /** @type {DocumentStyle} */
  const style = {
    colored: !!input?.style?.colored ?? true,
    accent: input?.style?.accent || '#16a34a',
    showLogo: input?.style?.showLogo ?? true
  };

  /** @type {DocumentMeta} */
  const meta = {
    docNo: input?.docNo || null,
    clientId: input?.clientId || null,
    clientName: input?.clientName || null,
    projectId: input?.projectId || null,
    issueDate: coerceISO(input?.issueDate) || todayISO(),
    dueDate: isInvoiceLike(kind) ? (coerceISO(input?.dueDate) || null) : null,
    currency: input?.currency || 'UGX'
  };

  return {
    companyId: String(input?.companyId || ''),
    type: kind,
    meta,
    items,
    taxPct,
    discount,
    totals,
    notes: String(input?.notes || ''),
    style
  };
}

/** Quick splitter: given a mixed object, produce {doc, savePayload}. */
export function toFirestorePayload(doc /*: AppDocument */) {
  return {
    companyId: doc.companyId,
    type: doc.type,
    // denormalize a few fields for easier querying
    docNo: doc.meta.docNo,
    clientId: doc.meta.clientId,
    clientName: doc.meta.clientName,
    projectId: doc.meta.projectId,
    issueDate: doc.meta.issueDate,
    dueDate: doc.meta.dueDate,
    currency: doc.meta.currency,
    items: doc.items,
    taxPct: doc.taxPct,
    discount: doc.discount,
    totals: {
      subTotal: doc.totals.sub,
      tax: doc.totals.tax,
      discount: doc.totals.discount,
      total: doc.totals.total
    },
    notes: doc.notes,
    style: doc.style
  };
}

export default {};

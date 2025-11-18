// src/documents/templates.js

/**
 * Unified document templates for Paperwork Creator.
 * Types (normalized with underscores): 
 * 'invoice' | 'quote' | 'receipt' | 'credit_note' | 'contract' | 'proforma' | 'purchase_order' | 'delivery_note'
 *
 * Notes:
 * - We accept legacy aliases like 'credit-note' and normalize them to 'credit_note'.
 * - `compute` returns a shallow copy with a `totals` object consistent with the UI.
 */

/** @typedef {{key:string,label:string,type:string,required?:boolean}} Field */
/** @typedef {{type:string, title:string, fields:Field[], compute?:(data:Object)=>Object}} DocumentTemplate */

const toNum = (v) => (v === '' || v == null ? 0 : Number(String(v).replace(/[, ]/g, ''))) || 0;

const computeLineTotals = (items = [], { taxPct = 0, discount = 0, credit = false } = {}) => {
  const sub = items.reduce((s, i) => {
    const q = toNum(i.quantity);
    const r = toNum(i.rate);
    return s + q * r * (credit ? -1 : 1);
  }, 0);
  const tax = sub * (toNum(taxPct) / 100);
  const total = sub + tax - toNum(discount);
  return { subTotal: sub, tax, discount: toNum(discount), total };
};

export const normalizeType = (t = '') => {
  const x = String(t).toLowerCase().trim();
  if (x === 'credit-note' || x === 'creditnote' || x === 'cn') return 'credit_note';
  if (x === 'purchase-order' || x === 'purchaseorder' || x === 'po') return 'purchase_order';
  if (x === 'delivery-note' || x === 'deliverynote' || x === 'dn') return 'delivery_note';
  if (x === 'pro-forma' || x === 'proforma-invoice') return 'proforma';
  return x;
};

/** @type {DocumentTemplate[]} */
export const DOCUMENT_TEMPLATES = [
  // ===== Core sales docs =====
  {
    type: 'invoice',
    title: 'Invoice',
    fields: [
      { key: 'clientId',  label: 'Client',     type: 'select', required: true },
      { key: 'issueDate', label: 'Issue date', type: 'date',   required: true },
      { key: 'dueDate',   label: 'Due date',   type: 'date',   required: true },
      { key: 'items',     label: 'Items',      type: 'items',  required: true },
      { key: 'taxPct',    label: 'Tax (%)',    type: 'number' },
      { key: 'discount',  label: 'Discount',   type: 'number' },
      { key: 'notes',     label: 'Notes',      type: 'textarea' },
    ],
    compute: (data) => ({ 
      ...data, 
      totals: computeLineTotals(data.items, { taxPct: data.taxPct, discount: data.discount })
    }),
  },
  {
    type: 'quote',
    title: 'Quotation',
    fields: [
      { key: 'clientId',  label: 'Client',     type: 'select', required: true },
      { key: 'issueDate', label: 'Issue date', type: 'date',   required: true },
      { key: 'dueDate',   label: 'Valid until',type: 'date',   required: true },
      { key: 'items',     label: 'Items',      type: 'items',  required: true },
      { key: 'taxPct',    label: 'Tax (%)',    type: 'number' },
      { key: 'discount',  label: 'Discount',   type: 'number' },
      { key: 'notes',     label: 'Notes',      type: 'textarea' },
    ],
    compute: (data) => ({ 
      ...data, 
      totals: computeLineTotals(data.items, { taxPct: data.taxPct, discount: data.discount })
    }),
  },
  {
    type: 'proforma',
    title: 'Proforma Invoice',
    fields: [
      { key: 'clientId',  label: 'Client',     type: 'select', required: true },
      { key: 'issueDate', label: 'Issue date', type: 'date',   required: true },
      { key: 'dueDate',   label: 'Expiry date',type: 'date',   required: true },
      { key: 'items',     label: 'Items',      type: 'items',  required: true },
      { key: 'taxPct',    label: 'Tax (%)',    type: 'number' },
      { key: 'discount',  label: 'Discount',   type: 'number' },
      { key: 'notes',     label: 'Notes',      type: 'textarea' },
    ],
    compute: (data) => ({ 
      ...data, 
      totals: computeLineTotals(data.items, { taxPct: data.taxPct, discount: data.discount })
    }),
  },

  // ===== Adjustments / acknowledgements =====
  {
    type: 'credit_note',
    title: 'Credit Note',
    fields: [
      { key: 'clientId',  label: 'Client',     type: 'select', required: true },
      { key: 'issueDate', label: 'Date',       type: 'date',   required: true },
      { key: 'items',     label: 'Items',      type: 'items',  required: true },
      { key: 'taxPct',    label: 'Tax (%)',    type: 'number' },
      { key: 'discount',  label: 'Discount',   type: 'number' },
      { key: 'reason',    label: 'Reason',     type: 'textarea' },
    ],
    compute: (data) => ({ 
      ...data, 
      totals: computeLineTotals(data.items, { taxPct: data.taxPct, discount: data.discount, credit: true })
    }),
  },
  {
    type: 'receipt',
    title: 'Receipt',
    fields: [
      { key: 'clientId',  label: 'Client',  type: 'select', required: true },
      { key: 'issueDate', label: 'Date',    type: 'date',   required: true },
      // We still allow items so the UI can derive description/amount smartly;
      // but for simple receipts, `amount` can be provided directly.
      { key: 'items',     label: 'Items (optional)', type: 'items' },
      { key: 'amount',    label: 'Amount received',  type: 'number' },
      { key: 'reference', label: 'Reference',        type: 'text' },
      { key: 'notes',     label: 'Notes',            type: 'textarea' },
    ],
    compute: (data) => {
      // If explicit amount provided, prefer it; else compute from items + taxPct/discount.
      const base = toNum(data.amount);
      if (base > 0) {
        return { ...data, totals: { subTotal: base, tax: 0, discount: 0, total: base } };
      }
      const itemsTotal = (data.items || []).reduce((s, i) => s + toNum(i.quantity) * toNum(i.rate), 0);
      const tax = itemsTotal * (toNum(data.taxPct) / 100);
      const total = itemsTotal + tax - toNum(data.discount);
      return { ...data, totals: { subTotal: itemsTotal, tax, discount: toNum(data.discount), total } };
    },
  },

  // ===== Procurement / logistics =====
  {
    type: 'purchase_order',
    title: 'Purchase Order',
    fields: [
      { key: 'clientId',  label: 'Supplier',   type: 'select', required: true },
      { key: 'issueDate', label: 'Order date', type: 'date',   required: true },
      { key: 'items',     label: 'Items',      type: 'items',  required: true },
      { key: 'taxPct',    label: 'Tax (%)',    type: 'number' },
      { key: 'discount',  label: 'Discount',   type: 'number' },
      { key: 'notes',     label: 'Notes',      type: 'textarea' },
    ],
    compute: (data) => ({ 
      ...data, 
      totals: computeLineTotals(data.items, { taxPct: data.taxPct, discount: data.discount })
    }),
  },
  {
    type: 'delivery_note',
    title: 'Delivery Note',
    fields: [
      { key: 'clientId',  label: 'Client',     type: 'select', required: true },
      { key: 'issueDate', label: 'Date',       type: 'date',   required: true },
      // For delivery notes we care about description + quantity only; rate can be ignored in UI.
      { key: 'items',     label: 'Delivered Items', type: 'items', required: true },
      { key: 'notes',     label: 'Remarks',         type: 'textarea' },
    ],
    compute: (data) => {
      const units = (data.items || []).reduce((s, i) => s + toNum(i.quantity), 0);
      return { ...data, totals: { subTotal: units, tax: 0, discount: 0, total: units } };
    },
  },

  // ===== Legal =====
  {
    type: 'contract',
    title: 'Contract',
    fields: [
      { key: 'clientId',  label: 'Client',      type: 'select',   required: true },
      { key: 'issueDate', label: 'Date',        type: 'date',     required: true },
      { key: 'scope',     label: 'Scope/body',  type: 'textarea', required: true },
      { key: 'terms',     label: 'Payment terms', type: 'textarea' },
      { key: 'notes',     label: 'Notes',       type: 'textarea' },
    ],
    // Contracts don’t compute money totals; keep consistent shape.
    compute: (data) => ({ ...data, totals: { subTotal: 0, tax: 0, discount: 0, total: 0 } }),
  },
];

/** Get a template by type (accepts aliases and legacy hyphenated forms). */
export const getTemplateByType = (t) => {
  const norm = normalizeType(t);
  return DOCUMENT_TEMPLATES.find((x) => x.type === norm) 
      || DOCUMENT_TEMPLATES.find((x) => x.type === 'invoice');
};

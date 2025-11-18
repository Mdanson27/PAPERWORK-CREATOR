// src/components/DocumentForm.jsx
// Pro UI + polished PDFs for invoice/quote/receipt/credit_note/contract/proforma/purchase_order/delivery_note
// - Tier-aware features (basic/standard/premium/exclusive)
// - Optional stamp & signature images pulled from company assets
// - Sticky summary, strong page-break handling, page numbers & footer
// - Watermark on lower tiers, local-logo override for CORS-safe previews
// - No uploads to Storage; saves lightweight metadata to Firestore

import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { getTemplateByType } from '../documents/templates';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

/* -------------------------------- helpers -------------------------------- */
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

const safe = (v) => (v == null ? '' : String(v));
const todayISO = () => new Date().toISOString().slice(0, 10);
const cap = (s = '') => s.slice(0, 1).toUpperCase() + s.slice(1);

const PLAN_ORDER = { basic: 0, standard: 1, premium: 2, exclusive: 3 };
const minPlanForType = (type) => {
  switch ((type || '').toLowerCase()) {
    case 'contract':        return 'premium';
    case 'credit_note':     return 'premium';
    case 'purchase_order':  return 'standard';
    case 'proforma':        return 'standard';
    case 'delivery_note':   return 'standard';
    case 'quote':           return 'basic';
    case 'receipt':         return 'basic';
    case 'invoice':
    default:                return 'basic';
  }
};
const canUseType = (plan, type) => PLAN_ORDER[(plan || 'basic')] >= PLAN_ORDER[minPlanForType(type)];

const docLabelByType = (type) => {
  switch (type) {
    case 'receipt':       return 'Receipt No';
    case 'quote':         return 'Quote No';
    case 'credit_note':   return 'Credit Note No';
    case 'proforma':      return 'Proforma No';
    case 'purchase_order':return 'PO No';
    case 'delivery_note': return 'DN No';
    case 'invoice':
    default:              return 'Invoice No';
  }
};
const defaultPrefixByType = (type) => {
  switch (type) {
    case 'receipt':        return 'REC';
    case 'quote':          return 'QTE';
    case 'credit_note':    return 'CRN';
    case 'proforma':       return 'PRO';
    case 'purchase_order': return 'PO';
    case 'delivery_note':  return 'DN';
    case 'invoice':
    default:               return 'INV';
  }
};
const idHintByType = (type) => {
  switch (type) {
    case 'receipt':         return 'PAY_… (from Payments)';
    case 'credit_note':     return 'CRN-YYYYMMDD-###';
    case 'purchase_order':  return 'PO-YYYYMMDD-###';
    case 'delivery_note':   return 'DN-YYYYMMDD-###';
    case 'proforma':        return 'PRO-YYYYMMDD-###';
    case 'quote':           return 'QTE-YYYYMMDD-###';
    default:                return 'INV-YYYYMMDD-### or I_…';
  }
};

/** Load remote image → dataURL (falls back if CORS blocks). */
async function loadImageURL(url) {
  try {
    if (!url) return null;
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const reader = new FileReader();
    return await new Promise((resolve) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
/** Read chosen file as dataURL. */
function readFileAsDataURL(file) {
  return new Promise((resolve) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/* ------------------------------- component ------------------------------- */
export default function DocumentForm({
  companyId,
  company,
  clients = [],
  type,
  onComplete,
  // Optional plan context (passed by NewDocumentPage). Defaults keep working.
  plan = 'basic',
  features = { canMultiLanguage: false, advancedBranding: false, customFonts: false, apiAccess: false },
}) {
  const template = useMemo(() => getTemplateByType(type), [type]);
  const effectiveType = template?.type || type || 'invoice';
  const labelDocNo = docLabelByType(effectiveType);

  // UI state
  const [values, setValues] = useState({
    // tracking
    docNo: '',
    clientId: '',
    clientName: '',
    projectId: '',
    // dates & currency
    issueDate: todayISO(),
    dueDate: '',
    currency: company?._defaults?.currency || 'UGX',
    // items
    items: [{ description: 'Service', quantity: '', rate: '' }],
    // charges
    taxPct: company?._defaults?.defaultTaxPct ? String(company._defaults.defaultTaxPct) : '',
    discount: '',
    // notes / styling
    notes:
      (company?._defaults?.defaultTerms && String(company._defaults.defaultTerms).trim()) ||
      'Payment instructions, bank/mobile money details, terms, scope, or contract body. Edit as needed.',
    colored: true,
    accent: company?._defaults?.brand?.primary || '#16a34a',
    showLogo: true,
    showStamp: !!company?.assets?.stamp,       // premium visual touch
    showSignature: !!company?.assets?.signature,
  });

  // Local logo override (beats CORS for preview/download)
  const [logoOverride, setLogoOverride] = useState(null); // dataURL
  const setField = (k, v) => setValues((p) => ({ ...p, [k]: v }));
  const addItem = () => setValues((p) => ({ ...p, items: [...(p.items || []), { description: '', quantity: '', rate: '' }] }));
  const rmItem = (idx) => setValues((p) => ({ ...p, items: (p.items || []).filter((_, i) => i !== idx) }));
  const onNumericChange = (arrKey, idx, key, raw) => {
    const clean = (raw || '').replace(/[^\d.]/g, '');
    setValues((p) => {
      const next = [...p[arrKey]];
      next[idx] = { ...next[idx], [key]: clean };
      return { ...p, [arrKey]: next };
    });
  };

  // Totals
  const totals = (() => {
    const sub = (values.items || []).reduce((acc, it) => acc + toNum(it.quantity) * toNum(it.rate), 0);
    const tax = sub * (toNum(values.taxPct) / 100);
    const total = sub + tax - toNum(values.discount);
    return { sub, tax, total };
  })();

  // Guardrail: block locked types inside the form as well (NewDocumentPage already gates)
  const locked = !canUseType(plan, effectiveType);
  const requiredPlan = cap(minPlanForType(effectiveType));

  // Derived company visuals
  const companyLogo = company?.logoURL || company?.assets?.logo?.dataUrl || '';
  const companyStamp = company?.assets?.stamp?.dataUrl || '';
  const companySignature = company?.assets?.signature?.dataUrl || '';
  const companyFooter = [
    safe(company?.address),
    safe(company?.phone),
    safe(company?.email),
    safe(company?.website),
  ].filter(Boolean).join(' • ');

  // Doc title
  const headerTitle = (() => {
    switch (effectiveType) {
      case 'contract':        return 'New Contract';
      case 'quote':           return 'New Quote';
      case 'receipt':         return 'New Receipt';
      case 'credit_note':     return 'New Credit Note';
      case 'proforma':        return 'New Proforma Invoice';
      case 'purchase_order':  return 'New Purchase Order';
      case 'delivery_note':   return 'New Delivery Note';
      case 'invoice':
      default:                return 'New Invoice';
    }
  })();

  /* ------------------------- PDF shared primitives ------------------------ */
  const getLogoDataURL = async () => {
    if (logoOverride) return logoOverride;
    if (values.showLogo && companyLogo) {
      const remote = await loadImageURL(companyLogo);
      if (remote) return remote;
    }
    return null;
  };

  const drawPageChrome = (pdf, { pageWidth }, { stripe = true } = {}) => {
    if (stripe && values.colored) {
      pdf.setFillColor(values.accent);
      pdf.rect(0, 0, pageWidth, 6, 'F');
    }
  };

  const drawHeader = async (pdf, { pageWidth }, margin, title) => {
    drawPageChrome(pdf, { pageWidth });

    // logo
    const logoData = await getLogoDataURL();
    if (values.showLogo && logoData) {
      try {
        pdf.addImage(logoData, 'PNG', margin, 42, 56, 56);
      } catch {}
    }

    // title & company (right)
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    const t = safe(title).toUpperCase();
    const tW = pdf.getTextWidth(t);
    pdf.text(t, pageWidth - margin - tW, 56);

    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'normal');
    const companyLine = safe(company?.name || 'Company');
    const cW = pdf.getTextWidth(companyLine);
    pdf.text(companyLine, pageWidth - margin - cW, 75);
  };

  const drawFooter = (pdf, { pageWidth, pageHeight }, margin, pageNo) => {
    pdf.setFontSize(9);
    pdf.setTextColor('#666');

    const footerLeft = companyFooter || '';
    if (footerLeft) pdf.text(footerLeft, margin, pageHeight - 16, { align: 'left', maxWidth: pageWidth / 1.6 });

    const right = `Page ${pageNo}`;
    pdf.text(right, pageWidth - margin, pageHeight - 16, { align: 'right' });
    pdf.setTextColor('#000');

    // watermark for lower tiers
    if (PLAN_ORDER[plan] <= PLAN_ORDER.standard) {
      pdf.setGState(new pdf.GState({ opacity: 0.06 }));
      pdf.setFontSize(48);
      pdf.setFont('helvetica', 'bold');
      const wm = 'Generated with Paperwork Creator';
      const wW = pdf.getTextWidth(wm);
      pdf.text(wm, (pageWidth - wW) / 2, pageHeight / 2);
      pdf.setGState(new pdf.GState({ opacity: 1 }));
    }
  };

  const drawSignatures = (pdf, { pageWidth }, margin, y, clientName, companyName) => {
    pdf.setLineWidth(1);
    const leftX = margin;
    const rightX = pageWidth / 2 + 20;
    const lineW = 220;
    const sigY = y + 30;

    // lines
    pdf.line(leftX, sigY, leftX + lineW, sigY);
    pdf.line(rightX, sigY, rightX + lineW, sigY);

    pdf.setFont('helvetica', 'bold');
    pdf.text('Signatures', margin, sigY - 18);

    pdf.setFont('helvetica', 'normal');
    pdf.text(`Client (${clientName || '__________'})`, leftX, sigY + 16);
    pdf.text('Date: ______', leftX + lineW + 10, sigY + 16);
    pdf.text(`Supplier (${companyName || '__________'})`, rightX, sigY + 16);
    pdf.text('Date: ______', rightX + lineW + 10, sigY + 16);

    // optional stamp & signature (premium+ nice touch)
    if (values.showStamp && companyStamp && PLAN_ORDER[plan] >= PLAN_ORDER.premium) {
      try { pdf.addImage(companyStamp, 'PNG', rightX + lineW - 80, sigY - 40, 80, 80); } catch {}
    }
    if (values.showSignature && companySignature && PLAN_ORDER[plan] >= PLAN_ORDER.premium) {
      try { pdf.addImage(companySignature, 'PNG', rightX + 40, sigY - 18, 120, 36); } catch {}
    }
  };

  /* ----------------------------- PDF builders ----------------------------- */
  const buildInvoiceLikePdf = async (variant /* 'invoice' | 'quote' | 'credit_note' | 'proforma' | 'purchase_order' | 'delivery_note' */) => {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const page = {
      pageWidth: pdf.internal.pageSize.getWidth(),
      pageHeight: pdf.internal.pageSize.getHeight(),
    };
    const margin = 48;

    const title = ({
      quote: 'Quotation',
      credit_note: 'Credit Note',
      proforma: 'Proforma Invoice',
      purchase_order: 'Purchase Order',
      delivery_note: 'Delivery Note',
      invoice: 'Invoice',
    }[variant] || 'Invoice');

    await drawHeader(pdf, page, margin, title);

    let y = 96;

    // Meta
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    const leftX = margin;
    const meta = [
      [labelDocNo + ':', values.docNo || '-'],
      ['Issue Date:', values.issueDate || '-'],
      ...(variant === 'invoice' || variant === 'quote' || variant === 'proforma'
        ? [['Due Date:', values.dueDate || '-']]
        : []),
      ['Client ID:', values.clientId || '-'],
      ['Project ID:', values.projectId || '-'],
      ['Currency:', values.currency || 'UGX'],
    ];
    meta.forEach(([k, v], i) => {
      pdf.setFont('helvetica', 'bold');
      pdf.text(k, leftX, y + 24 + i * 16);
      pdf.setFont('helvetica', 'normal');
      pdf.text(String(v), leftX + 120, y + 24 + i * 16);
    });

    // Client
    const clientY = y + 24 + meta.length * 16 + 18;
    pdf.setFont('helvetica', 'bold');
    pdf.text(variant === 'purchase_order' ? 'Supplier:' : 'Bill To:', leftX, clientY);
    pdf.setFont('helvetica', 'normal');
    pdf.text(values.clientName || '-', leftX + 70, clientY);

    // Table header
    let tableY = clientY + 28;
    const cols = [
      { key: 'desc', title: variant === 'delivery_note' ? 'Description' : 'Item', x: margin, align: 'left' },
      { key: 'qty', title: 'Qty', x: page.pageWidth - margin - 200, align: 'right' },
      ...(variant === 'delivery_note' ? [] : [{ key: 'rate', title: variant === 'purchase_order' ? 'Unit Cost' : 'Unit Price', x: page.pageWidth - margin - 120, align: 'right' }]),
      { key: 'amt', title: variant === 'delivery_note' ? 'Units' : 'Total', x: page.pageWidth - margin, align: 'right' },
    ];

    pdf.setDrawColor('#999');
    pdf.setLineWidth(0.5);
    pdf.line(margin, tableY - 14, page.pageWidth - margin, tableY - 14);
    pdf.setFont('helvetica', 'bold');
    cols.forEach((c) => pdf.text(c.title, c.x, tableY - 4, { align: c.align }));

    // page-break helper
    let pageNo = 1;
    const needSpace = (advance = 18) => {
      if (tableY + advance > page.pageHeight - 150) {
        drawFooter(pdf, page, margin, pageNo++);
        pdf.addPage();
        drawHeader(pdf, page, margin, title);
        tableY = 96 + 28;
        pdf.setDrawColor('#999');
        pdf.line(margin, tableY - 14, page.pageWidth - margin, tableY - 14);
        pdf.setFont('helvetica', 'bold');
        cols.forEach((c) => pdf.text(c.title, c.x, tableY - 4, { align: c.align }));
      }
    };

    // rows
    pdf.setFont('helvetica', 'normal');
    (values.items || []).forEach((it) => {
      needSpace();
      tableY += 18;
      const q = toNum(it.quantity);
      const r = toNum(it.rate);
      const amount =
        variant === 'delivery_note' ? q :
        variant === 'credit_note'  ? -q * r :
        q * r;

      pdf.text(it.description || '-', cols[0].x, tableY, { align: cols[0].align });
      pdf.text(String(q || 0), cols[1].x, tableY, { align: cols[1].align });
      if (cols.length === 4) {
        pdf.text(fmt(variant === 'credit_note' ? -r : r), cols[2].x, tableY, { align: cols[2].align });
        pdf.text(fmt(amount), cols[3].x, tableY, { align: cols[3].align });
      } else {
        // delivery note (3 cols)
        pdf.text(String(amount), cols[2].x, tableY, { align: cols[2].align });
      }
    });

    // totals (skip for delivery note)
    if (variant !== 'delivery_note') {
      tableY += 12;
      pdf.line(margin, tableY, page.pageWidth - margin, tableY);
      tableY += 24;

      const rightX = page.pageWidth - margin;
      const subVal = variant === 'credit_note' ? -totals.sub : totals.sub;
      const taxVal = variant === 'credit_note' ? -totals.tax : totals.tax;
      const disVal = variant === 'credit_note' ? -toNum(values.discount) : toNum(values.discount);
      const totVal = variant === 'credit_note' ? -totals.total : totals.total;

      const totLines = [
        ['Sub-total', fmt(subVal)],
        [`Tax (${toNum(values.taxPct)}%)`, fmt(taxVal)],
        ['Discount', fmt(disVal)],
      ];
      pdf.setFont('helvetica', 'normal');
      totLines.forEach(([k, v]) => {
        needSpace();
        tableY += 16;
        pdf.text(k, rightX - 160, tableY, { align: 'right' });
        pdf.text(v, rightX, tableY, { align: 'right' });
      });

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      tableY += 22;
      if (values.colored) pdf.setTextColor(values.accent);
      pdf.text('TOTAL', rightX - 160, tableY, { align: 'right' });
      pdf.text(fmt(totVal), rightX, tableY, { align: 'right' });
      if (values.colored) pdf.setTextColor('#000');
    }

    // Notes
    tableY += 36;
    const notesMin = variant === 'contract' ? 64 : 48;
    needSpace(notesMin);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.text(variant === 'contract' ? 'Contract Body' : (variant === 'delivery_note' ? 'Remarks' : 'Notes'), margin, tableY);
    pdf.setFont('helvetica', 'normal');
    const wrapped = pdf.splitTextToSize(safe(values.notes).trim(), page.pageWidth - margin * 2);
    tableY += 16;
    pdf.text(wrapped, margin, tableY);

    // Signatures
    tableY += Math.max(60, wrapped.length ? wrapped.length * 12 : 0);
    needSpace(120);
    drawSignatures(pdf, page, margin, tableY, values.clientName, company?.name);

    drawFooter(pdf, page, margin, pageNo);
    return pdf;
  };

  const buildReceiptPdf = async () => {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const page = {
      pageWidth: pdf.internal.pageSize.getWidth(),
      pageHeight: pdf.internal.pageSize.getHeight(),
    };
    const margin = 48;

    await drawHeader(pdf, page, margin, 'Receipt');

    let y = 110;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.text('Receipt Details', margin, y);
    y += 18;

    const lines = [
      [labelDocNo + ':', values.docNo || '-'],
      ['Date:', values.issueDate || '-'],
      ['Received From:', values.clientName || '-'],
      ['Client ID:', values.clientId || '-'],
      ['Project ID:', values.projectId || '-'],
      ['Currency:', values.currency || 'UGX'],
    ];
    pdf.setFont('helvetica', 'normal');
    lines.forEach(([k, v]) => {
      pdf.text(k, margin, y);
      pdf.text(String(v), margin + 120, y);
      y += 16;
    });

    y += 8;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Amount', margin, y);
    pdf.setFont('helvetica', 'normal');
    const base = (values.items || []).reduce((a, it) => a + toNum(it.quantity) * toNum(it.rate), 0);
    const receiptTotal = base - toNum(values.discount) + (toNum(values.taxPct) / 100) * base;
    pdf.text(fmt(receiptTotal), margin + 120, y);

    y += 24;
    pdf.setFont('helvetica', 'bold');
    pdf.text('For (description)', margin, y);
    pdf.setFont('helvetica', 'normal');
    const receiptDesc = (values.items || []).map((i) => i.description).filter(Boolean).join(', ') || '-';
    const descWrapped = pdf.splitTextToSize(receiptDesc, page.pageWidth - margin * 2 - 120);
    pdf.text(descWrapped, margin + 120, y);

    // Notes + signatures
    y += 40 + descWrapped.length * 12;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Notes', margin, y);
    pdf.setFont('helvetica', 'normal');
    const wrapped = pdf.splitTextToSize(safe(values.notes).trim(), page.pageWidth - margin * 2);
    pdf.text(wrapped, margin, y + 16);

    const sigY = y + 60 + (wrapped.length ? wrapped.length * 12 : 0);
    drawSignatures(pdf, page, margin, sigY, values.clientName, company?.name);

    drawFooter(pdf, page, margin, 1);
    return pdf;
  };

  const buildContractPdf = async () => {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const page = {
      pageWidth: pdf.internal.pageSize.getWidth(),
      pageHeight: pdf.internal.pageSize.getHeight(),
    };
    const margin = 56;

    drawPageChrome(pdf, page, { stripe: true });

    // Logo
    const logoData = await getLogoDataURL();
    if (values.showLogo && logoData) {
      try { pdf.addImage(logoData, 'PNG', page.pageWidth - margin - 64, 26, 64, 64); } catch {}
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.text('CONTRACT AGREEMENT', margin, 60);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    const parties = [
      ['Contract No:', values.docNo || '-'],
      ['Date:', values.issueDate || '-'],
      ['Client (Party A):', values.clientName || '-'],
      ['Supplier (Party B):', company?.name || '—'],
      ['Project ID:', values.projectId || '-'],
      ['Currency:', values.currency || 'UGX'],
    ];
    let y = 86;
    parties.forEach(([k, v]) => {
      pdf.text(k, margin, y);
      pdf.text(String(v), margin + 140, y);
      y += 16;
    });

    y += 12;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.text('Terms & Scope', margin, y);
    y += 16;
    pdf.setFont('helvetica', 'normal');

    const body = safe(values.notes).trim() || 'Scope, deliverables, timelines, and payment terms.';
    const wrapped = pdf.splitTextToSize(body, page.pageWidth - margin * 2);
    pdf.text(wrapped, margin, y);

    const afterBody = y + wrapped.length * 12 + 40;
    drawSignatures(pdf, page, margin, afterBody, values.clientName, company?.name);

    drawFooter(pdf, page, margin, 1);
    return pdf;
  };

  /** Build the PDF for the current type. */
  const buildPdf = async () => {
    if (effectiveType === 'contract') return buildContractPdf();
    if (effectiveType === 'receipt') return buildReceiptPdf();
    return buildInvoiceLikePdf(effectiveType);
  };

  /* ---------------------- save / preview / download / csv ------------------ */
  const saveMetadata = async () => {
    const dataForDb = {
      companyId,
      type: effectiveType,
      // ids
      docNo: values.docNo || null,
      clientId: values.clientId || null,
      clientName: values.clientName || null,
      projectId: values.projectId || null,
      // dates/currency
      issueDate: values.issueDate || null,
      dueDate: values.dueDate || null,
      currency: values.currency || 'UGX',
      // items/raw
      items: values.items || [],
      taxPct: toNum(values.taxPct),
      discount: toNum(values.discount),
      totals: { subTotal: totals.sub, tax: totals.tax, total: totals.total },
      notes: values.notes || '',
      style: {
        colored: values.colored,
        accent: values.accent,
        showLogo: values.showLogo,
        showStamp: values.showStamp,
        showSignature: values.showSignature,
      },
      planUsed: plan,
      createdAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'documents'), dataForDb);
    return ref.id;
  };

  const previewPdf = async () => {
    if (locked) {
      alert(`This document type is available on ${requiredPlan} plan or higher.`);
      return;
    }
    const pdf = await buildPdf();
    const blob = pdf.output('blob');
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  const saveAndDownload = async () => {
    if (locked) {
      alert(`This document type is available on ${requiredPlan} plan or higher.`);
      return;
    }
    // basic validation
    if (!values.docNo) {
      const ok = confirm('No document number set. Generate one now?');
      if (ok) generateDocNo();
    }
    if (effectiveType !== 'contract' && effectiveType !== 'receipt') {
      const hasItem = (values.items || []).some((i) => toNum(i.quantity) > 0 || toNum(i.rate) > 0 || String(i.description || '').trim());
      if (!hasItem) {
        alert('Please add at least one line item.');
        return;
      }
    }

    try {
      const pdf = await buildPdf();
      const blob = pdf.output('blob');

      const docId = await saveMetadata();

      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const fname = (values.docNo || `${effectiveType || 'document'}-${docId}`).replace(/\s+/g, '_');
      a.download = `${fname}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      onComplete?.(docId);
    } catch (e) {
      console.error(e);
      alert('Failed to generate PDF.');
    }
  };

  const exportItemsCsv = () => {
    // simple CSV export (Standard+ nicety)
    const header = ['Description', 'Quantity', 'Rate', 'Amount'];
    const rows = (values.items || []).map((it) => {
      const q = toNum(it.quantity);
      const r = toNum(it.rate);
      const amt = effectiveType === 'credit_note' ? -q * r : q * r;
      return [safe(it.description), q, r, amt];
    });
    const csv = [header, ...rows].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const fname = (values.docNo || `${effectiveType}-${todayISO()}`).replace(/\s+/g, '_');
    a.download = `${fname}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  /* -------------------------------- UI bits ------------------------------- */
  const generateDocNo = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const seq = String(Math.floor(Math.random() * 1000)).padStart(3, '0');

    // honor company numbering defaults if present
    const n = company?._defaults?.numbering;
    const prefix =
      (effectiveType === 'invoice' && n?.invoicePrefix) ? n.invoicePrefix :
      (effectiveType === 'receipt' && n?.receiptPrefix) ? n.receiptPrefix :
      defaultPrefixByType(effectiveType);

    setField('docNo', `${prefix}-${y}${m}${day}-${seq}`);
  };

  const s = {
    wrap: { maxWidth: 1200, margin: '0 auto', padding: '8px 16px 24px', fontFamily: 'Inter, system-ui' },
    page: { display: 'grid', gridTemplateColumns: '1fr 420px', gap: 24, alignItems: 'start' },
    card: { border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' },
    sticky: { position: 'sticky', top: 12 },
    label: { fontSize: 13, fontWeight: 700, display: 'block', marginBottom: 6, color: '#0f172a' },
    input: { width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, outline: 'none', background: '#fff' },
    select: { width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, outline: 'none', background: '#fff' },
    btn: { padding: '10px 14px', borderRadius: 10, border: '1px solid #d1d5db', background: '#111827', color: '#fff', fontWeight: 700, cursor: 'pointer' },
    ghost: { padding: '10px 14px', borderRadius: 10, border: '1px solid #d1d5db', background: '#fff', color: '#111827', fontWeight: 700, cursor: 'pointer' },
    small: { fontSize: 12, color: '#6b7280' },
    badge: { display: 'inline-flex', gap: 6, alignItems: 'center', padding: '6px 10px', borderRadius: 999, border: '1px solid #fee2e2', background: '#fff7ed', color: '#9a3412', fontSize: 12, fontWeight: 900 },
    gridCols: (cols) => ({ display: 'grid', gridTemplateColumns: cols, gap: 12, marginBottom: 12 }),
    hr: { margin: '14px 0', border: 0, borderTop: '1px solid #eee' },
  };

  /* --------------------------------- render ------------------------------- */
  return (
    <div style={s.wrap}>
      <h1 style={{ fontSize: 28, fontWeight: 900, margin: '6px 0 10px', letterSpacing: '.2px' }}>{headerTitle}</h1>
      <div style={{ marginBottom: 12, color: '#6b7280', fontSize: 13 }}>
        Fill the details, then preview or download a polished PDF. Nothing is uploaded to Firebase Storage.
      </div>

      {/* Upgrade banner (defense-in-depth) */}
      {locked && (
        <div style={s.card}>
          <div style={s.badge}>
            <span>🔒</span> This document needs <b>{requiredPlan}</b> plan or higher.
          </div>
          <div style={{ marginTop: 8, color: '#6b7280' }}>
            You can still explore the form fields, but saving & exporting are disabled.
          </div>
        </div>
      )}

      <div style={s.page}>
        {/* LEFT: form */}
        <div style={s.card}>

          {/* SECTION: Tracking */}
          <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800, letterSpacing: '.2px' }}>Tracking & IDs</h3>
          <div style={s.gridCols('2fr 1fr 1fr')}>
            <div>
              <label style={s.label}>{labelDocNo}</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                <input
                  style={s.input}
                  placeholder={idHintByType(effectiveType)}
                  value={values.docNo}
                  onChange={(e) => setField('docNo', e.target.value)}
                />
                <button type="button" style={s.ghost} onClick={generateDocNo}>Generate</button>
              </div>
            </div>
            <div>
              <label style={s.label}>Client ID</label>
              <input style={s.input} placeholder="C_…" value={values.clientId} onChange={(e) => setField('clientId', e.target.value)} />
            </div>
            <div>
              <label style={s.label}>Project ID</label>
              <input style={s.input} placeholder="P_…" value={values.projectId} onChange={(e) => setField('projectId', e.target.value)} />
            </div>
          </div>

          {/* SECTION: Parties & Dates */}
          <h3 style={{ margin: '12px 0 8px', fontSize: 16, fontWeight: 800 }}>Parties & Dates</h3>
          <div style={{ marginBottom: 12 }}>
            <label style={s.label}>{effectiveType === 'purchase_order' ? 'Supplier' : 'Client'}</label>
            <input
              list="client-options"
              style={s.input}
              placeholder="Type name (or pick from list)"
              value={values.clientName}
              onChange={(e) => setField('clientName', e.target.value)}
            />
            <datalist id="client-options">
              {clients.map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
            <div style={s.small}>Tip: also store the true ID above for reliable joins.</div>
          </div>

          <div style={s.gridCols('1fr 1fr')}>
            <div>
              <label style={s.label}>Issue date</label>
              <input type="date" style={s.input} value={values.issueDate} onChange={(e) => setField('issueDate', e.target.value)} />
            </div>
            <div>
              <label style={s.label}>{effectiveType === 'proforma' ? 'Expiry date' : 'Due date'}</label>
              <input
                type="date"
                style={s.input}
                value={values.dueDate}
                onChange={(e) => setField('dueDate', e.target.value)}
                disabled={['contract','receipt','purchase_order','delivery_note','credit_note'].includes(effectiveType)}
                title={['contract','receipt','purchase_order','delivery_note','credit_note'].includes(effectiveType) ? 'Not used for this type' : ''}
              />
            </div>
          </div>

          {/* SECTION: Items */}
          {effectiveType !== 'contract' && (
            <>
              <h3 style={{ margin: '12px 0 8px', fontSize: 16, fontWeight: 800 }}>Items & Amounts</h3>

              {/* header */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: effectiveType === 'delivery_note' ? '1.8fr .6fr .6fr auto' : '1.8fr .5fr .7fr .8fr auto',
                  gap: 8, padding: '8px 10px', border: '1px solid #e5e7eb', borderRadius: 8,
                  background: '#f9fafb', fontSize: 13, fontWeight: 700, marginBottom: 6
                }}
              >
                <div>Description</div>
                <div>Qty</div>
                {effectiveType !== 'delivery_note' && <div>{effectiveType === 'purchase_order' ? 'Unit Cost' : 'Unit Price'}</div>}
                <div>{effectiveType === 'delivery_note' ? 'Units' : 'Amount'}</div>
                <div></div>
              </div>

              {(values.items || []).map((it, idx) => {
                const q = toNum(it.quantity);
                const r = toNum(it.rate);
                const amount = effectiveType === 'delivery_note' ? q : (effectiveType === 'credit_note' ? -q * r : q * r);
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: effectiveType === 'delivery_note' ? '1.8fr .6fr .6fr auto' : '1.8fr .5fr .7fr .8fr auto',
                      gap: 8, alignItems: 'center', marginBottom: 6
                    }}
                  >
                    <input
                      style={s.input}
                      placeholder="Service or item"
                      value={it.description || ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setValues((p) => {
                          const next = [...p.items];
                          next[idx] = { ...next[idx], description: v };
                          return { ...p, items: next };
                        });
                      }}
                    />
                    <input
                      style={s.input}
                      inputMode="numeric"
                      placeholder="0"
                      value={it.quantity ?? ''}
                      onChange={(e) => onNumericChange('items', idx, 'quantity', e.target.value)}
                    />
                    {effectiveType !== 'delivery_note' && (
                      <input
                        style={s.input}
                        inputMode="decimal"
                        placeholder="0"
                        value={it.rate ?? ''}
                        onChange={(e) => onNumericChange('items', idx, 'rate', e.target.value)}
                      />
                    )}
                    <div
                      style={{ textAlign: 'right', padding: '10px 6px', border: '1px solid #d1d5db', borderRadius: 8, background: '#f9fafb' }}
                      title={effectiveType === 'credit_note' ? 'Negative amounts decrease previous invoice total' : ''}
                    >
                      {effectiveType === 'delivery_note' ? amount : fmt(amount)}
                    </div>
                    <button type="button" style={s.ghost} onClick={() => rmItem(idx)}>Remove</button>
                  </div>
                );
              })}

              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <button type="button" style={s.ghost} onClick={addItem}>+ Add item</button>
                {(values.items || []).length > 0 && (
                  <button
                    type="button"
                    style={s.ghost}
                    onClick={() => setValues((p) => ({ ...p, items: [{ description: '', quantity: '', rate: '' }] }))}
                  >
                    Clear all
                  </button>
                )}
              </div>

              {/* charges (skip for delivery note) */}
              {effectiveType !== 'delivery_note' && (
                <div style={s.gridCols('1fr 1fr')}>
                  <div>
                    <label style={s.label}>Tax (%)</label>
                    <input
                      style={s.input}
                      inputMode="decimal"
                      placeholder="0"
                      value={values.taxPct}
                      onChange={(e) => setField('taxPct', (e.target.value || '').replace(/[^\d.]/g, ''))}
                    />
                  </div>
                  <div>
                    <label style={s.label}>Discount (amount)</label>
                    <input
                      style={s.input}
                      inputMode="decimal"
                      placeholder="0"
                      value={values.discount}
                      onChange={(e) => setField('discount', (e.target.value || '').replace(/[^\d.]/g, ''))}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* SECTION: Notes / Contract body */}
          <h3 style={{ margin: '12px 0 8px', fontSize: 16, fontWeight: 800 }}>
            {effectiveType === 'contract' ? 'Contract Body' : effectiveType === 'delivery_note' ? 'Remarks' : 'Notes / Terms'}
          </h3>
          <textarea
            rows={effectiveType === 'contract' ? 16 : 8}
            style={{ ...s.input, resize: 'vertical' }}
            value={values.notes}
            onChange={(e) => setField('notes', e.target.value)}
          />

          {/* Actions */}
          <div style={{ display: 'flex', gap: 12, marginTop: 14, flexWrap: 'wrap' }}>
            <button type="button" style={{ ...s.btn, opacity: locked ? 0.6 : 1, cursor: locked ? 'not-allowed' : 'pointer' }} onClick={saveAndDownload} disabled={locked}>
              Save & Download PDF
            </button>
            <button type="button" style={s.ghost} onClick={previewPdf} disabled={locked}>Preview PDF</button>
            {/* CSV export as a nice extra (Standard+) */}
            {PLAN_ORDER[plan] >= PLAN_ORDER.standard && (
              <button type="button" style={s.ghost} onClick={exportItemsCsv} disabled={effectiveType === 'contract'}>
                Export items CSV
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: summary & appearance */}
        <div style={{ ...s.card, ...s.sticky }}>
          {/* Summary */}
          {effectiveType !== 'contract' && (
            <>
              <div style={{ fontWeight: 800, marginBottom: 12, letterSpacing: '.2px' }}>Summary</div>
              {effectiveType !== 'delivery_note' ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 6 }}>
                    <div>Sub-total</div><div>{fmt(totals.sub)}</div>
                    <div>Tax ({toNum(values.taxPct)}%)</div><div>{fmt(totals.tax)}</div>
                    <div>Discount</div><div>{fmt(toNum(values.discount))}</div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, borderTop: '1px solid #e5e7eb', paddingTop: 10, marginTop: 8, fontWeight: 900, fontSize: 18 }}>
                    <div>Total</div><div>{fmt(totals.total)}</div>
                  </div>
                </>
              ) : (
                <div style={{ color: '#6b7280' }}>Delivery note totals show units per item; no pricing.</div>
              )}
              <hr style={s.hr} />
            </>
          )}

          {/* Currency */}
          <div style={{ marginBottom: 12 }}>
            <label style={s.label}>Currency</label>
            <select style={s.select} value={values.currency} onChange={(e) => setField('currency', e.target.value)}>
              <option>UGX</option>
              <option>USD</option>
              <option>KES</option>
              <option>TZS</option>
            </select>
          </div>

          {/* Appearance */}
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 12, alignItems: 'center' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={values.colored} onChange={(e) => setField('colored', e.target.checked)} /> Colored
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', justifySelf: 'end' }}>
              <span>Accent</span>
              <input type="color" value={values.accent} onChange={(e) => setField('accent', e.target.value)} title="Accent color" />
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={values.showLogo} onChange={(e) => setField('showLogo', e.target.checked)} /> Show logo
            </label>
            {/* premium+ visuals */}
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', opacity: PLAN_ORDER[plan] >= PLAN_ORDER.premium ? 1 : 0.5 }}>
              <input type="checkbox" disabled={PLAN_ORDER[plan] < PLAN_ORDER.premium} checked={values.showStamp} onChange={(e) => setField('showStamp', e.target.checked)} /> Show stamp
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', opacity: PLAN_ORDER[plan] >= PLAN_ORDER.premium ? 1 : 0.5 }}>
              <input type="checkbox" disabled={PLAN_ORDER[plan] < PLAN_ORDER.premium} checked={values.showSignature} onChange={(e) => setField('showSignature', e.target.checked)} /> Show signature
            </label>
          </div>

          {/* Logo override */}
          <div style={{ marginTop: 12 }}>
            <label style={s.label}>Logo (override for preview/download)</label>
            <input
              type="file"
              accept="image/*"
              style={s.input}
              onChange={async (e) => {
                const file = e.target.files && e.target.files[0];
                const data = await readFileAsDataURL(file);
                setLogoOverride(data);
              }}
            />
            <div style={s.small}>If the remote logo fails to render in Preview, choose a local image here.</div>
          </div>
        </div>
      </div>
    </div>
  );
}

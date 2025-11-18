// src/lib/planGate.js
// Centralized plan/feature/quota helpers with safe defaults and tier logic.

import { PLANS } from '../plans';

/** Tier order (lowest → highest) used for comparisons */
export const TIER_ORDER = ['basic', 'standard', 'premium', 'exclusive'];

/** Normalize a plan string to a known tier, fallback to "basic". */
export function planKey(profile) {
  const key = (profile?.plan || 'basic').toLowerCase();
  return TIER_ORDER.includes(key) ? key : 'basic';
}

/** True if account is not deactivated. */
export function isActive(profile) {
  return (profile?.status || 'active') !== 'deactivated';
}

/** True if user has the specified role. */
export function hasRole(profile, role) {
  return (profile?.role || 'user') === role;
}

/** Return the numeric tier rank (higher means better tier). */
export function tierRank(p) {
  return TIER_ORDER.indexOf(planKey(p));
}

/** True if profile tier is >= the given tier string. */
export function isAtLeast(profile, minTier) {
  const want = TIER_ORDER.indexOf((minTier || 'basic').toLowerCase());
  if (want < 0) return false;
  return tierRank(profile) >= want;
}

/** Get the PLANS record for this profile (never undefined). */
export function planMeta(profile) {
  return PLANS?.[planKey(profile)] || PLANS?.basic || { features: {}, quotas: {} };
}

/**
 * Feature gate with sensible defaults.
 * - Admins bypass by default (set { adminBypass:false } to disable).
 * - Deactivated accounts are always false unless { ignoreStatus:true }.
 */
export function canUse(profile, featureKey, opts = {}) {
  const { adminBypass = true, ignoreStatus = false } = opts;

  if (!ignoreStatus && !isActive(profile)) return false;
  if (adminBypass && hasRole(profile, 'admin')) return true;

  const meta = planMeta(profile);
  return !!meta?.features?.[featureKey];
}

/**
 * Return numeric quota. Examples keys:
 *  - 'docsPerMonth', 'seats', 'companies'
 * Admins get Infinity by default; deactivated get 0.
 */
export function quota(profile, key, opts = {}) {
  const { adminUnlimited = true, ignoreStatus = false } = opts;

  if (!ignoreStatus && !isActive(profile)) return 0;
  if (adminUnlimited && hasRole(profile, 'admin')) return Number.POSITIVE_INFINITY;

  const q = planMeta(profile)?.quotas?.[key];
  return Number.isFinite(q) ? q : 0;
}

/** Convenience helpers for common quotas. */
export const maxDocsPerMonth = (p) => quota(p, 'docsPerMonth');
export const maxSeats        = (p) => quota(p, 'seats');
export const maxCompanies    = (p) => quota(p, 'companies');

/**
 * Determine which document templates are allowed for the given plan.
 * We keep this lightweight and tier-based so UI can show/hide chips.
 *
 * basic      → invoice, receipt
 * standard   → + credit_note
 * premium+   → + contract
 * exclusive  → (same for now; future: proforma, purchase_order, etc.)
 *
 * Notes:
 * - We include both 'credit_note' and 'credit-note' aliases to be safe.
 */
export function allowedTemplates(profile) {
  const set = new Set(['invoice', 'receipt']);

  if (isAtLeast(profile, 'standard')) {
    set.add('credit_note');
    set.add('credit-note'); // alias
  }
  if (isAtLeast(profile, 'premium')) {
    set.add('contract');
  }
  return Array.from(set);
}

/** True if a given template type is permitted for this profile. */
export function templateAllowed(profile, type) {
  if (!isActive(profile)) return false;
  const t = String(type || '').toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_');
  const allowed = allowedTemplates(profile).map((x) =>
    x.toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_')
  );
  return allowed.includes(t);
}

/**
 * Throw a descriptive Error if feature is not available.
 * Useful for imperative flows (e.g., attempting a locked action).
 */
export function enforceFeature(profile, featureKey, message) {
  if (canUse(profile, featureKey)) return true;
  const plan = planKey(profile).toUpperCase();
  throw new Error(
    message ||
      `This action requires '${featureKey}' which is not included in your ${plan} plan.`
  );
}

/**
 * Human hint for an upgrade path (e.g., show in tooltips/modals).
 * Returns null if the current plan already includes the feature.
 */
export function upgradeHint(profile, featureKey) {
  if (canUse(profile, featureKey)) return null;

  // Find the lowest tier that has this feature.
  const idx = TIER_ORDER.findIndex((tier) => !!PLANS?.[tier]?.features?.[featureKey]);
  if (idx === -1) return 'This feature is not available on any plan.';
  const need = TIER_ORDER[idx];
  return `Upgrade to ${need.charAt(0).toUpperCase() + need.slice(1)} to use ${featureKey}.`;
}

/** Export a compact summary blob for UI ribbons, headers, etc. */
export function planSummary(profile) {
  const key = planKey(profile);
  const meta = planMeta(profile);
  return {
    key,
    status: profile?.status || 'active',
    role: profile?.role || 'user',
    priceUSD: meta?.priceUSD ?? null,
    quotas: meta?.quotas || {},
    features: meta?.features || {}
  };
}

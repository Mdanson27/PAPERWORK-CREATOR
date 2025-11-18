// src/plans.js
export const PLANS = {
  basic: {
    name: 'Basic',
    subtitle: 'For individuals getting started',
    priceUSD: 0,
    recommended: false,
    bullets: [
      'Invoices & receipts',
      'CSV export',
      '1 seat, 1 company',
      'Watermark on PDFs',
    ],
    quotas: { docsPerMonth: 300, seats: 1, companies: 1 },
    features: {
      watermark: true,
      csvExport: true,
      multilang: false,
      catalog: true,
      versioning: false,
      auditLog: false,
      approvals2Step: false,
      webhooks: 'none',
      restApi: false,
      sdk: false,
      sso: false,
      analytics: false,
      customFonts: false,
      customDomains: false,
      unlimitedTemplates: false,
    },
  },

  standard: {
    name: 'Standard',
    subtitle: 'Small teams that need multi-language',
    priceUSD: 49,
    recommended: true,
    bullets: [
      'Multi-language documents',
      'Versioning & audit log',
      '3 seats, 3 companies',
    ],
    quotas: { docsPerMonth: 600, seats: 3, companies: 3 },
    features: {
      watermark: false,
      csvExport: true,
      multilang: true,
      catalog: true,
      versioning: true,
      auditLog: true,
      approvals2Step: false,
      webhooks: 'hmac',
      restApi: true,
      sdk: false,
      sso: false,
      analytics: false,
      customFonts: false,
      customDomains: false,
      unlimitedTemplates: false,
    },
  },

  premium: {
    name: 'Premium',
    subtitle: 'Approvals, analytics & advanced controls',
    priceUSD: 199,
    recommended: false,
    bullets: [
      '2-step approvals',
      'Analytics dashboard',
      'Credit notes & contracts',
      '5 seats, 8 companies',
    ],
    quotas: { docsPerMonth: 1500, seats: 5, companies: 8 },
    features: {
      watermark: false,
      csvExport: true,
      multilang: true,
      catalog: true,
      versioning: true,
      auditLog: true,
      approvals2Step: true,
      webhooks: 'hmac',
      restApi: true,
      sdk: false,
      sso: false,
      analytics: true,
      customFonts: false,
      customDomains: false,
      unlimitedTemplates: false,
    },
  },

  exclusive: {
    name: 'Exclusive',
    subtitle: 'For organizations with SSO & custom branding needs',
    priceUSD: 449,
    recommended: false,
    bullets: [
      'SSO (SAML/OIDC)',
      'SDK access & APIs',
      'Custom domains & fonts',
      'Unlimited templates',
      '10 seats, 15 companies',
    ],
    quotas: { docsPerMonth: 5000, seats: 10, companies: 15 },
    features: {
      watermark: false,
      csvExport: true,
      multilang: true,
      catalog: true,
      versioning: true,
      auditLog: true,
      approvals2Step: true,
      webhooks: 'hmac',
      restApi: true,
      sdk: true,
      sso: true,
      analytics: true,
      customFonts: true,
      customDomains: true,
      unlimitedTemplates: true,
    },
  },
};

// (optional but handy elsewhere)
export const PLAN_ORDER = { basic: 0, standard: 1, premium: 2, exclusive: 3 };

export function hasFeature(company, key) {
  const plan = PLANS[company?.planId || 'basic'];
  return !!plan?.features?.[key];
}

export function quota(company, key) {
  const plan = PLANS[company?.planId || 'basic'];
  return plan?.quotas?.[key] ?? 0;
}

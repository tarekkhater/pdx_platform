/**
 * Identity of the broker this build is shipping.
 *
 * `VITE_BRAND` is set at build time (bein by default, wafra for the second
 * site). Every translated string refers to the broker as `{{brand}}`, which
 * i18next fills from `name`, so the locale files stay shared.
 */
const PROFILES = {
  bein: {
    key: 'bein',
    name: 'Bein Markets',
    legalName: 'Bein Markets Ltd.',
    tagline: 'Advanced Multi-Asset Trading Platform',
    mark: '/logo-mark.svg',
  },
  wafra: {
    key: 'wafra',
    name: 'Wafra',
    legalName: 'Wafra International Investment Co.',
    tagline: 'Advanced Multi-Asset Trading Platform',
    mark: '/wafra-logo.png',
  },
};

const key = String(import.meta.env.VITE_BRAND || 'bein').toLowerCase();

export const BRAND = PROFILES[key] || PROFILES.bein;

/**
 * Account types the platform issues. `label` is what the badge prints and
 * `tone` picks its colour — a live account should never be mistaken for a
 * practice one at a glance.
 */
export const ACCOUNT_TYPES = {
  LIVE: { label: 'LIVE', tone: 'bg-emerald-600' },
  DEMO: { label: 'DEMO', tone: 'bg-purple-600' },
};

export const accountTone = (type) => (ACCOUNT_TYPES[type] || ACCOUNT_TYPES.LIVE).tone;

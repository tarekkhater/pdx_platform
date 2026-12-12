import { useEffect, useState } from 'react';
import { fetchLegalContent } from '@/services/legal.service';
import { BRAND } from '@/config/brand';
import { ABOUT, COMPANY, LEGAL_DOCUMENTS } from '@/data/legalContent';
import { AGREEMENTS, ADDITIONAL_DOCUMENTS } from '@/data/clientDocuments';

/**
 * The legal / company text the platform shows. It comes from the server (edited in the CRM); the
 * copy in src/data is only the fallback while it loads or if the server can't be reached, so a
 * screen is never empty. {legal_name}, {email}… in the text are filled from the company info.
 */

const TOKENS = {
  '{company}': 'name',
  '{legal_name}': 'legalName',
  '{registration}': 'registration',
  '{address}': 'address',
  '{email}': 'email',
  '{phone}': 'phone',
  '{website_url}': 'websiteUrl',
  '{website}': 'website',
};

const fill = (value, company) => {
  if (typeof value === 'string') {
    return Object.entries(TOKENS).reduce((s, [token, key]) => s.split(token).join(company?.[key] ?? ''), value);
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, company));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, company)]));
  }
  return value;
};

// server row -> the shape the panels already use
const toDoc = (row, company) =>
  fill(
    {
      id: row.slug,
      kind: row.kind || undefined,
      version: row.version || undefined,
      updated: row.updated_at || undefined,
      title: row.title,
      summary: row.summary || undefined,
      highlight: row.body?.highlight || undefined,
      from: row.from_label || undefined,
      sections: (row.body?.sections || []).map((s) => ({ heading: s.heading, body: s.body || [] })),
    },
    company
  );

const FALLBACK = {
  company: COMPANY,
  about: ABOUT,
  legal: LEGAL_DOCUMENTS,
  agreements: AGREEMENTS,
  additional: ADDITIONAL_DOCUMENTS,
  fromServer: false,
};

const fromServer = (data) => {
  if (!data) return null;
  // Wafra keeps the company copy compiled into this build. The legal endpoint is
  // shared, and a Bein payload must not replace the Wafra name or footer.
  const company = BRAND.key === 'wafra'
    ? COMPANY
    : { ...COMPANY, ...Object.fromEntries(Object.entries(data.company || {}).filter(([, v]) => v)) };
  return {
    company,
    about: BRAND.key === 'wafra' || !data.about ? ABOUT : fill({ ...ABOUT, ...data.about }, company),
    legal: (data.legal || []).map((r) => toDoc(r, company)),
    // agreements carry the signing logic by id: keep the code's list and only take the server text
    agreements: AGREEMENTS.map((base) => {
      const row = (data.agreement || []).find((r) => r.slug === base.id);
      return row ? { ...base, ...toDoc(row, company), kind: base.kind } : base;
    }),
    additional: (data.additional || []).map((r) => toDoc(r, company)),
    fromServer: true,
  };
};

let cached = null;
let loadedAt = 0;
let pending = null;
const listeners = new Set();

// at most once a minute: a panel opened later picks up what was edited in the CRM meanwhile
const load = () => {
  if (pending || Date.now() - loadedAt < 60000) return pending;
  pending = fetchLegalContent().then(({ ok, content }) => {
    const next = ok ? fromServer(content) : null;
    if (next) {
      cached = next;
      loadedAt = Date.now();
      listeners.forEach((fn) => fn(next));
    }
    pending = null;
    return next;
  });
  return pending;
};

export const useLegalContent = () => {
  const [content, setContent] = useState(cached || FALLBACK);
  useEffect(() => {
    listeners.add(setContent);
    load();
    return () => listeners.delete(setContent);
  }, []);
  return content;
};

/** the server text for a document the profile names by key (client_agreement, risk_acknowledgement) */
export const legalContentIn = (content, key) => {
  const id = { client_agreement: 'clientAgreement', risk_acknowledgement: 'riskAcknowledgement' }[key];
  return id ? content.agreements.find((d) => d.id === id) ?? null : null;
};

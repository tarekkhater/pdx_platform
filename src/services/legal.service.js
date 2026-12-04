import api from '@/lib/api';

/**
 * Legal pages, agreements, additional documents, company info and the About page as edited in the
 * CRM (Backend Settings > Legal and documents). Public, so the terms can be read before sign-up.
 */
export const fetchLegalContent = async () => {
  try {
    const response = await api.get('/users/legal/content', { timeout: 15000 });
    return { ok: true, content: response?.data?.data ?? null };
  } catch {
    return { ok: false, content: null };
  }
};

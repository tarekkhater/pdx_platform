// Single source of truth for supported languages — used by the Settings
// language picker (mobile) and the desktop header's quick switcher, so the
// list can't drift out of sync between the two.
export const LANGUAGES = {
  en: { iso: 'gb', nativeName: 'English', flag: '🇬🇧' },
  hu: { iso: 'hu', nativeName: 'Magyar', flag: '🇭🇺' },
  cs: { iso: 'cz', nativeName: 'Čeština', flag: '🇨🇿' },
  de: { iso: 'de', nativeName: 'Deutsch', flag: '🇩🇪' },
};

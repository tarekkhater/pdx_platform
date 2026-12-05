import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { X, Check, Search, ChevronDown } from 'lucide-react';

/*
 * Country field + picker for the profile. Same sheet as the language picker (bottom sheet on
 * mobile, centred card on desktop), with real flags, search and keyboard control.
 * Flags are small images from flagcdn (img-src https: is allowed by the CSP); when one can't
 * load, the ISO code shows in a chip instead, so nothing ever breaks.
 */

export const Flag = ({ iso, className = '', width = 22, height = 16 }) => {
  const [failed, setFailed] = useState(false);
  const code = String(iso || '').toLowerCase();
  if (!code || failed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[4px] bg-surface-subtle border border-hairline text-[9px] font-bold text-content-muted ${className}`}
        style={{ width, height }}
      >
        {code.toUpperCase() || '··'}
      </span>
    );
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      srcSet={`https://flagcdn.com/w80/${code}.png 2x`}
      alt=""
      width={width}
      height={height}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`rounded-[4px] object-cover shadow-[0_0_0_1px_rgba(255,255,255,0.08)] flex-shrink-0 ${className}`}
      style={{ width, height }}
    />
  );
};

// accents and case don't matter when searching ("cote" finds "Côte d'Ivoire")
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const CountryPickerModal = ({ isOpen, onClose, countries, value, onPick }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 640px)').matches;

  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return countries;
    const starts = [];
    const contains = [];
    for (const c of countries) {
      const name = fold(c.name);
      if (name.startsWith(q) || fold(c.iso) === q) starts.push(c);
      else if (name.includes(q) || (c.phoneCode && `+${c.phoneCode}`.includes(q))) contains.push(c);
    }
    return [...starts, ...contains];
  }, [countries, query]);

  // open: clear the search, put the cursor on the current country and bring it into view
  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const at = Math.max(0, countries.findIndex((c) => String(c.id) === String(value)));
    setCursor(at);
    const timer = setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
      listRef.current?.querySelector(`[data-index="${at}"]`)?.scrollIntoView({ block: 'center' });
    }, 260);
    return () => clearTimeout(timer);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // a new search starts at the top (not the reset that happens on open)
  useEffect(() => {
    if (query) setCursor(0);
  }, [query]);

  // only the keyboard scrolls the list; the mouse only highlights
  const keyScroll = useRef(false);
  useEffect(() => {
    if (!keyScroll.current) return;
    keyScroll.current = false;
    listRef.current?.querySelector(`[data-index="${cursor}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const pick = (country) => {
    onPick(country);
    onClose();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      keyScroll.current = true;
      setCursor((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      keyScroll.current = true;
      setCursor((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[cursor]) {
      e.preventDefault();
      pick(results[cursor]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px]"
          />
          {/* centring lives on a plain wrapper: the motion layer's own transform (the slide) would
              override a translate-x on the same element */}
          <div className="fixed inset-0 z-[81] flex items-end justify-center pointer-events-none sm:items-start sm:pt-[12vh]">
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('profile.fields.country')}
            initial={wide ? { opacity: 0, y: 16, scale: 0.97 } : { y: '100%', opacity: 0.6 }}
            animate={wide ? { opacity: 1, y: 0, scale: 1 } : { y: 0, opacity: 1 }}
            exit={wide ? { opacity: 0, y: 10, scale: 0.98 } : { y: '100%', opacity: 0.6 }}
            transition={wide ? { type: 'spring', stiffness: 420, damping: 32 } : { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.32 }}
            onKeyDown={onKeyDown}
            className="pointer-events-auto w-full flex flex-col max-h-[80vh] bg-surface-raised rounded-t-2xl border-t border-hairline shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.7)] sm:w-[420px] sm:max-h-[72vh] sm:rounded-2xl sm:border sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
          >
            <div className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-content-faint/40" />
            <div className="flex items-center justify-between px-5 pt-4 pb-3">
              <h2 className="text-[18px] font-bold text-content">{t('profile.fields.country')}</h2>
              <button onClick={onClose} aria-label="Close" className="text-content-muted hover:text-content transition-colors p-1 -mr-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 pb-2">
              <label className="group flex items-center gap-2.5 h-11 px-3.5 rounded-xl bg-surface-subtle border border-hairline focus-within:border-yellow-500/70 focus-within:shadow-[0_0_0_3px_rgba(234,179,8,0.15)] transition-all">
                <Search className="w-4 h-4 text-content-faint group-focus-within:text-yellow-500 transition-colors" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('profile.searchCountry', 'Search country')}
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-content placeholder:text-content-faint focus:outline-none"
                />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label="Clear" className="text-content-faint hover:text-content">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </label>
            </div>

            <div ref={listRef} className="flex-1 overflow-y-auto custom-scrollbar px-2.5 pb-4 pt-1">
              {results.length === 0 ? (
                <p className="px-3 py-10 text-center text-[13px] text-content-muted">{t('profile.noCountry', 'No country found')}</p>
              ) : (
                results.map((c, i) => {
                  const active = String(c.id) === String(value);
                  const focused = i === cursor;
                  return (
                    <motion.button
                      key={c.id}
                      type="button"
                      data-index={i}
                      initial={i < 14 ? { opacity: 0, y: 6 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 14) * 0.012, duration: 0.18 }}
                      onMouseMove={() => cursor !== i && setCursor(i)}
                      onClick={() => pick(c)}
                      className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                        active ? 'bg-yellow-500/10' : focused ? 'bg-overlay' : ''
                      }`}
                    >
                      {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-yellow-500" />}
                      <Flag iso={c.iso} />
                      <span className={`flex-1 min-w-0 truncate text-[14.5px] ${active ? 'text-yellow-500 font-semibold' : 'text-content'}`}>
                        {c.name}
                      </span>
                      {Number(c.phoneCode) > 0 ? <span className="text-[12px] tabular-nums text-content-faint">+{c.phoneCode}</span> : null}
                      {active && <Check className="w-4 h-4 text-yellow-500 flex-shrink-0" />}
                    </motion.button>
                  );
                })
              )}
            </div>
          </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};

/** The row inside the profile card: flag + name, opens the picker. */
export const CountryRow = ({ label, countries, value, onPick }) => {
  const [open, setOpen] = useState(false);
  const current = countries.find((c) => String(c.id) === String(value));
  const { t } = useTranslation();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group w-full flex items-center gap-3 px-3.5 py-2 text-left hover:bg-overlay transition-colors"
      >
        <span className="text-[13px] text-content-muted flex-shrink-0">{label}</span>
        <span className="flex-1 min-w-0 flex items-center justify-end gap-2">
          {current ? (
            <>
              <Flag iso={current.iso} />
              <span className="truncate text-[14px] text-content">{current.name}</span>
            </>
          ) : (
            <span className="text-[14px] text-content-faint">{countries.length ? t('profile.selectCountry', 'Select country') : '…'}</span>
          )}
          <ChevronDown className="w-4 h-4 text-content-faint group-hover:text-yellow-500 transition-all group-hover:translate-y-[1px]" />
        </span>
      </button>
      <CountryPickerModal isOpen={open} onClose={() => setOpen(false)} countries={countries} value={value} onPick={onPick} />
    </>
  );
};

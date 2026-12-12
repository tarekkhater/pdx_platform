import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { X, Check } from 'lucide-react';
import { Flag } from '@/components/profile/CountryPicker';
import { useMoney, currencyFlag, currencyName } from '@/context/DisplayCurrencyContext';

/*
 * Display-currency sheet (same look as the language picker): bottom sheet on mobile, centred card on
 * desktop. Only changes how amounts are shown; the account itself stays in US dollars.
 */
const CurrencyPickerModal = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const { code, setCode, available } = useMoney();
  const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 640px)').matches;

  const choose = (c) => {
    setCode(c);
    onClose();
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
          <div className="fixed inset-0 z-[81] flex items-end justify-center pointer-events-none sm:items-start sm:pt-[14vh]">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('settings.currency', 'Display currency')}
              initial={wide ? { opacity: 0, y: 16, scale: 0.97 } : { y: '100%', opacity: 0.6 }}
              animate={wide ? { opacity: 1, y: 0, scale: 1 } : { y: 0, opacity: 1 }}
              exit={wide ? { opacity: 0, y: 10, scale: 0.98 } : { y: '100%', opacity: 0.6 }}
              transition={wide ? { type: 'spring', stiffness: 420, damping: 32 } : { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.32 }}
              onKeyDown={(e) => e.key === 'Escape' && onClose()}
              className="pointer-events-auto w-full max-h-[75vh] overflow-y-auto custom-scrollbar bg-surface-raised rounded-t-2xl border-t border-hairline shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.7)] sm:w-[380px] sm:rounded-2xl sm:border sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
            >
              <div className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-content-faint/40" />
              <div className="flex items-center justify-between px-5 pt-4 pb-1">
                <h2 className="text-[18px] font-bold text-content">{t('settings.currency', 'Display currency')}</h2>
                <button onClick={onClose} aria-label="Close" className="text-content-muted hover:text-content transition-colors p-1 -mr-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="px-5 pb-3 text-[12.5px] text-content-muted">
                {t('settings.currencyNote', 'Your account is in US dollars. Amounts are shown in the currency you pick, at the live rate.')}
              </p>

              <div className="px-2.5 pb-5 space-y-0.5">
                {available.map((c, i) => {
                  const active = code === c;
                  return (
                    <motion.button
                      key={c}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.05 + i * 0.03, duration: 0.18 }}
                      onClick={() => choose(c)}
                      className={`relative w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors ${
                        active ? 'bg-yellow-500/10' : 'hover:bg-overlay'
                      }`}
                    >
                      {active && <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-yellow-500" />}
                      <Flag iso={currencyFlag(c)} />
                      <span className={`flex-1 text-[15px] ${active ? 'text-yellow-500 font-semibold' : 'text-content'}`}>
                        {currencyName(c)}
                      </span>
                      <span className="text-[12.5px] font-semibold text-content-muted font-tabular">{c}</span>
                      {active && <Check className="w-4 h-4 text-yellow-500 flex-shrink-0" />}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};

export default CurrencyPickerModal;

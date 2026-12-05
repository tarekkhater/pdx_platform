import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { X, Check } from 'lucide-react';
import { LANGUAGES } from '@/lib/languages';
import { Flag } from '@/components/profile/CountryPicker';

/*
 * Language sheet: bottom sheet on mobile, centred card on desktop (same as the country picker).
 * Real flag images, because emoji flags show as letters on Windows.
 */
const LanguagePickerModal = ({ isOpen, onClose }) => {
  const { t, i18n } = useTranslation();
  const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 640px)').matches;

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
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
          {/* centring on a plain wrapper: the motion layer's own transform would override a translate-x */}
          <div className="fixed inset-0 z-[81] flex items-end justify-center pointer-events-none sm:items-start sm:pt-[14vh]">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('settings.language')}
              initial={wide ? { opacity: 0, y: 16, scale: 0.97 } : { y: '100%', opacity: 0.6 }}
              animate={wide ? { opacity: 1, y: 0, scale: 1 } : { y: 0, opacity: 1 }}
              exit={wide ? { opacity: 0, y: 10, scale: 0.98 } : { y: '100%', opacity: 0.6 }}
              transition={wide ? { type: 'spring', stiffness: 420, damping: 32 } : { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.32 }}
              onKeyDown={(e) => e.key === 'Escape' && onClose()}
              className="pointer-events-auto w-full max-h-[75vh] overflow-y-auto custom-scrollbar bg-surface-raised rounded-t-2xl border-t border-hairline shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.7)] sm:w-[380px] sm:rounded-2xl sm:border sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
            >
              <div className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-content-faint/40" />
              <div className="flex items-center justify-between px-5 pt-4 pb-3">
                <h2 className="text-[18px] font-bold text-content">{t('settings.language')}</h2>
                <button onClick={onClose} aria-label="Close" className="text-content-muted hover:text-content transition-colors p-1 -mr-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-2.5 pb-5 space-y-0.5">
                {Object.keys(LANGUAGES).map((lng, i) => {
                  const active = i18n.resolvedLanguage === lng;
                  return (
                    <motion.button
                      key={lng}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.05 + i * 0.03, duration: 0.18 }}
                      onClick={() => changeLanguage(lng)}
                      className={`relative w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors ${
                        active ? 'bg-yellow-500/10' : 'hover:bg-overlay'
                      }`}
                    >
                      {active && <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-yellow-500" />}
                      <Flag iso={LANGUAGES[lng].iso} />
                      <span className={`flex-1 text-[15px] ${active ? 'text-yellow-500 font-semibold' : 'text-content'}`}>
                        {LANGUAGES[lng].nativeName}
                      </span>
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

export default LanguagePickerModal;

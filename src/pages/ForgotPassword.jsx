import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, MailCheck } from 'lucide-react';
import AuthShell, { AuthField, authInputClass } from '@/components/auth/AuthShell';
import { requestPasswordReset } from '@/services/auth.service';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ForgotPassword = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setError(t('auth.errors.emailInvalid'));
      return;
    }

    setBusy(true);
    const result = await requestPasswordReset({ email: trimmed });
    setBusy(false);

    /**
     * "Check your email" shows whether or not the address is registered.
     *
     * Reporting "no such account" here would turn this form into a way to
     * find out which addresses hold accounts with the broker.
     */
    if (!result.ok && result.message?.toLowerCase().includes('connection')) {
      setError(result.message);
      return;
    }

    setSentTo(trimmed);
  };

  // the email holds a one-time link that opens /reset-password
  if (sentTo) {
    return (
      <AuthShell
        title={t('auth.linkSentTitle')}
        subtitle={t('auth.linkSentDesc', { email: sentTo })}
        footer={
          <Link to="/login" className="font-semibold text-yellow-500 hover:text-yellow-400 transition-colors">
            {t('auth.backToLogin')}
          </Link>
        }
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-yellow-500/10 flex items-center justify-center">
            <MailCheck className="w-7 h-7 text-yellow-500" />
          </div>
          <p className="text-[13px] text-content-muted">{t('auth.linkSentHint')}</p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await requestPasswordReset({ email: sentTo });
              setBusy(false);
            }}
            className="w-full h-11 rounded-xl border border-yellow-500/40 text-yellow-500 hover:bg-yellow-500/10 disabled:opacity-70 font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('auth.sendAgain')}
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t('auth.forgotTitle')}
      subtitle={t('auth.forgotSubtitle')}
      footer={
        <Link to="/login" className="font-semibold text-yellow-500 hover:text-yellow-400 transition-colors">
          {t('auth.backToLogin')}
        </Link>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-3.5">
        <AuthField id="forgot-email" label={t('auth.email')} error={error}>
          <input
            id="forgot-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            className={authInputClass(error)}
          />
        </AuthField>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.98 }}
          disabled={busy}
          className="w-full h-11 rounded-xl bg-yellow-500 hover:bg-yellow-600 disabled:opacity-70 text-black font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {t('auth.sendLink')}
        </motion.button>
      </form>
    </AuthShell>
  );
};

export default ForgotPassword;

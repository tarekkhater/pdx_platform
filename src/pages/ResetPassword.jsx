import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import AuthShell, { AuthField, authInputClass } from '@/components/auth/AuthShell';
import { resetPasswordWithLink } from '@/services/auth.service';

// same rule the server checks, so most mistakes show before sending
const STRONG = (p) => p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p) && /[@$!%*?&]/.test(p);

/**
 * Opened from the one-time link in the reset email:
 * /reset-password?email=…&reset_token=…
 *
 * The link works once and for 30 minutes; the server decides that. This page
 * only collects the new password and shows the server's answer.
 */
const ResetPassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const email = params.get('email') || '';
  // not "token": main.jsx takes ?token= as a CRM login JWT and strips it
  const token = params.get('reset_token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const footer = (
    <Link to="/login" className="font-semibold text-yellow-500 hover:text-yellow-400 transition-colors">
      {t('auth.backToLogin')}
    </Link>
  );

  // opened without a complete link (old bookmark, cut-off URL)
  if (!email || !token) {
    return (
      <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.resetLinkInvalid')} footer={footer}>
        <Link
          to="/forgot-password"
          className="w-full h-11 rounded-xl bg-yellow-500 hover:bg-yellow-600 text-black font-semibold text-[14px] flex items-center justify-center transition-colors"
        >
          {t('auth.requestNewLink')}
        </Link>
      </AuthShell>
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    const found = {};
    if (!STRONG(password)) found.password = t('auth.passwordRules');
    if (password !== confirm) found.confirm = t('auth.errors.passwordMismatch');
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    const result = await resetPasswordWithLink({ email, token, password, confirmPassword: confirm });
    setBusy(false);

    if (!result.ok) {
      setErrors({ link: result.message });
      return;
    }

    toast({ title: t('auth.passwordChangedTitle'), description: t('auth.passwordChangedDesc') });
    navigate('/login', { replace: true });
  };

  return (
    <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.resetPasswordSubtitle')} footer={footer}>
      <form onSubmit={submit} noValidate className="space-y-3.5">
        {errors.link && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-[13px] text-red-400">
            {errors.link}{' '}
            <Link to="/forgot-password" className="font-semibold underline">
              {t('auth.requestNewLink')}
            </Link>
          </div>
        )}

        <AuthField id="reset-password" label={t('auth.newPassword')} error={errors.password}>
          <div className="relative">
            <input
              id="reset-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors({});
              }}
              className={`${authInputClass(errors.password)} pr-10`}
            />
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-content-faint hover:text-content-muted transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </AuthField>
        {!errors.password && <p className="-mt-2 text-[11.5px] text-content-faint">{t('auth.passwordRules')}</p>}

        <AuthField id="reset-confirm" label={t('auth.confirmPassword')} error={errors.confirm}>
          <input
            id="reset-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setErrors({});
            }}
            className={authInputClass(errors.confirm)}
          />
        </AuthField>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.98 }}
          disabled={busy}
          className="w-full h-11 rounded-xl bg-yellow-500 hover:bg-yellow-600 disabled:opacity-70 text-black font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {t('auth.changePassword')}
        </motion.button>
      </form>
    </AuthShell>
  );
};

export default ResetPassword;

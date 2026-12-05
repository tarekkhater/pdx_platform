import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchPrintCredit, fetchPrintCreditForm, submitPrintCredit } from '@/services/profile.service';

const STATUS_COPY = {
  pending: {
    title: 'Under review',
    message: 'Pending. Your account manager will approve or reject this request.',
  },
  approved: {
    title: 'Request Approved',
    message: 'Your request has been approved. You can submit a new one.',
  },
  rejected: {
    title: 'Request Rejected',
    message: 'Your request was not approved. You can submit a new one.',
  },
};

const money = (value) =>
  Number(value).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const STATUS_LABEL = {
  pending: 'Under review',
  approved: 'Approved',
  rejected: 'Rejected',
};

const cacheKey = (userId) => (userId ? `print-credit:${userId}` : null);

const readCached = (userId) => {
  try {
    const raw = sessionStorage.getItem(cacheKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeCached = (userId, request) => {
  try {
    const key = cacheKey(userId);
    if (!key) return;
    if (request) sessionStorage.setItem(key, JSON.stringify(request));
    else sessionStorage.removeItem(key);
  } catch {
    // Private mode — the card still shows for this visit.
  }
};

const Choice = ({ name, value, checked, onChange, children }) => (
  <label
    className={`flex items-center gap-2.5 rounded-md border px-3 py-2.5 text-[12.5px] cursor-pointer transition-colors ${
      checked
        ? 'border-yellow-500 bg-yellow-500/10 text-content'
        : 'border-[#474d57] text-content hover:bg-[#252a31]'
    }`}
  >
    <input
      type="radio"
      name={name}
      value={value}
      checked={checked}
      onChange={() => onChange(value)}
      className="accent-yellow-500 w-3.5 h-3.5 flex-none"
    />
    {children}
  </label>
);

const PrintCreditForm = ({ active = true }) => {
  const { user } = useAuth();
  const accountId = user?.id ? `P-${user.id}` : '—';
  const cached = readCached(user?.id);
  const [request, setRequest] = useState(cached);
  const [mode, setMode] = useState(cached ? 'status' : 'form');
  const [popup, setPopup] = useState(false);
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [copy, setCopy] = useState(null);
  const [copyStatus, setCopyStatus] = useState('loading');
  const [copyError, setCopyError] = useState('');
  const [form, setForm] = useState({
    amount: '',
    purpose: '',
    otherPurpose: '',
    volume: '',
    experience: '',
    obligations: '',
    payment: '',
    confirm1: false,
    confirm2: false,
    confirm3: false,
  });

  const text = (key) => (copy?.[key] ? copy[key] : '');
  const totalValueLabel = (key) => {
    const value = copy?.[key];
    if (!value || /test\s*value/i.test(String(value))) return 'Total value';
    return value;
  };
  const choices = (key) => {
    const list = copy?.questions?.[key]?.options;
    return Array.isArray(list) ? list : [];
  };
  const questionTitle = (key) => copy?.questions?.[key]?.title || '';
  const purposes = Array.isArray(copy?.purposes) ? copy.purposes : [];
  const notices = Array.isArray(copy?.notice) ? copy.notice : [];
  const declarations = Array.isArray(copy?.confirmations) ? copy.confirmations.slice(0, 3) : [];
  const labels = copy?.detail_labels || {};

  useEffect(() => {
    let live = true;
    fetchPrintCreditForm().then((result) => {
      if (!live) return;
      if (!result?.ok || !result.form) {
        setCopyStatus('error');
        setCopyError(result?.message || 'Could not load the request form.');
        return;
      }
      setCopy(result.form);
      setCopyStatus('ready');
      const nextPurposes = Array.isArray(result.form.purposes) ? result.form.purposes : [];
      const serverAmount = result.form.default_amount ?? result.form.amount;
      setForm((prev) => ({
        ...prev,
        purpose: nextPurposes.includes(prev.purpose) ? prev.purpose : nextPurposes[0] || '',
        amount: prev.amount || (serverAmount != null && serverAmount !== '' ? String(serverAmount) : ''),
      }));
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!popup) return undefined;
    const timer = setTimeout(() => setPopup(false), 4000);
    return () => clearTimeout(timer);
  }, [popup]);

  const editingRef = useRef(false);

  useEffect(() => {
    if (editingRef.current) return;
    const saved = readCached(user?.id);
    if (!saved) return;
    setRequest(saved);
    setMode('status');
  }, [user?.id]);

  const applyServer = useCallback(
    (result) => {
      if (!result?.ok) return;
      if (result.request) {
        writeCached(user?.id, result.request);
        setRequest(result.request);
        setMode((current) => {
          // a finished request (approved or rejected): the client may be filling in the next one
          if (current === 'form' && editingRef.current && result.request.status !== 'pending') return current;
          editingRef.current = false;
          return 'status';
        });
        return;
      }
      writeCached(user?.id, null);
      setRequest(null);
      setMode('form');
    },
    [user?.id]
  );

  useEffect(() => {
    if (!active) return undefined;
    let stopped = false;
    const run = () => {
      fetchPrintCredit().then((result) => {
        if (!stopped) applyServer(result);
      });
    };
    run();
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') run();
    }, 4000);
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') run();
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active, applyServer]);

  const set = (key) => (value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const purposeValue = () => {
    if (form.purpose !== 'Other') return form.purpose;
    return form.otherPurpose.trim();
  };

  const continueFromAmount = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Please enter a number above 0.');
      return;
    }
    if (!purposeValue()) {
      setError(form.purpose === 'Other' ? 'Please type your option.' : 'Please pick an option.');
      return;
    }
    setError('');
    setStep(2);
  };

  const continueFromAssessment = (e) => {
    e.preventDefault();
    if (!form.volume || !form.experience || !form.obligations || !form.payment) {
      setError('Please answer all four questions before continuing.');
      return;
    }
    setError('');
    setStep(3);
  };

  const submit = async () => {
    const required = ['confirm1', 'confirm2', 'confirm3'].filter((_, index) => declarations[index]);
    if (required.some((key) => !form[key])) {
      setError('Please accept all declarations before submitting.');
      return;
    }
    setBusy(true);
    setError('');
    const result = await submitPrintCredit({
      amount: Number(form.amount),
      purpose: purposeValue(),
      monthly_volume: form.volume,
      experience: form.experience,
      obligations: form.obligations,
      payment_source: form.payment,
      information_accurate: true,
      risk_acknowledged: true,
      terms_accepted: true,
    });
    setBusy(false);
    if (!result.ok || !result.request) {
      setError(result.message || 'The request could not be submitted.');
      return;
    }
    writeCached(user?.id, result.request);
    setRequest(result.request);
    setMode('status');
    setPopup(true);
  };

  const popupLayer = popup ? (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 px-6" role="status">
      <div className="w-full max-w-[280px] rounded-xl border border-[#2b3139] bg-[#1e2329] px-5 py-6 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-[22px] font-bold text-gain">
          ✓
        </div>
        <h3 className="text-[15px] font-bold text-content">Submitted successfully</h3>
        <p className="mt-1.5 text-[12px] leading-relaxed text-content-muted">Your request is pending and under review.</p>
      </div>
    </div>
  ) : null;

  if (mode === 'status' && request) {
    const copy = STATUS_COPY[request.status] || STATUS_COPY.pending;
    const tone =
      request.status === 'approved'
        ? 'bg-emerald-500/15 text-gain'
        : request.status === 'rejected'
          ? 'bg-red-500/15 text-loss'
          : 'bg-yellow-500/15 text-yellow-400';
    return (
      <>
        {popupLayer}
        <div className="rounded-xl border border-hairline bg-surface-raised px-3.5 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-content">Request</p>
              <p className="mt-0.5 text-[12px] text-content-muted">
                {request.currency || 'UNITS'} {money(request.amount)} · {request.purpose}
              </p>
              <p className="mt-1 text-[11px] text-content-faint">{request.reference}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tone}`}>
              {STATUS_LABEL[request.status] || STATUS_LABEL.pending}
            </span>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-content-muted">{copy.message}</p>
        </div>
        {/* one request at a time: a new one once this one is approved or rejected */}
        {request.status !== 'pending' && (
          <button
            type="button"
            onClick={() => {
              editingRef.current = true;
              setMode('form');
              setStep(1);
              setError('');
            }}
            className="mt-4 w-full rounded-md bg-yellow-500 hover:bg-yellow-400 text-[#181a20] text-[13px] font-bold py-3"
          >
            Submit a new request
          </button>
        )}
      </>
    );
  }

  const progress = [1, 2, 3].map((n) => (
    <div key={n} className={`h-[3px] flex-1 rounded-sm ${step >= n ? 'bg-yellow-500' : 'bg-[#2b3139]'}`} />
  ));

  // The sample copy used to paint first and then swap for the server form.
  // Nothing is shown until that form has actually arrived.
  if (!copy) {
    return (
      <div className="py-10 flex justify-center">
        {copyStatus === 'error' ? (
          <p className="text-[13px] text-content-muted text-center">{copyError}</p>
        ) : (
          <div className="h-5 w-5 rounded-full border-2 border-yellow-500 border-t-transparent animate-spin" />
        )}
      </div>
    );
  }

  return (
    <div>
      <p className="mb-4 text-[13px] font-bold">
        {text('brand', 'Test')}
        <span className="text-yellow-500">{text('brand_accent', 'Form')}</span>
      </p>

      {step > 1 && (
        <button type="button" onClick={() => { setStep(step - 1); setError(''); }} className="text-[12px] font-semibold text-content-muted hover:text-yellow-500 mb-3">
          ← Back
        </button>
      )}

      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-[15px] font-bold text-content">
          {step === 1 && text('step1_title', 'Sample Request')}
          {step === 2 && text('step2_title', 'Sample Questions')}
          {step === 3 && text('step3_title', 'Review Your Request')}
        </h2>
        <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-yellow-500 bg-yellow-500/10 px-2 py-1 rounded">
          Part {step} / 3
        </span>
      </div>
      <div className="flex gap-1.5 mb-4">{progress}</div>

      {step === 1 && (
        <form onSubmit={continueFromAmount}>
          <h3 className="text-[13px] font-semibold mb-1">{text('intro_title', 'Sample request form')}</h3>
          <p className="text-[12px] leading-relaxed text-content-muted mb-4">
            {text('intro', 'This is a sample form for testing the request flow. Fill in any values.')}
          </p>
          <div className="rounded-lg border border-hairline bg-surface-raised px-4 py-3 mb-4">
            <div className="text-[10px] font-bold tracking-wider text-content-muted mb-1">{text('account_label', 'ACCOUNT')}</div>
            <div className="text-[17px] font-bold">{accountId}</div>
            <div className="text-[11.5px] text-content-muted mt-0.5">{text('account_subtitle', 'Test account')}</div>
          </div>
          <label className="block text-[12.5px] font-semibold leading-snug mb-2.5" htmlFor="creditAmount">
            {totalValueLabel('amount_label')}
          </label>
          <div className="flex items-center rounded-md border border-[#474d57] overflow-hidden focus-within:border-yellow-500 mb-1.5">
            <span className="px-3 py-2.5 bg-[#2b3139] text-content-muted text-[12px] font-bold tracking-wide border-r border-[#474d57]">
              {text('currency', 'UNITS')}
            </span>
            <input
              id="creditAmount"
              type="number"
              min="1"
              step="0.01"
              value={form.amount}
              onChange={(e) => set('amount')(e.target.value)}
              className="w-full bg-transparent px-3 py-2.5 text-[15px] font-bold outline-none"
              required
            />
          </div>
          <p className="text-[10.5px] text-content-faint mb-4">
            {text('amount_note', "This number is only used to test the form.")}
          </p>
          <div className="h-px bg-hairline mb-4" />
          <p className="text-[12.5px] font-semibold mb-2.5">{text('purpose_label', 'Pick any option')}</p>
          <div className="flex flex-col gap-2">
            {purposes.map((item) => (
              <Choice key={item} name="purpose" value={item} checked={form.purpose === item} onChange={set('purpose')}>
                {item}
              </Choice>
            ))}
          </div>
          {form.purpose === 'Other' && (
            <div className="mt-3">
              <label className="block text-[12.5px] font-semibold mb-2" htmlFor="otherPurpose">
                {text('other_label', 'Please type your option')}
              </label>
              <input
                id="otherPurpose"
                value={form.otherPurpose}
                maxLength={200}
                onChange={(e) => set('otherPurpose')(e.target.value)}
                placeholder={text('other_placeholder', 'Type here')}
                className="w-full rounded-md border border-[#474d57] bg-transparent px-3 py-2.5 text-[13px] outline-none focus:border-yellow-500"
              />
            </div>
          )}
          {error && <p className="mt-3 rounded-md border border-red-500/30 bg-red-500/10 text-loss text-[11.5px] px-3 py-2.5">{error}</p>}
          <button type="submit" className="mt-4 w-full rounded-md bg-yellow-500 hover:bg-yellow-400 text-[#181a20] text-[13px] font-bold py-3">
            {text('continue_label', 'Continue →')}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={continueFromAssessment}>
          <h3 className="text-[13px] font-semibold mb-1">{text('step2_heading', 'A few sample questions.')}</h3>
          <p className="text-[12px] leading-relaxed text-content-muted mb-4">
            {text('step2_intro', 'These questions are placeholders for testing. Pick any answer.')}
          </p>
          <Question n="1" title={questionTitle('volume', 'Test question 1: pick an option')}>
            {choices('volume').map((item) => (
              <Choice key={item} name="q1" value={item} checked={form.volume === item} onChange={set('volume')}>
                {item.replace(' - ', ' – ')}
              </Choice>
            ))}
          </Question>
          <Question n="2" title={questionTitle('experience', 'Test question 2: how long have you used the platform?')}>
            {choices('experience').map((item) => (
              <Choice key={item} name="experience" value={item} checked={form.experience === item} onChange={set('experience')}>
                {item.replace('-', '–')}
              </Choice>
            ))}
          </Question>
          <Question n="3" title={questionTitle('obligations', 'Test question 3: yes or no?')}>
            {choices('obligations').map((item) => (
              <Choice key={item} name="q3" value={item} checked={form.obligations === item} onChange={set('obligations')}>
                {item}
              </Choice>
            ))}
          </Question>
          <Question n="4" title={questionTitle('payment', 'Test question 4: how should we contact you?')} last>
            {choices('payment').map((item) => (
              <Choice key={item} name="q4" value={item} checked={form.payment === item} onChange={set('payment')}>
                {item}
              </Choice>
            ))}
          </Question>
          {error && <p className="mb-3 rounded-md border border-red-500/30 bg-red-500/10 text-loss text-[11.5px] px-3 py-2.5">{error}</p>}
          <button type="submit" className="w-full rounded-md bg-yellow-500 hover:bg-yellow-400 text-[#181a20] text-[13px] font-bold py-3">
            {text('review_button', 'Continue to Review →')}
          </button>
        </form>
      )}

      {step === 3 && (
        <div>
          <h3 className="text-[13px] font-semibold mb-1">{text('review_heading', 'Almost there!')}</h3>
          <p className="text-[12px] leading-relaxed text-content-muted mb-4">
            {text('review_intro', 'Check your answers before you submit the test request.')}
          </p>
          <div className="rounded-lg border border-hairline bg-surface-raised px-4 py-3 mb-4">
            <div className="text-[10px] font-bold tracking-wider text-content-muted mb-1">{totalValueLabel('review_amount_label')}</div>
            <div className="text-[22px] font-bold">{text('currency', 'UNITS')} {money(form.amount)}</div>
            <div className="text-[11.5px] text-content-muted">{purposeValue()}</div>
          </div>
          <h4 className="text-[12.5px] font-bold mb-1">Request Details</h4>
          {[
            [labels.account || 'Account', accountId],
            [labels.volume || 'Question 1', form.volume],
            [labels.experience || 'Question 2', form.experience],
            [labels.obligations || 'Question 3', form.obligations],
            [labels.payment || 'Question 4', form.payment],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 py-2.5 border-b border-hairline text-[12.5px]">
              <span className="text-content-muted">{label}</span>
              <strong className="font-semibold text-right max-w-[55%] break-words">{value}</strong>
            </div>
          ))}
          <div className="rounded-lg border border-hairline bg-surface-raised p-3.5 my-4">
            <h4 className="text-[12.5px] font-bold mb-2">{text('notice_title', 'Test notice')}</h4>
            {notices.map((paragraph) => (
              <p key={paragraph} className="text-[11.5px] leading-relaxed text-content-muted mt-2.5 first:mt-0">
                {paragraph}
              </p>
            ))}
            <button type="button" onClick={() => setTermsOpen((open) => !open)} className="mt-2.5 text-[11.5px] font-bold text-yellow-500">
              {termsOpen ? text('terms_hide_label', 'Hide the sample terms') : text('terms_label', 'Read the sample terms →')}
            </button>
            {termsOpen && (
              <p className="text-[11.5px] leading-relaxed text-content-muted mt-2.5">
                {text('terms', 'Sample terms text, used only to test how the terms open and close.')}
              </p>
            )}
          </div>
          {[
            ['confirm1', declarations[0]],
            ['confirm2', declarations[1]],
            ['confirm3', declarations[2]],
          ].filter(([, label]) => label).map(([key, label]) => (
            <label key={key} className="flex items-start gap-2 my-3 text-[11.5px] leading-snug text-content-muted cursor-pointer">
              <input
                type="checkbox"
                checked={form[key]}
                onChange={(e) => set(key)(e.target.checked)}
                className="mt-0.5 accent-yellow-500 w-3.5 h-3.5 flex-none"
              />
              <span>{label}</span>
            </label>
          ))}
          {error && <p className="mb-3 rounded-md border border-red-500/30 bg-red-500/10 text-loss text-[11.5px] px-3 py-2.5">{error}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="w-full rounded-md bg-yellow-500 hover:bg-yellow-400 disabled:bg-[#2b3139] disabled:text-content-faint text-[#181a20] text-[13px] font-bold py-3"
          >
            {busy ? 'Submitting...' : text('submit_label', 'Submit request')}
          </button>
          <p className="text-center text-[10.5px] leading-relaxed text-content-faint mt-3">
            {text('footer', "Test requests are reviewed in the CRM.")}
          </p>
        </div>
      )}
    </div>
  );
};

const Question = ({ n, title, children, last = false }) => (
  <div className={last ? 'mb-4' : 'mb-4 pb-4 border-b border-hairline'}>
    <p className="text-[12.5px] font-semibold leading-snug mb-2.5">
      {n}. {title}
    </p>
    <div className="flex flex-col gap-2">{children}</div>
  </div>
);

export default PrintCreditForm;

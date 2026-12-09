import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useInstruments } from '@/context/InstrumentsContext';
import { useLiveRates } from '@/context/LiveRatesContext';
import { fetchCurrencies } from '@/services/attributes.service';
import { fetchProfile, updateProfile } from '@/services/profile.service';

/*
 * Display currency. The trading account is in US dollars (balance, margin, P&L are booked in USD on the
 * server); the client may choose to SEE those amounts in another currency. Amounts are converted with
 * the platform's own live forex prices (EURUSD, GBPUSD). Offered: the platform's currencies (the backend's
 * currency list: USD, EUR, GBP) that have a live price. Asset prices and the order ticket (SL/TP in dollars) stay in USD.
 *
 *   const { money, usd, code } = useMoney();
 *   money(1234.5)                -> "€1,138.20" (or "$1,234.50" in USD)
 *   money(-12, { signed: true }) -> "-€11.06";  usd(50) -> "$50.00" always
 */
const KEY = 'display-currency';
const FLAGS = {
  USD: 'us', EUR: 'eu', GBP: 'gb', JPY: 'jp', CHF: 'ch', CAD: 'ca', AUD: 'au', NZD: 'nz', SEK: 'se', NOK: 'no',
  DKK: 'dk', PLN: 'pl', HUF: 'hu', CZK: 'cz', RON: 'ro', TRY: 'tr', ZAR: 'za', MXN: 'mx', SGD: 'sg', HKD: 'hk',
  CNH: 'cn', CNY: 'cn', ILS: 'il', INR: 'in', RUB: 'ru', BRL: 'br', THB: 'th', AED: 'ae', SAR: 'sa',
};
const FIRST = ['USD', 'EUR', 'GBP'];
// until the backend's list arrives (and if it cannot be read)
const DEFAULT_CODES = ['USD', 'EUR', 'GBP'];

const up = (v) => String(v ?? '').trim().toUpperCase();
const read = () => {
  try {
    return up(localStorage.getItem(KEY)) || 'USD';
  } catch {
    return 'USD';
  }
};

export const currencyFlag = (code) => FLAGS[up(code)] || '';
export const currencyName = (code) => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'currency' }).of(up(code)) || up(code);
  } catch {
    return up(code);
  }
};

const fmtCache = new Map();
const formatter = (code, digits) => {
  const key = `${code}|${digits}`;
  if (!fmtCache.has(key)) {
    let f;
    try {
      f = new Intl.NumberFormat('en-US', {
        style: 'currency', currency: code, currencyDisplay: 'narrowSymbol',
        minimumFractionDigits: digits, maximumFractionDigits: digits,
      });
    } catch {
      f = null;
    }
    fmtCache.set(key, f);
  }
  return fmtCache.get(key);
};
// the currency's own number of decimals (2 for EUR, 0 for JPY) unless a caller asks for another
const standardDigits = (code) => {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits;
  } catch {
    return 2;
  }
};
const format = (value, code, { digits, signed = false } = {}) => {
  const n = Number(value) || 0;
  const d = digits ?? standardDigits(code);
  const f = formatter(code, d);
  const text = f ? f.format(n) : `${code} ${n.toFixed(d)}`;
  return signed && n > 0 ? `+${text}` : text;
};

const usdFormat = (value, opts) => format(value, 'USD', opts);
const FALLBACK = {
  code: 'USD', setCode: () => {}, available: ['USD'], perUsd: 1, converted: false,
  money: usdFormat, usd: usdFormat, toDisplay: (n) => Number(n) || 0,
};

const DisplayCurrencyContext = createContext(null);

// units of `code` one US dollar buys, from the live forex prices; null when the platform has no pair
const perUsdFrom = (code, forex, priceFor) => {
  if (code === 'USD') return 1;
  const price = (i) => Number(priceFor(i)) || Number(i?.price) || 0;
  const direct = forex.find((i) => up(i.sym) === code && up(i.base) === 'USD'); // EURUSD = USD per EUR
  if (direct && price(direct) > 0) return 1 / price(direct);
  const inverse = forex.find((i) => up(i.sym) === 'USD' && up(i.base) === code); // USDJPY = JPY per USD
  if (inverse && price(inverse) > 0) return price(inverse);
  return null;
};

export const DisplayCurrencyProvider = ({ children }) => {
  const { instruments = [] } = useInstruments();
  const { priceFor } = useLiveRates();
  const [chosen, setChosen] = useState(read);
  const [platformCodes, setPlatformCodes] = useState(DEFAULT_CODES);
  const [ids, setIds] = useState({}); // code -> currencies.id

  // the currencies the platform works with (Settings in the backend), e.g. USD, EUR, GBP, and the
  // account's own display currency (users.currency: the "Currency" row on the CRM client page). The
  // account's choice wins over this browser's, and is read again when the client comes back to the tab,
  // so a change made in the CRM shows up without logging out.
  useEffect(() => {
    let alive = true;
    let byId = {};
    const syncAccount = () =>
      fetchProfile().then((res) => {
        const code = byId[String(res?.profile?.currency ?? '')];
        if (alive && res?.ok && code) {
          setChosen(code);
          try {
            localStorage.setItem(KEY, code);
          } catch {
            // storage blocked
          }
        }
      });
    fetchCurrencies().then((res) => {
      const list = (res?.currencies || []).filter((c) => /^[A-Z]{3}$/.test(up(c.code)));
      if (!alive) return;
      if (res?.ok && list.length) {
        setPlatformCodes([...new Set(['USD', ...list.map((c) => up(c.code))])]);
        byId = Object.fromEntries(list.map((c) => [String(c.id), up(c.code)]));
        setIds(Object.fromEntries(list.map((c) => [up(c.code), c.id])));
      }
      syncAccount();
    });
    const onFocus = () => document.visibilityState === 'visible' && Object.keys(byId).length && syncAccount();
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  const forex = useMemo(() => instruments.filter((i) => i && String(i.type).toLowerCase() === 'forex'), [instruments]);

  // the platform's currencies that have a live price against USD
  const available = useMemo(() => {
    const codes = platformCodes.filter((c) => c === 'USD' || perUsdFrom(c, forex, priceFor));
    return [...new Set(codes)].sort((x, y) => {
      const ix = FIRST.indexOf(x);
      const iy = FIRST.indexOf(y);
      if (ix !== -1 || iy !== -1) return (ix === -1 ? 99 : ix) - (iy === -1 ? 99 : iy);
      return x.localeCompare(y);
    });
  }, [platformCodes, forex, priceFor]);

  // a currency the platform does not offer (anymore) falls back to dollars
  const rate = platformCodes.includes(chosen) ? perUsdFrom(chosen, forex, priceFor) : null;
  // no live price for the chosen currency (yet): show dollars rather than a wrong number
  const code = rate ? chosen : 'USD';
  const perUsd = rate || 1;

  const setCode = useCallback(
    (next) => {
      const c = up(next) || 'USD';
      setChosen(c);
      try {
        localStorage.setItem(KEY, c);
      } catch {
        // storage blocked: the choice lasts for this visit
      }
      // saved on the account too, so staff see it in the CRM and it follows the client to other devices
      if (ids[c]) updateProfile({ currency: ids[c] });
    },
    [ids]
  );

  const toDisplay = useCallback((usdAmount) => (Number(usdAmount) || 0) * perUsd, [perUsd]);
  const money = useCallback((usdAmount, opts) => format(toDisplay(usdAmount), code, opts), [toDisplay, code]);

  const value = useMemo(
    () => ({ code, setCode, available, perUsd, converted: code !== 'USD', money, usd: usdFormat, toDisplay }),
    [code, setCode, available, perUsd, money, toDisplay]
  );
  return <DisplayCurrencyContext.Provider value={value}>{children}</DisplayCurrencyContext.Provider>;
};

/** amounts of the trading account in the client's display currency (USD outside the signed-in area) */
export const useMoney = () => useContext(DisplayCurrencyContext) || FALLBACK;

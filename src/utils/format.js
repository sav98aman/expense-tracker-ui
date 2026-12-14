import { ENV_CONFIG } from '../config/env';

export function getCurrencySymbol(currency = ENV_CONFIG.defaultCurrency) {
  const match = (ENV_CONFIG.supportedCurrencies || []).find(
    (c) => c.code === String(currency || '').toUpperCase()
  );
  return match?.symbol || currency || ENV_CONFIG.defaultCurrency;
}

export function formatMoney(amount, settings = {}, stealth = false) {
  if (stealth) return '•••••';
  const currency = settings.Currency || ENV_CONFIG.defaultCurrency;
  const locale =
    settings.Locale || (currency === 'INR' ? 'en-IN' : ENV_CONFIG.defaultLocale || 'en-US');
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Number(amount || 0));
  } catch {
    return `${currency} ${Math.round(Number(amount || 0))}`;
  }
}

export function getClientTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

export function todayIsoDate(dateObj = new Date()) {
  const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildOccurredAtIso(dateStr, fallbackMs) {
  if (typeof fallbackMs === 'number' && Number.isFinite(fallbackMs)) {
    return new Date(fallbackMs).toISOString();
  }
  const now = new Date();
  const localToday = todayIsoDate(now);
  if (!dateStr || dateStr === localToday) {
    return now.toISOString();
  }
  const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const localDt = new Date(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      now.getHours(),
      now.getMinutes(),
      now.getSeconds()
    );
    if (!Number.isNaN(localDt.getTime())) return localDt.toISOString();
  }
  return now.toISOString();
}

export function formatLocalTxTimestamp(tx) {
  const raw = tx?.occurredAt;
  if (raw) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      const h = d.getHours();
      const min = String(d.getMinutes()).padStart(2, '0');
      const suffix = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return {
        date: todayIsoDate(d),
        time: `${h12}:${min} ${suffix}`,
      };
    }
  }
  return {
    date: tx?.date || '',
    time: tx?.txTime || '',
  };
}

export function shiftMonth(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function getShortMonthName(monthKey) {
  const [y, m] = String(monthKey || '').split('-').map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    return new Date().toLocaleDateString('en-US', { month: 'short' });
  }
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
}

export function getDaysInMonth(monthKey) {
  const [y, m] = String(monthKey || '').split('-').map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  }
  return new Date(y, m, 0).getDate();
}

export function generateUuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

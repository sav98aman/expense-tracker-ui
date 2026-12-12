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

export function todayIsoDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

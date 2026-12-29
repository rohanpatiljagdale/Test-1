import type { CurrencyCode, PaymentMethod } from '../types/bakery';

export function formatMoney(cents: number, currency: CurrencyCode = 'INR', showSign = false): string {
  const isNegative = cents < 0;
  const absAmount = Math.abs(cents) / 100;
  const locale = currency === 'INR' ? 'en-IN' : undefined;
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    maximumFractionDigits: currency === 'JPY' ? 0 : 2,
  }).format(absAmount);

  if (isNegative) return `−${formatted}`;
  if (showSign && cents > 0) return `+${formatted}`;
  return formatted;
}

export function formatCompactMoney(cents: number, currency: CurrencyCode = 'INR'): string {
  const absAmount = Math.abs(cents) / 100;
  const locale = currency === 'INR' ? 'en-IN' : undefined;
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(absAmount);
  return cents < 0 ? `−${formatted}` : formatted;
}

export function formatDateShort(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatMonthLabel(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'card':
      return 'Card / UPI / POS';
    case 'cash':
      return 'Cash';
    case 'transfer':
      return 'Bank Transfer';
    case 'check':
      return 'Check';
  }
}

export function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

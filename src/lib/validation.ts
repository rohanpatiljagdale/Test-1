import type { CurrencyCode, EntryType, Frequency, PaymentMethod } from '../types/bakery';

/**
 * Constraints mirrored verbatim from firebase-blueprint.json and firestore.rules
 * so client validation matches security rules before every write.
 */
export const SCHEMA_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  idMaxLength: 128,
  bakeryNameMin: 1,
  bakeryNameMax: 80,
  categoryNameMin: 1,
  categoryNameMax: 48,
  titleMin: 1,
  titleMax: 100,
  notesMax: 500,
  referenceMax: 40,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  colorPattern: /^#[0-9a-fA-F]{6}$/,
  amountMinCents: 1,
  amountMaxCents: 1_000_000_000,
  budgetMaxCents: 1_000_000_000,
  dayOfMonthMin: 1,
  dayOfMonthMax: 28,
} as const;

export const CURRENCIES: readonly CurrencyCode[] = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AUD',
  'CAD',
  'JPY',
];

export const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: 'card', label: 'Card / UPI / POS' },
  { value: 'cash', label: 'Cash' },
  { value: 'transfer', label: 'Bank Transfer' },
  { value: 'check', label: 'Check' },
];

export const FREQUENCIES: readonly { value: Frequency; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Biweekly' },
  { value: 'monthly', label: 'Monthly' },
];

export const CHART_PALETTE_INCOME = [
  '#059669',
  '#0D9488',
  '#16A34A',
  '#0284C7',
  '#65A30D',
] as const;

export const CHART_PALETTE_EXPENSE = [
  '#E11D48',
  '#F59E0B',
  '#F97316',
  '#4F46E5',
  '#9333EA',
  '#0D9488',
] as const;

export function parseCurrencyToCents(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, '').trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  const cents = Math.round(parsed * 100);
  if (cents > SCHEMA_LIMITS.budgetMaxCents) return null;
  return cents;
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function validateTransactionInput(input: {
  title: string;
  amountCents: number | null;
  categoryId: string;
  categoryName: string;
  date: string;
  notes: string;
  reference: string;
  type: EntryType;
}): string | null {
  const title = input.title.trim();
  if (title.length < SCHEMA_LIMITS.titleMin) return 'Enter a short description.';
  if (title.length > SCHEMA_LIMITS.titleMax) return `Description must be ${SCHEMA_LIMITS.titleMax} characters or fewer.`;
  if (input.amountCents === null || !Number.isInteger(input.amountCents) || input.amountCents < SCHEMA_LIMITS.amountMinCents) {
    return 'Enter a valid amount greater than zero.';
  }
  if (input.amountCents > SCHEMA_LIMITS.amountMaxCents) {
    return 'Amount exceeds the maximum allowed limit.';
  }
  if (!input.categoryId || !SCHEMA_LIMITS.idPattern.test(input.categoryId)) {
    return 'Select a valid category.';
  }
  if (!input.categoryName.trim() || input.categoryName.trim().length > SCHEMA_LIMITS.categoryNameMax) {
    return 'Selected category name is invalid.';
  }
  if (!SCHEMA_LIMITS.datePattern.test(input.date)) {
    return 'Select a valid date (YYYY-MM-DD).';
  }
  if (input.notes.trim().length > SCHEMA_LIMITS.notesMax) {
    return `Notes must be ${SCHEMA_LIMITS.notesMax} characters or fewer.`;
  }
  if (input.reference.trim().length > SCHEMA_LIMITS.referenceMax) {
    return `Reference must be ${SCHEMA_LIMITS.referenceMax} characters or fewer.`;
  }
  return null;
}

export function validateCategoryInput(input: {
  name: string;
  monthlyBudgetCents: number | null;
  color: string;
}): string | null {
  const name = input.name.trim();
  if (name.length < SCHEMA_LIMITS.categoryNameMin) return 'Enter a category name.';
  if (name.length > SCHEMA_LIMITS.categoryNameMax) return `Name must be ${SCHEMA_LIMITS.categoryNameMax} characters or fewer.`;
  if (input.monthlyBudgetCents === null || !Number.isInteger(input.monthlyBudgetCents) || input.monthlyBudgetCents < 0) {
    return 'Monthly budget must be zero or positive.';
  }
  if (!SCHEMA_LIMITS.colorPattern.test(input.color)) {
    return 'Pick a valid chart color.';
  }
  return null;
}

export function generateDocId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

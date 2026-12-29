export type EntryType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'check';
export type Frequency = 'weekly' | 'biweekly' | 'monthly';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'AUD' | 'CAD' | 'INR' | 'JPY';
export type NavSection = 'overview' | 'transactions' | 'categories' | 'recurring';

export interface BakeryProfile {
  ownerId: string;
  name: string;
  currency: CurrencyCode;
  monthlyGoalCents: number;
  hasSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategoryRecord {
  id: string;
  ownerId: string;
  name: string;
  type: EntryType;
  monthlyBudgetCents: number;
  color: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: EntryType;
  amountCents: number;
  categoryId: string;
  categoryName: string;
  title: string;
  notes: string;
  paymentMethod: PaymentMethod;
  date: string;
  reference: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecurringRecord {
  id: string;
  ownerId: string;
  type: EntryType;
  amountCents: number;
  categoryId: string;
  categoryName: string;
  title: string;
  paymentMethod: PaymentMethod;
  frequency: Frequency;
  dayOfMonth: number;
  lastLoggedDate: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionInput {
  type: EntryType;
  amountCents: number;
  categoryId: string;
  categoryName: string;
  title: string;
  notes: string;
  paymentMethod: PaymentMethod;
  date: string;
  reference: string;
}

export interface CategoryInput {
  name: string;
  type: EntryType;
  monthlyBudgetCents: number;
  color: string;
}

export interface RecurringInput {
  type: EntryType;
  amountCents: number;
  categoryId: string;
  categoryName: string;
  title: string;
  paymentMethod: PaymentMethod;
  frequency: Frequency;
  dayOfMonth: number;
  active: boolean;
}

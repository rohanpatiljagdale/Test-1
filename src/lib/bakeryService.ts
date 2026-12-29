import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getTodayISO, shiftMonthKey } from './format';
import {
  generateDocId,
  sanitizeText,
  SCHEMA_LIMITS,
} from './validation';
import type {
  BakeryProfile,
  CategoryInput,
  CategoryRecord,
  CurrencyCode,
  RecurringInput,
  RecurringRecord,
  TransactionInput,
  TransactionRecord,
} from '../types/bakery';

export function bakeryDocPath(uid: string): string {
  return `bakeries/${uid}`;
}

export function categoriesPath(uid: string): string {
  return `bakeries/${uid}/categories`;
}

export function transactionsPath(uid: string): string {
  return `bakeries/${uid}/transactions`;
}

export function recurringPath(uid: string): string {
  return `bakeries/${uid}/recurring`;
}

export async function ensureBakeryProfile(
  uid: string,
  displayName?: string | null,
): Promise<BakeryProfile> {
  const path = bakeryDocPath(uid);
  const ref = doc(db, 'bakeries', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as BakeryProfile;
    }
    const defaultName = displayName
      ? sanitizeText(`${displayName.split(' ')[0]}'s Bakery`, SCHEMA_LIMITS.bakeryNameMax)
      : 'My Bakery';
    const profile: BakeryProfile = {
      ownerId: uid,
      name: defaultName || 'My Bakery',
      currency: 'INR',
      monthlyGoalCents: 25_000_000, // ₹2,50,000 monthly revenue goal
      hasSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBakerySettings(
  uid: string,
  updates: { name: string; currency: CurrencyCode; monthlyGoalCents: number },
): Promise<void> {
  const path = bakeryDocPath(uid);
  try {
    await updateDoc(doc(db, 'bakeries', uid), {
      name: sanitizeText(updates.name, SCHEMA_LIMITS.bakeryNameMax) || 'My Bakery',
      currency: updates.currency,
      monthlyGoalCents: Math.max(0, Math.min(SCHEMA_LIMITS.budgetMaxCents, Math.round(updates.monthlyGoalCents))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeBakeryProfile(
  uid: string,
  onData: (profile: BakeryProfile | null) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = bakeryDocPath(uid);
  return onSnapshot(
    doc(db, 'bakeries', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as BakeryProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export function subscribeCategories(
  uid: string,
  onData: (items: CategoryRecord[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = categoriesPath(uid);
  const q = query(
    collection(db, 'bakeries', uid, 'categories'),
    where('ownerId', '==', uid),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryRecord, 'id'>) }))
        .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export function subscribeTransactions(
  uid: string,
  onData: (items: TransactionRecord[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = transactionsPath(uid);
  const q = query(
    collection(db, 'bakeries', uid, 'transactions'),
    where('ownerId', '==', uid),
    limit(300),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export function subscribeRecurring(
  uid: string,
  onData: (items: RecurringRecord[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = recurringPath(uid);
  const q = query(
    collection(db, 'bakeries', uid, 'recurring'),
    where('ownerId', '==', uid),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<RecurringRecord, 'id'>) }))
        .sort((a, b) => Number(b.active) - Number(a.active) || a.dayOfMonth - b.dayOfMonth);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function createCategory(uid: string, input: CategoryInput): Promise<CategoryRecord> {
  const id = generateDocId('cat');
  const path = `${categoriesPath(uid)}/${id}`;
  const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.categoryNameMax);
  const payload = {
    ownerId: uid,
    name: cleanName,
    type: input.type,
    monthlyBudgetCents: Math.max(0, Math.min(SCHEMA_LIMITS.budgetMaxCents, Math.round(input.monthlyBudgetCents))),
    color: input.color,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'bakeries', uid, 'categories', id), payload);
    return {
      id,
      ownerId: uid,
      name: cleanName,
      type: input.type,
      monthlyBudgetCents: payload.monthlyBudgetCents,
      color: input.color,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCategory(
  uid: string,
  id: string,
  updates: { name: string; monthlyBudgetCents: number; color: string },
): Promise<void> {
  const path = `${categoriesPath(uid)}/${id}`;
  try {
    await updateDoc(doc(db, 'bakeries', uid, 'categories', id), {
      name: sanitizeText(updates.name, SCHEMA_LIMITS.categoryNameMax),
      monthlyBudgetCents: Math.max(0, Math.min(SCHEMA_LIMITS.budgetMaxCents, Math.round(updates.monthlyBudgetCents))),
      color: updates.color,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCategory(uid: string, id: string): Promise<void> {
  const path = `${categoriesPath(uid)}/${id}`;
  try {
    await deleteDoc(doc(db, 'bakeries', uid, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTransaction(uid: string, input: TransactionInput): Promise<void> {
  const id = generateDocId('tx');
  const path = `${transactionsPath(uid)}/${id}`;
  try {
    await setDoc(doc(db, 'bakeries', uid, 'transactions', id), {
      ownerId: uid,
      type: input.type,
      amountCents: Math.round(input.amountCents),
      categoryId: input.categoryId,
      categoryName: sanitizeText(input.categoryName, SCHEMA_LIMITS.categoryNameMax),
      title: sanitizeText(input.title, SCHEMA_LIMITS.titleMax),
      notes: sanitizeText(input.notes, SCHEMA_LIMITS.notesMax),
      paymentMethod: input.paymentMethod,
      date: input.date,
      reference: sanitizeText(input.reference, SCHEMA_LIMITS.referenceMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  uid: string,
  id: string,
  input: TransactionInput,
): Promise<void> {
  const path = `${transactionsPath(uid)}/${id}`;
  try {
    await updateDoc(doc(db, 'bakeries', uid, 'transactions', id), {
      type: input.type,
      amountCents: Math.round(input.amountCents),
      categoryId: input.categoryId,
      categoryName: sanitizeText(input.categoryName, SCHEMA_LIMITS.categoryNameMax),
      title: sanitizeText(input.title, SCHEMA_LIMITS.titleMax),
      notes: sanitizeText(input.notes, SCHEMA_LIMITS.notesMax),
      paymentMethod: input.paymentMethod,
      date: input.date,
      reference: sanitizeText(input.reference, SCHEMA_LIMITS.referenceMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(uid: string, id: string): Promise<void> {
  const path = `${transactionsPath(uid)}/${id}`;
  try {
    await deleteDoc(doc(db, 'bakeries', uid, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createRecurring(uid: string, input: RecurringInput): Promise<void> {
  const id = generateDocId('rec');
  const path = `${recurringPath(uid)}/${id}`;
  try {
    await setDoc(doc(db, 'bakeries', uid, 'recurring', id), {
      ownerId: uid,
      type: input.type,
      amountCents: Math.round(input.amountCents),
      categoryId: input.categoryId,
      categoryName: sanitizeText(input.categoryName, SCHEMA_LIMITS.categoryNameMax),
      title: sanitizeText(input.title, SCHEMA_LIMITS.titleMax),
      paymentMethod: input.paymentMethod,
      frequency: input.frequency,
      dayOfMonth: Math.max(1, Math.min(28, Math.round(input.dayOfMonth))),
      lastLoggedDate: '',
      active: input.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecurring(
  uid: string,
  id: string,
  input: RecurringInput,
): Promise<void> {
  const path = `${recurringPath(uid)}/${id}`;
  try {
    await updateDoc(doc(db, 'bakeries', uid, 'recurring', id), {
      type: input.type,
      amountCents: Math.round(input.amountCents),
      categoryId: input.categoryId,
      categoryName: sanitizeText(input.categoryName, SCHEMA_LIMITS.categoryNameMax),
      title: sanitizeText(input.title, SCHEMA_LIMITS.titleMax),
      paymentMethod: input.paymentMethod,
      frequency: input.frequency,
      dayOfMonth: Math.max(1, Math.min(28, Math.round(input.dayOfMonth))),
      active: input.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecurring(uid: string, id: string): Promise<void> {
  const path = `${recurringPath(uid)}/${id}`;
  try {
    await deleteDoc(doc(db, 'bakeries', uid, 'recurring', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logRecurringToLedger(
  uid: string,
  item: RecurringRecord,
  dateStr: string,
): Promise<void> {
  const txId = generateDocId('tx');
  const path = `${transactionsPath(uid)}/${txId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'bakeries', uid, 'transactions', txId), {
      ownerId: uid,
      type: item.type,
      amountCents: item.amountCents,
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      title: item.title,
      notes: `Logged from recurring schedule (${item.frequency}).`,
      paymentMethod: item.paymentMethod,
      date: dateStr,
      reference: `REC-${item.id.slice(-6).toUpperCase()}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'bakeries', uid, 'recurring', item.id), {
      lastLoggedDate: dateStr,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Seeds exactly 10 sample documents (4 categories + 6 transactions) in one atomic batch
 * and flips `hasSeeded: true` on the bakery profile so it can only execute once.
 */
export async function seedSampleBakeryData(
  uid: string,
  existingProfile: BakeryProfile | null,
): Promise<void> {
  if (existingProfile?.hasSeeded) {
    return;
  }

  const today = getTodayISO();
  const thisMonth = today.slice(0, 7);
  const prevMonth = shiftMonthKey(thisMonth, -1);

  const day = (monthKey: string, d: number) => `${monthKey}-${String(Math.min(28, d)).padStart(2, '0')}`;
  const currentDayNum = Number(today.slice(8, 10));
  const safeDay = (offset: number) => {
    const d = Math.max(1, currentDayNum - offset);
    return day(thisMonth, d);
  };

  const catCounter = 'cat_counter_sales';
  const catWholesale = 'cat_wholesale';
  const catIngredients = 'cat_ingredients';
  const catOverhead = 'cat_rent_utilities';

  try {
    const batch = writeBatch(db);

    if (existingProfile) {
      batch.update(doc(db, 'bakeries', uid), {
        hasSeeded: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'bakeries', uid), {
        ownerId: uid,
        name: 'My Bakery',
        currency: 'INR',
        monthlyGoalCents: 25_000_000,
        hasSeeded: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const categories = [
      { id: catCounter, name: 'Counter Sales', type: 'income', monthlyBudgetCents: 16_000_000, color: '#059669' },
      { id: catWholesale, name: 'Wholesale Orders', type: 'income', monthlyBudgetCents: 9_000_000, color: '#0D9488' },
      { id: catIngredients, name: 'Flour & Ingredients', type: 'expense', monthlyBudgetCents: 6_500_000, color: '#F59E0B' },
      { id: catOverhead, name: 'Rent & Utilities', type: 'expense', monthlyBudgetCents: 4_500_000, color: '#E11D48' },
    ];

    for (const c of categories) {
      batch.set(doc(db, 'bakeries', uid, 'categories', c.id), {
        ownerId: uid,
        name: c.name,
        type: c.type,
        monthlyBudgetCents: c.monthlyBudgetCents,
        color: c.color,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const sampleTxs = [
      {
        id: 'tx_sample_1',
        type: 'income',
        amountCents: 4_850_000,
        categoryId: catCounter,
        categoryName: 'Counter Sales',
        title: 'Weekend sourdough & pastry counter',
        notes: 'Loaves, croissants, puffs, and morning coffee sales.',
        paymentMethod: 'card',
        date: safeDay(0),
        reference: 'UPI-4102',
      },
      {
        id: 'tx_sample_2',
        type: 'income',
        amountCents: 2_600_000,
        categoryId: catWholesale,
        categoryName: 'Wholesale Orders',
        title: 'Harbor Cafe weekly loaf drop',
        notes: '80 country loaves and 48 butter croissants.',
        paymentMethod: 'transfer',
        date: safeDay(2),
        reference: 'INV-2084',
      },
      {
        id: 'tx_sample_3',
        type: 'expense',
        amountCents: 1_420_000,
        categoryId: catIngredients,
        categoryName: 'Flour & Ingredients',
        title: 'Organic bread flour & cultured butter',
        notes: '100 kg bread flour and 20 kg unsalted butter.',
        paymentMethod: 'card',
        date: safeDay(3),
        reference: 'SUP-918',
      },
      {
        id: 'tx_sample_4',
        type: 'expense',
        amountCents: 3_200_000,
        categoryId: catOverhead,
        categoryName: 'Rent & Utilities',
        title: 'Bakery kitchen rent & oven gas',
        notes: 'Monthly oven gas cylinders and storefront lease.',
        paymentMethod: 'transfer',
        date: day(thisMonth, 1),
        reference: 'LEASE-12',
      },
      {
        id: 'tx_sample_5',
        type: 'income',
        amountCents: 11_800_000,
        categoryId: catCounter,
        categoryName: 'Counter Sales',
        title: 'Previous month retail sales summary',
        notes: 'Counter, festival hampers, and custom cake pre-orders.',
        paymentMethod: 'card',
        date: day(prevMonth, 18),
        reference: 'POS-3980',
      },
      {
        id: 'tx_sample_6',
        type: 'expense',
        amountCents: 2_150_000,
        categoryId: catIngredients,
        categoryName: 'Flour & Ingredients',
        title: 'Chocolate, eggs & dairy delivery',
        notes: 'Monthly couverture and fresh dairy order.',
        paymentMethod: 'card',
        date: day(prevMonth, 14),
        reference: 'SUP-884',
      },
    ];

    for (const tx of sampleTxs) {
      batch.set(doc(db, 'bakeries', uid, 'transactions', tx.id), {
        ownerId: uid,
        type: tx.type,
        amountCents: tx.amountCents,
        categoryId: tx.categoryId,
        categoryName: tx.categoryName,
        title: tx.title,
        notes: tx.notes,
        paymentMethod: tx.paymentMethod,
        date: tx.date,
        reference: tx.reference,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, bakeryDocPath(uid));
  }
}

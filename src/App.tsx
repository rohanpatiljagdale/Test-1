import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  Croissant,
  FolderKanban,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  Settings,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './components/AuthProvider';
import { CategoriesView } from './components/CategoriesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingSignIn } from './components/LandingSignIn';
import { OverviewView } from './components/OverviewView';
import { RecurringView } from './components/RecurringView';
import { SettingsModal } from './components/SettingsModal';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import {
  createCategory,
  createRecurring,
  createTransaction,
  deleteCategory,
  deleteRecurring,
  deleteTransaction,
  ensureBakeryProfile,
  logRecurringToLedger,
  seedSampleBakeryData,
  subscribeBakeryProfile,
  subscribeCategories,
  subscribeRecurring,
  subscribeTransactions,
  updateBakerySettings,
  updateCategory,
  updateRecurring,
  updateTransaction,
} from './lib/bakeryService';
import { getFriendlyErrorMessage } from './lib/firebase';
import { getCurrentMonthKey } from './lib/format';
import type {
  BakeryProfile,
  CategoryInput,
  CategoryRecord,
  CurrencyCode,
  EntryType,
  NavSection,
  RecurringInput,
  RecurringRecord,
  TransactionInput,
  TransactionRecord,
} from './types/bakery';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'recurring', label: 'Recurring', icon: CalendarClock },
];

const INR_MIGRATION_KEY = 'crumb_ledger_migrated_to_inr_v1';

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
  JPY: '¥',
};

function BakeryWorkspace() {
  const { user, authReady, logOut } = useAuth();
  const uid = user?.uid ?? null;

  const [section, setSection] = useState<NavSection>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<BakeryProfile | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [recurring, setRecurring] = useState<RecurringRecord[]>([]);

  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalInitialType, setTxModalInitialType] = useState<EntryType>('income');
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // One-time switch to INR for existing profiles created before the Rupees update
  useEffect(() => {
    if (!uid || !profile) return;
    try {
      if (profile.currency !== 'INR' && !localStorage.getItem(`${INR_MIGRATION_KEY}_${uid}`)) {
        localStorage.setItem(`${INR_MIGRATION_KEY}_${uid}`, '1');
        void updateBakerySettings(uid, {
          name: profile.name,
          currency: 'INR',
          monthlyGoalCents: profile.monthlyGoalCents,
        });
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, [uid, profile]);

  useEffect(() => {
    if (!authReady || !uid) {
      setProfile(null);
      setCategories([]);
      setTransactions([]);
      setRecurring([]);
      setLoadingData(false);
      return;
    }

    let cancelled = false;
    setLoadingData(true);
    setDataError(null);

    let unsubProfile: (() => void) | undefined;
    let unsubCategories: (() => void) | undefined;
    let unsubTransactions: (() => void) | undefined;
    let unsubRecurring: (() => void) | undefined;

    const handleErr = (err: unknown) => {
      if (cancelled) return;
      setDataError(getFriendlyErrorMessage(err));
      setLoadingData(false);
    };

    const init = async () => {
      try {
        await ensureBakeryProfile(uid, user?.displayName);
      } catch (err) {
        handleErr(err);
        return;
      }

      if (cancelled) return;

      let loadedCount = 0;
      const markLoaded = () => {
        loadedCount += 1;
        if (loadedCount >= 2 && !cancelled) {
          setLoadingData(false);
        }
      };

      unsubProfile = subscribeBakeryProfile(
        uid,
        (next) => setProfile(next),
        handleErr,
      );
      unsubCategories = subscribeCategories(
        uid,
        (items) => {
          setCategories(items);
          markLoaded();
        },
        handleErr,
      );
      unsubTransactions = subscribeTransactions(
        uid,
        (items) => {
          setTransactions(items);
          markLoaded();
        },
        handleErr,
      );
      unsubRecurring = subscribeRecurring(
        uid,
        (items) => setRecurring(items),
        handleErr,
      );
    };

    void init();

    return () => {
      cancelled = true;
      unsubProfile?.();
      unsubCategories?.();
      unsubTransactions?.();
      unsubRecurring?.();
    };
  }, [authReady, uid, user?.displayName]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFBF5]">
        <p className="font-display text-lg text-[#881337]">Opening Crumb Ledger...</p>
      </div>
    );
  }

  if (!user || !uid) {
    return <LandingSignIn />;
  }

  const currency: CurrencyCode = profile?.currency ?? 'INR';
  const bakeryName = profile?.name ?? 'My Bakery';

  const openNewTransaction = (type: EntryType) => {
    setEditingTx(null);
    setTxModalInitialType(type);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: TransactionRecord) => {
    setEditingTx(tx);
    setTxModalInitialType(tx.type);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = async (input: TransactionInput, editingId?: string) => {
    if (editingId) {
      await updateTransaction(uid, editingId, input);
      showToast('Ledger entry updated.');
    } else {
      await createTransaction(uid, input);
      showToast(`${input.type === 'income' ? 'Income' : 'Expense'} recorded.`);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    await deleteTransaction(uid, id);
    showToast('Entry deleted.');
  };

  const handleCreateCategory = async (input: CategoryInput) => {
    const created = await createCategory(uid, input);
    showToast(`Category "${created.name}" added.`);
    return created;
  };

  const handleUpdateCategory = async (
    id: string,
    updates: { name: string; monthlyBudgetCents: number; color: string },
  ) => {
    await updateCategory(uid, id, updates);
    showToast('Category updated.');
  };

  const handleDeleteCategory = async (id: string) => {
    await deleteCategory(uid, id);
    showToast('Category removed.');
  };

  const handleCreateRecurring = async (input: RecurringInput) => {
    await createRecurring(uid, input);
    showToast('Recurring schedule saved.');
  };

  const handleUpdateRecurring = async (id: string, input: RecurringInput) => {
    await updateRecurring(uid, id, input);
    showToast('Recurring schedule updated.');
  };

  const handleDeleteRecurring = async (id: string) => {
    await deleteRecurring(uid, id);
    showToast('Recurring schedule removed.');
  };

  const handleLogRecurring = async (item: RecurringRecord, dateStr: string) => {
    await logRecurringToLedger(uid, item, dateStr);
    showToast(`Logged "${item.title}" to ledger.`);
  };

  const handleSaveSettings = async (updates: {
    name: string;
    currency: CurrencyCode;
    monthlyGoalCents: number;
  }) => {
    await updateBakerySettings(uid, updates);
    showToast('Bakery settings saved.');
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    setDataError(null);
    try {
      await seedSampleBakeryData(uid, profile);
      showToast('Sample bakery ledger loaded.');
    } catch (err) {
      setDataError(getFriendlyErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const sectionLabel =
    NAV_ITEMS.find((item) => item.id === section)?.label ?? 'Overview';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-[#331827] via-[#2A1624] to-[#20121E] text-[#FDF8F2]">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#F59E0B] to-[#E11D48] text-white shadow-sm">
              <Croissant className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-[#FFFBEB]">
              Crumb Ledger
            </span>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#FDE68A] lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSection(id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#E11D48] to-[#D97706] text-white shadow-sm'
                    : 'text-[#EADFD5] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName ?? 'Account avatar'}
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-xl border border-white/20 object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#E11D48] text-xs font-bold text-white">
              {(user.displayName ?? user.email ?? 'B').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#FFFBEB]">
              {bakeryName}
            </p>
            <p className="truncate text-[11px] text-[#D4C3B8]">
              {user.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void logOut()}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#F5EBE2] transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FFFBF5] text-[#241920]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[248px] shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-[264px]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#EFE3D4] bg-white/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EFE3D4] text-[#241920] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="truncate text-sm text-[#7C6C75] whitespace-nowrap">
              <span className="hidden sm:inline">{bakeryName}</span>
              <span className="mx-2 hidden text-[#DECBB6] sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#241920]">{sectionLabel}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Change currency or bakery settings"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 font-mono text-xs font-semibold text-[#92400E] transition-colors hover:bg-[#FEF3C7] whitespace-nowrap"
            >
              <span>{CURRENCY_SYMBOLS[currency]}</span>
              <span>{currency}</span>
            </button>
            <button
              type="button"
              aria-label="Bakery settings"
              onClick={() => setSettingsOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE3D4] bg-white text-[#5C4D56] transition-colors hover:bg-[#FAF3EA] hover:text-[#241920]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openNewTransaction('income')}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-4 text-xs font-semibold text-white shadow-xs transition-transform hover:brightness-105 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Record Entry</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#241920] sm:text-3xl">
              {sectionLabel}
            </h1>
          </div>

          {dataError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs text-[#9F1239]"
            >
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => setDataError(null)}
                className="font-medium underline underline-offset-4 whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {section === 'overview' && (
            <OverviewView
              profile={profile}
              transactions={transactions}
              categories={categories}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              loading={loadingData}
              onOpenNew={openNewTransaction}
              onEditTransaction={openEditTransaction}
              onViewAllTransactions={() => setSection('transactions')}
              onSeedSampleData={handleSeedSample}
              seeding={seeding}
            />
          )}

          {section === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              categories={categories}
              currency={currency}
              bakeryName={bakeryName}
              onOpenNew={openNewTransaction}
              onEditTransaction={openEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {section === 'categories' && (
            <CategoriesView
              categories={categories}
              transactions={transactions}
              selectedMonth={selectedMonth}
              currency={currency}
              onCreate={handleCreateCategory}
              onUpdate={handleUpdateCategory}
              onDelete={handleDeleteCategory}
            />
          )}

          {section === 'recurring' && (
            <RecurringView
              items={recurring}
              categories={categories}
              currency={currency}
              onCreate={handleCreateRecurring}
              onUpdate={handleUpdateRecurring}
              onDelete={handleDeleteRecurring}
              onLogNow={handleLogRecurring}
            />
          )}
        </main>
      </div>

      <TransactionModal
        open={txModalOpen}
        initialType={txModalInitialType}
        editing={editingTx}
        categories={categories}
        currency={currency}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onQuickCreateCategory={handleCreateCategory}
      />

      <SettingsModal
        open={settingsOpen}
        profile={profile}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#2A1624] px-4 py-2.5 text-xs font-semibold text-[#FFFBEB] shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BakeryWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}

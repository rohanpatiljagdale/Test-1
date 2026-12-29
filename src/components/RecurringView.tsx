import { useState, type FormEvent } from 'react';
import { CalendarCheck, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  FREQUENCIES,
  PAYMENT_METHODS,
  parseCurrencyToCents,
  SCHEMA_LIMITS,
} from '../lib/validation';
import {
  formatDateShort,
  formatMoney,
  getPaymentMethodLabel,
  getTodayISO,
} from '../lib/format';
import type {
  CategoryRecord,
  CurrencyCode,
  EntryType,
  Frequency,
  PaymentMethod,
  RecurringInput,
  RecurringRecord,
} from '../types/bakery';

interface RecurringViewProps {
  items: RecurringRecord[];
  categories: CategoryRecord[];
  currency: CurrencyCode;
  onCreate: (input: RecurringInput) => Promise<void>;
  onUpdate: (id: string, input: RecurringInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onLogNow: (item: RecurringRecord, dateStr: string) => Promise<void>;
}

export function RecurringView({
  items,
  categories,
  currency,
  onCreate,
  onUpdate,
  onDelete,
  onLogNow,
}: RecurringViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRecord | null>(null);
  const [type, setType] = useState<EntryType>('expense');
  const [title, setTitle] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loggingId, setLoggingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const matchingCats = categories.filter((c) => c.type === type);

  const openNew = () => {
    setEditing(null);
    setType('expense');
    setTitle('');
    setAmountRaw('');
    const first = categories.find((c) => c.type === 'expense');
    setCategoryId(first?.id ?? '');
    setPaymentMethod('transfer');
    setFrequency('monthly');
    setDayOfMonth(1);
    setActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (item: RecurringRecord) => {
    setEditing(item);
    setType(item.type);
    setTitle(item.title);
    setAmountRaw((item.amountCents / 100).toFixed(2));
    setCategoryId(item.categoryId);
    setPaymentMethod(item.paymentMethod);
    setFrequency(item.frequency);
    setDayOfMonth(item.dayOfMonth);
    setActive(item.active);
    setError(null);
    setModalOpen(true);
  };

  const handleTypeChange = (nextType: EntryType) => {
    setType(nextType);
    const matches = categories.filter((c) => c.type === nextType);
    if (!matches.some((c) => c.id === categoryId)) {
      setCategoryId(matches[0]?.id ?? '');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const amountCents = parseCurrencyToCents(amountRaw);
    if (!title.trim()) {
      setError('Enter a name for the recurring item.');
      return;
    }
    if (amountCents === null || amountCents < 1) {
      setError('Enter an amount greater than zero.');
      return;
    }
    const cat = matchingCats.find((c) => c.id === categoryId);
    const categoryName =
      cat?.name ?? (editing && editing.categoryId === categoryId ? editing.categoryName : '');
    if (!categoryId || !categoryName) {
      setError('Create a matching category first in the Categories tab.');
      return;
    }

    setSaving(true);
    try {
      const payload: RecurringInput = {
        type,
        amountCents,
        categoryId,
        categoryName,
        title: title.trim(),
        paymentMethod,
        frequency,
        dayOfMonth,
        active,
      };
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save schedule.');
    } finally {
      setSaving(false);
    }
  };

  const handleLog = async (item: RecurringRecord) => {
    setLoggingId(item.id);
    try {
      await onLogNow(item, getTodayISO());
    } finally {
      setLoggingId(null);
    }
  };

  const monthlyRunRate = items
    .filter((i) => i.active)
    .reduce(
      (acc, i) => {
        const mult = i.frequency === 'weekly' ? 4 : i.frequency === 'biweekly' ? 2 : 1;
        if (i.type === 'income') acc.income += i.amountCents * mult;
        else acc.expense += i.amountCents * mult;
        return acc;
      },
      { income: 0, expense: 0 },
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EFE3D4] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5">
            <p className="text-xs font-medium text-[#065F46]">Monthly Recurring Income</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#047857]">
              {formatMoney(monthlyRunRate.income, currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5">
            <p className="text-xs font-medium text-[#9F1239]">Monthly Recurring Bills</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[#BE123C]">
              {formatMoney(monthlyRunRate.expense, currency)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={categories.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-4 py-2.5 text-xs font-semibold text-white transition-transform hover:brightness-105 disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Schedule</span>
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xs">
        {items.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#241920]">No recurring schedules yet</p>
            <p className="mt-1 text-xs text-[#5C4D56]">
              {categories.length === 0
                ? 'Add at least one category in Categories before setting up recurring bills.'
                : 'Save standing bills like shop rent, oven gas, staff salaries, or weekly cafe accounts for one-click posting.'}
            </p>
            {categories.length > 0 && (
              <button
                type="button"
                onClick={openNew}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:brightness-105 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add First Schedule</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#F3EAE0]">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-[#FFFBF5]/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-sm">
                    <span className={`font-semibold ${item.active ? 'text-[#241920]' : 'text-[#7C6C75]'}`}>
                      {item.title}
                    </span>
                    {!item.active && (
                      <span className="text-xs text-[#7C6C75]">· Paused</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#5C4D56]">
                    <span>{item.categoryName}</span>
                    <span className="mx-1.5 text-[#DECBB6]" aria-hidden="true">·</span>
                    <span className="capitalize">{item.frequency}</span>
                    {item.frequency === 'monthly' && ` (day ${item.dayOfMonth})`}
                    <span className="mx-1.5 text-[#DECBB6]" aria-hidden="true">·</span>
                    <span>{getPaymentMethodLabel(item.paymentMethod)}</span>
                    {item.lastLoggedDate && (
                      <>
                        <span className="mx-1.5 text-[#DECBB6]" aria-hidden="true">·</span>
                        <span className="font-mono">Last logged {formatDateShort(item.lastLoggedDate)}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                      item.type === 'income' ? 'text-[#047857]' : 'text-[#BE123C]'
                    }`}
                  >
                    {item.type === 'income' ? '+' : '−'}
                    {formatMoney(item.amountCents, currency)}
                  </span>

                  <button
                    type="button"
                    onClick={() => void handleLog(item)}
                    disabled={loggingId === item.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#92400E] transition-colors hover:bg-[#FEF3C7] disabled:opacity-60 whitespace-nowrap"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{loggingId === item.id ? 'Logging...' : 'Log to Ledger'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${item.title}`}
                      onClick={() => openEdit(item)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C4D56] hover:bg-[#FAF3EA] hover:text-[#241920]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1.5 pl-1">
                        <button
                          type="button"
                          onClick={() => {
                            void onDelete(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="text-xs font-semibold text-[#BE123C] hover:underline"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs text-[#5C4D56]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7C6C75] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rec-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFE3D4] bg-[#FFFBF5] px-6 py-4">
              <h2 id="rec-modal-title" className="text-base font-semibold text-[#241920]">
                {editing ? 'Edit Recurring Schedule' : 'Add Recurring Schedule'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C4D56] hover:bg-[#FAF3EA]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-6 py-5">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3EAE0] p-1">
                <button
                  type="button"
                  onClick={() => handleTypeChange('expense')}
                  className={`rounded-lg py-2 text-xs font-semibold whitespace-nowrap ${
                    type === 'expense' ? 'bg-[#E11D48] text-white shadow-xs' : 'text-[#5C4D56]'
                  }`}
                >
                  Expense Bill
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('income')}
                  className={`rounded-lg py-2 text-xs font-semibold whitespace-nowrap ${
                    type === 'income' ? 'bg-[#059669] text-white shadow-xs' : 'text-[#5C4D56]'
                  }`}
                >
                  Income Retainer
                </button>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">Title</span>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.titleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Shop rent & oven gas"
                  className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                    Amount ({currency})
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amountRaw}
                    onChange={(e) => setAmountRaw(e.target.value)}
                    className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#241920] focus:border-[#BE123C] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">Category</span>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
                  >
                    {matchingCats.length === 0 && <option value="">None available</option>}
                    {matchingCats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">Frequency</span>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as Frequency)}
                    className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
                  >
                    {FREQUENCIES.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
                    Day of Month (1–28)
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#241920] focus:border-[#BE123C] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">Payment Method</span>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm.value} value={pm.value}>
                      {pm.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 text-sm text-[#241920]">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-[#BE123C]"
                />
                <span>Active schedule</span>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-[#EFE3D4] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#EFE3D4] bg-white px-4 py-2 text-sm font-medium text-[#241920] hover:bg-[#FAF3EA] whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-5 py-2 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

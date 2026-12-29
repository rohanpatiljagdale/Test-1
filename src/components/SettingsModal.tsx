import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  CURRENCIES,
  parseCurrencyToCents,
  SCHEMA_LIMITS,
} from '../lib/validation';
import type { BakeryProfile, CurrencyCode } from '../types/bakery';

const CURRENCY_LABELS: Record<CurrencyCode, string> = {
  INR: 'INR — Indian Rupee (₹)',
  USD: 'USD — US Dollar ($)',
  EUR: 'EUR — Euro (€)',
  GBP: 'GBP — British Pound (£)',
  AUD: 'AUD — Australian Dollar (A$)',
  CAD: 'CAD — Canadian Dollar (C$)',
  JPY: 'JPY — Japanese Yen (¥)',
};

interface SettingsModalProps {
  open: boolean;
  profile: BakeryProfile | null;
  onClose: () => void;
  onSave: (updates: {
    name: string;
    currency: CurrencyCode;
    monthlyGoalCents: number;
  }) => Promise<void>;
}

export function SettingsModal({
  open,
  profile,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [goalRaw, setGoalRaw] = useState('250000.00');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !profile) return;
    setName(profile.name);
    setCurrency(profile.currency);
    setGoalRaw((profile.monthlyGoalCents / 100).toFixed(2));
    setError(null);
  }, [open, profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter your bakery name.');
      return;
    }
    const goalCents = parseCurrencyToCents(goalRaw);
    if (goalCents === null) {
      setError('Enter a valid monthly revenue goal.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: trimmed.slice(0, SCHEMA_LIMITS.bakeryNameMax),
        currency,
        monthlyGoalCents: goalCents,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#EFE3D4] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#EFE3D4] bg-[#FFFBF5] px-6 py-4">
          <h2 id="settings-modal-title" className="text-base font-semibold text-[#241920]">
            Bakery Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C4D56] transition-colors hover:bg-[#FAF3EA] hover:text-[#241920]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-6 py-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
              Bakery Name
            </span>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.bakeryNameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
              Currency
            </span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 text-sm text-[#241920] focus:border-[#BE123C] focus:outline-none"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_LABELS[code]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#5C4D56]">
              Monthly Revenue Goal ({currency === 'INR' ? '₹' : currency})
            </span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={goalRaw}
              onChange={(e) => setGoalRaw(e.target.value)}
              className="w-full rounded-xl border border-[#EFE3D4] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#241920] focus:border-[#BE123C] focus:outline-none"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-[#EFE3D4] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#EFE3D4] bg-white px-4 py-2 text-sm font-medium text-[#241920] hover:bg-[#FAF3EA] whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-5 py-2 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

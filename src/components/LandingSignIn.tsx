import { useState } from 'react';
import { ArrowRight, BookOpen, CalendarClock, IndianRupee, PieChart } from 'lucide-react';
import { useAuth } from './AuthProvider';

const HERO_IMAGE = '/src/assets/images/bakery_ledger_hero_1798525193800.jpg';

export function LandingSignIn() {
  const { signInWithGoogle, signingIn, authError } = useAuth();
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#FFFBF5] text-[#241920]">
      <header className="flex items-center justify-between gap-8 border-b border-[#EFE3D4] bg-white/85 px-6 py-4 backdrop-blur-sm lg:px-10">
        <span className="font-display text-xl font-semibold tracking-tight text-[#881337] whitespace-nowrap shrink-0">
          Crumb Ledger
        </span>
        <nav className="hidden items-center gap-6 text-sm font-medium text-[#5C4D56] md:flex">
          <a href="#ledger" className="transition-colors hover:text-[#BE123C] whitespace-nowrap shrink-0">
            Income &amp; Expenses
          </a>
          <a href="#budgets" className="transition-colors hover:text-[#BE123C] whitespace-nowrap shrink-0">
            Budgets
          </a>
          <a href="#recurring" className="transition-colors hover:text-[#BE123C] whitespace-nowrap shrink-0">
            Recurring Bills
          </a>
        </nav>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={signingIn}
          className="rounded-xl bg-[#BE123C] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#9F1239] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Opening...' : 'Sign In'}
        </button>
      </header>

      <main className="mx-auto grid max-w-[1280px] grid-cols-1 items-stretch gap-10 px-6 py-12 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-16">
        <section className="flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-xs font-semibold text-[#B45309]">
              Bakery bookkeeping in Indian Rupees (₹)
            </p>
            <h1 className="font-display mt-4 text-4xl font-semibold leading-[1.12] tracking-tight text-[#241920] [text-wrap:balance] sm:text-5xl">
              Sweet profits, crystal-clear books.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-[#5C4D56]">
              Track daily counter sales, UPI receipts, wholesale cake drops, flour orders, and monthly rent in one vibrant ledger crafted for your bakery.
            </p>

            <div className="mt-8 flex flex-col items-start gap-3">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="inline-flex min-h-[46px] items-center gap-3 rounded-xl bg-gradient-to-r from-[#BE123C] to-[#D97706] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-transform hover:brightness-105 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE123C] disabled:opacity-60 whitespace-nowrap"
              >
                <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
              {authError && (
                <p role="alert" className="text-sm text-[#BE123C]">
                  {authError}
                </p>
              )}
              <p className="text-xs text-[#7C6C75]">
                Private cloud ledger · Only visible to your signed-in account
              </p>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-4 border-t border-[#EFE3D4] pt-6 sm:grid-cols-3 lg:mt-16">
            <div id="ledger" className="rounded-xl bg-[#ECFDF5] p-3.5 border border-[#A7F3D0]">
              <IndianRupee className="h-4 w-4 text-[#047857]" aria-hidden="true" />
              <h2 className="mt-2 text-sm font-semibold text-[#065F46]">Rupee Ledger</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#047857]">
                Retail sales, wholesale drops, and live net profit in ₹.
              </p>
            </div>
            <div id="budgets" className="rounded-xl bg-[#FFFBEB] p-3.5 border border-[#FDE68A]">
              <PieChart className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              <h2 className="mt-2 text-sm font-semibold text-[#92400E]">Smart Budgets</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#B45309]">
                Visual donut breakdowns and monthly ingredient limits.
              </p>
            </div>
            <div id="recurring" className="rounded-xl bg-[#FFF1F2] p-3.5 border border-[#FECDD3]">
              <CalendarClock className="h-4 w-4 text-[#BE123C]" aria-hidden="true" />
              <h2 className="mt-2 text-sm font-semibold text-[#9F1239]">Recurring Bills</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#BE123C]">
                Log shop rent, gas, and standing orders in one click.
              </p>
            </div>
          </div>
        </section>

        <div className="lg:col-span-7">
          <div className="relative h-full min-h-[340px] w-full overflow-hidden rounded-2xl border border-[#EFE3D4] bg-[#FAF3EA] shadow-sm">
            {!imgFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Freshly baked sourdough loaves and laminated croissants arranged on a limestone bakery counter in morning window light"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[340px] flex-col items-center justify-center bg-gradient-to-br from-[#FFF1F2] via-[#FFFBEB] to-[#ECFDF5] px-8 text-center">
                <BookOpen className="h-10 w-10 text-[#BE123C]" aria-hidden="true" />
                <p className="font-display mt-3 text-xl font-semibold text-[#241920]">
                  Crumb Ledger
                </p>
                <p className="mt-1 text-sm text-[#5C4D56]">
                  Income, ingredient costs, and monthly margin in ₹.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

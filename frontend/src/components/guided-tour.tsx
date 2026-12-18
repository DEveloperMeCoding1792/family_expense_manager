'use client';

import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Compass,
  FileSpreadsheet,
  Home,
  LayoutList,
  PiggyBank,
  PlusCircle,
  Repeat,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './ui/primitives';

export interface TourStep {
  id: string;
  navHref: string;
  title: string;
  whatItDoes: string;
  tip: string;
  icon: ReactNode;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'dashboard',
    navHref: '/dashboard',
    title: '1. Home Dashboard',
    whatItDoes:
      'Shows your family total expenses, income, net savings, monthly budget bar, and charts of who paid vs. who benefited.',
    tip: 'Use the month arrows (< >) at the top right to check any past month.',
    icon: <Home className="h-5 w-5" />,
  },
  {
    id: 'add',
    navHref: '/transactions/new',
    title: '2. Add Expense, Income, or Transfer',
    whatItDoes:
      'Record any payment in 10 seconds. Pick who paid out-of-pocket, whether it was for the Whole Family or One Person, and who can see it.',
    tip: 'On mobile, tap the big blue + button in the center of the bottom bar anytime.',
    icon: <PlusCircle className="h-5 w-5" />,
  },
  {
    id: 'transactions',
    navHref: '/transactions',
    title: '3. Transactions Ledger',
    whatItDoes:
      'Search, filter by person, category, or month, view uploaded receipt photos, edit mistakes, or export CSV.',
    tip: 'Private expenses stay hidden from other regular members automatically.',
    icon: <LayoutList className="h-5 w-5" />,
  },
  {
    id: 'reports',
    navHref: '/reports',
    title: '4. Monthly Reports (PDF & CSV)',
    whatItDoes:
      'Answers two separate questions at month-end: Report A (Who paid how much?) and Report B (How much was spent for each person?).',
    tip: 'Click PDF or CSV to download a clean statement to share or archive.',
    icon: <FileSpreadsheet className="h-5 w-5" />,
  },
  {
    id: 'budgets',
    navHref: '/budgets',
    title: '5. Monthly Budgets',
    whatItDoes:
      'Set an overall monthly spending cap (e.g. ₹1,00,000) plus category limits (e.g. Groceries ₹20,000) and get alerts at 80% and 100%.',
    tip: 'Only family Admins can edit limits, while everyone can track progress.',
    icon: <PiggyBank className="h-5 w-5" />,
  },
  {
    id: 'recurring',
    navHref: '/recurring',
    title: '6. Recurring & Utility Bills',
    whatItDoes:
      'Track Rent, Electricity, Internet, and School Fees. Fixed or variable bills appear as pending reminders so you confirm the exact amount before saving.',
    tip: 'No duplicate entries are created silently without your confirmation.',
    icon: <Repeat className="h-5 w-5" />,
  },
  {
    id: 'families',
    navHref: '/families',
    title: '7. Family Members & Invitations',
    whatItDoes:
      'Create a family group, generate an invite link or code (FEM-XXXX-XXXX) for Mother, Brother, or other members, and manage Admin/Member roles.',
    tip: 'You can belong to multiple family groups and switch between them in the sidebar.',
    icon: <Users className="h-5 w-5" />,
  },
  {
    id: 'notifications',
    navHref: '/notifications',
    title: '8. Daily Reminders & Mobile App (PWA)',
    whatItDoes:
      'Turn on 9:00 PM daily push/email reminders (with "No Expense Today" & "Snooze" buttons) and install the website on Android or iPhone Home Screen from Settings.',
    tip: 'Click "Enable Notifications" only when you want browser alerts.',
    icon: <Bell className="h-5 w-5" />,
  },
];

const TOUR_STORAGE_KEY = 'fem_tour_seen_v1';

export function GuidedTour({
  open,
  onClose,
  onStepNavHighlight,
}: {
  open: boolean;
  onClose: () => void;
  onStepNavHighlight?: (href: string | null) => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);

  const currentStep = TOUR_STEPS[stepIndex];

  useEffect(() => {
    if (open && currentStep) {
      onStepNavHighlight?.(currentStep.navHref);
    } else {
      onStepNavHighlight?.(null);
    }
  }, [open, currentStep, onStepNavHighlight]);

  if (!open || !currentStep) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const finishTour = () => {
    window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
    setStepIndex(0);
    onStepNavHighlight?.(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-4 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive App Tour"
    >
      <div className="w-full max-w-lg rounded-3xl border border-border bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              {currentStep.icon}
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <Compass className="h-3.5 w-3.5" />
                Quick Tour · Step {stepIndex + 1} of {TOUR_STEPS.length}
              </div>
              <h2 className="mt-0.5 text-lg font-bold">{currentStep.title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={finishTour}
            className="rounded-xl p-1.5 text-muted hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800"
            aria-label="Close tour"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress dots */}
        <div className="mt-4 flex gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className={`h-1.5 flex-1 rounded-full transition-all ${
                idx <= stepIndex ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        <div className="mt-5 space-y-3">
          <p className="text-sm leading-relaxed text-foreground">{currentStep.whatItDoes}</p>
          <div className="rounded-2xl border border-primary/20 bg-primary-soft/60 px-4 py-3 text-xs leading-relaxed text-foreground dark:bg-primary/10">
            <strong className="text-primary">Pro Tip:</strong> {currentStep.tip}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Link
            href={currentStep.navHref}
            onClick={finishTour}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Open this page →
          </Link>

          <div className="flex items-center gap-2">
            {!isFirst ? (
              <Button
                type="button"
                variant="outline"
                className="px-3 py-2 text-xs"
                onClick={() => setStepIndex((i) => i - 1)}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                className="px-3 py-2 text-xs"
                onClick={finishTour}
              >
                Skip Tour
              </Button>
            )}

            {isLast ? (
              <Button type="button" className="px-4 py-2 text-xs" onClick={finishTour}>
                Got it, let&apos;s start!
              </Button>
            ) : (
              <Button
                type="button"
                className="px-4 py-2 text-xs"
                onClick={() => setStepIndex((i) => i + 1)}
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function hasSeenTour(): boolean {
  if (typeof window === 'undefined') return true;
  return window.localStorage.getItem(TOUR_STORAGE_KEY) === '1';
}

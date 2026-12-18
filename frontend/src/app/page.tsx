import { ArrowRight, Bell, FileSpreadsheet, ShieldCheck, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import { ApiStatusBadge } from '@/components/api-status-badge';

const highlights = [
  {
    icon: Users,
    title: 'Multi-Member Family Ledger',
    description:
      'Separate who recorded an expense, who paid out-of-pocket, and who benefited across household and personal spending.',
  },
  {
    icon: ShieldCheck,
    title: 'Backend-Enforced Privacy',
    description:
      'Configure FAMILY, PRIVATE, or SELECTED_MEMBERS visibility with strict server-side authorization checks.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Two-Sided Monthly Reports',
    description:
      'Track both person-wise paid totals and person-wise allocated spending in INR (₹), exportable as PDF and CSV.',
  },
  {
    icon: Bell,
    title: 'Push & Email Reminders',
    description:
      'Timezone-aware daily expense reminders via Firebase Cloud Messaging and transactional emails via Resend.',
  },
];

export default function HomePage() {
  return (
    <main className="flex-1">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight">
                Family Expense Manager
              </span>
              <p className="text-xs text-muted">Private Household Financial Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <ApiStatusBadge />
            </div>
            <Link
              href="/login"
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="max-w-3xl space-y-5">
          <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            INR (₹) · Installable PWA · Google Sign-In
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Replace WhatsApp expense messages and month-end spreadsheets.
          </h1>
          <p className="text-base leading-relaxed text-muted sm:text-lg">
            A secure, mobile-first financial platform built for real families to record daily
            expenses and income, manage monthly budgets, and see exactly who paid and who benefited
            without double-counting.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95"
            >
              Continue with Google / Sign In
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Create Account
            </Link>
          </div>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-surface p-5 shadow-xs"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold">{item.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

import {
  ArrowRight,
  Bell,
  CheckCircle2,
  FileSpreadsheet,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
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
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight">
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
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-95"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              INR (₹) · Guided Tour Included · Google Sign-In
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              Replace WhatsApp expense messages and month-end spreadsheets.
            </h1>
            <p className="text-base leading-relaxed text-muted sm:text-lg">
              A secure, mobile-first financial platform built for real families to record daily
              expenses and income, manage monthly budgets, and see exactly who paid and who
              benefited without double-counting.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-95"
              >
                Continue with Google / Sign In
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground hover:bg-surface-subtle"
              >
                Create Account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-border bg-surface p-6 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  How Month-End Clarity Works
                </span>
                <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  Zero Double-Counting
                </span>
              </div>
              <div className="space-y-2.5 rounded-2xl bg-surface-subtle p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted">Brother paid · Household groceries</span>
                  <span className="tabular-nums font-bold">₹2,000.00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Sahil paid · Mother&apos;s medicine</span>
                  <span className="tabular-nums font-bold">₹500.00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Mother paid · Personal shopping</span>
                  <span className="tabular-nums font-bold">₹1,000.00</span>
                </div>
                <div className="border-t border-border pt-2 flex justify-between text-sm font-bold">
                  <span>Total Family Spend</span>
                  <span className="tabular-nums text-primary">₹3,500.00</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-border p-3">
                  <p className="font-bold text-primary">Report A · Paid</p>
                  <p className="mt-1 text-muted">Brother ₹2,000 · Mother ₹1,000 · Sahil ₹500</p>
                </div>
                <div className="rounded-xl border border-border p-3">
                  <p className="font-bold text-success">Report B · Benefited</p>
                  <p className="mt-1 text-muted">Household ₹2,000 · Mother ₹1,500</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted">
                <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                <span>Includes an interactive 60-second Guided Tour inside the app.</span>
              </div>
            </div>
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

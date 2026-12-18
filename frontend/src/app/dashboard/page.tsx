'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  PiggyBank,
  Plus,
  ReceiptText,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardListSkeleton,
  EmptyState,
  InfoTooltip,
  Input,
  Skeleton,
} from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, formatShortDate, getCurrentYearMonth } from '@/lib/format';
import type { DashboardResponse } from '@/types/api';

function CreateOrJoinFamilyBanner() {
  const { refreshProfileAndFamilies, setActiveFamilyId } = useAuth();
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const created = await apiRequest<{ id: string }>('/families', {
        method: 'POST',
        body: JSON.stringify({ name: familyName }),
      });
      await refreshProfileAndFamilies();
      setActiveFamilyId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create family');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
    setError(null);
    try {
      const res = await apiRequest<{ familyGroupId: string }>('/invitations/accept', {
        method: 'POST',
        body: JSON.stringify({ tokenOrCode: inviteCode }),
      });
      await refreshProfileAndFamilies();
      setActiveFamilyId(res.familyGroupId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join family');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner tone="error" message={error} />}
      <div className="rounded-3xl bg-gradient-to-br from-[#0b1739] via-[#132963] to-[#1d4ed8] p-6 text-white shadow-md">
        <h2 className="text-lg font-bold">Welcome! Set up your family ledger in 10 seconds</h2>
        <p className="mt-1 text-sm text-blue-100/85">
          Create a new family group if you are managing your household, or enter an invite code if
          a family member already invited you.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Create a New Family Group</h3>
              <p className="text-xs text-muted">You will start as the Family Admin</p>
            </div>
          </div>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
            <Input
              required
              minLength={2}
              placeholder="e.g. Gupta Family"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
            />
            <Button type="submit" loading={creating} loadingText="Creating...">
              Create Family Group
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Join With an Invite Code</h3>
              <p className="text-xs text-muted">Ask your family admin for the code</p>
            </div>
          </div>
          <form onSubmit={(e) => void handleJoin(e)} className="space-y-3">
            <Input
              required
              placeholder="FEM-XXXX-XXXX"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
            />
            <Button type="submit" variant="outline" loading={joining} loadingText="Joining...">
              Join Family
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, activeFamily } = useAuth();
  const initial = getCurrentYearMonth();
  const [period, setPeriod] = useState(initial);

  const shiftMonth = (delta: number) => {
    setPeriod((prev) => {
      const date = new Date(Date.UTC(prev.year, prev.month - 1 + delta, 1));
      return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
    });
  };

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard', activeFamily?.id, period.year, period.month],
    enabled: Boolean(activeFamily?.id),
    queryFn: () =>
      apiRequest<DashboardResponse>(
        `/families/${activeFamily!.id}/dashboard?year=${period.year}&month=${period.month}`,
      ),
  });

  const periodLabel = new Date(Date.UTC(period.year, period.month - 1, 1)).toLocaleDateString(
    'en-IN',
    { month: 'long', year: 'numeric', timeZone: 'UTC' },
  );

  const firstName = user?.fullName.split(' ')[0] ?? 'there';

  const memberComparisonData = (() => {
    if (!data) return [];
    const map = new Map<string, { name: string; paid: number; spent: number }>();
    for (const p of data.paidByMember) {
      map.set(p.userId, { name: p.name, paid: Number(p.amount), spent: 0 });
    }
    for (const s of data.spentByMember) {
      const existing = map.get(s.userId) ?? { name: s.name, paid: 0, spent: 0 };
      existing.spent = Number(s.amount);
      map.set(s.userId, existing);
    }
    return Array.from(map.values());
  })();

  const totalExpenseNumeric = Number(data?.kpis.totalExpenses ?? 0);

  return (
    <AppShell>
      <div className="space-y-6">
        {!activeFamily ? (
          <CreateOrJoinFamilyBanner />
        ) : isLoading ? (
          <div className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-12">
              <Skeleton className="h-52 rounded-3xl lg:col-span-8" />
              <Skeleton className="h-52 rounded-3xl lg:col-span-4" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
            <CardListSkeleton count={3} />
          </div>
        ) : isError ? (
          <AlertBanner
            tone="error"
            message={error instanceof Error ? error.message : 'Failed to load dashboard'}
          />
        ) : data ? (
          <>
            {/* Top Bento Hero Row */}
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Signature Navy Fintech Hero Card */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1739] via-[#132963] to-[#1d4ed8] p-6 text-white shadow-lg lg:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-200/80">
                      {activeFamily.name}
                    </p>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                      Hello, {firstName}
                    </h1>
                  </div>

                  {/* Period Picker */}
                  <div className="flex items-center rounded-xl border border-white/15 bg-white/10 p-1 backdrop-blur-sm">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      className="cursor-pointer rounded-lg p-1.5 text-white hover:bg-white/15"
                      aria-label="Previous month"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="min-w-[120px] px-2 text-center text-xs font-semibold">
                      {periodLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      className="cursor-pointer rounded-lg p-1.5 text-white hover:bg-white/15"
                      aria-label="Next month"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 3 Headline Cashflow Numbers */}
                <div className="mt-6 grid gap-4 border-t border-white/15 pt-5 sm:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium text-blue-100/80">Total Expenses</p>
                    <p className="tabular-nums mt-1 text-2xl font-bold text-white sm:text-3xl">
                      {formatInr(data.kpis.totalExpenses)}
                    </p>
                    {data.previousMonthComparison.expenseDeltaPercent !== null && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-100/85">
                        {Number(data.previousMonthComparison.expenseDelta) > 0 ? (
                          <TrendingUp className="h-3.5 w-3.5 text-amber-300" />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5 text-emerald-300" />
                        )}
                        {data.previousMonthComparison.expenseDeltaPercent > 0 ? '+' : ''}
                        {data.previousMonthComparison.expenseDeltaPercent}% vs last month
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-medium text-blue-100/80">Total Income</p>
                    <p className="tabular-nums mt-1 text-2xl font-bold text-emerald-300 sm:text-3xl">
                      {formatInr(data.kpis.totalIncome)}
                    </p>
                    <p className="mt-1 text-[11px] text-blue-100/75">
                      Salary & family earnings
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-blue-100/80">Net Cash Flow</p>
                    <p className="tabular-nums mt-1 text-2xl font-bold text-white sm:text-3xl">
                      {formatInr(data.kpis.netCashFlow)}
                    </p>
                    <p className="mt-1 text-[11px] text-blue-100/75">
                      Income minus expenses
                    </p>
                  </div>
                </div>

                {/* Hero Action Buttons */}
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link
                    href="/transactions/new"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0b1739] shadow-sm transition hover:bg-blue-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Record Expense / Income
                  </Link>
                  <Link
                    href="/reports"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    PDF / CSV Report
                  </Link>
                  <Link
                    href="/families"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Invite Family
                  </Link>
                </div>
              </div>

              {/* Monthly Budget Card */}
              <Card className="flex flex-col justify-between lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted">
                      Monthly Budget
                      <InfoTooltip text="Tracks how much of your family's monthly cap has been spent so far." />
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                      <PiggyBank className="h-5 w-5" />
                    </span>
                  </div>

                  {data.budgetProgress.totalLimit ? (
                    <div className="mt-4 space-y-3">
                      <div className="flex items-baseline justify-between">
                        <span className="tabular-nums text-3xl font-bold">
                          {data.budgetProgress.percentageUsed}%
                        </span>
                        <span className="text-xs font-medium text-muted">of monthly limit</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all ${
                            data.budgetProgress.percentageUsed >= 100
                              ? 'bg-danger'
                              : data.budgetProgress.percentageUsed >= 80
                                ? 'bg-amber-500'
                                : 'bg-primary'
                          }`}
                          style={{
                            width: `${Math.min(100, data.budgetProgress.percentageUsed)}%`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-muted">
                        <span className="tabular-nums">
                          Spent: <strong className="text-foreground">{formatInr(data.budgetProgress.totalSpent)}</strong>
                        </span>
                        <span className="tabular-nums">
                          Limit: <strong className="text-foreground">{formatInr(data.budgetProgress.totalLimit)}</strong>
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 space-y-2">
                      <p className="text-base font-bold">No monthly budget set</p>
                      <p className="text-xs leading-relaxed text-muted">
                        Set an overall cap (e.g. ₹1,00,000) to get automatic 80% and 100% alerts.
                      </p>
                    </div>
                  )}
                </div>

                <Link
                  href="/budgets"
                  className="mt-5 inline-flex items-center justify-center rounded-xl border border-border bg-surface-subtle px-4 py-2 text-xs font-semibold text-foreground hover:border-primary/40"
                >
                  {data.budgetProgress.totalLimit ? 'Adjust Monthly Budget →' : 'Set Monthly Budget →'}
                </Link>
              </Card>
            </div>

            {/* 4 Clean Supporting Stat Pills */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted">Daily Average</p>
                  <p className="tabular-nums mt-1 text-xl font-bold">
                    {formatInr(data.kpis.dailyAverageExpense)}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Wallet className="h-5 w-5" />
                </span>
              </Card>

              <Card className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted">Confirmed Entries</p>
                  <p className="tabular-nums mt-1 text-xl font-bold">
                    {data.kpis.totalTransactions}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <ReceiptText className="h-5 w-5" />
                </span>
              </Card>

              <Card className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted">Household Expenses</p>
                  <p className="tabular-nums mt-1 text-xl font-bold">
                    {formatInr(data.kpis.householdExpenses)}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
                  <ArrowDownLeft className="h-5 w-5" />
                </span>
              </Card>

              <Card className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted">Personal Expenses</p>
                  <p className="tabular-nums mt-1 text-xl font-bold">
                    {formatInr(data.kpis.personalExpenses)}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/12 text-red-600 dark:text-red-300">
                  <ArrowUpRight className="h-5 w-5" />
                </span>
              </Card>
            </div>

            {data.kpis.totalTransactions === 0 ? (
              <EmptyState
                icon={<Wallet className="h-6 w-6" />}
                title={`No transactions in ${periodLabel}`}
                description="Tap 'Record Expense / Income' above to add your first entry in under 10 seconds."
                action={
                  <Link
                    href="/transactions/new"
                    className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
                  >
                    Record First Transaction
                  </Link>
                }
              />
            ) : (
              <>
                <div className="grid gap-5 lg:grid-cols-2">
                  <Card className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-base font-bold">Who Paid vs. Who Benefited</h2>
                        <InfoTooltip text="Blue bar = Paid out of pocket. Green bar = Allocated to that member. Unsplit household expenses appear in the Shared Pool badge." />
                      </div>
                      <Badge tone="primary" className="tabular-nums">
                        Shared Pool: {formatInr(data.householdUnallocatedPool)}
                      </Badge>
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={memberComparisonData} barGap={8}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.18} vertical={false} />
                          <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip
                            formatter={(val) => formatInr(Number(val ?? 0))}
                            contentStyle={{
                              borderRadius: '12px',
                              border: '1px solid var(--border)',
                              backgroundColor: 'var(--surface)',
                              color: 'var(--foreground)',
                            }}
                          />
                          <Bar
                            dataKey="paid"
                            name="Paid (₹)"
                            fill="#2563eb"
                            maxBarSize={42}
                            radius={[8, 8, 0, 0]}
                          />
                          <Bar
                            dataKey="spent"
                            name="Benefited (₹)"
                            fill="#10b981"
                            maxBarSize={42}
                            radius={[8, 8, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  <Card className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-base font-bold">Where Money Went</h2>
                        <InfoTooltip text="Category breakdown of all confirmed expenses this month." />
                      </div>
                      <span className="text-xs font-medium text-muted">
                        {data.categoryBreakdown.length} categor{data.categoryBreakdown.length === 1 ? 'y' : 'ies'}
                      </span>
                    </div>
                    <div className="grid items-center gap-4 sm:grid-cols-2">
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={data.categoryBreakdown.map((c) => ({
                                ...c,
                                numericAmount: Number(c.amount),
                              }))}
                              dataKey="numericAmount"
                              nameKey="name"
                              innerRadius={52}
                              outerRadius={82}
                              stroke="none"
                              paddingAngle={data.categoryBreakdown.length > 1 ? 3 : 0}
                            >
                              {data.categoryBreakdown.map((entry, idx) => (
                                <Cell key={entry.name + idx} fill={entry.color || '#2563eb'} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(val) => formatInr(Number(val ?? 0))}
                              contentStyle={{
                                borderRadius: '12px',
                                border: '1px solid var(--border)',
                                backgroundColor: 'var(--surface)',
                                color: 'var(--foreground)',
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
                        {data.categoryBreakdown.map((cat) => {
                          const share =
                            totalExpenseNumeric > 0
                              ? Math.round((Number(cat.amount) / totalExpenseNumeric) * 100)
                              : 0;
                          return (
                            <div
                              key={cat.name}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 truncate">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: cat.color }}
                                />
                                <span className="truncate font-medium">{cat.name}</span>
                              </div>
                              <div className="shrink-0 text-right">
                                <span className="tabular-nums font-bold">
                                  {formatInr(cat.amount)}
                                </span>
                                <span className="ml-1.5 text-[10px] text-muted">({share}%)</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Recent Activity */}
                <Card className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold">Recent Activity</h2>
                    <Link
                      href="/transactions"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      View all transactions →
                    </Link>
                  </div>
                  <div className="divide-y divide-border">
                    {data.recentTransactions.map((tx) => (
                      <Link
                        key={tx.id}
                        href={`/transactions/${tx.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 -mx-2 transition hover:bg-surface-subtle"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: `${tx.category?.color ?? '#64748b'}1A`,
                            }}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: tx.category?.color ?? '#64748b' }}
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{tx.description}</p>
                            <p className="text-xs text-muted">
                              {formatShortDate(tx.expenseDate)} ·{' '}
                              {tx.category?.name ?? tx.transactionType}
                              {tx.paidByName ? ` · Paid by ${tx.paidByName}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={`tabular-nums text-sm font-bold ${
                              tx.transactionType === 'INCOME'
                                ? 'text-success'
                                : tx.transactionType === 'EXPENSE'
                                  ? 'text-danger'
                                  : 'text-foreground'
                            }`}
                          >
                            {tx.transactionType === 'INCOME' ? '+' : ''}
                            {formatInr(tx.amount)}
                          </p>
                          {tx.expenseScope && <Badge tone="neutral">{tx.expenseScope}</Badge>}
                        </div>
                      </Link>
                    ))}
                  </div>
                </Card>
              </>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

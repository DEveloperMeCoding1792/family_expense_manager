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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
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
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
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
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner tone="error" message={error} />}
      <Card className="border-primary/20 bg-primary-soft/50 dark:bg-primary/10">
        <h2 className="text-base font-bold">Welcome! Let&apos;s set up your family space in 10 seconds</h2>
        <p className="mt-1 text-sm text-muted">
          Create a new family group if you are setting this up for your home, or enter an invite
          code if someone already invited you.
        </p>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Create a New Family Group</h3>
              <p className="text-xs text-muted">You will be the Family Admin</p>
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
            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              Create Family Group
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2.5">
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
            <Button type="submit" variant="outline" disabled={busy} className="w-full sm:w-auto">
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

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Greeting & Month Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Hello, {firstName}
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              {activeFamily
                ? `${activeFamily.name} · Financial overview for ${periodLabel}`
                : 'Get started by creating or joining your family group'}
            </p>
          </div>

          {activeFamily && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-xl border border-border bg-surface p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="cursor-pointer rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[125px] px-2 text-center text-sm font-semibold">
                  {periodLabel}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="cursor-pointer rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <Link
                href="/transactions/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-95"
              >
                <Plus className="h-4 w-4" />
                Add Entry
              </Link>
            </div>
          )}
        </div>

        {/* Quick Actions Strip */}
        {activeFamily && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Link
              href="/transactions/new"
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 text-xs font-semibold shadow-2xs hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-danger/10 text-danger">
                <ArrowUpRight className="h-4 w-4" />
              </span>
              <span>Record Expense</span>
            </Link>
            <Link
              href="/transactions/new"
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 text-xs font-semibold shadow-2xs hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-success/10 text-success">
                <ArrowDownLeft className="h-4 w-4" />
              </span>
              <span>Record Income</span>
            </Link>
            <Link
              href="/reports"
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 text-xs font-semibold shadow-2xs hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <span>PDF / CSV Report</span>
            </Link>
            <Link
              href="/families"
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-3 text-xs font-semibold shadow-2xs hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <UserPlus className="h-4 w-4" />
              </span>
              <span>Invite Family</span>
            </Link>
          </div>
        )}

        {!activeFamily ? (
          <CreateOrJoinFamilyBanner />
        ) : isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : isError ? (
          <AlertBanner
            tone="error"
            message={error instanceof Error ? error.message : 'Failed to load dashboard'}
          />
        ) : data ? (
          <>
            {/* KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-xs font-semibold text-muted">
                    Total Expenses
                    <InfoTooltip text="All confirmed household and personal expenses this month. Account transfers are excluded." />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-danger/10 text-danger">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
                <p className="tabular-nums mt-2 text-2xl font-bold text-danger">
                  {formatInr(data.kpis.totalExpenses)}
                </p>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                  {data.previousMonthComparison.expenseDeltaPercent !== null ? (
                    <>
                      {Number(data.previousMonthComparison.expenseDelta) > 0 ? (
                        <TrendingUp className="h-3.5 w-3.5 text-danger" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5 text-success" />
                      )}
                      <span>
                        {data.previousMonthComparison.expenseDeltaPercent > 0 ? '+' : ''}
                        {data.previousMonthComparison.expenseDeltaPercent}% vs last month
                      </span>
                    </>
                  ) : (
                    <span>Daily avg: {formatInr(data.kpis.dailyAverageExpense)}</span>
                  )}
                </div>
              </Card>

              <Card>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-xs font-semibold text-muted">
                    Total Income
                    <InfoTooltip text="Salary, business, rental, interest, and other income recorded this month." />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-success/10 text-success">
                    <ArrowDownLeft className="h-4 w-4" />
                  </span>
                </div>
                <p className="tabular-nums mt-2 text-2xl font-bold text-success">
                  {formatInr(data.kpis.totalIncome)}
                </p>
                <p className="tabular-nums mt-2 text-xs text-muted">
                  Net cash flow:{' '}
                  <strong className="text-foreground">{formatInr(data.kpis.netCashFlow)}</strong>
                </p>
              </Card>

              <Card>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-xs font-semibold text-muted">
                    Daily Average
                    <InfoTooltip text="Total expenses divided by the days elapsed in this month." />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Wallet className="h-4 w-4" />
                  </span>
                </div>
                <p className="tabular-nums mt-2 text-2xl font-bold">
                  {formatInr(data.kpis.dailyAverageExpense)}
                </p>
                <p className="mt-2 text-xs text-muted">
                  {data.kpis.totalTransactions} entries across {data.period.daysElapsed} days
                </p>
              </Card>

              <Card>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-xs font-semibold text-muted">
                    Monthly Budget
                    <InfoTooltip text="Tracks how much of your family's monthly limit has been spent so far." />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <PiggyBank className="h-4 w-4" />
                  </span>
                </div>
                {data.budgetProgress.totalLimit ? (
                  <>
                    <p className="tabular-nums mt-2 text-2xl font-bold">
                      {data.budgetProgress.percentageUsed}% used
                    </p>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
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
                    <p className="tabular-nums mt-1.5 text-xs text-muted">
                      Left: {formatInr(data.budgetProgress.remaining)} of{' '}
                      {formatInr(data.budgetProgress.totalLimit)}
                    </p>
                  </>
                ) : (
                  <div className="mt-3 space-y-2">
                    <p className="text-sm font-medium text-muted">No limit set yet</p>
                    <Link
                      href="/budgets"
                      className="inline-block text-xs font-semibold text-primary hover:underline"
                    >
                      Set monthly budget →
                    </Link>
                  </div>
                )}
              </Card>
            </div>

            {data.kpis.totalTransactions === 0 ? (
              <EmptyState
                icon={<Wallet className="h-6 w-6" />}
                title={`No transactions in ${periodLabel}`}
                description="Tap 'Add Entry' to record your first daily expense or income—takes less than 10 seconds."
                action={
                  <Link
                    href="/transactions/new"
                    className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm"
                  >
                    Record First Transaction
                  </Link>
                }
              />
            ) : (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-base font-bold">Who Paid vs. Who Benefited</h2>
                        <InfoTooltip text="Blue bar = Paid out of pocket. Green bar = Expenses allocated to that person. Unsplit household expenses appear in the Shared Pool badge." />
                      </div>
                      <Badge tone="primary" className="tabular-nums">
                        Shared Pool: {formatInr(data.householdUnallocatedPool)}
                      </Badge>
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={memberComparisonData}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" fontSize={12} />
                          <YAxis fontSize={12} />
                          <Tooltip />
                          <Bar
                            dataKey="paid"
                            name="Paid (₹)"
                            fill="#1e3a8a"
                            radius={[6, 6, 0, 0]}
                          />
                          <Bar
                            dataKey="spent"
                            name="Benefited (₹)"
                            fill="#16a34a"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  <Card className="space-y-4">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-base font-bold">Where Money Went (Categories)</h2>
                      <InfoTooltip text="Total expenses grouped by category for the selected month." />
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
                              innerRadius={45}
                              outerRadius={80}
                            >
                              {data.categoryBreakdown.map((entry, idx) => (
                                <Cell key={entry.name + idx} fill={entry.color || '#1e3a8a'} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                        {data.categoryBreakdown.map((cat) => (
                          <div
                            key={cat.name}
                            className="flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: cat.color }}
                              />
                              <span className="truncate font-medium">{cat.name}</span>
                            </div>
                            <span className="tabular-nums font-semibold">
                              {formatInr(cat.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Recent Transactions */}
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
                        className="flex items-center justify-between gap-3 py-3 transition hover:bg-surface-subtle/60 rounded-xl px-2 -mx-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: tx.category?.color ?? '#64748b' }}
                          />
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

'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  TrendingDown,
  TrendingUp,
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
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <h2 className="text-base font-bold">Create a New Family Group</h2>
          </div>
          <p className="text-sm text-muted">
            Start a new household ledger and invite your family members.
          </p>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
            <Input
              required
              minLength={2}
              placeholder="e.g. Gupta Family"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
            />
            <Button type="submit" disabled={busy}>
              Create Family
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            <h2 className="text-base font-bold">Join Using an Invite Code</h2>
          </div>
          <p className="text-sm text-muted">
            Already invited by a family admin? Enter your invite code or open your invite link.
          </p>
          <form onSubmit={(e) => void handleJoin(e)} className="space-y-3">
            <Input
              required
              placeholder="FEM-XXXX-XXXX"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={busy}>
              Join Family
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { activeFamily } = useAuth();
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-sm text-muted">
              {activeFamily ? `${activeFamily.name} · ${periodLabel}` : 'Get started'}
            </p>
          </div>

          {activeFamily && (
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-xl border border-border bg-surface p-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-3 text-sm font-semibold">{periodLabel}</span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <Link
                href="/transactions/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-xs"
              >
                <Plus className="h-4 w-4" />
                Add
              </Link>
            </div>
          )}
        </div>

        {!activeFamily ? (
          <CreateOrJoinFamilyBanner />
        ) : isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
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
              <Card>
                <p className="text-xs font-medium text-muted">Total Expenses</p>
                <p className="mt-1 text-2xl font-bold text-danger">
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
                        {data.previousMonthComparison.expenseDeltaPercent}% vs prev month
                      </span>
                    </>
                  ) : (
                    <span>Daily avg: {formatInr(data.kpis.dailyAverageExpense)}</span>
                  )}
                </div>
              </Card>

              <Card>
                <p className="text-xs font-medium text-muted">Total Income</p>
                <p className="mt-1 text-2xl font-bold text-success">
                  {formatInr(data.kpis.totalIncome)}
                </p>
                <p className="mt-2 text-xs text-muted">
                  Net cash flow: {formatInr(data.kpis.netCashFlow)}
                </p>
              </Card>

              <Card>
                <p className="text-xs font-medium text-muted">Daily Avg & Transactions</p>
                <p className="mt-1 text-2xl font-bold">
                  {formatInr(data.kpis.dailyAverageExpense)}
                </p>
                <p className="mt-2 text-xs text-muted">
                  {data.kpis.totalTransactions} confirmed entries ({data.period.daysElapsed} days)
                </p>
              </Card>

              <Card>
                <p className="text-xs font-medium text-muted">Monthly Budget</p>
                {data.budgetProgress.totalLimit ? (
                  <>
                    <p className="mt-1 text-2xl font-bold">
                      {data.budgetProgress.percentageUsed}% used
                    </p>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{
                          width: `${Math.min(100, data.budgetProgress.percentageUsed)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                      Remaining: {formatInr(data.budgetProgress.remaining)} of{' '}
                      {formatInr(data.budgetProgress.totalLimit)}
                    </p>
                  </>
                ) : (
                  <div className="mt-2 space-y-2">
                    <p className="text-sm font-medium text-muted">No budget set</p>
                    <Link href="/budgets" className="text-xs font-semibold text-primary">
                      Configure budget →
                    </Link>
                  </div>
                )}
              </Card>
            </div>

            {data.kpis.totalTransactions === 0 ? (
              <EmptyState
                icon={<Wallet className="h-6 w-6" />}
                title={`No transactions in ${periodLabel}`}
                description="Start recording daily expenses or income to see member-wise paid vs spent charts."
                action={
                  <Link
                    href="/transactions/new"
                    className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
                  >
                    Record First Transaction
                  </Link>
                }
              />
            ) : (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold">Member Paid vs Allocated Spent</h2>
                      <Badge tone="primary">
                        Household Pool: {formatInr(data.householdUnallocatedPool)}
                      </Badge>
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={memberComparisonData}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" fontSize={12} />
                          <YAxis fontSize={12} />
                          <Tooltip />
                          <Bar dataKey="paid" name="Paid (₹)" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
                          <Bar
                            dataKey="spent"
                            name="Allocated Spent (₹)"
                            fill="#16a34a"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  <Card className="space-y-4">
                    <h2 className="text-base font-bold">Category-wise Spending</h2>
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
                            <span className="font-semibold">{formatInr(cat.amount)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Recent Transactions */}
                <Card className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold">Recent Transactions</h2>
                    <Link href="/transactions" className="text-xs font-semibold text-primary">
                      View all →
                    </Link>
                  </div>
                  <div className="divide-y divide-border">
                    {data.recentTransactions.map((tx) => (
                      <Link
                        key={tx.id}
                        href={`/transactions/${tx.id}`}
                        className="flex items-center justify-between gap-3 py-3 hover:opacity-85"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{tx.description}</p>
                          <p className="text-xs text-muted">
                            {formatShortDate(tx.expenseDate)} ·{' '}
                            {tx.category?.name ?? tx.transactionType}
                            {tx.paidByName ? ` · Paid by ${tx.paidByName}` : ''}
                          </p>
                        </div>
                        <div className="text-right">
                          <p
                            className={`text-sm font-bold ${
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
                          {tx.expenseScope && (
                            <Badge tone="neutral">{tx.expenseScope}</Badge>
                          )}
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

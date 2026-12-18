'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/app-shell';
import { Card, CardListSkeleton, EmptyState, Select } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, getCurrentYearMonth } from '@/lib/format';

interface AnalyticsResponse {
  year: number;
  yearlySummary: {
    totalIncome: string;
    totalExpenses: string;
    netCashFlow: string;
    householdExpenses: string;
    personalExpenses: string;
  };
  monthlyTrend: Array<{
    month: number;
    label: string;
    totalExpenses: string;
    totalIncome: string;
    householdExpenses: string;
    personalExpenses: string;
  }>;
  comparison: {
    periodA: { year: number; month: number; summary: { totalExpenses: string; totalIncome: string } };
    periodB: { year: number; month: number; summary: { totalExpenses: string; totalIncome: string } };
    expenseDelta: string;
  } | null;
}

export default function AnalyticsPage() {
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const current = getCurrentYearMonth();

  const [year, setYear] = useState(current.year);
  const [baseMonth, setBaseMonth] = useState(current.month);
  const [compareYear, setCompareYear] = useState(
    current.month === 1 ? current.year - 1 : current.year,
  );
  const [compareMonth, setCompareMonth] = useState(current.month === 1 ? 12 : current.month - 1);

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', familyId, year, baseMonth, compareYear, compareMonth],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<AnalyticsResponse>(
        `/families/${familyId}/analytics?year=${year}&baseMonth=${baseMonth}&compareYear=${compareYear}&compareMonth=${compareMonth}`,
      ),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Spending Analytics</h1>
            <p className="text-sm text-muted">
              Monthly & yearly trends, income vs expenditure, and period comparisons
            </p>
          </div>
          {familyId && (
            <Select
              className="w-28"
              value={String(year)}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </Select>
          )}
        </div>

        {!familyId ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No active family selected"
            description="Create or join a family group from the dashboard first."
            action={
              <Link
                href="/dashboard"
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Go to Dashboard
              </Link>
            }
          />
        ) : isLoading ? (
          <CardListSkeleton count={3} />
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <p className="text-xs text-muted">{year} Total Expenses</p>
                <p className="tabular-nums mt-1 text-2xl font-bold text-danger">
                  {formatInr(data.yearlySummary.totalExpenses)}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-muted">{year} Total Income</p>
                <p className="tabular-nums mt-1 text-2xl font-bold text-success">
                  {formatInr(data.yearlySummary.totalIncome)}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-muted">{year} Net Cash Flow</p>
                <p className="tabular-nums mt-1 text-2xl font-bold">
                  {formatInr(data.yearlySummary.netCashFlow)}
                </p>
              </Card>
            </div>

            <Card className="space-y-4">
              <h2 className="text-base font-bold">Income vs Expenses ({year})</h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.monthlyTrend.map((m) => ({
                      name: m.label.slice(0, 3),
                      expenses: Number(m.totalExpenses),
                      income: Number(m.totalIncome),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(val) => formatInr(Number(val ?? 0))} />
                    <Legend />
                    <Bar dataKey="income" name="Income (₹)" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="expenses"
                      name="Expenses (₹)"
                      fill="#dc2626"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="space-y-4">
              <h2 className="text-base font-bold">Compare Two Months</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Select
                  value={String(baseMonth)}
                  onChange={(e) => setBaseMonth(Number(e.target.value))}
                >
                  {Array.from({ length: 12 }, (_, idx) => (
                    <option key={idx + 1} value={String(idx + 1)}>
                      Period A: {new Date(2026, idx, 1).toLocaleString('en-IN', { month: 'short' })}{' '}
                      {year}
                    </option>
                  ))}
                </Select>
                <Select
                  value={String(compareMonth)}
                  onChange={(e) => setCompareMonth(Number(e.target.value))}
                >
                  {Array.from({ length: 12 }, (_, idx) => (
                    <option key={idx + 1} value={String(idx + 1)}>
                      Period B: {new Date(2026, idx, 1).toLocaleString('en-IN', { month: 'short' })}
                    </option>
                  ))}
                </Select>
                <Select
                  value={String(compareYear)}
                  onChange={(e) => setCompareYear(Number(e.target.value))}
                >
                  {[2024, 2025, 2026, 2027].map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </Select>
              </div>

              {data.comparison && (
                <div className="grid gap-4 sm:grid-cols-3 pt-2 text-sm">
                  <div className="rounded-xl border border-border p-3">
                    <p className="text-xs text-muted">
                      Period A ({data.comparison.periodA.year}-{data.comparison.periodA.month})
                    </p>
                    <p className="tabular-nums mt-1 text-lg font-bold">
                      {formatInr(data.comparison.periodA.summary.totalExpenses)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <p className="text-xs text-muted">
                      Period B ({data.comparison.periodB.year}-{data.comparison.periodB.month})
                    </p>
                    <p className="tabular-nums mt-1 text-lg font-bold">
                      {formatInr(data.comparison.periodB.summary.totalExpenses)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <p className="text-xs text-muted">Difference (A − B)</p>
                    <p className="tabular-nums mt-1 text-lg font-bold text-primary">
                      {formatInr(data.comparison.expenseDelta)}
                    </p>
                  </div>
                </div>
              )}
            </Card>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

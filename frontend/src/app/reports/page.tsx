'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Badge, Button, Card, Select, Skeleton } from '@/components/ui/primitives';
import { apiRequest, downloadProtectedFile } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, getCurrentYearMonth } from '@/lib/format';

interface MonthlyReportResponse {
  periodLabel: string;
  summary: {
    totalIncome: string;
    totalExpenses: string;
    netCashFlow: string;
    householdExpenses: string;
    personalExpenses: string;
    householdUnallocatedPool: string;
    paidByMember: Array<{ userId: string; name: string; amount: string }>;
    spentByMember: Array<{ userId: string; name: string; amount: string }>;
    categoryBreakdown: Array<{ name: string; amount: string; count: number; color: string }>;
    paymentMethodBreakdown: Array<{ name: string; amount: string; count: number }>;
  };
  storedReport: {
    id: string;
    needsRegeneration: boolean;
    generatedAt: string;
  } | null;
}

export default function ReportsPage() {
  const queryClient = useQueryClient();
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const initial = getCurrentYearMonth();
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['monthly-report', familyId, year, month],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<MonthlyReportResponse>(
        `/families/${familyId}/reports/monthly?year=${year}&month=${month}`,
      ),
  });

  const handleDownloadPdf = async () => {
    if (!familyId) return;
    setStatus(null);
    try {
      await downloadProtectedFile(
        `/families/${familyId}/reports/monthly/pdf?year=${year}&month=${month}`,
        `family-expense-report-${year}-${String(month).padStart(2, '0')}.pdf`,
      );
      await queryClient.invalidateQueries({ queryKey: ['monthly-report', familyId, year, month] });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'PDF download failed' });
    }
  };

  const handleDownloadCsv = async () => {
    if (!familyId) return;
    setStatus(null);
    try {
      await downloadProtectedFile(
        `/families/${familyId}/reports/monthly/csv?year=${year}&month=${month}`,
        `family-expenses-${year}-${String(month).padStart(2, '0')}.csv`,
      );
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'CSV download failed' });
    }
  };

  const handleRegenerate = async () => {
    if (!familyId) return;
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/reports/monthly/generate?year=${year}&month=${month}`, {
        method: 'POST',
      });
      await queryClient.invalidateQueries({ queryKey: ['monthly-report', familyId, year, month] });
      setStatus({ tone: 'success', msg: 'Monthly report snapshot regenerated!' });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Regeneration failed' });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Monthly Reports & Exports</h1>
            <p className="text-sm text-muted">
              Person-wise Paid, Person-wise Spent (Allocated), and PDF/CSV downloads
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-36"
              value={String(month)}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, idx) => (
                <option key={idx + 1} value={String(idx + 1)}>
                  {new Date(2026, idx, 1).toLocaleString('en-IN', { month: 'long' })}
                </option>
              ))}
            </Select>
            <Select
              className="w-24"
              value={String(year)}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </Select>
            <Button onClick={() => void handleDownloadPdf()} disabled={!familyId}>
              <Download className="h-4 w-4" />
              PDF
            </Button>
            <Button variant="outline" onClick={() => void handleDownloadCsv()} disabled={!familyId}>
              <Download className="h-4 w-4" />
              CSV
            </Button>
          </div>
        </div>

        {status && <AlertBanner tone={status.tone} message={status.msg} />}

        {data?.storedReport?.needsRegeneration && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <span>Transactions changed since the last snapshot. Regenerate to update PDF snapshot.</span>
            <Button variant="outline" onClick={() => void handleRegenerate()}>
              <RefreshCw className="h-4 w-4" />
              Regenerate Snapshot
            </Button>
          </div>
        )}

        {isLoading ? (
          <Skeleton className="h-64" />
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <p className="text-xs text-muted">Total Expenses</p>
                <p className="mt-1 text-2xl font-bold text-danger">
                  {formatInr(data.summary.totalExpenses)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Household: {formatInr(data.summary.householdExpenses)} · Personal:{' '}
                  {formatInr(data.summary.personalExpenses)}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Total Income</p>
                <p className="mt-1 text-2xl font-bold text-success">
                  {formatInr(data.summary.totalIncome)}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Net Cash Flow</p>
                <p className="mt-1 text-2xl font-bold">{formatInr(data.summary.netCashFlow)}</p>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-bold">Report A: Who Paid How Much?</h2>
                <div className="divide-y divide-border">
                  {data.summary.paidByMember.map((m) => (
                    <div key={m.userId} className="flex justify-between py-2.5 text-sm">
                      <span className="font-medium">{m.name}</span>
                      <span className="font-bold">{formatInr(m.amount)}</span>
                    </div>
                  ))}
                  {data.summary.paidByMember.length === 0 && (
                    <p className="py-3 text-sm text-muted">No payments recorded.</p>
                  )}
                </div>
              </Card>

              <Card className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">Report B: Spent For Each Person</h2>
                  <Badge tone="primary">Zero Double-Counting</Badge>
                </div>
                <div className="divide-y divide-border">
                  {data.summary.spentByMember.map((m) => (
                    <div key={m.userId} className="flex justify-between py-2.5 text-sm">
                      <span className="font-medium">{m.name}</span>
                      <span className="font-bold">{formatInr(m.amount)}</span>
                    </div>
                  ))}
                  {Number(data.summary.householdUnallocatedPool) > 0 && (
                    <div className="flex justify-between py-2.5 text-sm">
                      <span className="font-medium text-primary">Shared Household Pool</span>
                      <span className="font-bold">
                        {formatInr(data.summary.householdUnallocatedPool)}
                      </span>
                    </div>
                  )}
                </div>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-bold">Category Breakdown</h2>
                <div className="divide-y divide-border">
                  {data.summary.categoryBreakdown.map((c) => (
                    <div key={c.name} className="flex justify-between py-2 text-sm">
                      <span>
                        {c.name} <span className="text-xs text-muted">({c.count})</span>
                      </span>
                      <span className="font-semibold">{formatInr(c.amount)}</span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-bold">Payment Method Summary</h2>
                <div className="divide-y divide-border">
                  {data.summary.paymentMethodBreakdown.map((pm) => (
                    <div key={pm.name} className="flex justify-between py-2 text-sm">
                      <span>
                        {pm.name} <span className="text-xs text-muted">({pm.count})</span>
                      </span>
                      <span className="font-semibold">{formatInr(pm.amount)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardListSkeleton,
  EmptyState,
  InfoTooltip,
  Select,
} from '@/components/ui/primitives';
import { apiRequest, downloadProtectedFile } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, formatShortDate, getCurrentYearMonth } from '@/lib/format';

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

interface ReportHistoryItem {
  id: string;
  year: number;
  month: number;
  totalExpenses: string;
  totalIncome: string;
  needsRegeneration: boolean;
  generatedAt: string;
}

export default function ReportsPage() {
  const queryClient = useQueryClient();
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const initial = getCurrentYearMonth();
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['monthly-report', familyId, year, month],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<MonthlyReportResponse>(
        `/families/${familyId}/reports/monthly?year=${year}&month=${month}`,
      ),
  });

  const { data: history = [] } = useQuery({
    queryKey: ['report-history', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<ReportHistoryItem[]>(`/families/${familyId}/reports/history`),
  });

  const handleDownloadPdf = async () => {
    if (!familyId) return;
    setDownloadingPdf(true);
    setStatus(null);
    try {
      await downloadProtectedFile(
        `/families/${familyId}/reports/monthly/pdf?year=${year}&month=${month}`,
        `family-expense-report-${year}-${String(month).padStart(2, '0')}.pdf`,
      );
      await queryClient.invalidateQueries({ queryKey: ['monthly-report', familyId, year, month] });
      await queryClient.invalidateQueries({ queryKey: ['report-history', familyId] });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'PDF download failed' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadCsv = async () => {
    if (!familyId) return;
    setDownloadingCsv(true);
    setStatus(null);
    try {
      await downloadProtectedFile(
        `/families/${familyId}/reports/monthly/csv?year=${year}&month=${month}`,
        `family-expenses-${year}-${String(month).padStart(2, '0')}.csv`,
      );
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'CSV download failed' });
    } finally {
      setDownloadingCsv(false);
    }
  };

  const handleRegenerate = async () => {
    if (!familyId) return;
    setRegenerating(true);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/reports/monthly/generate?year=${year}&month=${month}`, {
        method: 'POST',
      });
      await queryClient.invalidateQueries({ queryKey: ['monthly-report', familyId, year, month] });
      await queryClient.invalidateQueries({ queryKey: ['report-history', familyId] });
      setStatus({ tone: 'success', msg: 'Monthly report snapshot regenerated!' });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Regeneration failed' });
    } finally {
      setRegenerating(false);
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
          {familyId && (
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
              <Button
                loading={downloadingPdf}
                loadingText="Building PDF..."
                onClick={() => void handleDownloadPdf()}
              >
                <Download className="h-4 w-4" />
                PDF
              </Button>
              <Button
                variant="outline"
                loading={downloadingCsv}
                loadingText="Exporting..."
                onClick={() => void handleDownloadCsv()}
              >
                <Download className="h-4 w-4" />
                CSV
              </Button>
            </div>
          )}
        </div>

        {status && <AlertBanner tone={status.tone} message={status.msg} />}

        {!familyId ? (
          <EmptyState
            icon={<FileSpreadsheet className="h-6 w-6" />}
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
        ) : (
          <>
            {data?.storedReport?.needsRegeneration && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
                <span>
                  Transactions changed since the last snapshot. Regenerate to update the saved PDF snapshot.
                </span>
                <Button
                  variant="outline"
                  loading={regenerating}
                  loadingText="Regenerating..."
                  onClick={() => void handleRegenerate()}
                >
                  <RefreshCw className="h-4 w-4" />
                  Regenerate Snapshot
                </Button>
              </div>
            )}

            {isLoading ? (
              <CardListSkeleton count={4} />
            ) : data ? (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card>
                    <p className="text-xs text-muted">Total Expenses</p>
                    <p className="tabular-nums mt-1 text-2xl font-bold text-danger">
                      {formatInr(data.summary.totalExpenses)}
                    </p>
                    <p className="tabular-nums mt-1 text-xs text-muted">
                      Household: {formatInr(data.summary.householdExpenses)} · Personal:{' '}
                      {formatInr(data.summary.personalExpenses)}
                    </p>
                  </Card>
                  <Card>
                    <p className="text-xs text-muted">Total Income</p>
                    <p className="tabular-nums mt-1 text-2xl font-bold text-success">
                      {formatInr(data.summary.totalIncome)}
                    </p>
                  </Card>
                  <Card>
                    <p className="text-xs text-muted">Net Cash Flow</p>
                    <p className="tabular-nums mt-1 text-2xl font-bold">
                      {formatInr(data.summary.netCashFlow)}
                    </p>
                  </Card>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="space-y-3">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-base font-bold">Report A: Who Paid How Much?</h2>
                      <InfoTooltip text="Sum of expenses paid out of pocket by each family member." />
                    </div>
                    <div className="divide-y divide-border">
                      {data.summary.paidByMember.map((m) => (
                        <div key={m.userId} className="flex justify-between py-2.5 text-sm">
                          <span className="font-medium">{m.name}</span>
                          <span className="tabular-nums font-bold">{formatInr(m.amount)}</span>
                        </div>
                      ))}
                      {data.summary.paidByMember.length === 0 && (
                        <p className="py-3 text-sm text-muted">No payments recorded.</p>
                      )}
                    </div>
                  </Card>

                  <Card className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-base font-bold">Report B: Spent For Each Person</h2>
                        <InfoTooltip text="Sum of personal and split household allocations per beneficiary plus shared pool—equals Total Expenses with zero double-counting." />
                      </div>
                      <Badge tone="primary">Zero Double-Counting</Badge>
                    </div>
                    <div className="divide-y divide-border">
                      {data.summary.spentByMember.map((m) => (
                        <div key={m.userId} className="flex justify-between py-2.5 text-sm">
                          <span className="font-medium">{m.name}</span>
                          <span className="tabular-nums font-bold">{formatInr(m.amount)}</span>
                        </div>
                      ))}
                      {Number(data.summary.householdUnallocatedPool) > 0 && (
                        <div className="flex justify-between py-2.5 text-sm">
                          <span className="font-medium text-primary">Shared Household Pool</span>
                          <span className="tabular-nums font-bold">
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
                          <span className="tabular-nums font-semibold">{formatInr(c.amount)}</span>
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
                          <span className="tabular-nums font-semibold">{formatInr(pm.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </>
            ) : null}

            {history.length > 0 && (
              <Card className="space-y-3">
                <h2 className="text-base font-bold">Generated Report Snapshots</h2>
                <div className="divide-y divide-border text-sm">
                  {history.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <span className="font-semibold">
                          {new Date(Date.UTC(item.year, item.month - 1, 1)).toLocaleDateString(
                            'en-IN',
                            { month: 'long', year: 'numeric', timeZone: 'UTC' },
                          )}
                        </span>
                        <span className="ml-2 text-xs text-muted">
                          Generated {formatShortDate(item.generatedAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold">
                          {formatInr(item.totalExpenses)}
                        </span>
                        {item.needsRegeneration && <Badge tone="warning">Needs Update</Badge>}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

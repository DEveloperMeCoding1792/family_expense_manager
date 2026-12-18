'use client';

import { useQuery } from '@tanstack/react-query';
import { Download, Plus, Search, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardListSkeleton,
  EmptyState,
  InlineLoadingBar,
  Input,
  Select,
} from '@/components/ui/primitives';
import { apiRequest, downloadProtectedFile } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, formatShortDate, getCurrentYearMonth } from '@/lib/format';
import type { CategoryItem, FamilyMember, TransactionItem } from '@/types/api';

interface TransactionsListResponse {
  items: TransactionItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export default function TransactionsPage() {
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const initialPeriod = getCurrentYearMonth();

  const [year, setYear] = useState<string>(String(initialPeriod.year));
  const [month, setMonth] = useState<string>(String(initialPeriod.month));
  const [transactionType, setTransactionType] = useState('');
  const [expenseScope, setExpenseScope] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<CategoryItem[]>(`/families/${familyId}/categories`),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['members', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<FamilyMember[]>(`/families/${familyId}/members`),
  });

  const queryParams = new URLSearchParams();
  if (year) queryParams.set('year', year);
  if (month) queryParams.set('month', month);
  if (transactionType) queryParams.set('transactionType', transactionType);
  if (expenseScope) queryParams.set('expenseScope', expenseScope);
  if (categoryId) queryParams.set('categoryId', categoryId);
  if (memberId) queryParams.set('memberId', memberId);
  if (debouncedSearch.trim()) queryParams.set('search', debouncedSearch.trim());
  queryParams.set('page', String(page));
  queryParams.set('limit', '20');

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['transactions', familyId, queryParams.toString()],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<TransactionsListResponse>(
        `/families/${familyId}/transactions?${queryParams.toString()}`,
      ),
  });

  const handleExportCsv = async () => {
    if (!familyId) return;
    setExportingCsv(true);
    setExportError(null);
    const y = Number(year || initialPeriod.year);
    const m = Number(month || initialPeriod.month);
    try {
      await downloadProtectedFile(
        `/families/${familyId}/reports/monthly/csv?year=${y}&month=${m}`,
        `family-expenses-${y}-${String(m).padStart(2, '0')}.csv`,
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'CSV export failed');
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Transactions</h1>
            <p className="text-sm text-muted">
              Search, filter, and review all permitted family entries
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => void handleExportCsv()}
              disabled={!familyId}
              loading={exportingCsv}
              loadingText="Exporting..."
            >
              <Download className="h-4 w-4" />
              CSV
            </Button>
            <Link
              href="/transactions/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Entry
            </Link>
          </div>
        </div>

        {exportError && <AlertBanner tone="error" message={exportError} />}

        <Card className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
            <Input
              className="pl-9"
              placeholder="Search description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <Select
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Months</option>
            {Array.from({ length: 12 }, (_, idx) => (
              <option key={idx + 1} value={String(idx + 1)}>
                {new Date(2026, idx, 1).toLocaleString('en-IN', { month: 'long' })}
              </option>
            ))}
          </Select>

          <Select
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
          >
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </Select>

          <Select
            value={transactionType}
            onChange={(e) => {
              setTransactionType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Types</option>
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
            <option value="TRANSFER">Transfer</option>
          </Select>

          <Select
            value={memberId}
            onChange={(e) => {
              setMemberId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Members</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user.fullName}
              </option>
            ))}
          </Select>

          <Select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            value={expenseScope}
            onChange={(e) => {
              setExpenseScope(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Scopes</option>
            <option value="HOUSEHOLD">Household</option>
            <option value="PERSONAL">Personal</option>
          </Select>
        </Card>

        <InlineLoadingBar active={isFetching && !isLoading} />

        {!familyId ? (
          <EmptyState
            icon={<Wallet className="h-6 w-6" />}
            title="No active family selected"
            description="Create or join a family group from the Home Dashboard first."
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
          <CardListSkeleton count={5} />
        ) : isError ? (
          <AlertBanner
            tone="error"
            message={error instanceof Error ? error.message : 'Failed to load transactions'}
          />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-6 w-6" />}
            title="No matching transactions"
            description="Adjust your filters or record a new expense or income."
            action={
              <Link
                href="/transactions/new"
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Add Transaction
              </Link>
            }
          />
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {data.items.map((tx) => (
                <Link key={tx.id} href={`/transactions/${tx.id}`} className="block">
                  <Card className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{tx.description}</p>
                        <p className="text-xs text-muted">
                          {formatShortDate(tx.expenseDate)} ·{' '}
                          {tx.category?.name ?? tx.transactionType}
                        </p>
                      </div>
                      <p
                        className={`tabular-nums text-sm font-bold ${
                          tx.transactionType === 'INCOME' ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {formatInr(tx.amount)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tx.paidByName && <Badge>Paid: {tx.paidByName}</Badge>}
                      {tx.expenseScope && <Badge tone="primary">{tx.expenseScope}</Badge>}
                      {tx.visibility !== 'FAMILY' && (
                        <Badge tone="warning">{tx.visibility}</Badge>
                      )}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>

            {/* Desktop Data Table */}
            <Card className="hidden overflow-x-auto p-0 md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-subtle text-xs uppercase text-muted">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Paid / Received By</th>
                    <th className="px-4 py-3">Scope & Visibility</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.items.map((tx) => (
                    <tr key={tx.id} className="hover:bg-surface-subtle/70">
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted">
                        {formatShortDate(tx.expenseDate)}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/transactions/${tx.id}`} className="hover:text-primary">
                          {tx.description}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {tx.category?.name ?? tx.transactionType}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {tx.paidByName || tx.receivedByName || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {tx.expenseScope && <Badge tone="primary">{tx.expenseScope}</Badge>}
                          {tx.visibility !== 'FAMILY' && (
                            <Badge tone="warning">{tx.visibility}</Badge>
                          )}
                        </div>
                      </td>
                      <td
                        className={`tabular-nums px-4 py-3 text-right font-bold whitespace-nowrap ${
                          tx.transactionType === 'INCOME'
                            ? 'text-success'
                            : tx.transactionType === 'EXPENSE'
                              ? 'text-danger'
                              : ''
                        }`}
                      >
                        {tx.transactionType === 'INCOME' ? '+' : ''}
                        {formatInr(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            {/* Pagination */}
            <div className="flex items-center justify-between text-xs text-muted">
              <span>
                Page {data.meta.page} of {data.meta.totalPages} ({data.meta.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={page >= data.meta.totalPages || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

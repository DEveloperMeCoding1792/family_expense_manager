'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Button, Card, Input } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, getCurrentYearMonth } from '@/lib/format';
import type { CategoryItem } from '@/types/api';

interface BudgetResponse {
  year: number;
  month: number;
  totalLimit: string | null;
  totalSpent: string;
  remaining: string | null;
  percentageUsed: number;
  alertThresholds: number[];
  categoryBudgets: Array<{
    id: string;
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    limitAmount: string;
    spentAmount: string;
    remainingAmount: string;
    percentageUsed: number;
  }>;
}

export default function BudgetsPage() {
  const queryClient = useQueryClient();
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const isAdmin = activeFamily?.myRole === 'ADMIN';
  const [period] = useState(getCurrentYearMonth);

  const [totalLimitDraft, setTotalLimitDraft] = useState<string | null>(null);
  const [categoryLimitDrafts, setCategoryLimitDrafts] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const { data: budget } = useQuery({
    queryKey: ['budget', familyId, period.year, period.month],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<BudgetResponse>(
        `/families/${familyId}/budgets?year=${period.year}&month=${period.month}`,
      ),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', familyId, 'EXPENSE'],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<CategoryItem[]>(`/families/${familyId}/categories?type=EXPENSE`),
  });

  const totalLimit = totalLimitDraft ?? budget?.totalLimit ?? '';
  const categoryLimits: Record<string, string> = {};
  for (const cb of budget?.categoryBudgets ?? []) {
    categoryLimits[cb.categoryId] = cb.limitAmount;
  }
  for (const [catId, val] of Object.entries(categoryLimitDrafts)) {
    categoryLimits[catId] = val;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setStatus(null);
    try {
      const categoryBudgets = Object.entries(categoryLimits)
        .filter(([, amount]) => Number(amount) > 0)
        .map(([categoryId, limitAmount]) => ({ categoryId, limitAmount }));

      await apiRequest(`/families/${familyId}/budgets/${period.year}/${period.month}`, {
        method: 'PUT',
        body: JSON.stringify({
          totalLimit: totalLimit || '0.00',
          alertThresholds: [80, 100],
          categoryBudgets,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['budget', familyId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', familyId] });
      setStatus({ tone: 'success', msg: 'Monthly budget saved!' });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Save failed' });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Monthly Budgets</h1>
          <p className="text-sm text-muted">
            Track overall and category spending limits with automatic 80% and 100% alerts
          </p>
        </div>

        {status && <AlertBanner tone={status.tone} message={status.msg} />}

        {budget && (
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted">Overall Monthly Usage</p>
                <p className="text-xl font-bold">
                  {formatInr(budget.totalSpent)} /{' '}
                  {budget.totalLimit ? formatInr(budget.totalLimit) : 'Not set'}
                </p>
              </div>
              <span className="text-sm font-bold text-primary">{budget.percentageUsed}% used</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  budget.percentageUsed >= 100
                    ? 'bg-danger'
                    : budget.percentageUsed >= 80
                      ? 'bg-amber-500'
                      : 'bg-primary'
                }`}
                style={{ width: `${Math.min(100, budget.percentageUsed)}%` }}
              />
            </div>

            {budget.categoryBudgets.length > 0 && (
              <div className="grid gap-3 pt-3 sm:grid-cols-2">
                {budget.categoryBudgets.map((cb) => (
                  <div key={cb.id} className="rounded-xl border border-border p-3 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{cb.categoryName}</span>
                      <span>
                        {formatInr(cb.spentAmount)} / {formatInr(cb.limitAmount)}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, cb.percentageUsed)}%`,
                          backgroundColor: cb.categoryColor,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {isAdmin && familyId && (
          <Card className="space-y-4">
            <h2 className="text-base font-bold">Configure Budget Limits (Admin)</h2>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="max-w-xs">
                <label className="mb-1.5 block text-xs font-semibold">
                  Overall Monthly Limit (₹ INR)
                </label>
                <Input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="100000.00"
                  value={totalLimit}
                  onChange={(e) => setTotalLimitDraft(e.target.value)}
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-muted">
                  Optional Category Caps (leave blank for uncapped categories)
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {categories.map((cat) => (
                    <div key={cat.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">{cat.name}</span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="w-28"
                        placeholder="0.00"
                        value={categoryLimits[cat.id] ?? ''}
                        onChange={(e) =>
                          setCategoryLimitDrafts((prev) => ({
                            ...prev,
                            [cat.id]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <Button type="submit">Save Monthly Budget</Button>
            </form>
          </Card>
        )}
      </div>
    </AppShell>
  );
}

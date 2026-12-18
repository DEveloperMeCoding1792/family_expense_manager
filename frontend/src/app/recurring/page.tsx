'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Pause, Play, RefreshCw, Repeat, Trash2 } from 'lucide-react';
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
  Input,
  Select,
} from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, formatShortDate, getTodayIstDate } from '@/lib/format';
import type { CategoryItem, FamilyMember, RecurrenceFrequency } from '@/types/api';

interface RecurringDef {
  id: string;
  description: string;
  amount: string | null;
  isVariable: boolean;
  frequency: RecurrenceFrequency;
  nextDueDate: string;
  isActive: boolean;
  category?: { name: string } | null;
  paidBy?: { fullName: string } | null;
}

interface PendingOccurrence {
  id: string;
  description: string;
  amount: string;
  expenseDate: string;
  notes: string | null;
}

export default function RecurringPage() {
  const queryClient = useQueryClient();
  const { activeFamily, user } = useAuth();
  const familyId = activeFamily?.id ?? '';

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [isVariable, setIsVariable] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [paidByUserId, setPaidByUserId] = useState('');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('MONTHLY');
  const [startDate, setStartDate] = useState(getTodayIstDate());
  const [confirmAmounts, setConfirmAmounts] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [checkingDue, setCheckingDue] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const { data: items = [], isLoading: itemsLoading } = useQuery({
    queryKey: ['recurring', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<RecurringDef[]>(`/families/${familyId}/recurring-transactions`),
  });

  const { data: pending = [], isLoading: pendingLoading } = useQuery({
    queryKey: ['recurring-pending', familyId],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<PendingOccurrence[]>(`/families/${familyId}/recurring-transactions/pending`),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', familyId, 'EXPENSE'],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<CategoryItem[]>(`/families/${familyId}/categories?type=EXPENSE`),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['members', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<FamilyMember[]>(`/families/${familyId}/members`),
  });

  const effectiveCategoryId = categoryId || categories[0]?.id || '';
  const effectivePaidBy = paidByUserId || user?.id || members[0]?.userId || '';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setCreating(true);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/recurring-transactions`, {
        method: 'POST',
        body: JSON.stringify({
          description,
          amount: isVariable ? (amount ? Number(amount).toFixed(2) : null) : Number(amount).toFixed(2),
          isVariable,
          categoryId: effectiveCategoryId,
          paidByUserId: effectivePaidBy,
          frequency,
          startDate,
        }),
      });
      setDescription('');
      setAmount('');
      await queryClient.invalidateQueries({ queryKey: ['recurring', familyId] });
      setStatus({ tone: 'success', msg: 'Recurring expense schedule added.' });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Failed to create recurring schedule',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleGenerateDue = async () => {
    setCheckingDue(true);
    setStatus(null);
    try {
      const res = await apiRequest<{ createdCount: number }>(
        `/families/${familyId}/recurring-transactions/generate-due`,
        { method: 'POST' },
      );
      await queryClient.invalidateQueries({ queryKey: ['recurring', familyId] });
      await queryClient.invalidateQueries({ queryKey: ['recurring-pending', familyId] });
      setStatus({
        tone: 'success',
        msg:
          res.createdCount > 0
            ? `Generated ${res.createdCount} due bill(s) awaiting confirmation.`
            : 'No new recurring bills are due today.',
      });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Failed to check due bills',
      });
    } finally {
      setCheckingDue(false);
    }
  };

  const handleConfirm = async (txId: string, fallbackAmount: string) => {
    setBusyId(txId);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/recurring-transactions/occurrences/${txId}/confirm`, {
        method: 'POST',
        body: JSON.stringify({
          actualAmount: Number(confirmAmounts[txId] || fallbackAmount).toFixed(2),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['recurring-pending', familyId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', familyId] });
      setStatus({ tone: 'success', msg: 'Occurrence confirmed and added to ledger!' });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Confirmation failed',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (item: RecurringDef) => {
    setBusyId(item.id);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/recurring-transactions/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await queryClient.invalidateQueries({ queryKey: ['recurring', familyId] });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Update failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/recurring-transactions/${id}`, {
        method: 'DELETE',
      });
      await queryClient.invalidateQueries({ queryKey: ['recurring', familyId] });
      setStatus({ tone: 'success', msg: 'Recurring schedule deleted.' });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Delete failed' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Recurring Expenses</h1>
            <p className="text-sm text-muted">
              Schedule rent, electricity, internet, or variable bills with explicit confirmation
            </p>
          </div>
          {familyId && (
            <Button
              variant="outline"
              loading={checkingDue}
              loadingText="Checking..."
              onClick={() => void handleGenerateDue()}
            >
              <RefreshCw className="h-4 w-4" />
              Check Due Bills
            </Button>
          )}
        </div>

        {status && <AlertBanner tone={status.tone} message={status.msg} />}

        {!familyId ? (
          <EmptyState
            icon={<Repeat className="h-6 w-6" />}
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
            {pendingLoading ? (
              <CardListSkeleton count={1} />
            ) : pending.length > 0 ? (
              <Card className="space-y-3 border-amber-500/40">
                <h2 className="text-base font-bold">Pending Confirmation ({pending.length})</h2>
                <div className="divide-y divide-border">
                  {pending.map((occ) => (
                    <div
                      key={occ.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold">{occ.description}</p>
                        <p className="text-xs text-muted">
                          Due: {formatShortDate(occ.expenseDate)} · {occ.notes}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          step="0.01"
                          className="w-32 tabular-nums"
                          placeholder={occ.amount}
                          value={confirmAmounts[occ.id] ?? occ.amount}
                          onChange={(e) =>
                            setConfirmAmounts((prev) => ({ ...prev, [occ.id]: e.target.value }))
                          }
                        />
                        <Button
                          loading={busyId === occ.id}
                          loadingText="Confirming..."
                          onClick={() => void handleConfirm(occ.id, occ.amount)}
                        >
                          <Check className="h-4 w-4" />
                          Confirm
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            <Card className="space-y-4">
              <h2 className="text-base font-bold">Create Recurring Schedule</h2>
              <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 sm:grid-cols-3">
                <Input
                  required
                  placeholder="e.g. Monthly House Rent"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <Input
                  type="number"
                  step="0.01"
                  required={!isVariable}
                  placeholder={isVariable ? 'Estimated ₹ (optional)' : 'Amount ₹'}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <Select
                  value={effectiveCategoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select value={effectivePaidBy} onChange={(e) => setPaidByUserId(e.target.value)}>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      Paid by {m.user.fullName}
                    </option>
                  ))}
                </Select>
                <Select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="DAILY">Daily</option>
                  <option value="YEARLY">Yearly</option>
                </Select>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={isVariable}
                    onChange={(e) => setIsVariable(e.target.checked)}
                  />
                  Variable bill amount (ask before confirming)
                </label>
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" loading={creating} loadingText="Saving...">
                    Add Recurring Bill
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="space-y-3">
              <h2 className="text-base font-bold">Configured Schedules</h2>
              {itemsLoading ? (
                <CardListSkeleton count={3} />
              ) : items.length === 0 ? (
                <p className="py-4 text-sm text-muted">No recurring bills configured yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {items.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <p className={`font-semibold ${!item.isActive ? 'text-muted line-through' : ''}`}>
                          {item.description}
                        </p>
                        <p className="text-xs text-muted">
                          {item.frequency} · Next due: {formatShortDate(item.nextDueDate)} ·{' '}
                          {item.category?.name ?? 'Category'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={item.isVariable ? 'warning' : 'primary'}>
                          {item.isVariable
                            ? 'Variable'
                            : item.amount
                              ? formatInr(item.amount)
                              : 'Fixed'}
                        </Badge>
                        <Button
                          variant="ghost"
                          className="p-1.5"
                          loading={busyId === item.id}
                          onClick={() => void handleToggleActive(item)}
                          title={item.isActive ? 'Pause' : 'Resume'}
                        >
                          {item.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          className="p-1.5 text-danger"
                          loading={busyId === item.id}
                          onClick={() => void handleDelete(item.id)}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}

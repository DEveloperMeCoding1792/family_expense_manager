'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AlertBanner, Button, Card, InfoTooltip, Input, Select } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, getTodayIstDate } from '@/lib/format';
import type {
  AccountItem,
  CategoryItem,
  ExpenseScope,
  FamilyMember,
  PaymentMethodItem,
  TransactionItem,
  TransactionType,
  TransactionVisibility,
} from '@/types/api';

interface DuplicateCheckResponse {
  hasPotentialDuplicate: boolean;
  matches: Array<{
    id: string;
    description: string;
    amount: string;
    expenseDate: string;
    paidByName: string | null;
  }>;
}

function getYesterdayIstDate(): string {
  const today = new Date(`${getTodayIstDate()}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 1);
  return today.toISOString().slice(0, 10);
}

export function TransactionForm({ existing }: { existing?: TransactionItem }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';

  const [transactionType, setTransactionType] = useState<TransactionType>(
    existing?.transactionType ?? 'EXPENSE',
  );
  const [amount, setAmount] = useState(existing?.amount ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? '');
  const [expenseDate, setExpenseDate] = useState(existing?.expenseDate ?? getTodayIstDate());
  const [paidByUserId, setPaidByUserId] = useState(existing?.paidByUserId ?? '');
  const [receivedByUserId, setReceivedByUserId] = useState(existing?.receivedByUserId ?? '');
  const [expenseScope, setExpenseScope] = useState<ExpenseScope>(
    existing?.expenseScope ?? 'HOUSEHOLD',
  );
  const [householdSplitMode, setHouseholdSplitMode] = useState<'POOL' | 'EQUAL' | 'CUSTOM'>(
    existing?.allocations?.some((a) => a.allocationType === 'HOUSEHOLD_EQUAL')
      ? 'EQUAL'
      : existing?.allocations?.some((a) => a.allocationType === 'HOUSEHOLD_CUSTOM')
        ? 'CUSTOM'
        : 'POOL',
  );
  const [personalBeneficiaryUserId, setPersonalBeneficiaryUserId] = useState(
    existing?.allocations?.[0]?.beneficiaryUserId ?? '',
  );
  const [customAllocations, setCustomAllocations] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const a of existing?.allocations ?? []) {
      if (a.beneficiaryUserId) {
        initial[a.beneficiaryUserId] = a.allocatedAmount;
      }
    }
    return initial;
  });

  const [visibility, setVisibility] = useState<TransactionVisibility>(
    existing?.visibility ?? 'FAMILY',
  );
  const [visibleToUserIds, setVisibleToUserIds] = useState<string[]>(
    existing?.visibleToUserIds ?? [],
  );
  const [paymentMethodId, setPaymentMethodId] = useState(existing?.paymentMethodId ?? '');
  const [accountId, setAccountId] = useState(existing?.accountId ?? '');
  const [destinationAccountId, setDestinationAccountId] = useState(
    existing?.destinationAccountId ?? '',
  );
  const [incomeSource, setIncomeSource] = useState(existing?.incomeSource ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [receiptStorageKey, setReceiptStorageKey] = useState(existing?.receiptStorageKey ?? '');

  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { data: members = [], isLoading: membersLoading } = useQuery({
    queryKey: ['members', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<FamilyMember[]>(`/families/${familyId}/members`),
  });

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<CategoryItem[]>(`/families/${familyId}/categories`),
  });

  const { data: paymentMethods = [] } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => apiRequest<PaymentMethodItem[]>('/payment-methods'),
  });

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<AccountItem[]>(`/families/${familyId}/accounts`),
  });

  const filteredCategories = categories.filter((c) =>
    transactionType === 'INCOME' ? c.type === 'INCOME' : c.type === 'EXPENSE',
  );
  const effectiveCategoryId =
    transactionType === 'TRANSFER' ? '' : categoryId || filteredCategories[0]?.id || '';

  const fallbackMemberId =
    members.find((m) => m.userId === user?.id)?.userId ?? members[0]?.userId ?? '';
  const effectivePaidByUserId = paidByUserId || fallbackMemberId;
  const effectiveReceivedByUserId = receivedByUserId || fallbackMemberId;
  const effectivePersonalBeneficiaryUserId =
    personalBeneficiaryUserId || effectivePaidByUserId || fallbackMemberId;

  const customSplitTotalPaise = members.reduce((sum, m) => {
    const val = Number.parseFloat(customAllocations[m.userId] || '0');
    return sum + (Number.isNaN(val) ? 0 : Math.round(val * 100));
  }, 0);
  const targetAmountPaise = Math.round((Number.parseFloat(amount || '0') || 0) * 100);

  const handleReceiptUpload = async (file: File) => {
    if (!familyId) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest<{ storageKey: string }>(
        `/families/${familyId}/uploads/receipt`,
        {
          method: 'POST',
          body: formData,
        },
      );
      setReceiptStorageKey(res.storageKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Receipt upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCheckDuplicate = async () => {
    if (!familyId || !amount || !description.trim()) return;
    try {
      const res = await apiRequest<DuplicateCheckResponse>(
        `/families/${familyId}/transactions/check-duplicate`,
        {
          method: 'POST',
          body: JSON.stringify({
            transactionType,
            amount,
            expenseDate,
            description: description.trim(),
            paidByUserId: effectivePaidByUserId || null,
          }),
        },
      );
      setDuplicateWarning(res.hasPotentialDuplicate ? res : null);
    } catch {
      // ignore non-blocking duplicate precheck errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setError(null);

    if (
      transactionType === 'EXPENSE' &&
      expenseScope === 'HOUSEHOLD' &&
      householdSplitMode === 'CUSTOM' &&
      customSplitTotalPaise !== targetAmountPaise
    ) {
      setError(
        `Custom split total (${formatInr(customSplitTotalPaise / 100)}) must equal ${formatInr(targetAmountPaise / 100)}.`,
      );
      return;
    }

    setSubmitting(true);

    try {
      const allocations =
        transactionType === 'EXPENSE' &&
        expenseScope === 'HOUSEHOLD' &&
        householdSplitMode === 'CUSTOM'
          ? members
              .map((m) => ({
                beneficiaryUserId: m.userId,
                allocatedAmount: Number(customAllocations[m.userId] || '0').toFixed(2),
                allocationType: 'HOUSEHOLD_CUSTOM' as const,
              }))
              .filter((a) => Number(a.allocatedAmount) > 0)
          : undefined;

      const payload = {
        transactionType,
        amount: Number(amount).toFixed(2),
        description: description.trim(),
        categoryId: transactionType === 'TRANSFER' ? null : effectiveCategoryId || null,
        paidByUserId:
          transactionType === 'INCOME' ? null : effectivePaidByUserId || null,
        receivedByUserId:
          transactionType === 'INCOME' ? effectiveReceivedByUserId || null : null,
        expenseScope: transactionType === 'EXPENSE' ? expenseScope : undefined,
        householdSplitMode:
          transactionType === 'EXPENSE' && expenseScope === 'HOUSEHOLD'
            ? householdSplitMode
            : undefined,
        personalBeneficiaryUserId:
          transactionType === 'EXPENSE' && expenseScope === 'PERSONAL'
            ? effectivePersonalBeneficiaryUserId
            : undefined,
        allocations,
        visibility,
        visibleToUserIds: visibility === 'SELECTED_MEMBERS' ? visibleToUserIds : undefined,
        expenseDate,
        paymentMethodId: paymentMethodId || null,
        accountId: accountId || null,
        destinationAccountId:
          transactionType === 'TRANSFER' ? destinationAccountId || null : null,
        incomeSource: transactionType === 'INCOME' ? incomeSource || null : null,
        receiptStorageKey: receiptStorageKey || null,
        notes: notes || null,
      };

      if (existing) {
        await apiRequest(`/families/${familyId}/transactions/${existing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`/families/${familyId}/transactions`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['transactions'] });
      router.push('/transactions');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction');
    } finally {
      setSubmitting(false);
    }
  };

  if (!activeFamily) {
    return (
      <AlertBanner tone="warning" message="Create or join a family group before recording entries." />
    );
  }

  const typeTabs: Array<{
    type: TransactionType;
    label: string;
    hint: string;
    icon: typeof ArrowUpRight;
  }> = [
    { type: 'EXPENSE', label: 'Expense', hint: 'Money spent', icon: ArrowUpRight },
    { type: 'INCOME', label: 'Income', hint: 'Money received', icon: ArrowDownLeft },
    { type: 'TRANSFER', label: 'Transfer', hint: 'Move between accounts', icon: ArrowLeftRight },
  ];

  return (
    <Card className="mx-auto max-w-2xl space-y-6 p-5 sm:p-7">
      <div className="grid grid-cols-3 gap-2">
        {typeTabs.map((tab) => {
          const Icon = tab.icon;
          const active = transactionType === tab.type;
          return (
            <button
              key={tab.type}
              type="button"
              disabled={Boolean(existing)}
              onClick={() => {
                setTransactionType(tab.type);
                setCategoryId('');
              }}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border p-3 text-center transition ${
                active
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-border bg-surface-subtle text-muted hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="text-xs font-bold">{tab.label}</span>
              <span className={`text-[10px] ${active ? 'opacity-85' : 'text-muted'}`}>
                {tab.hint}
              </span>
            </button>
          );
        })}
      </div>

      {error && <AlertBanner tone="error" message={error} />}

      {duplicateWarning && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Looks similar to an entry already recorded (you can still save if intentional):
          </div>
          <ul className="mt-1.5 list-disc pl-5">
            {duplicateWarning.matches.map((m) => (
              <li key={m.id}>
                {m.expenseDate} — {m.description} (₹{m.amount})
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <div className="space-y-4 rounded-2xl border border-border bg-surface-subtle/50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            1. Amount & Details
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Amount (₹ INR)</label>
              <Input
                required
                type="number"
                step="0.01"
                min="0.01"
                className="tabular-nums text-lg font-bold"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onBlur={() => void handleCheckDuplicate()}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold">Date</label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExpenseDate(getTodayIstDate())}
                    className="cursor-pointer rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpenseDate(getYesterdayIstDate())}
                    className="cursor-pointer rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Yesterday
                  </button>
                </div>
              </div>
              <Input
                required
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold">What was this for?</label>
            <Input
              required
              placeholder={
                transactionType === 'INCOME'
                  ? 'e.g. Monthly salary / Rental income'
                  : transactionType === 'TRANSFER'
                    ? 'e.g. ATM cash withdrawal / Bank transfer'
                    : 'e.g. Groceries from DMart / Mother medicine'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => void handleCheckDuplicate()}
            />
          </div>

          {transactionType !== 'TRANSFER' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold">Category</label>
                <Select
                  required
                  disabled={categoriesLoading}
                  value={effectiveCategoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {categoriesLoading ? (
                    <option value="">Loading categories...</option>
                  ) : (
                    <>
                      <option value="">Select category</option>
                      {filteredCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </>
                  )}
                </Select>
              </div>

              {transactionType === 'EXPENSE' ? (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
                    Who paid out-of-pocket?
                    <InfoTooltip text="Pick the family member who actually paid the money (even if someone else is typing it in)." />
                  </label>
                  <Select
                    disabled={membersLoading}
                    value={effectivePaidByUserId}
                    onChange={(e) => setPaidByUserId(e.target.value)}
                  >
                    {membersLoading ? (
                      <option value="">Loading members...</option>
                    ) : (
                      members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.user.fullName}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Received By</label>
                  <Select
                    disabled={membersLoading}
                    value={effectiveReceivedByUserId}
                    onChange={(e) => setReceivedByUserId(e.target.value)}
                  >
                    {membersLoading ? (
                      <option value="">Loading members...</option>
                    ) : (
                      members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.user.fullName}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
              )}
            </div>
          )}

          {transactionType === 'INCOME' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Income Source (optional)</label>
              <Input
                placeholder="Employer / Tenant / Bank Interest"
                value={incomeSource}
                onChange={(e) => setIncomeSource(e.target.value)}
              />
            </div>
          )}
        </div>

        {transactionType === 'EXPENSE' && (
          <div className="space-y-4 rounded-2xl border border-border bg-surface-subtle/50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              2. Who Was This Expense For?
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
                  Expense Scope
                  <InfoTooltip text="Choose Household if it is for the home/family, or Personal if it belongs to one specific member." />
                </label>
                <Select
                  value={expenseScope}
                  onChange={(e) => setExpenseScope(e.target.value as ExpenseScope)}
                >
                  <option value="HOUSEHOLD">Whole Household</option>
                  <option value="PERSONAL">Specific Person (Personal)</option>
                </Select>
              </div>

              {expenseScope === 'PERSONAL' ? (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
                    Beneficiary (Who benefited?)
                    <InfoTooltip text="Example: If Brother paid for Mother's medicine, select Mother here so reports stay accurate." />
                  </label>
                  <Select
                    value={effectivePersonalBeneficiaryUserId}
                    onChange={(e) => setPersonalBeneficiaryUserId(e.target.value)}
                  >
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.user.fullName}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
                    How should this count in reports?
                    <InfoTooltip text="Shared Pool keeps it under family expenses without splitting; Split Equally divides it evenly among members." />
                  </label>
                  <Select
                    value={householdSplitMode}
                    onChange={(e) =>
                      setHouseholdSplitMode(e.target.value as 'POOL' | 'EQUAL' | 'CUSTOM')
                    }
                  >
                    <option value="POOL">Shared Household Pool (unsplit)</option>
                    <option value="EQUAL">Split Equally Across Family</option>
                    <option value="CUSTOM">Custom Amount Per Member</option>
                  </Select>
                </div>
              )}
            </div>

            {expenseScope === 'HOUSEHOLD' && householdSplitMode === 'CUSTOM' && (
              <div className="space-y-2.5 rounded-xl border border-border bg-surface p-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-muted">Custom share per member</span>
                  <span
                    className={
                      customSplitTotalPaise === targetAmountPaise
                        ? 'text-success'
                        : 'text-danger'
                    }
                  >
                    {formatInr(customSplitTotalPaise / 100)} / {formatInr(targetAmountPaise / 100)}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {members.map((m) => (
                    <div key={m.userId} className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium">{m.user.fullName}</span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="w-28 tabular-nums"
                        placeholder="0.00"
                        value={customAllocations[m.userId] ?? ''}
                        onChange={(e) =>
                          setCustomAllocations((prev) => ({
                            ...prev,
                            [m.userId]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-4 rounded-2xl border border-border bg-surface-subtle/50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            3. Payment Method, Privacy & Receipt
          </p>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Payment Method</label>
              <Select
                value={paymentMethodId}
                onChange={(e) => setPaymentMethodId(e.target.value)}
              >
                <option value="">Optional</option>
                {paymentMethods.map((pm) => (
                  <option key={pm.id} value={pm.id}>
                    {pm.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                {transactionType === 'TRANSFER' ? 'From Account' : 'Account Label'}
              </label>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">Optional</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
            </div>

            {transactionType === 'TRANSFER' ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold">To Account</label>
                <Select
                  value={destinationAccountId}
                  onChange={(e) => setDestinationAccountId(e.target.value)}
                >
                  <option value="">Optional</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : (
              <div>
                <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
                  Who can see this?
                  <InfoTooltip text="Family = everyone. Private = only you, payer, and family admin. Selected = only members you pick." />
                </label>
                <Select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as TransactionVisibility)}
                >
                  <option value="FAMILY">Everyone in Family</option>
                  <option value="PRIVATE">Private (Only Me / Admin)</option>
                  <option value="SELECTED_MEMBERS">Selected Members Only</option>
                </Select>
              </div>
            )}
          </div>

          {visibility === 'SELECTED_MEMBERS' && (
            <div className="space-y-2 rounded-xl border border-border bg-surface p-3">
              <p className="text-xs font-semibold">Select members who can view this entry:</p>
              <div className="flex flex-wrap gap-3">
                {members.map((m) => (
                  <label key={m.userId} className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={visibleToUserIds.includes(m.userId)}
                      onChange={(e) =>
                        setVisibleToUserIds((prev) =>
                          e.target.checked
                            ? [...prev, m.userId]
                            : prev.filter((id) => id !== m.userId),
                        )
                      }
                    />
                    {m.user.fullName}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Notes (optional)</label>
              <Input
                placeholder="Any extra context..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Receipt Photo / PDF</label>
              <div className="flex items-center gap-2">
                <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-surface px-3.5 py-2.5 text-xs font-medium text-muted hover:border-primary hover:text-primary">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0 text-primary" />
                  ) : (
                    <Upload className="h-4 w-4 shrink-0" />
                  )}
                  <span className="truncate">
                    {uploading
                      ? 'Uploading receipt...'
                      : receiptStorageKey
                        ? 'Receipt attached ✓'
                        : 'Attach receipt (JPEG/PNG/PDF)'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleReceiptUpload(file);
                    }}
                  />
                </label>
                {receiptStorageKey && !uploading && (
                  <button
                    type="button"
                    onClick={() => setReceiptStorageKey('')}
                    className="rounded-xl border border-border p-2.5 text-muted hover:text-danger"
                    title="Remove attachment"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-1">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={uploading}
            loading={submitting}
            loadingText={existing ? 'Updating...' : 'Saving...'}
          >
            {existing ? 'Update Transaction' : 'Save Transaction'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

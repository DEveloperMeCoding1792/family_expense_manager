'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AlertBanner, Button, Card, Input, Select } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { getTodayIstDate } from '@/lib/format';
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
  const [paidByUserId, setPaidByUserId] = useState(
    existing?.paidByUserId ?? user?.id ?? '',
  );
  const [receivedByUserId, setReceivedByUserId] = useState(
    existing?.receivedByUserId ?? user?.id ?? '',
  );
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
    existing?.allocations?.[0]?.beneficiaryUserId ?? user?.id ?? '',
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
  const [receiptStorageKey, setReceiptStorageKey] = useState(
    existing?.receiptStorageKey ?? '',
  );

  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { data: members = [] } = useQuery({
    queryKey: ['members', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<FamilyMember[]>(`/families/${familyId}/members`),
  });

  const { data: categories = [] } = useQuery({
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
    transactionType === 'TRANSFER'
      ? ''
      : categoryId || filteredCategories[0]?.id || '';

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
    if (!familyId || !amount || !description) return;
    try {
      const res = await apiRequest<DuplicateCheckResponse>(
        `/families/${familyId}/transactions/check-duplicate`,
        {
          method: 'POST',
          body: JSON.stringify({
            transactionType,
            amount,
            expenseDate,
            description,
            paidByUserId: paidByUserId || null,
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
    setSubmitting(true);
    setError(null);

    try {
      const allocations =
        transactionType === 'EXPENSE' &&
        expenseScope === 'HOUSEHOLD' &&
        householdSplitMode === 'CUSTOM'
          ? members
              .map((m) => ({
                beneficiaryUserId: m.userId,
                allocatedAmount: customAllocations[m.userId] || '0.00',
                allocationType: 'HOUSEHOLD_CUSTOM' as const,
              }))
              .filter((a) => Number(a.allocatedAmount) > 0)
          : undefined;

      const payload = {
        transactionType,
        amount,
        description,
        categoryId: transactionType === 'TRANSFER' ? null : effectiveCategoryId || null,
        paidByUserId: paidByUserId || null,
        receivedByUserId: transactionType === 'INCOME' ? receivedByUserId || null : null,
        expenseScope: transactionType === 'EXPENSE' ? expenseScope : undefined,
        householdSplitMode:
          transactionType === 'EXPENSE' && expenseScope === 'HOUSEHOLD'
            ? householdSplitMode
            : undefined,
        personalBeneficiaryUserId:
          transactionType === 'EXPENSE' && expenseScope === 'PERSONAL'
            ? personalBeneficiaryUserId || paidByUserId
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

  return (
    <Card className="mx-auto max-w-2xl space-y-5 p-6">
      <div className="flex flex-wrap gap-2">
        {(['EXPENSE', 'INCOME', 'TRANSFER'] as TransactionType[]).map((type) => (
          <button
            key={type}
            type="button"
            disabled={Boolean(existing)}
            onClick={() => {
              setTransactionType(type);
              setCategoryId('');
            }}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              transactionType === type
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-surface text-muted'
            }`}
          >
            {type}
          </button>
        ))}
      </div>

      {error && <AlertBanner tone="error" message={error} />}

      {duplicateWarning && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Possible duplicate transaction detected (you can still save if intentional):
          </div>
          <ul className="mt-1 list-disc pl-5">
            {duplicateWarning.matches.map((m) => (
              <li key={m.id}>
                {m.expenseDate} — {m.description} (₹{m.amount})
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Amount (₹ INR)</label>
            <Input
              required
              type="number"
              step="0.01"
              min="0.01"
              placeholder="2000.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              onBlur={() => void handleCheckDuplicate()}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Date</label>
            <Input
              required
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold">Description</label>
          <Input
            required
            placeholder={
              transactionType === 'INCOME'
                ? 'Monthly salary / Rental income'
                : 'Groceries / Medicine / Electricity bill'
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
                value={effectiveCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">Select category</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            {transactionType === 'EXPENSE' ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold">Paid By</label>
                <Select
                  value={paidByUserId}
                  onChange={(e) => setPaidByUserId(e.target.value)}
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
                <label className="mb-1.5 block text-xs font-semibold">Received By</label>
                <Select
                  value={receivedByUserId}
                  onChange={(e) => setReceivedByUserId(e.target.value)}
                >
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.user.fullName}
                    </option>
                  ))}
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

        {transactionType === 'EXPENSE' && (
          <div className="space-y-4 rounded-xl border border-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold">Expense Scope</label>
                <Select
                  value={expenseScope}
                  onChange={(e) => setExpenseScope(e.target.value as ExpenseScope)}
                >
                  <option value="HOUSEHOLD">Household</option>
                  <option value="PERSONAL">Personal</option>
                </Select>
              </div>

              {expenseScope === 'PERSONAL' ? (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">
                    Beneficiary (Who this was for)
                  </label>
                  <Select
                    value={personalBeneficiaryUserId}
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
                  <label className="mb-1.5 block text-xs font-semibold">
                    Household Allocation Method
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
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted">
                  Enter exact INR amounts per member (must sum to ₹{amount || '0.00'})
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {members.map((m) => (
                    <div key={m.userId} className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium">{m.user.fullName}</span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="w-28"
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
              {transactionType === 'TRANSFER' ? 'From Account' : 'Account'}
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
              <label className="mb-1.5 block text-xs font-semibold">Privacy Visibility</label>
              <Select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as TransactionVisibility)}
              >
                <option value="FAMILY">Family (All Members)</option>
                <option value="PRIVATE">Private (Owner / Payer / Admin)</option>
                <option value="SELECTED_MEMBERS">Selected Members</option>
              </Select>
            </div>
          )}
        </div>

        {visibility === 'SELECTED_MEMBERS' && (
          <div className="space-y-2 rounded-xl border border-border p-3">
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
              placeholder="Extra details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Receipt Attachment</label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border px-3.5 py-2.5 text-xs font-medium text-muted hover:border-primary">
              <Upload className="h-4 w-4" />
              <span>
                {uploading
                  ? 'Uploading...'
                  : receiptStorageKey
                    ? 'Receipt attached ✓'
                    : 'Upload receipt (JPEG/PNG/PDF)'}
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
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || uploading}>
            {submitting
              ? 'Saving...'
              : existing
                ? 'Update Transaction'
                : 'Save Transaction'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

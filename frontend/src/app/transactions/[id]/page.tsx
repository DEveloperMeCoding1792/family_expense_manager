'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, ExternalLink, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardListSkeleton,
} from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatInr, formatShortDate } from '@/lib/format';
import type { TransactionItem } from '@/types/api';

export default function TransactionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeFamily, user } = useAuth();
  const familyId = activeFamily?.id ?? '';

  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [openingReceipt, setOpeningReceipt] = useState(false);

  const { data: tx, isLoading } = useQuery({
    queryKey: ['transaction', familyId, params.id],
    enabled: Boolean(familyId && params.id),
    queryFn: () => apiRequest<TransactionItem>(`/families/${familyId}/transactions/${params.id}`),
  });

  const canModify =
    Boolean(tx) && (activeFamily?.myRole === 'ADMIN' || tx?.createdByUserId === user?.id);

  const handleOpenReceipt = async () => {
    if (!familyId || !tx) return;
    setOpeningReceipt(true);
    setError(null);
    try {
      const res = await apiRequest<{ signedUrl: string }>(
        `/families/${familyId}/transactions/${tx.id}/receipt-url`,
      );
      window.open(res.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open receipt');
    } finally {
      setOpeningReceipt(false);
    }
  };

  const handleDelete = async () => {
    if (!familyId || !tx) return;
    setDeleting(true);
    setError(null);
    try {
      await apiRequest(`/families/${familyId}/transactions/${tx.id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['transactions'] });
      router.push('/transactions');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell>
      {isLoading ? (
        <CardListSkeleton count={2} />
      ) : !tx ? (
        <AlertBanner tone="error" message="Transaction not found or permission denied." />
      ) : (
        <Card className="mx-auto max-w-2xl space-y-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone="primary">{tx.transactionType}</Badge>
                {tx.expenseScope && <Badge>{tx.expenseScope}</Badge>}
                <Badge tone="warning">{tx.visibility}</Badge>
              </div>
              <h1 className="mt-2 text-2xl font-bold">{tx.description}</h1>
              <p className="text-sm text-muted">{formatShortDate(tx.expenseDate)}</p>
            </div>
            <p className="tabular-nums text-2xl font-bold text-primary">
              {formatInr(tx.amount)}
            </p>
          </div>

          {error && <AlertBanner tone="error" message={error} />}

          <div className="grid gap-3 rounded-xl border border-border p-4 text-sm sm:grid-cols-2">
            <div>
              <span className="text-xs text-muted">Category</span>
              <p className="font-medium">{tx.category?.name ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs text-muted">Recorded By</span>
              <p className="font-medium">{tx.createdByName ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs text-muted">Paid By</span>
              <p className="font-medium">{tx.paidByName ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs text-muted">Payment Method</span>
              <p className="font-medium">{tx.paymentMethodName ?? '—'}</p>
            </div>
          </div>

          {tx.allocations.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold">Beneficiary Allocations</h2>
              <div className="divide-y divide-border rounded-xl border border-border px-4">
                {tx.allocations.map((alloc) => (
                  <div key={alloc.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span>
                      {alloc.beneficiaryName ?? 'Shared Household Pool'}{' '}
                      <span className="text-xs text-muted">({alloc.allocationType})</span>
                    </span>
                    <span className="tabular-nums font-semibold">
                      {formatInr(alloc.allocatedAmount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tx.notes && (
            <div>
              <h2 className="text-xs font-semibold text-muted">Notes</h2>
              <p className="mt-1 text-sm">{tx.notes}</p>
            </div>
          )}

          {tx.receiptStorageKey && (
            <Button
              variant="outline"
              loading={openingReceipt}
              loadingText="Generating secure link..."
              onClick={() => void handleOpenReceipt()}
            >
              <ExternalLink className="h-4 w-4" />
              View Private Receipt (Signed Link)
            </Button>
          )}

          {canModify && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Link
                href={`/transactions/${tx.id}/edit`}
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-subtle"
              >
                <Edit className="h-4 w-4" />
                Edit
              </Link>

              {!confirmDelete ? (
                <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="danger"
                    loading={deleting}
                    loadingText="Deleting..."
                    onClick={() => void handleDelete()}
                  >
                    Confirm Delete
                  </Button>
                  <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </AppShell>
  );
}

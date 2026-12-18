'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { TransactionForm } from '@/components/transaction-form';
import { AlertBanner, Skeleton } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import type { TransactionItem } from '@/types/api';

export default function EditTransactionPage() {
  const params = useParams<{ id: string }>();
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';

  const { data: tx, isLoading } = useQuery({
    queryKey: ['transaction', familyId, params.id],
    enabled: Boolean(familyId && params.id),
    queryFn: () => apiRequest<TransactionItem>(`/families/${familyId}/transactions/${params.id}`),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Edit Transaction</h1>
        {isLoading ? (
          <Skeleton className="h-72" />
        ) : !tx ? (
          <AlertBanner tone="error" message="Transaction not found." />
        ) : (
          <TransactionForm existing={tx} />
        )}
      </div>
    </AppShell>
  );
}

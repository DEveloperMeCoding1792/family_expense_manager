'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Trash2 } from 'lucide-react';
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
import type { AccountItem, PaymentMethodItem } from '@/types/api';

export default function AccountsPage() {
  const queryClient = useQueryClient();
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const isAdmin = activeFamily?.myRole === 'ADMIN';

  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState('UPI_ACCOUNT');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [isShared, setIsShared] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const { data: accounts = [], isLoading: accountsLoading } = useQuery({
    queryKey: ['accounts', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<AccountItem[]>(`/families/${familyId}/accounts`),
  });

  const { data: paymentMethods = [], isLoading: pmLoading } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => apiRequest<PaymentMethodItem[]>('/payment-methods'),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setCreating(true);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/accounts`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          accountType,
          paymentMethodId: paymentMethodId || null,
          isShared,
        }),
      });
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['accounts', familyId] });
      setStatus({ tone: 'success', msg: 'Account label added!' });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Failed to create account',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/accounts/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['accounts', familyId] });
      setStatus({ tone: 'success', msg: 'Account label removed.' });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Failed to delete account',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Accounts & Payment Methods</h1>
          <p className="text-sm text-muted">
            Configure friendly account labels (no bank passwords, PINs, or CVVs are ever stored)
          </p>
        </div>

        {status && <AlertBanner tone={status.tone} message={status.msg} />}

        {!familyId ? (
          <EmptyState
            icon={<CreditCard className="h-6 w-6" />}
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
            <Card className="space-y-3">
              <h2 className="text-sm font-bold">Add Account Label</h2>
              <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 sm:grid-cols-4">
                <Input
                  required
                  minLength={2}
                  placeholder="e.g. Sahil HDFC UPI / Household Cash"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Select value={accountType} onChange={(e) => setAccountType(e.target.value)}>
                  <option value="PERSONAL_CASH">Personal Cash</option>
                  <option value="SHARED_CASH">Shared Household Cash</option>
                  <option value="BANK_ACCOUNT">Bank Account Label</option>
                  <option value="UPI_ACCOUNT">UPI Account Label</option>
                  <option value="CREDIT_CARD">Credit Card Label</option>
                  <option value="WALLET">Wallet</option>
                </Select>
                <Select
                  value={paymentMethodId}
                  onChange={(e) => setPaymentMethodId(e.target.value)}
                >
                  <option value="">Linked payment method</option>
                  {paymentMethods.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      {pm.name}
                    </option>
                  ))}
                </Select>
                <div className="flex items-center gap-3">
                  {isAdmin && (
                    <label className="flex items-center gap-1.5 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={isShared}
                        onChange={(e) => setIsShared(e.target.checked)}
                      />
                      Shared
                    </label>
                  )}
                  <Button type="submit" className="flex-1" loading={creating} loadingText="Adding...">
                    Add
                  </Button>
                </div>
              </form>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-bold">Configured Accounts</h2>
                {accountsLoading ? (
                  <CardListSkeleton count={2} />
                ) : accounts.length === 0 ? (
                  <p className="py-4 text-sm text-muted">No accounts configured yet.</p>
                ) : (
                  <div className="divide-y divide-border">
                    {accounts.map((acc) => (
                      <div key={acc.id} className="flex items-center justify-between py-2.5 text-sm">
                        <div>
                          <p className="font-semibold">{acc.name}</p>
                          <p className="text-xs text-muted">
                            {acc.accountType}{' '}
                            {acc.ownerName ? `· ${acc.ownerName}` : '· Household'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={acc.isShared ? 'primary' : 'neutral'}>
                            {acc.isShared ? 'Shared' : 'Personal'}
                          </Badge>
                          <Button
                            variant="ghost"
                            className="p-1.5 text-danger"
                            loading={deletingId === acc.id}
                            onClick={() => void handleDelete(acc.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-bold">Supported Payment Methods</h2>
                {pmLoading ? (
                  <CardListSkeleton count={1} />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {paymentMethods.map((pm) => (
                      <Badge key={pm.id} tone="primary" className="px-3 py-1.5 text-xs">
                        {pm.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

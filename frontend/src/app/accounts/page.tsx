'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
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
  const [error, setError] = useState<string | null>(null);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<AccountItem[]>(`/families/${familyId}/accounts`),
  });

  const { data: paymentMethods = [] } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => apiRequest<PaymentMethodItem[]>('/payment-methods'),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setError(null);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/families/${familyId}/accounts/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['accounts', familyId] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete account');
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

        {error && <AlertBanner tone="error" message={error} />}

        {familyId && (
          <Card className="space-y-3">
            <h2 className="text-sm font-bold">Add Account Label</h2>
            <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 sm:grid-cols-4">
              <Input
                required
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
                <Button type="submit" className="flex-1">
                  Add
                </Button>
              </div>
            </form>
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="space-y-3">
            <h2 className="text-base font-bold">Configured Accounts</h2>
            <div className="divide-y divide-border">
              {accounts.map((acc) => (
                <div key={acc.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-semibold">{acc.name}</p>
                    <p className="text-xs text-muted">
                      {acc.accountType} {acc.ownerName ? `· ${acc.ownerName}` : '· Household'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={acc.isShared ? 'primary' : 'neutral'}>
                      {acc.isShared ? 'Shared' : 'Personal'}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => void handleDelete(acc.id)}
                      className="text-danger hover:opacity-80"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {accounts.length === 0 && (
                <p className="py-4 text-sm text-muted">No accounts configured yet.</p>
              )}
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-bold">Supported Payment Methods</h2>
            <div className="flex flex-wrap gap-2">
              {paymentMethods.map((pm) => (
                <Badge key={pm.id} tone="primary" className="px-3 py-1.5 text-xs">
                  {pm.name}
                </Badge>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

'use client';

import { AppShell } from '@/components/app-shell';
import { TransactionForm } from '@/components/transaction-form';

export default function NewTransactionPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Record Transaction</h1>
          <p className="text-sm text-muted">
            Add an expense, income, or account transfer in INR (₹)
          </p>
        </div>
        <TransactionForm />
      </div>
    </AppShell>
  );
}

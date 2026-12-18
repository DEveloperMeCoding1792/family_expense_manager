import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { Card } from '@/components/ui/primitives';

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md space-y-4 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <WifiOff className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold">You are offline</h1>
        <p className="text-sm text-muted">
          Family Expense Manager requires an internet connection to securely load and save
          financial records.
        </p>
        <Link
          href="/dashboard"
          className="inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          Retry Connection
        </Link>
      </Card>
    </div>
  );
}

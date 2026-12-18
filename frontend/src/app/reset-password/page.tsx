'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AlertBanner, Button, Card, Input } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ token, newPassword }),
      });
      setStatus({ tone: 'success', msg: 'Password updated! You can now sign in.' });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Reset failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md space-y-5 p-6">
      <h1 className="text-xl font-bold">Reset Password</h1>
      {status && <AlertBanner tone={status.tone} message={status.msg} />}
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <Input
          type="password"
          required
          minLength={8}
          placeholder="New password (min 8 characters)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <Button type="submit" className="w-full" disabled={submitting || !token}>
          {submitting ? 'Resetting...' : 'Reset Password'}
        </Button>
      </form>
      <Link href="/login" className="block text-center text-sm font-medium text-primary">
        Go to Sign In
      </Link>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Suspense fallback={<Card className="p-6">Loading...</Card>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}

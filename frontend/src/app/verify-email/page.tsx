'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AlertBanner, Card } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState(
    token ? 'Verifying your email address...' : 'Verification token is missing.',
  );

  useEffect(() => {
    if (!token) {
      return;
    }

    apiRequest('/auth/verify-email', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ token }),
    })
      .then(() => {
        setStatus('ok');
        setMessage('Your email address is verified!');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'Verification failed.');
      });
  }, [token]);

  return (
    <Card className="w-full max-w-md space-y-4 p-6 text-center">
      <h1 className="text-xl font-bold">Email Verification</h1>
      <AlertBanner
        tone={status === 'ok' ? 'success' : status === 'error' ? 'error' : 'info'}
        message={message}
      />
      <Link href="/dashboard" className="inline-block text-sm font-semibold text-primary">
        Continue to Dashboard
      </Link>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Suspense fallback={<Card className="p-6">Loading...</Card>}>
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}

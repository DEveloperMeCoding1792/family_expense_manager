'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertBanner, Button, Card, Input } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email }),
      });
      setStatus({ tone: 'success', msg: res.message });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Request failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md space-y-5 p-6">
        <h1 className="text-xl font-bold">Forgot Password</h1>
        <p className="text-sm text-muted">
          Enter your email address and we will send a password reset link.
        </p>
        {status && <AlertBanner tone={status.tone} message={status.msg} />}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <Input
            type="email"
            required
            placeholder="sahil@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </Button>
        </form>
        <Link href="/login" className="block text-center text-sm font-medium text-primary">
          Back to Sign In
        </Link>
      </Card>
    </div>
  );
}

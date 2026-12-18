'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AlertBanner, Badge, Button, Card, Input } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

interface InvitePreview {
  id: string;
  familyGroupId: string;
  familyName: string;
  role: string;
  invitedEmail: string | null;
  status: string;
  expiresAt: string;
}

function InviteContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, refreshProfileAndFamilies, setActiveFamilyId } = useAuth();
  const initialToken = searchParams.get('token') ?? '';

  const [tokenOrCode, setTokenOrCode] = useState(initialToken);
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPreview = async (value: string) => {
    if (!value.trim()) return;
    setError(null);
    try {
      const data = await apiRequest<InvitePreview>(
        `/invitations/preview?token=${encodeURIComponent(value.trim())}`,
        { skipAuth: true },
      );
      setPreview(data);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Invitation not found');
    }
  };

  useEffect(() => {
    if (!initialToken) return;
    let active = true;

    apiRequest<InvitePreview>(
      `/invitations/preview?token=${encodeURIComponent(initialToken.trim())}`,
      { skipAuth: true },
    )
      .then((data) => {
        if (active) {
          setError(null);
          setPreview(data);
        }
      })
      .catch((err) => {
        if (active) {
          setPreview(null);
          setError(err instanceof Error ? err.message : 'Invitation not found');
        }
      });

    return () => {
      active = false;
    };
  }, [initialToken]);

  const respond = async (action: 'accept' | 'reject') => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ familyGroupId?: string; familyName?: string }>(
        `/invitations/${action}`,
        {
          method: 'POST',
          body: JSON.stringify({ tokenOrCode: tokenOrCode.trim() }),
        },
      );
      if (action === 'accept') {
        await refreshProfileAndFamilies();
        if (res.familyGroupId) setActiveFamilyId(res.familyGroupId);
        setSuccess(`Joined ${res.familyName ?? 'family'}!`);
        router.push('/dashboard');
      } else {
        setSuccess('Invitation rejected.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="w-full max-w-md space-y-5 p-6">
      <h1 className="text-xl font-bold">Family Invitation</h1>
      {error && <AlertBanner tone="error" message={error} />}
      {success && <AlertBanner tone="success" message={success} />}

      <div className="flex gap-2">
        <Input
          placeholder="Paste invite code (FEM-XXXX-XXXX)"
          value={tokenOrCode}
          onChange={(e) => setTokenOrCode(e.target.value)}
        />
        <Button variant="outline" onClick={() => void loadPreview(tokenOrCode)}>
          Check
        </Button>
      </div>

      {preview && (
        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold">{preview.familyName}</span>
            <Badge tone={preview.status === 'PENDING' ? 'primary' : 'neutral'}>
              {preview.status}
            </Badge>
          </div>
          <p className="text-xs text-muted">
            Role: <strong>{preview.role}</strong>
            {preview.invitedEmail ? ` · For: ${preview.invitedEmail}` : ''}
          </p>

          {!user ? (
            <div className="space-y-2 pt-2">
              <p className="text-xs text-muted">Sign in first to accept this invitation.</p>
              <Link
                href="/login"
                className="block rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground"
              >
                Sign In to Accept
              </Link>
            </div>
          ) : (
            preview.status === 'PENDING' && (
              <div className="flex gap-2 pt-2">
                <Button
                  className="flex-1"
                  loading={busy}
                  loadingText="Joining..."
                  onClick={() => void respond('accept')}
                >
                  Accept & Join
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void respond('reject')}
                >
                  Reject
                </Button>
              </div>
            )
          )}
        </div>
      )}
    </Card>
  );
}

export default function InvitePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Suspense fallback={<Card className="p-6">Loading invitation...</Card>}>
        <InviteContent />
      </Suspense>
    </div>
  );
}

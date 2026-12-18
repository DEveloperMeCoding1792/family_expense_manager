'use client';

import { useQuery } from '@tanstack/react-query';
import { Smartphone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Button, Card, Input } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

interface SessionItem {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export default function SettingsPage() {
  const { user, refreshProfileAndFamilies, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [timezone, setTimezone] = useState(user?.timezone ?? 'Asia/Kolkata');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: sessions = [], refetch: refetchSessions } = useQuery({
    queryKey: ['my-sessions'],
    queryFn: () => apiRequest<SessionItem[]>('/users/me/sessions'),
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, timezone }),
      });
      await refreshProfileAndFamilies();
      setFeedback({ tone: 'success', msg: 'Profile updated!' });
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Update failed' });
    }
  };

  const handleDeleteAccount = async () => {
    await apiRequest('/users/me', { method: 'DELETE' });
    await logout();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Profile & App Settings</h1>
          <p className="text-sm text-muted">
            Manage your profile, PWA installation, active sessions, and account privacy
          </p>
        </div>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.msg} />}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold">Personal Profile</h2>
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Full Name</label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Email</label>
                <Input disabled value={user?.email ?? ''} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Timezone</label>
                <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
              </div>
              <Button type="submit">Save Profile</Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2 font-bold">
              <Smartphone className="h-4 w-4 text-primary" />
              <h2>Install as Mobile App (PWA)</h2>
            </div>
            <div className="space-y-2 text-xs leading-relaxed text-muted">
              <p>
                <strong>Android (Chrome):</strong> Open the browser menu (⋮) → tap{' '}
                <em>Install app</em> or <em>Add to Home screen</em>.
              </p>
              <p>
                <strong>iPhone / iPad (Safari):</strong> Tap the Share button (↑) → tap{' '}
                <em>Add to Home Screen</em>. Web push notifications on iOS require iOS/iPadOS 16.4
                or later and opening the app from your Home Screen.
              </p>
            </div>
          </Card>
        </div>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Active Sessions</h2>
          <div className="divide-y divide-border text-xs">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium truncate max-w-md">{s.userAgent || 'Browser Session'}</p>
                  <p className="text-muted">
                    IP: {s.ipAddress ?? '—'} · Started: {new Date(s.createdAt).toLocaleString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  className="text-danger"
                  onClick={() =>
                    void apiRequest(`/users/me/sessions/${s.id}`, { method: 'DELETE' }).then(() =>
                      refetchSessions(),
                    )
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-3 border-danger/30">
          <h2 className="text-base font-bold text-danger">Delete Account</h2>
          <p className="text-xs text-muted">
            Soft-deletes your personal profile, revokes all active login tokens, and removes personal
            credentials while preserving historical family financial totals.
          </p>
          {!confirmDelete ? (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete My Account
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="danger" onClick={() => void handleDeleteAccount()}>
                Yes, Permanently Delete
              </Button>
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { KeyRound, Smartphone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Button,
  Card,
  CardListSkeleton,
  Input,
} from '@/components/ui/primitives';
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
  const [fullNameDraft, setFullNameDraft] = useState<string | null>(null);
  const [timezoneDraft, setTimezoneDraft] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const fullName = fullNameDraft ?? user?.fullName ?? '';
  const timezone = timezoneDraft ?? user?.timezone ?? 'Asia/Kolkata';

  const {
    data: sessions = [],
    isLoading: sessionsLoading,
    refetch: refetchSessions,
  } = useQuery({
    queryKey: ['my-sessions'],
    queryFn: () => apiRequest<SessionItem[]>('/users/me/sessions'),
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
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
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPassword(true);
    setFeedback(null);
    try {
      await apiRequest('/users/me/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: currentPassword || undefined,
          newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      await refreshProfileAndFamilies();
      setFeedback({ tone: 'success', msg: 'Password updated!' });
    } catch (err) {
      setFeedback({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Password update failed',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await apiRequest('/users/me', { method: 'DELETE' });
      await logout();
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Delete failed' });
      setDeletingAccount(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Profile & App Settings</h1>
          <p className="text-sm text-muted">
            Manage your profile, password, PWA installation, active sessions, and account privacy
          </p>
        </div>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.msg} />}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold">Personal Profile</h2>
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Full Name</label>
                <Input
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullNameDraft(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Email</label>
                <Input disabled value={user?.email ?? ''} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Timezone</label>
                <Input value={timezone} onChange={(e) => setTimezoneDraft(e.target.value)} />
              </div>
              <Button type="submit" loading={savingProfile} loadingText="Saving...">
                Save Profile
              </Button>
            </form>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2 font-bold">
              <KeyRound className="h-4 w-4 text-primary" />
              <h2>{user?.hasPassword ? 'Change Password' : 'Set Optional Backup Password'}</h2>
            </div>
            <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3">
              {user?.hasPassword && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">Current Password</label>
                  <Input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold">New Password (min 8 chars)</label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="outline"
                loading={changingPassword}
                loadingText="Updating..."
              >
                {user?.hasPassword ? 'Update Password' : 'Set Password'}
              </Button>
            </form>
          </Card>
        </div>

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
              <em>Add to Home Screen</em>. Web push notifications on iOS require iOS/iPadOS 16.4 or
              later and opening the app from your Home Screen.
            </p>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Active Sessions</h2>
          {sessionsLoading ? (
            <CardListSkeleton count={2} />
          ) : (
            <div className="divide-y divide-border text-xs">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium truncate max-w-md">
                      {s.userAgent || 'Browser Session'}
                    </p>
                    <p className="text-muted">
                      IP: {s.ipAddress ?? '—'} · Started: {new Date(s.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    className="text-danger"
                    loading={revokingId === s.id}
                    onClick={() => {
                      setRevokingId(s.id);
                      void apiRequest(`/users/me/sessions/${s.id}`, { method: 'DELETE' })
                        .then(() => refetchSessions())
                        .finally(() => setRevokingId(null));
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {sessions.length === 0 && (
                <p className="py-3 text-muted">No other active sessions.</p>
              )}
            </div>
          )}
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
              <Button
                variant="danger"
                loading={deletingAccount}
                loadingText="Deleting..."
                onClick={() => void handleDeleteAccount()}
              >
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

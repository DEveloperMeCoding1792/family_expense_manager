'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Mail, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Badge, Button, Card, Input } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { requestBrowserFcmToken } from '@/lib/firebase-client';
import { formatShortDate } from '@/lib/format';

interface NotificationPreferences {
  pushEnabled: boolean;
  emailEnabled: boolean;
  dailyReminderEnabled: boolean;
  reminderTime: string;
  reminderDays: number[];
  timezone: string;
  budgetAlertsEnabled: boolean;
  monthlyReportAlertsEnabled: boolean;
  familyActivityAlertsEnabled: boolean;
}

interface DeviceSubscription {
  id: string;
  deviceLabel: string | null;
  platform: string | null;
  lastUsedAt: string | null;
}

interface NotificationLogItem {
  id: string;
  eventType: string;
  recipient: string;
  channel: 'PUSH' | 'EMAIL';
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  failureReason: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);
  const [prefsDraft, setPrefsDraft] = useState<NotificationPreferences | null>(null);
  const [busyPush, setBusyPush] = useState(false);

  const { data: status } = useQuery({
    queryKey: ['notification-provider-status'],
    queryFn: () =>
      apiRequest<{ pushConfigured: boolean; emailConfigured: boolean }>('/notifications/status'),
  });

  const { data: prefs } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => apiRequest<NotificationPreferences>('/notifications/preferences'),
  });

  const { data: devices = [] } = useQuery({
    queryKey: ['notification-subscriptions'],
    queryFn: () => apiRequest<DeviceSubscription[]>('/notifications/subscriptions'),
  });

  const { data: history = [] } = useQuery({
    queryKey: ['notification-history'],
    queryFn: () => apiRequest<NotificationLogItem[]>('/notifications/history'),
  });

  const prefsState = prefsDraft ?? prefs ?? null;
  const setPrefsState = (next: NotificationPreferences) => setPrefsDraft(next);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefsState) return;
    setFeedback(null);
    try {
      await apiRequest('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify(prefsState),
      });
      await queryClient.invalidateQueries({ queryKey: ['notification-preferences'] });
      setFeedback({ tone: 'success', msg: 'Notification preferences saved.' });
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Save failed' });
    }
  };

  const handleEnableBrowserPush = async () => {
    setBusyPush(true);
    setFeedback(null);
    try {
      const fcmToken = await requestBrowserFcmToken();
      await apiRequest('/notifications/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          fcmToken,
          deviceLabel: navigator.userAgent.slice(0, 80),
          platform: 'web',
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['notification-subscriptions'] });
      setFeedback({ tone: 'success', msg: 'Push notifications enabled for this browser!' });
    } catch (err) {
      setFeedback({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Could not register browser push',
      });
    } finally {
      setBusyPush(false);
    }
  };

  const handleTestPush = async () => {
    setFeedback(null);
    try {
      const res = await apiRequest<{ sentCount: number; error?: string }>(
        '/notifications/test-push',
        { method: 'POST' },
      );
      await queryClient.invalidateQueries({ queryKey: ['notification-history'] });
      if (res.sentCount > 0) {
        setFeedback({ tone: 'success', msg: `Test push sent to ${res.sentCount} device(s)!` });
      } else {
        setFeedback({ tone: 'error', msg: res.error || 'Push delivery failed' });
      }
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Test push failed' });
    }
  };

  const handleTestEmail = async () => {
    setFeedback(null);
    try {
      const res = await apiRequest<{ sent: boolean; error?: string }>(
        '/notifications/test-email',
        { method: 'POST' },
      );
      await queryClient.invalidateQueries({ queryKey: ['notification-history'] });
      if (res.sent) {
        setFeedback({ tone: 'success', msg: 'Test email sent via Resend!' });
      } else {
        setFeedback({ tone: 'error', msg: res.error || 'Email delivery failed' });
      }
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Test email failed' });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Notification Settings</h1>
          <p className="text-sm text-muted">
            Configure daily reminders, browser push (FCM), email alerts (Resend), and view history
          </p>
        </div>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.msg} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Bell className="h-4 w-4 text-primary" />
                Browser Push (Firebase FCM)
              </div>
              <Badge tone={status?.pushConfigured ? 'success' : 'warning'}>
                {status?.pushConfigured ? 'Configured' : 'Credentials Pending'}
              </Badge>
            </div>
            <p className="text-xs text-muted">
              Registered devices: <strong>{devices.length}</strong>. Browser permission is requested
              only when you click Enable below.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void handleEnableBrowserPush()} disabled={busyPush}>
                {busyPush ? 'Enabling...' : 'Enable Notifications'}
              </Button>
              <Button variant="outline" onClick={() => void handleTestPush()}>
                <Send className="h-4 w-4" />
                Test Push Notification
              </Button>
            </div>
            {devices.length > 0 && (
              <div className="divide-y divide-border pt-2">
                {devices.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-2 text-xs">
                    <span className="truncate">{d.deviceLabel ?? 'Web Device'}</span>
                    <button
                      type="button"
                      className="text-danger"
                      onClick={() =>
                        void apiRequest(`/notifications/subscriptions/${d.id}`, {
                          method: 'DELETE',
                        }).then(() =>
                          queryClient.invalidateQueries({
                            queryKey: ['notification-subscriptions'],
                          }),
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Mail className="h-4 w-4 text-primary" />
                Transactional Email (Resend)
              </div>
              <Badge tone={status?.emailConfigured ? 'success' : 'warning'}>
                {status?.emailConfigured ? 'Configured' : 'Credentials Pending'}
              </Badge>
            </div>
            <p className="text-xs text-muted">
              Delivers invitations, daily reminders, budget alerts, and monthly PDF summaries.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void handleTestEmail()}>
                <Mail className="h-4 w-4" />
                Test Email
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  void apiRequest('/notifications/daily-status/no-expense', {
                    method: 'POST',
                  }).then(() =>
                    setFeedback({
                      tone: 'success',
                      msg: 'Marked no expense today — reminder skipped!',
                    }),
                  )
                }
              >
                No Expense Today
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  void apiRequest('/notifications/daily-status/snooze', {
                    method: 'POST',
                  }).then(() =>
                    setFeedback({ tone: 'success', msg: 'Reminder snoozed for 2 hours.' }),
                  )
                }
              >
                Remind Me Later
              </Button>
            </div>
          </Card>
        </div>

        {prefsState && (
          <Card className="space-y-4">
            <h2 className="text-base font-bold">Preferences & Daily Schedule</h2>
            <form onSubmit={(e) => void handleSavePreferences(e)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={prefsState.pushEnabled}
                    onChange={(e) =>
                      setPrefsState({ ...prefsState, pushEnabled: e.target.checked })
                    }
                  />
                  Push notifications
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={prefsState.emailEnabled}
                    onChange={(e) =>
                      setPrefsState({ ...prefsState, emailEnabled: e.target.checked })
                    }
                  />
                  Email notifications
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={prefsState.dailyReminderEnabled}
                    onChange={(e) =>
                      setPrefsState({ ...prefsState, dailyReminderEnabled: e.target.checked })
                    }
                  />
                  Daily expense reminder
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={prefsState.budgetAlertsEnabled}
                    onChange={(e) =>
                      setPrefsState({ ...prefsState, budgetAlertsEnabled: e.target.checked })
                    }
                  />
                  Budget threshold alerts
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={prefsState.monthlyReportAlertsEnabled}
                    onChange={(e) =>
                      setPrefsState({
                        ...prefsState,
                        monthlyReportAlertsEnabled: e.target.checked,
                      })
                    }
                  />
                  Monthly report notifications
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={prefsState.familyActivityAlertsEnabled}
                    onChange={(e) =>
                      setPrefsState({
                        ...prefsState,
                        familyActivityAlertsEnabled: e.target.checked,
                      })
                    }
                  />
                  Family activity alerts
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 max-w-lg">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Reminder Time</label>
                  <Input
                    type="time"
                    value={prefsState.reminderTime}
                    onChange={(e) =>
                      setPrefsState({ ...prefsState, reminderTime: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Timezone</label>
                  <Input
                    value={prefsState.timezone}
                    onChange={(e) =>
                      setPrefsState({ ...prefsState, timezone: e.target.value })
                    }
                  />
                </div>
              </div>

              <Button type="submit">Save Notification Settings</Button>
            </form>
          </Card>
        )}

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Notification History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-muted">
                <tr>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2 pr-3">Recipient</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-3 font-medium">{item.eventType}</td>
                    <td className="py-2 pr-3">{item.channel}</td>
                    <td className="py-2 pr-3 truncate max-w-[160px]">{item.recipient}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={item.status === 'SENT' ? 'success' : 'danger'}>
                        {item.status}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3">{formatShortDate(item.createdAt)}</td>
                    <td className="py-2 text-muted">{item.failureReason ?? 'Delivered'}</td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-muted">
                      No notification attempts recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

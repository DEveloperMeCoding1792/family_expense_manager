'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Mail, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardListSkeleton,
  Input,
  ToggleSwitch,
} from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { requestBrowserFcmToken } from '@/lib/firebase-client';
import { formatShortDate } from '@/lib/format';

interface NotificationPreferences {
  id?: string;
  userId?: string;
  familyGroupId?: string | null;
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

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);
  const [prefsDraft, setPrefsDraft] = useState<NotificationPreferences | null>(null);
  const [busyPush, setBusyPush] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [markingNoExp, setMarkingNoExp] = useState(false);
  const [snoozing, setSnoozing] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const { data: status } = useQuery({
    queryKey: ['notification-provider-status'],
    queryFn: () =>
      apiRequest<{ pushConfigured: boolean; emailConfigured: boolean }>('/notifications/status'),
  });

  const { data: prefs, isLoading: prefsLoading } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => apiRequest<NotificationPreferences>('/notifications/preferences'),
  });

  const { data: devices = [], isLoading: devicesLoading } = useQuery({
    queryKey: ['notification-subscriptions'],
    queryFn: () => apiRequest<DeviceSubscription[]>('/notifications/subscriptions'),
  });

  const { data: history = [], isLoading: historyLoading } = useQuery({
    queryKey: ['notification-history'],
    queryFn: () => apiRequest<NotificationLogItem[]>('/notifications/history'),
  });

  const prefsState = prefsDraft ?? prefs ?? null;
  const setPrefsState = (next: NotificationPreferences) => setPrefsDraft(next);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefsState) return;
    setSavingPrefs(true);
    setFeedback(null);
    try {
      const payload = {
        ...(prefsState.familyGroupId ? { familyGroupId: prefsState.familyGroupId } : {}),
        pushEnabled: Boolean(prefsState.pushEnabled),
        emailEnabled: Boolean(prefsState.emailEnabled),
        dailyReminderEnabled: Boolean(prefsState.dailyReminderEnabled),
        reminderTime: (prefsState.reminderTime || '21:00').slice(0, 5),
        reminderDays: Array.isArray(prefsState.reminderDays)
          ? prefsState.reminderDays
          : [0, 1, 2, 3, 4, 5, 6],
        timezone: (prefsState.timezone || 'Asia/Kolkata').trim(),
        budgetAlertsEnabled: Boolean(prefsState.budgetAlertsEnabled),
        monthlyReportAlertsEnabled: Boolean(prefsState.monthlyReportAlertsEnabled),
        familyActivityAlertsEnabled: Boolean(prefsState.familyActivityAlertsEnabled),
      };
      await apiRequest('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await queryClient.invalidateQueries({ queryKey: ['notification-preferences'] });
      setPrefsDraft(null);
      setFeedback({ tone: 'success', msg: 'Notification preferences saved.' });
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSavingPrefs(false);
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
    setTestingPush(true);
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
    } finally {
      setTestingPush(false);
    }
  };

  const handleTestEmail = async () => {
    setTestingEmail(true);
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
    } finally {
      setTestingEmail(false);
    }
  };

  const handleNoExpenseToday = async () => {
    setMarkingNoExp(true);
    setFeedback(null);
    try {
      await apiRequest('/notifications/daily-status/no-expense', { method: 'POST' });
      setFeedback({ tone: 'success', msg: 'Marked no expense today — today’s reminder skipped!' });
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Action failed' });
    } finally {
      setMarkingNoExp(false);
    }
  };

  const handleSnooze = async () => {
    setSnoozing(true);
    setFeedback(null);
    try {
      await apiRequest('/notifications/daily-status/snooze', { method: 'POST' });
      setFeedback({ tone: 'success', msg: 'Reminder snoozed for 2 hours.' });
    } catch (err) {
      setFeedback({ tone: 'error', msg: err instanceof Error ? err.message : 'Snooze failed' });
    } finally {
      setSnoozing(false);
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
              <Button
                loading={busyPush}
                loadingText="Enabling..."
                onClick={() => void handleEnableBrowserPush()}
              >
                Enable Notifications
              </Button>
              <Button
                variant="outline"
                loading={testingPush}
                loadingText="Sending..."
                onClick={() => void handleTestPush()}
              >
                <Send className="h-4 w-4" />
                Test Push Notification
              </Button>
            </div>
            {devicesLoading ? (
              <CardListSkeleton count={1} />
            ) : devices.length > 0 ? (
              <div className="divide-y divide-border pt-2">
                {devices.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-2 text-xs">
                    <span className="truncate">{d.deviceLabel ?? 'Web Device'}</span>
                    <Button
                      variant="ghost"
                      className="p-1.5 text-danger"
                      loading={revokingId === d.id}
                      onClick={() => {
                        setRevokingId(d.id);
                        void apiRequest(`/notifications/subscriptions/${d.id}`, {
                          method: 'DELETE',
                        })
                          .then(() =>
                            queryClient.invalidateQueries({
                              queryKey: ['notification-subscriptions'],
                            }),
                          )
                          .finally(() => setRevokingId(null));
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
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
            <p className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11px] text-muted dark:border-slate-800 dark:bg-slate-950/50">
              Note: Without a verified custom domain &amp; <code className="font-mono">EMAIL_FROM</code> on Resend, test emails only deliver to the Resend account owner&apos;s email.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                loading={testingEmail}
                loadingText="Sending..."
                onClick={() => void handleTestEmail()}
              >
                <Mail className="h-4 w-4" />
                Test Email
              </Button>
              <Button
                variant="outline"
                loading={markingNoExp}
                loadingText="Saving..."
                onClick={() => void handleNoExpenseToday()}
              >
                No Expense Today
              </Button>
              <Button
                variant="outline"
                loading={snoozing}
                loadingText="Snoozing..."
                onClick={() => void handleSnooze()}
              >
                Remind Me Later
              </Button>
            </div>
          </Card>
        </div>

        {prefsLoading ? (
          <CardListSkeleton count={2} />
        ) : prefsState ? (
          <Card className="space-y-4">
            <h2 className="text-base font-bold">Preferences & Daily Schedule</h2>
            <form onSubmit={(e) => void handleSavePreferences(e)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <ToggleSwitch
                    checked={prefsState.pushEnabled}
                    onChange={(next) =>
                      setPrefsState({ ...prefsState, pushEnabled: next })
                    }
                    label="Push notifications"
                    description="Browser & PWA alerts"
                  />
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <ToggleSwitch
                    checked={prefsState.emailEnabled}
                    onChange={(next) =>
                      setPrefsState({ ...prefsState, emailEnabled: next })
                    }
                    label="Email notifications"
                    description="Resend email summaries"
                  />
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <ToggleSwitch
                    checked={prefsState.dailyReminderEnabled}
                    onChange={(next) =>
                      setPrefsState({ ...prefsState, dailyReminderEnabled: next })
                    }
                    label="Daily expense reminder"
                    description="Evening entry prompt"
                  />
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <ToggleSwitch
                    checked={prefsState.budgetAlertsEnabled}
                    onChange={(next) =>
                      setPrefsState({ ...prefsState, budgetAlertsEnabled: next })
                    }
                    label="Budget threshold alerts"
                    description="80% & 100% warnings"
                  />
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <ToggleSwitch
                    checked={prefsState.monthlyReportAlertsEnabled}
                    onChange={(next) =>
                      setPrefsState({
                        ...prefsState,
                        monthlyReportAlertsEnabled: next,
                      })
                    }
                    label="Monthly report alerts"
                    description="1st-of-month PDF notices"
                  />
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <ToggleSwitch
                    checked={prefsState.familyActivityAlertsEnabled}
                    onChange={(next) =>
                      setPrefsState({
                        ...prefsState,
                        familyActivityAlertsEnabled: next,
                      })
                    }
                    label="Family activity alerts"
                    description="Invites & member updates"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold">Reminder Days</label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((dayLabel, idx) => {
                    const active = prefsState.reminderDays.includes(idx);
                    return (
                      <button
                        key={dayLabel}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? prefsState.reminderDays.filter((d) => d !== idx)
                            : [...prefsState.reminderDays, idx].sort();
                          setPrefsState({ ...prefsState, reminderDays: next });
                        }}
                        className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-border bg-surface text-muted'
                        }`}
                      >
                        {dayLabel}
                      </button>
                    );
                  })}
                </div>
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

              <Button type="submit" loading={savingPrefs} loadingText="Saving...">
                Save Notification Settings
              </Button>
            </form>
          </Card>
        ) : null}

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Notification History</h2>
          {historyLoading ? (
            <CardListSkeleton count={2} />
          ) : (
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
          )}
        </Card>
      </div>
    </AppShell>
  );
}

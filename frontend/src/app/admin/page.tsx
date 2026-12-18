'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Card,
  CardListSkeleton,
} from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { formatInr, formatShortDate } from '@/lib/format';

interface AdminOverview {
  stats: {
    users: number;
    families: number;
    transactions: number;
    monthlyReports: number;
    notifications: {
      sentEmails: number;
      failedEmails: number;
      sentPushes: number;
      failedPushes: number;
    };
  };
  providers: { pushConfigured: boolean; emailConfigured: boolean };
  schedulerJobs: Array<{
    name: string;
    lastRunAt: string | null;
    lastStatus: string;
    lastSummary?: string;
  }>;
  recentFailedEmails: Array<{ id: string; recipient: string; failureReason: string | null }>;
  recentFailedPushes: Array<{ id: string; recipient: string; failureReason: string | null }>;
  families: Array<{ id: string; name: string; defaultCurrency: string; status: string }>;
  users: Array<{ id: string; fullName: string; email: string; isPlatformAdmin: boolean }>;
  reports: Array<{
    id: string;
    familyName: string;
    year: number;
    month: number;
    totalExpenses: string;
    needsRegeneration: boolean;
  }>;
}

export default function AdminPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform-admin-overview'],
    queryFn: () => apiRequest<AdminOverview>('/admin/overview'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Platform Administration</h1>
          <p className="text-sm text-muted">
            System health, families, users, background scheduler jobs, and delivery monitoring
          </p>
        </div>

        {isLoading ? (
          <CardListSkeleton count={4} />
        ) : isError ? (
          <AlertBanner
            tone="error"
            message={error instanceof Error ? error.message : 'Platform admin access denied'}
          />
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <Card>
                <p className="text-xs text-muted">Users</p>
                <p className="tabular-nums mt-1 text-2xl font-bold">{data.stats.users}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Families</p>
                <p className="tabular-nums mt-1 text-2xl font-bold">{data.stats.families}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Transactions</p>
                <p className="tabular-nums mt-1 text-2xl font-bold">{data.stats.transactions}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Reports Generated</p>
                <p className="tabular-nums mt-1 text-2xl font-bold">{data.stats.monthlyReports}</p>
              </Card>
            </div>

            <Card className="space-y-3">
              <h2 className="text-base font-bold">Background Scheduler Jobs</h2>
              <div className="divide-y divide-border text-sm">
                {data.schedulerJobs.map((job) => (
                  <div key={job.name} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{job.name}</p>
                      <p className="text-xs text-muted">
                        {job.lastSummary ?? 'Awaiting schedule'}
                        {job.lastRunAt ? ` · ${formatShortDate(job.lastRunAt)}` : ''}
                      </p>
                    </div>
                    <Badge tone={job.lastStatus === 'ERROR' ? 'danger' : 'primary'}>
                      {job.lastStatus}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="space-y-2">
                <h2 className="text-base font-bold">
                  Families ({data.families.length})
                </h2>
                <div className="divide-y divide-border text-xs">
                  {data.families.map((f) => (
                    <div key={f.id} className="flex justify-between py-2">
                      <span className="font-medium">{f.name}</span>
                      <Badge>{f.status}</Badge>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-2">
                <h2 className="text-base font-bold">Users ({data.users.length})</h2>
                <div className="divide-y divide-border text-xs">
                  {data.users.map((u) => (
                    <div key={u.id} className="flex justify-between py-2">
                      <span>
                        <strong>{u.fullName}</strong> · {u.email}
                      </span>
                      {u.isPlatformAdmin && <Badge tone="primary">Platform Admin</Badge>}
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="space-y-2">
                <h2 className="text-base font-bold">
                  Failed Emails ({data.stats.notifications.failedEmails})
                </h2>
                {data.recentFailedEmails.length === 0 ? (
                  <p className="text-xs text-muted">No failed emails.</p>
                ) : (
                  data.recentFailedEmails.map((f) => (
                    <p key={f.id} className="text-xs text-danger">
                      {f.recipient}: {f.failureReason}
                    </p>
                  ))
                )}
              </Card>
              <Card className="space-y-2">
                <h2 className="text-base font-bold">
                  Failed Pushes ({data.stats.notifications.failedPushes})
                </h2>
                {data.recentFailedPushes.length === 0 ? (
                  <p className="text-xs text-muted">No failed push deliveries.</p>
                ) : (
                  data.recentFailedPushes.map((f) => (
                    <p key={f.id} className="text-xs text-danger">
                      {f.recipient}: {f.failureReason}
                    </p>
                  ))
                )}
              </Card>
            </div>

            {data.reports.length > 0 && (
              <Card className="space-y-2">
                <h2 className="text-base font-bold">Recent Report Generations</h2>
                <div className="divide-y divide-border text-xs">
                  {data.reports.map((r) => (
                    <div key={r.id} className="flex justify-between py-2">
                      <span>
                        {r.familyName} ({r.year}-{String(r.month).padStart(2, '0')})
                      </span>
                      <span className="tabular-nums font-semibold">
                        {formatInr(r.totalExpenses)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

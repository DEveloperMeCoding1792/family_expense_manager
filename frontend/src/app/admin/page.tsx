'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Badge, Card, Skeleton } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';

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
            System health, background scheduler jobs, and delivery monitoring
          </p>
        </div>

        {isLoading ? (
          <Skeleton className="h-64" />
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
                <p className="mt-1 text-2xl font-bold">{data.stats.users}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Families</p>
                <p className="mt-1 text-2xl font-bold">{data.stats.families}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Transactions</p>
                <p className="mt-1 text-2xl font-bold">{data.stats.transactions}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Reports Generated</p>
                <p className="mt-1 text-2xl font-bold">{data.stats.monthlyReports}</p>
              </Card>
            </div>

            <Card className="space-y-3">
              <h2 className="text-base font-bold">Background Scheduler Jobs</h2>
              <div className="divide-y divide-border text-sm">
                {data.schedulerJobs.map((job) => (
                  <div key={job.name} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{job.name}</p>
                      <p className="text-xs text-muted">{job.lastSummary ?? 'Awaiting schedule'}</p>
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
                  Failed Emails ({data.stats.notifications.failedEmails})
                </h2>
                {data.recentFailedEmails.map((f) => (
                  <p key={f.id} className="text-xs text-danger">
                    {f.recipient}: {f.failureReason}
                  </p>
                ))}
              </Card>
              <Card className="space-y-2">
                <h2 className="text-base font-bold">
                  Failed Pushes ({data.stats.notifications.failedPushes})
                </h2>
                {data.recentFailedPushes.map((f) => (
                  <p key={f.id} className="text-xs text-danger">
                    {f.recipient}: {f.failureReason}
                  </p>
                ))}
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

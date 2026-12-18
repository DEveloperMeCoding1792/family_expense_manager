'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import { clientEnv } from '@/lib/env';

interface HealthPayload {
  status: 'ok' | 'degraded';
  service: string;
  database: {
    status: 'up' | 'down' | 'not_configured';
  };
}

async function fetchBackendHealth(): Promise<HealthPayload> {
  const response = await fetch(`${clientEnv.apiUrl}/health`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return (await response.json()) as HealthPayload;
}

export function ApiStatusBadge() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['backend-health'],
    queryFn: fetchBackendHealth,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted">
        <Activity className="h-3.5 w-3.5 animate-pulse" />
        Checking API connection...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-danger/30 bg-danger/10 px-3.5 py-1.5 text-xs font-medium text-danger">
        <AlertCircle className="h-3.5 w-3.5" />
        API unreachable ({error instanceof Error ? error.message : 'offline'})
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3.5 py-1.5 text-xs font-medium text-success">
      <CheckCircle2 className="h-3.5 w-3.5" />
      API {data?.status.toUpperCase()} · DB {data?.database.status}
    </div>
  );
}

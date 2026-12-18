export function normalizeApiUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return 'http://localhost:4000/api/v1';
  }
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
}

export const clientEnv = {
  apiUrl: normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL),
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? 'Family Expense Manager',
} as const;

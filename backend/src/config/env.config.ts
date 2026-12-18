export interface AppEnvConfig {
  nodeEnv: string;
  port: number;
  appUrl: string;
  frontendUrl: string;
  databaseUrl: string;
  databaseSsl: boolean;
}

export function loadEnvConfig(): AppEnvConfig {
  const port = Number.parseInt(process.env.PORT ?? '4000', 10);

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number.isNaN(port) ? 4000 : port,
    appUrl: process.env.APP_URL ?? `http://localhost:${Number.isNaN(port) ? 4000 : port}`,
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    databaseUrl: process.env.DATABASE_URL ?? '',
    databaseSsl: process.env.DATABASE_SSL === 'true',
  };
}

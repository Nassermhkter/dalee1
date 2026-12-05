import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function isValidPostgresUrl(raw?: string): raw is string {
  const val = (raw || '').trim();
  if (!/^postgres(?:ql)?:\/\//i.test(val)) {
    return false;
  }
  try {
    const parsed = new URL(val);
    return Boolean(parsed.hostname && parsed.pathname && parsed.pathname !== '/');
  } catch {
    return false;
  }
}

export function isDatabaseConfigured(): boolean {
  if (isValidPostgresUrl(process.env.DATABASE_URL)) {
    return true;
  }
  return Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME && process.env.SQL_USER);
}

function resolveSslConfig(connectionString?: string, host?: string): PoolConfig['ssl'] {
  // Unix domain sockets (e.g., /app/cloudsql/...) do not use TCP TLS
  if (host && host.startsWith('/')) {
    return undefined;
  }

  const sslFlag = (process.env.SQL_SSL || '').trim().toLowerCase();
  if (sslFlag === 'false' || sslFlag === '0' || sslFlag === 'disable') {
    return undefined;
  }

  const rejectUnauthorized =
    (process.env.SQL_SSL_REJECT_UNAUTHORIZED || '').trim().toLowerCase() === 'true';

  if (sslFlag === 'true' || sslFlag === '1' || sslFlag === 'require') {
    return { rejectUnauthorized };
  }

  if (connectionString) {
    const lower = connectionString.toLowerCase();
    if (
      lower.includes('sslmode=disable') ||
      lower.includes('localhost') ||
      lower.includes('127.0.0.1')
    ) {
      return undefined;
    }
    return { rejectUnauthorized };
  }

  return undefined;
}

function buildPoolConfig(): PoolConfig {
  const isServerless = Boolean(process.env.VERCEL);
  const rawDatabaseUrl = process.env.DATABASE_URL?.trim();

  if (rawDatabaseUrl) {
    if (isValidPostgresUrl(rawDatabaseUrl)) {
      return {
        connectionString: rawDatabaseUrl,
        ssl: resolveSslConfig(rawDatabaseUrl),
        max: isServerless ? 3 : 10,
        idleTimeoutMillis: isServerless ? 5000 : 10000,
        connectionTimeoutMillis: 15000,
        allowExitOnIdle: isServerless,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000,
      };
    }
    console.warn(
      '[DALEEL DB] Ignoring invalid DATABASE_URL (expected postgresql://user:pass@host:5432/dbname); using SQL_* connection settings.'
    );
  }

  const port = Number(process.env.SQL_PORT);
  const host = process.env.SQL_HOST;
  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : undefined,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    ssl: resolveSslConfig(undefined, host),
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 5000 : 10000,
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: isServerless,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  };
}

function isTransientPoolDisconnect(err: any): boolean {
  const message = String(err?.message || '').toLowerCase();
  const code = String(err?.code || '').toUpperCase();
  return (
    message.includes('connection terminated') ||
    message.includes('terminating connection') ||
    message.includes('server closed the connection') ||
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'EPIPE' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03'
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    if (!isDatabaseConfigured()) {
      console.warn(
        '[DALEEL DB] No database environment variables detected (set DATABASE_URL or SQL_HOST/SQL_USER/SQL_PASSWORD/SQL_DB_NAME).'
      );
    }

    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      if (isTransientPoolDisconnect(err)) {
        console.warn('[DALEEL DB] Idle SQL pool client closed (auto-recycling):', err?.message || err);
        return;
      }
      console.error('Unexpected error on idle SQL pool client:', err?.message || err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
export { pool };


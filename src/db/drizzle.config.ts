import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const rawDatabaseUrl = process.env.DATABASE_URL?.trim() || '';
const databaseUrl = /^postgres(?:ql)?:\/\/.+/i.test(rawDatabaseUrl) ? rawDatabaseUrl : '';
const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;

if (!databaseUrl && (!sqlHost || !sqlDbName || !user || !password)) {
  throw new Error(
    'Set a valid DATABASE_URL (postgresql://...) or (SQL_HOST, SQL_DB_NAME, SQL_ADMIN_USER, SQL_ADMIN_PASSWORD) in environment variables.'
  );
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl
    ? {
        url: databaseUrl,
        ssl:
          databaseUrl.toLowerCase().includes('sslmode=disable') ||
          databaseUrl.includes('localhost') ||
          databaseUrl.includes('127.0.0.1')
            ? false
            : { rejectUnauthorized: false },
      }
    : {
        host: sqlHost!,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl:
          sqlHost && !sqlHost.startsWith('/') && process.env.SQL_SSL === 'true'
            ? { rejectUnauthorized: false }
            : false,
      },
  verbose: true,
});


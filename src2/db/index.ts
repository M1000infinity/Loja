import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlDb?: ReturnType<typeof drizzle>;
};

function createPoolAndDb() {
  // Reuse cached instance when available (important for HMR in dev).
  if (globalForDb.__arenaNextJsPostgresqlDb && globalForDb.__arenaNextJsPostgresqlPool) {
    return { pool: globalForDb.__arenaNextJsPostgresqlPool, db: globalForDb.__arenaNextJsPostgresqlDb };
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is required. Configure a PostgreSQL connection string " +
        "in your environment variables before running the app.",
    );
  }
  const pool =
    globalForDb.__arenaNextJsPostgresqlPool ??
    new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);

  globalForDb.__arenaNextJsPostgresqlPool = pool;
  globalForDb.__arenaNextJsPostgresqlDb = db;

  return { pool, db };
}

/**
 * Proxy preguiçoso: a conexão com o banco só é criada no primeiro uso real.
 * Isso evita que o build do Next.js quebre ao importar módulos que usam `db`
 * quando DATABASE_URL ainda não está definida no ambiente de build.
 */
export const pool = new Proxy({} as Pool, {
  get(_target, prop) {
    const { pool } = createPoolAndDb();
    const val = (pool as any)[prop];
    return typeof val === "function" ? val.bind(pool) : val;
  },
});

export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_target, prop) {
    const { db } = createPoolAndDb();
    const val = (db as any)[prop];
    return typeof val === "function" ? val.bind(db) : val;
  },
});

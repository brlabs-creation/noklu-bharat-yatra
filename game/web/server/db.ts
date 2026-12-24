import "server-only";
import { mkdir, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { env } from "./env";

type Row = Record<string, unknown>;
export type Query = <T extends Row = Row>(text: string, params?: unknown[]) => Promise<T[]>;
export type Db = { query: Query; tx<T>(run: (query: Query) => Promise<T>): Promise<T>; close(): Promise<void> };

const MIGRATIONS = () => join(/*turbopackIgnore: true*/ process.cwd(), process.env.MIGRATIONS_DIR || "game/migrations");

/** Production: any Postgres. Migrations are applied by `npm run db:migrate`, never by a web request. */
async function openPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  // Supabase's pooler does not keep prepared statements between queries.
  const sql = postgres(url, { prepare: false, max: 5, idle_timeout: 30, connect_timeout: 8, onnotice: () => {} });
  type Runner = { unsafe: typeof sql.unsafe };
  const on = (runner: Runner): Query => async (text, params = []) => [...(await runner.unsafe(text, params as never[]))] as never;
  return {
    query: on(sql),
    tx: (run) => sql.begin((inner) => run(on(inner as unknown as Runner))) as never,
    close: () => sql.end({ timeout: 2 }),
  };
}

/** Your own computer: real Postgres compiled to WebAssembly, stored in a folder. One process may use it at a time. */
async function openLocal(dir: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (!dir.startsWith("memory://")) await mkdir(dir, { recursive: true });
  const lite = await PGlite.create(dir);
  type Runner = Pick<typeof lite, "query" | "exec">;
  await lite.exec("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now()); alter table schema_migrations enable row level security");
  const done = new Set((await lite.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name));
  const files = (await readdir(MIGRATIONS())).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const text = await readFile(join(MIGRATIONS(), file), "utf8");
    await lite.transaction(async (tx) => {
      await tx.exec(text);
      await tx.query("insert into schema_migrations (name) values ($1)", [file]);
    });
  }
  const on = (runner: Runner): Query => async (text, params = []) => (await runner.query(text, params)).rows as never;
  return { query: on(lite), tx: (run) => lite.transaction((inner) => run(on(inner as unknown as Runner))) as never, close: () => lite.close() };
}

export async function openDb(): Promise<Db> {
  if (env.databaseUrl) return openPostgres(env.databaseUrl);
  // Vercel keeps no files between requests, so results would vanish without a word.
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set");
  return openLocal(env.localDatabaseDir);
}

/** Kept on globalThis, because development reloads this module and the local database allows one owner. */
const box = globalThis as unknown as { autoChaosDb?: Promise<Db> };

export function db(): Promise<Db> {
  box.autoChaosDb ??= openDb().catch((error: unknown) => {
    box.autoChaosDb = undefined;
    throw error;
  });
  return box.autoChaosDb;
}

/** For JSON columns. Going through text keeps both drivers from encoding it twice. */
export const json = (value: unknown) => JSON.stringify(value ?? null);

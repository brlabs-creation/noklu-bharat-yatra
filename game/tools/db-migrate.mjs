/** Applies new files from game/migrations to DATABASE_URL, each in its own transaction and only once. */
import { readFileSync, readdirSync } from "node:fs";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. The built-in local database needs no migration command.");
  process.exit(1);
}
const dir = new URL("../migrations/", import.meta.url);
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
try {
  await sql.unsafe("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now()); alter table schema_migrations enable row level security");
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const fresh = await sql.begin(async (tx) => {
      // Two deployments at once take turns.
      await tx`lock table schema_migrations in exclusive mode`;
      if ((await tx`select 1 from schema_migrations where name = ${name}`).length) return false;
      await tx.unsafe(readFileSync(new URL(name, dir), "utf8"));
      await tx`insert into schema_migrations (name) values (${name})`;
      return true;
    });
    console.log(`${fresh ? "applied" : "already there"}  ${name}`);
  }
} finally {
  await sql.end();
}

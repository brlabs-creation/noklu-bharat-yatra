/** Shared by the tests: loads the site's TypeScript without Next, and runs the migration on a real Postgres in memory. */
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const root = new URL("../", import.meta.url);

/** What the stand-ins for Next saw, or should answer. */
export const next = (globalThis.nextStandIn = { cacheLives: [], headers: {} });

const standIns = {
  "server-only": "",
  "next/cache": "export const cacheLife = (life) => { nextStandIn.cacheLives.push(life) };",
  "next/headers": "export const headers = async () => new Headers(nextStandIn.headers);",
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier in standIns) return { url: `data:text/javascript,${encodeURIComponent(standIns[specifier])}`, shortCircuit: true };
    const parent = context.parentURL ?? "";
    const own = parent.startsWith(new URL("src/", root).href);
    if (!specifier.startsWith("@/") && !(own && specifier.startsWith("."))) return nextResolve(specifier, context);
    const plain = specifier.startsWith("@/") ? new URL(`src/${specifier.slice(2)}`, root) : new URL(specifier, parent);
    const file = existsSync(plain) ? plain : new URL(`${plain.href}.ts`);
    // The tag travels down the imports, so every load() gets its own copy of each module.
    file.search = own ? new URL(parent).search : "";
    return { url: file.href, shortCircuit: true };
  },
});

const unset = { SITE_PREVIEW: "", SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "", SUPABASE_SECRET_KEY: "", RATE_LIMIT_SECRET: "" };
let loads = 0;

/** A fresh copy of one of the site's modules, as if it had been built with this environment. */
export function load(path, env = {}) {
  Object.assign(process.env, unset, env);
  return import(new URL(`src/${path}?load=${++loads}`, root).href);
}

/** The copy of another module that the last load() is using. */
export const sibling = (path) => import(new URL(`src/${path}?load=${loads}`, root).href);

export const live = { SITE_PREVIEW: "0" };
export const preview = { SITE_PREVIEW: "1" };
export const keys = {
  SUPABASE_URL: "https://project.supabase.test/",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
  RATE_LIMIT_SECRET: "a secret only the tests know",
};

export const read = (path) => readFileSync(new URL(path, root), "utf8");

/** Collects what is logged while `run` goes, and keeps it off the screen. */
export async function logged(run) {
  const { error } = console;
  const lines = [];
  console.error = (...parts) => lines.push(parts.join(" "));
  try {
    return { result: await run(), log: lines.join("\n") };
  } finally {
    console.error = error;
  }
}

/** Postgres set up the way a new Supabase project is, with the migration run by an owner who is not a superuser. */
export async function startDatabase() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create role dashboard nologin bypassrls;
    grant create on database postgres to dashboard;
    grant all on schema public to dashboard;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges for role dashboard in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges for role dashboard in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges for role dashboard in schema public grant all on sequences to anon, authenticated, service_role;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    grant usage on schema storage to dashboard;
    grant all on storage.buckets to dashboard;
    set role dashboard;
  `);
  await db.exec(read("supabase/migrations/0001_campaign.sql"));

  /** Runs one statement as a role, alone: PGlite has one connection, so the role is set and dropped in one transaction. */
  const as = (role, sql, values) =>
    db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      return (await tx.query(sql, values)).rows;
    });
  return { db, as, /** As the team does in the Table Editor. */ team: (sql, values) => as("dashboard", sql, values) };
}

/** Just enough of Supabase's API in front of that database: the key picks the role, the path becomes a query. */
export function dataApi({ as }) {
  const requests = [];
  const roles = { [keys.SUPABASE_PUBLISHABLE_KEY]: "anon", [keys.SUPABASE_SECRET_KEY]: "service_role" };
  const fetch = async (url, { method, headers, body }) => {
    requests.push({ url, method, headers, body });
    const { pathname, searchParams } = new URL(url);
    const path = pathname.replace("/rest/v1/", "");
    const role = roles[headers.apikey];
    try {
      if (path.startsWith("rpc/")) {
        const given = Object.entries(JSON.parse(body));
        const list = given.map(([name], i) => `${name} => $${i + 1}`).join(", ");
        const [row] = await as(role, `select public.${path.slice(4)}(${list}) as answer`, given.map(([, value]) => value));
        return Response.json(row.answer);
      }
      const order = searchParams.get("order")?.replace(".", " ");
      const query = `select ${searchParams.get("select")} from public.${path}${order ? ` order by ${order}` : ""}`;
      const [row] = await as(role, `select coalesce(json_agg(found), '[]') as rows from (${query}) as found`);
      return Response.json(row.rows);
    } catch (error) {
      return Response.json({ code: error.code, message: error.message }, { status: 400 });
    }
  };
  return { fetch, requests };
}

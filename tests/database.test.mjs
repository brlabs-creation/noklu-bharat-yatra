// node --test tests/*.test.mjs
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { load, read, startDatabase } from "./support.mjs";

let as, team;
before(async () => ({ as, team } = await startDatabase()));

const outsiders = ["anon", "authenticated"];
const denied = { code: "42501" };
const order = { order: "NK-1024", phone: "+91 98765 43210" };

const verify = async ({ order, phone, visitor = "visitor-a" }) =>
  (await as("service_role", "select public.verify_order($1, $2, $3) as answer", [order, phone, visitor]))[0].answer;
const submit = async ({ order, phone, visitor = "visitor-a", body = "Order chai in Tamil" }) =>
  (await as("service_role", "select public.submit_dare($1, $2, $3, $4) as answer", [order, phone, visitor, body]))[0].answer;

beforeEach(async () => {
  for (const table of ["private.dares", "private.attempts", "private.buyers"]) await team(`delete from ${table}`);
  await team("update public.site_status set preorder_count = null, current_stop = null, dares_open = true");
  for (const table of ["stops", "milestones", "postcards", "faqs"]) await team(`delete from public.${table}`);
  await team("insert into private.buyers (order_number, phone) values ($1, $2)", [order.order, order.phone]);
});

test("nothing in either schema is open to more than it should be", async () => {
  const relations = await team(`
    select n.nspname || '.' || c.relname as name, c.relkind, c.relrowsecurity as rls,
      (select coalesce(string_agg(r || ' ' || p, ', ' order by r, p), '')
        from unnest(array['anon', 'authenticated', 'service_role']) r,
          unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) p
        where has_table_privilege(r, c.oid, p)) as rights
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind in ('r', 'v') order by 1`);
  assert.equal(relations.length, 9);
  for (const { name, relkind, rls, rights } of relations) {
    assert.equal(rights, name.startsWith("private.") ? "" : "anon select, authenticated select", name);
    if (relkind === "r") assert.equal(rls, true, `${name} has row level security`);
  }
  assert.deepEqual(
    await team(`
      select r || ' ' || p.proname as open from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon', 'authenticated', 'service_role']) r
      where n.nspname in ('public', 'private') and has_function_privilege(r, p.oid, 'execute') order by 1`),
    [{ open: "service_role submit_dare" }, { open: "service_role verify_order" }],
  );
  assert.deepEqual(await team("select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proconfig is null"), []);
  assert.deepEqual(await team("select r from unnest(array['anon', 'authenticated', 'service_role']) r where has_schema_privilege(r, 'private', 'usage')"), []);
});

test("outsiders cannot read, write or call anything private", async () => {
  await submit(order);
  for (const role of [...outsiders, "service_role"]) {
    for (const table of ["buyers", "attempts", "dares"]) await assert.rejects(as(role, `select * from private.${table}`), denied);
  }
  for (const role of outsiders) {
    await assert.rejects(as(role, "select public.verify_order('NK1024', '9876543210', 'x')"), denied);
    await assert.rejects(as(role, "select public.submit_dare('NK1024', '9876543210', 'x', 'hello')"), denied);
    for (const table of ["site_status", "milestones", "stops", "postcards", "faqs", "approved_dares"]) {
      await assert.rejects(as(role, `delete from public.${table}`), denied);
      await assert.rejects(as(role, `insert into public.${table} default values`), denied);
      if (table !== "approved_dares") await assert.rejects(as(role, `truncate public.${table}`), denied);
    }
    await assert.rejects(as(role, "update public.site_status set preorder_count = 9"), denied);
    await assert.rejects(as(role, "update public.approved_dares set body = 'x'"), denied);
  }
});

test("only approved dares come out, with three safe columns", async () => {
  await team(`insert into private.dares (body, status, became, order_number) values
    ('waiting', 'pending', null, 'A1'), ('refused', 'rejected', null, 'A2'), ('painted', 'approved', 'Event', 'A3')`);
  for (const role of outsiders) {
    const rows = await as(role, "select * from public.approved_dares");
    assert.deepEqual(rows.map(({ id, ...rest }) => [typeof id, rest]), [["string", { body: "painted", became: "Event" }]]);
    for (const column of ["order_number", "created_at", "status"]) {
      await assert.rejects(as(role, `select ${column} from public.approved_dares`), { code: "42703" });
    }
  }

  // The layers behind the view: with the schema opened by mistake, the policy and the column grants still hold.
  await team("grant usage on schema private to anon");
  assert.deepEqual(await as("anon", "select body from private.dares"), [{ body: "painted" }]);
  await assert.rejects(as("anon", "select order_number from private.dares"), denied);
  await assert.rejects(as("anon", "select body from private.dares where created_at > now()"), denied);
  await assert.rejects(as("anon", "select * from private.buyers"), denied);
  await team("revoke usage on schema private from anon");
});

test("a visitor cannot fish hidden rows out through errors, counts or plans", async () => {
  await team("insert into private.dares (body, status, order_number) values ('SECRET', 'pending', 'A1'), ('4', 'approved', 'A2')");
  await team("insert into public.faqs values (1, 'SECRET', null, false)");
  // A cast that fails quotes the value it failed on, so it must only ever run on rows the visitor may see.
  assert.deepEqual(await as("anon", "select body::int from public.approved_dares"), [{ body: 4 }]);
  assert.deepEqual(await as("anon", "select 1 / (length(body) - 6) as n from public.approved_dares"), [{ n: 0 }]);
  assert.deepEqual(await as("anon", "select question::int from public.faqs"), []);
  assert.deepEqual(await as("anon", "select count(*)::int as n from public.approved_dares"), [{ n: 1 }]);
  await team("analyze private.dares, public.faqs");
  assert.deepEqual(await as("anon", "select * from pg_stats where tablename in ('dares', 'faqs', 'buyers')"), []);
});

test("drafts stay private and published rows need what the page shows", async () => {
  await team("insert into public.milestones values (100, 'Draft', false), (250, 'Live', true)");
  await team("insert into public.faqs values (1, 'Draft?', null, false), (2, 'Live?', 'Yes', true)");
  await team("insert into public.stops values (10, 'Draft', 20, 77, null, null, false), (20, 'Live', 21, 77, '2 January', 'Jelly', true)");
  await team("insert into public.postcards (city, happened_on, note, published) values ('Draft', '2027-01-02', 'x', false), ('Live', '2027-01-03', 'y', true)");
  assert.deepEqual(await as("anon", "select reward from public.milestones"), [{ reward: "Live" }]);
  assert.deepEqual(await as("anon", "select question from public.faqs"), [{ question: "Live?" }]);
  assert.deepEqual(await as("anon", "select city from public.stops"), [{ city: "Live" }]);
  assert.deepEqual(await as("anon", "select city from public.postcards"), [{ city: "Live" }]);

  const refused = { code: "23514" };
  await assert.rejects(team("update public.faqs set published = true where position = 1"), refused);
  await assert.rejects(team("update public.stops set published = true where position = 10"), refused);
  await assert.rejects(team("insert into public.stops (position, city, lat, lon) values (30, 'Swapped', 77, 28)"), refused);
  const photo = (path, alt) => team("insert into public.postcards (city, happened_on, note, photo_path, photo_width, photo_height, photo_alt) values ('Delhi', '2027-01-07', 'Fog', $1, 100, 80, $2)", [path, alt]);
  await assert.rejects(photo("delhi/fog.webp", null), refused);
  await assert.rejects(photo("https://elsewhere.example/fog.webp", "Fog"), refused);
  await photo("delhi/fog.webp", "Fog on the road");
});

test("site_status keeps one row and dates its own changes", async () => {
  const status = async () => (await as("anon", "select * from public.site_status"))[0];
  await assert.rejects(team("insert into public.site_status default values"), { code: "23505" });
  await assert.rejects(team("insert into public.site_status (id) values (false)"), { code: "23514" });
  assert.equal((await status()).preorder_updated_at, null);

  await team("insert into public.stops (position, city, lat, lon) values (10, 'Jammu', 32.73, 74.87)");
  await team("update public.site_status set preorder_count = 12");
  const counted = await status();
  assert.ok(counted.preorder_updated_at instanceof Date);
  assert.equal(counted.stop_updated_at, null);

  await team("update public.site_status set current_stop = 10, preorder_updated_at = '2001-01-01'");
  const moved = await status();
  assert.ok(moved.stop_updated_at instanceof Date);
  assert.deepEqual(moved.preorder_updated_at, counted.preorder_updated_at);

  await team("update public.site_status set preorder_count = null");
  assert.equal((await status()).preorder_updated_at, null);
  await assert.rejects(team("update public.site_status set current_stop = 999"), { code: "23503" });
});

test("a phone number is never stored readable, and every way of writing it matches", async () => {
  const written = ["9876543210", "+91 98765 43210", "+91-98765-43210", "09876543210", "919876543210", "0091 9876543210", "(+91) 98765.43210", "'+919876543210"];
  await team("insert into private.buyers (order_number, phone) select 'P' || i, phone from unnest($1::text[]) with ordinality as given (phone, i)", [written]);
  const rows = await team("select * from private.buyers where order_number like 'P%'");
  assert.equal(rows.length, written.length);
  assert.equal(new Set(rows.map((row) => row.phone)).size, written.length, "every row has its own salt");
  assert.doesNotMatch(JSON.stringify(rows), /98765|43210/);
  for (const [i, phone] of written.entries()) {
    assert.equal(await verify({ order: `p-${i + 1}`, phone: "9876543210" }), "ok", phone);
    assert.equal(await verify({ order: " #nk 1024", phone }), "ok", phone);
  }

  await team("update private.buyers set phone = '0 91234 56789' where order_number = 'P1'");
  const [edited] = await team("select phone from private.buyers where order_number = 'P1'");
  assert.match(edited.phone, /^\$2a\$08\$/);
  await team("update private.buyers set problem = null where order_number = 'P1'");
  assert.equal(await verify({ order: "P1", phone: "9123456789" }), "ok", "editing another column leaves the hash alone");
});

test("importing a shop export forgives repeats and blanks, and marks bad phones without failing", async () => {
  await team(`insert into private.buyers (order_number, phone) values
    ('#2001', '9876500001'), ('#2001', null), ('#2001', ''), ('', null), (null, null), ('#2002', null), ('#2003', '9.87654E+09'), ('#2004', '+1 212 555 0100'),
    -- Read as plain digits, these two would become somebody else's number.
    ('#2005', '9.8765432E+09'), ('#2006', '9.198765432e+11')`);
  await team("insert into private.buyers (order_number, phone) values ('#2001', '9876500009'), ('#2002', '9876500002')");
  const rows = await team("select order_number, phone is not null as usable, problem from private.buyers where order_number like '200%' order by 1");
  assert.deepEqual(rows.map((row) => [row.order_number, row.usable, row.problem?.slice(0, 13) ?? null]), [
    ["2001", true, null], ["2002", true, null], ["2003", false, "Not an Indian"], ["2004", false, "Not an Indian"], ["2005", false, "Not an Indian"], ["2006", false, "Not an Indian"],
  ]);
  assert.equal(await verify({ order: "2001", phone: "9876500009" }), "ok", "the newest number wins");
  assert.equal(await verify({ order: "2003", phone: "9876543210" }), "not-found");
  assert.equal(await verify({ order: "2003", phone: "" }), "not-found");
});

test("submit_dare: ok, already-sent, not-found, closed and bad-text", async () => {
  assert.equal(await submit(order), "ok");
  assert.deepEqual(await team("select body, status, became, order_number from private.dares"), [{ body: "Order chai in Tamil", status: "pending", became: null, order_number: "NK1024" }]);
  assert.equal(await submit(order), "already-sent");
  assert.equal(await verify(order), "already-sent");

  assert.equal(await submit({ ...order, phone: "9876543211" }), "not-found");
  assert.equal(await submit({ ...order, order: "NK-9999" }), "not-found");
  assert.equal(await submit({ ...order, order: "" }), "not-found");
  assert.equal((await team("select count(*)::int as n from private.attempts"))[0].n, 3, "failed tries are kept although the call gave a normal answer");

  await team("delete from private.dares");
  for (const body of ["", "   ", null, "x".repeat(401), "turn\u202Eround", "two\nlines"]) assert.equal(await submit({ ...order, body }), "bad-text");
  await team("update public.site_status set dares_open = false");
  assert.equal(await submit(order), "closed");
  assert.equal(await verify(order), "closed");
  assert.equal((await team("select count(*)::int as n from private.dares"))[0].n, 0);
});

test("five failed tries an hour per visitor, whatever the order", async () => {
  for (let i = 0; i < 5; i++) assert.equal(await verify({ order: `X${i}`, phone: order.phone }), "not-found");
  assert.equal(await verify(order), "too-many");
  assert.equal(await submit(order), "too-many");
  assert.equal((await team("select count(*)::int as n from private.attempts"))[0].n, 5, "refused tries do not pile up");
  assert.equal(await verify({ ...order, visitor: "visitor-b" }), "ok");

  await team("update private.attempts set created_at = now() - interval '61 minutes'");
  assert.equal(await verify(order), "ok");
  assert.deepEqual(await team("select * from private.attempts"), [], "old tries are deleted");
});

test("changing address does not help to guess one order's phone", async () => {
  for (let i = 0; i < 10; i++) assert.equal(await verify({ order: order.order, phone: `98765000${10 + i}`, visitor: `v${i}` }), "not-found");
  assert.equal(await verify({ ...order, visitor: "fresh" }), "too-many");
  assert.equal(await verify({ order: "nk 1024", phone: order.phone, visitor: "fresh" }), "too-many", "writing the order differently does not help either");
});

test("two dares at once for one order: one is kept", async () => {
  const answers = await Promise.all([submit({ ...order, body: "first" }), submit({ ...order, body: "second", visitor: "visitor-b" })]);
  assert.deepEqual(answers.sort(), ["already-sent", "ok"]);
  // PGlite has one connection, so those two ran one after the other. The constraint is what holds under real traffic.
  await assert.rejects(team("insert into private.dares (body, order_number) values ('third', 'NK1024')"), { code: "23505", constraint: "one_dare_per_order" });
});

test("an unknown order takes as long to refuse as a wrong phone", async () => {
  const time = async (tried) => {
    const started = performance.now();
    for (let i = 0; i < 4; i++) await verify({ ...tried, visitor: `${tried.order} ${i}` });
    return performance.now() - started;
  };
  await time({ order: "WARM", phone: "9000000000" });
  const [wrongPhone, unknownOrder] = [await time({ order: order.order, phone: "9000000000" }), await time({ order: "NOPE", phone: "9000000000" })];
  assert.ok(unknownOrder > wrongPhone / 3, `${unknownOrder} ms against ${wrongPhone} ms`);
});

test("the site and Postgres remove and refuse the same characters", async () => {
  const { hidden, cleanDare, MAX_CODE_POINTS } = await load("lib/server/dare-text.ts");
  // Every code point there is, except the surrogates Postgres cannot hold.
  const [{ refused }] = await team(`
    select array_agg(i order by i) as refused from generate_series(1, 1114111) i
    where i not between 55296 and 57343 and i <> 32 and not private.dare_ok(chr(i))`);
  const removed = [];
  for (let i = 1; i <= 0x10ffff; i++) if ((i < 0xd800 || i > 0xdfff) && String.fromCodePoint(i).search(hidden) === 0) removed.push(i);
  assert.ok(removed.length > 100);
  assert.deepEqual(refused, removed);

  assert.match(read("supabase/migrations/0001_campaign.sql"), new RegExp(`char_length\\(body\\) <= ${MAX_CODE_POINTS} `));
  const accepted = ["Sing with a stranger's dhol", "  हर ढाबे पर\nएक गाना ", "👨‍👩‍👧 eat jelly 🇮🇳", "क्षत्रिय".repeat(20), "x".repeat(80), "a\u0000b\u202Ec\u200Bd", "e\u0301".repeat(80), "नमस्‍ते \uFEFF दोस्त"];
  for (const typed of accepted) {
    const dare = cleanDare(typed);
    assert.ok(dare.text, `${typed}: ${dare.message}`);
    assert.deepEqual(await team("select private.dare_ok($1) and $1 is nfc normalized as ok", [dare.text]), [{ ok: true }], typed);
  }
});

test("a reviewer can fix the wording, inside the same limits", async () => {
  await submit(order);
  await team("update private.dares set body = 'Order chai in Tamil, politely', status = 'approved', became = 'Event'");
  assert.deepEqual(await as("anon", "select body, became from public.approved_dares"), [{ body: "Order chai in Tamil, politely", became: "Event" }]);
  await assert.rejects(team("update private.dares set body = ' '"), { code: "23514" });
  await assert.rejects(team("update private.dares set became = 'Prize'"), { code: "22P02" });
});

test("the seed runs twice, matches the content file and publishes only confirmed answers", async () => {
  const { faqs, route } = await load("content/campaign.ts");
  const seed = read("supabase/seed.sql").split(";\n").filter((statement) => /insert/.test(statement));
  for (const statement of [...seed, ...seed]) await team(statement);
  assert.deepEqual(await team("select question, answer from public.faqs order by position"), faqs);
  assert.deepEqual(await as("anon", "select question, answer from public.faqs order by position"), faqs.filter((faq) => faq.answer));
  assert.deepEqual(await team("select city, lat, lon from public.stops order by position"), route.stops.map(({ city, lat, lon }) => ({ city, lat, lon })));
  assert.deepEqual(await as("anon", "select * from public.stops"), []);
});

test("the photo bucket exists where Supabase Storage does", async () => {
  assert.deepEqual(await team("select id, public from storage.buckets"), [{ id: "postcards", public: true }]);
});

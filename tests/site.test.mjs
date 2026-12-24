// node --test tests/*.test.mjs
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { dataApi, keys, live, load, logged, next, preview, sibling, startDatabase } from "./support.mjs";

const siteData = "lib/server/site-data.ts";
const actions = "app/actions/dares.ts";
const buyer = { order: "NK-1024", phone: "98765 43210" };
const noNetwork = async () => assert.fail("nothing should be fetched");

beforeEach(() => {
  next.cacheLives.length = 0;
  next.headers = { "x-forwarded-for": "203.0.113.7" };
  globalThis.fetch = noNetwork;
});

/** The sample content, to prove none of it gets out. */
const { postcards, preorders, route, dares, faqs } = await load("content/campaign.ts");
const confirmed = faqs.filter((faq) => faq.answer);
const nothing = { preorders: null, route: null, postcards: { cards: [], sample: false }, faqs: [], dares: { wall: [], sample: false }, daresOpen: false, daresPreview: false };

test("the live site without a database shows confirmed content, and of the samples only the route plan", async () => {
  // Fails on the day a sample is confirmed in campaign.ts. Then this test has to say so too.
  assert.ok(preorders.sample && route.sample && postcards.sample && dares.sample);
  const { getSiteData } = await load(siteData, live);
  assert.deepEqual(await getSiteData(), {
    ...nothing, faqs: confirmed,
    // Marked as a plan, with the auto not on the road yet.
    route: { stops: route.stops, current: -1, updatedAt: null, sample: true },
  });
  assert.deepEqual(next.cacheLives, ["max"]);
});

test("the live site shows content once it is confirmed in the file", async () => {
  const { getSiteData } = await load(siteData, live);
  const content = await sibling("content/campaign.ts");
  content.preorders.sample = false;
  content.route.sample = false;
  const data = await getSiteData();
  assert.deepEqual(data.preorders, { count: preorders.count, updatedAt: null, milestones: preorders.milestones, sample: false });
  assert.equal(data.route.sample, false);
  assert.deepEqual(data.dares.wall, []);
});

test("a preview without a database shows samples, labelled, and the unanswered questions", async () => {
  const { getSiteData } = await load(siteData, preview);
  const data = await getSiteData();
  assert.deepEqual([data.preorders.sample, data.route.sample, data.postcards.sample, data.dares.sample], [true, true, true, true]);
  assert.equal(data.preorders.count, preorders.count);
  assert.equal(data.route.current, route.current);
  assert.deepEqual(data.faqs, faqs);
  assert.equal(data.daresOpen, true);
  assert.equal(data.daresPreview, true);
});

test("with a database, the page gets what the team published and nothing else", async () => {
  const database = await startDatabase();
  const { team } = database;
  const api = dataApi(database);
  globalThis.fetch = api.fetch;

  // An empty database is an empty page, in previews as well.
  for (const mode of [live, preview]) assert.deepEqual(await (await load(siteData, { ...mode, ...keys })).getSiteData(), nothing);

  const { getSiteData } = await load(siteData, { ...live, ...keys });
  await team("insert into public.stops values (10, 'Jammu', 32.73, 74.87, '2 January', 'Off we go', true), (20, 'Delhi', 28.61, 77.21, '7 January', 'Fog', true), (30, 'Secret', 20, 77, null, null, false)");
  await team("insert into public.milestones values (250, 'Bells', true), (100, 'Karaoke', true), (500, 'Draft', false)");
  await team("insert into public.faqs values (1, 'When?', 'January', true), (2, 'Why?', null, false)");
  await team(`insert into public.postcards (city, happened_on, note, photo_path, photo_width, photo_height, photo_alt, published) values
    ('Jammu', '2027-01-02', 'Engine on', null, null, null, null, true), ('Delhi', '2027-01-07', 'Fog', 'delhi/fog & chai.webp', 1200, 800, 'Fog on the road', true)`);
  await team("insert into private.dares (body, status, became, order_number) values ('Sing', 'approved', 'Event', 'A1'), ('Dance', 'approved', null, 'A2'), ('Hidden', 'pending', null, 'A3')");

  let data = await getSiteData();
  assert.equal(data.preorders, null, "no count yet, so pre-orders are coming soon");
  assert.equal(data.route.current, -1, "the auto has not set off");
  assert.equal(data.route.updatedAt, null);
  assert.equal(data.daresOpen, false);

  await team("update public.site_status set preorder_count = 120, current_stop = 20, dares_open = true");
  data = await getSiteData();
  assert.equal(data.preorders.count, 120);
  assert.ok(Date.parse(data.preorders.updatedAt) > 0);
  assert.deepEqual(data.preorders.milestones, [{ goal: 100, reward: "Karaoke" }, { goal: 250, reward: "Bells" }]);
  assert.equal(data.route.current, 1);
  assert.deepEqual(data.route.stops[0], { city: "Jammu", lat: 32.73, lon: 74.87, date: "2 January", happening: "Off we go" });
  assert.equal(data.route.stops.length, 2);
  const cards = data.postcards.cards.map(({ id, ...card }) => (assert.ok(id), card));
  assert.deepEqual(cards, [
    { city: "Delhi", date: "2027-01-07", note: "Fog", photo: { src: "https://project.supabase.test/storage/v1/object/public/postcards/delhi/fog%20%26%20chai.webp", width: 1200, height: 800, alt: "Fog on the road" } },
    { city: "Jammu", date: "2027-01-02", note: "Engine on" },
  ]);
  assert.deepEqual(data.faqs, [{ question: "When?", answer: "January" }]);
  assert.deepEqual(data.dares.wall.toSorted((a, b) => a.text.localeCompare(b.text)), [{ text: "Dance" }, { text: "Sing", became: "Event" }]);
  assert.equal(data.daresOpen, true);
  assert.ok(next.cacheLives.every((life) => life.revalidate === 60 && life.expire === 300));

  // The auto is at a stop that was taken down: name no city, and do not say the trip has not begun.
  await team("update public.stops set published = false where position = 20");
  await team("insert into public.stops values (40, 'Pune', 18.52, 73.86, '18 January', 'Dares', true)");
  assert.equal((await getSiteData()).route, null);

  for (const { method, headers } of api.requests) {
    assert.equal(method, "GET");
    assert.deepEqual(headers, { apikey: keys.SUPABASE_PUBLISHABLE_KEY }, "public reads never carry the secret key, and never a bearer token");
  }
});

test("a failed read empties its own piece only, is tried again soon, and never brings samples", async () => {
  const rows = { site_status: [{ preorder_count: 5, preorder_updated_at: null, current_stop: null, stop_updated_at: null, dares_open: true }], faqs: [{ question: "Q", answer: "A" }] };
  const table = (url) => new URL(url).pathname.split("/").at(-1);
  const failures = [
    async () => { throw new TypeError("fetch failed"); },
    async () => { throw new DOMException("slow", "TimeoutError"); },
    async () => Response.json({ code: "42501", message: "permission denied for 9876543210" }, { status: 403 }),
    async () => new Response("<html>gateway</html>", { status: 502 }),
    async () => new Response("<html>not json</html>"),
    async () => Response.json({ not: "rows" }),
  ];
  for (const fail of failures) {
    next.cacheLives.length = 0;
    globalThis.fetch = async (url) => (rows[table(url)] ? Response.json(rows[table(url)]) : fail());
    const { getSiteData } = await load(siteData, { ...live, ...keys });
    const { result, log } = await logged(getSiteData);
    assert.deepEqual(result, { ...nothing, preorders: { count: 5, updatedAt: null, milestones: [], sample: false }, faqs: rows.faqs, daresOpen: true });
    assert.equal(next.cacheLives[0].revalidate, 10);
    assert.doesNotMatch(log, /9876543210|sb_|html/);
  }

  globalThis.fetch = failures[0];
  for (const mode of [live, preview]) {
    const { getSiteData } = await load(siteData, { ...mode, ...keys });
    assert.deepEqual((await logged(getSiteData)).result, nothing);
  }
});

test("a read that fails after a good one keeps the good one, for an hour at most", async (t) => {
  const { getSiteData } = await load(siteData, { ...live, ...keys });
  globalThis.fetch = async (url) => Response.json(url.includes("/faqs") ? [{ question: "Q", answer: "A" }] : []);
  await getSiteData();
  globalThis.fetch = async () => new Response("", { status: 500 });
  assert.deepEqual((await logged(getSiteData)).result.faqs, [{ question: "Q", answer: "A" }]);
  assert.equal(next.cacheLives.at(-1).revalidate, 10);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 61 * 60 * 1000 });
  assert.deepEqual((await logged(getSiteData)).result.faqs, []);
});

test("cleanDare: tidies one line, counts letters as people do, and turns contact details away", async () => {
  const { cleanDare } = await load("lib/server/dare-text.ts");
  const ok = {
    "  Sing \r\n\n one   song ": "Sing one song",
    "no\u202Eitcerid\u2066 tricks\u0007": "noitcerid tricks",
    "Cafe\u0301 stop": "Caf\u00e9 stop",
    "lone \ud800 half": "lone half",
    "हर ढाबे पर एक गाना": "हर ढाबे पर एक गाना",
    "👨‍👩‍👧 dance": "👨‍👩‍👧 dance",
    "Stop.Then honk 3.5 times at 10.30 pm": "Stop.Then honk 3.5 times at 10.30 pm",
    "Honk 1000 times in 27 days across 16 cities": "Honk 1000 times in 27 days across 16 cities",
  };
  for (const [typed, text] of Object.entries(ok)) assert.deepEqual(cleanDare(typed), { text });
  assert.equal(cleanDare("ह".repeat(80)).text.length, 80);

  const refused = [
    [undefined, /Write/], [42, /Write/], [{}, /Write/], ["", /Write/], [" \n\t ", /Write/], ["\u200D\u200D", /Write/],
    // Letters and symbols that draw nothing, so the reviewer and the wall would see an empty dare.
    ["\u3164", /Write/], ["\u2800\uFFA0\u115F\u1160", /Write/], ["\u{E0100}\u034F", /Write/],
    ["a".repeat(81), /80 letters. This one has 81/], ["a".repeat(100000), /80 letters/], ["👨‍👩‍👧‍👦".repeat(70), /joined emoji/],
    ["see https://x.example", /links/], ["go to noklu.in now", /links/], ["bit.ly/abc", /links/], ["WWW.EXAMPLE", /links/], ["wa.me/919876543210", /links/], ["ｎｏｋｌｕ．ｃｏｍ", /links/], ["noklu.\uFE0Fc\uFE00om", /links/],
    ["mail me@example.com", /email/],
    ["call 9876543210", /phone/], ["98765 43210", /phone/], ["+91-98765-43210", /phone/], ["९८७६५४३२१०", /phone/], ["9.8.7.6.5.4.3.2.1.0", /phone/], ["9\u200D876543210", /phone/], ["９８７６５４３２１０", /phone/], ["❾❽❼❻❺❹❸❷❶❶", /phone/], ["9️⃣ 8️⃣ 7️⃣ 6️⃣ 5️⃣ 4️⃣ 3️⃣ 2️⃣ 1️⃣ 0️⃣", /phone/],
  ];
  for (const [typed, reason] of refused) assert.match(cleanDare(typed).message ?? "accepted", reason, String(typed).slice(0, 40));
});

test("bad input is turned away before anything is looked up, whatever its type", async () => {
  const { checkBuyer, sendDare } = await load(actions, { ...live, ...keys });
  const field = async (result) => [(await result).status, (await result).field];
  for (const junk of [undefined, null, "NK-1024", 7, [], {}, { order: ["NK-1024"], phone: buyer.phone }, { order: " #- ", phone: buyer.phone }, { order: "9".repeat(41), phone: buyer.phone }, { order: "9".repeat(1e6), phone: buyer.phone }]) {
    assert.deepEqual(await field(checkBuyer(junk)), ["bad-input", "order"]);
    assert.deepEqual(await field(sendDare(junk)), ["bad-input", "order"]);
  }
  for (const phone of [undefined, 9876543210, "", "12345", "1234567890", "9".repeat(1e6), { toString: () => "9876543210" }]) {
    assert.deepEqual(await field(checkBuyer({ ...buyer, phone })), ["bad-input", "phone"]);
  }
  assert.deepEqual(await field(sendDare({ ...buyer, text: "call 9876543210" })), ["bad-input", "text"]);
  assert.deepEqual(await field(sendDare({ ...buyer, text: null })), ["bad-input", "text"]);
  assert.deepEqual(await field(sendDare({ ...buyer, text: "Sing", website: "https://spam.example" })), ["bad-input", "website"]);
});

test("without a database the live site says unavailable, and a preview says it is one", async () => {
  const dare = { ...buyer, text: "Sing", website: "" };
  for (const env of [live, { ...live, ...keys, SUPABASE_SECRET_KEY: "" }, { ...preview, ...keys, RATE_LIMIT_SECRET: "" }]) {
    const { checkBuyer, sendDare } = await load(actions, env);
    const { log } = await logged(async () => {
      assert.deepEqual(await checkBuyer(buyer), { status: "unavailable" });
      assert.deepEqual(await sendDare(dare), { status: "unavailable" });
    });
    assert.doesNotMatch(log, /sb_|only the tests know|1024|98765/);
  }
  const { checkBuyer, sendDare } = await load(actions, preview);
  assert.deepEqual(await checkBuyer(buyer), { status: "ok", preview: true });
  assert.deepEqual(await sendDare(dare), { status: "ok", preview: true });
  assert.deepEqual(await checkBuyer({ ...buyer, order: "NK-1" }), { status: "not-found" });
});

test("with a database, a dare goes from the action to the wall", async () => {
  const database = await startDatabase();
  const { team } = database;
  const api = dataApi(database);
  globalThis.fetch = api.fetch;
  const { checkBuyer, sendDare } = await load(actions, { ...live, ...keys });
  await team("insert into private.buyers (order_number, phone) values ('#NK-1024', '+91 98765 43210')");

  const { log } = await logged(async () => {
    assert.deepEqual(await checkBuyer(buyer), { status: "closed" });
    await team("update public.site_status set dares_open = true");
    assert.deepEqual(await checkBuyer({ ...buyer, phone: "9876543211" }), { status: "not-found" });
    assert.deepEqual(await checkBuyer({ ...buyer, order: "NK-9" }), { status: "not-found" });
    assert.deepEqual(await checkBuyer(buyer), { status: "ok" });
    // Characters Postgres refuses would turn into "unavailable" and a try that nobody counts.
    for (const order of ["NK-1024\0", "ＮＫ－１０２４", "\ud800nk 1024\u202E"]) assert.deepEqual(await checkBuyer({ ...buyer, order }), { status: "ok" });
    assert.deepEqual(await checkBuyer({ ...buyer, phone: "98765\0 43210\ud800" }), { status: "ok" });
    assert.deepEqual(await sendDare({ ...buyer, text: " Sing one\nsong " }), { status: "ok" });
    assert.deepEqual(await sendDare({ ...buyer, text: "Again" }), { status: "already-sent" });
  });
  assert.equal(log, "");
  assert.deepEqual(await team("select body, status from private.dares"), [{ body: "Sing one song", status: "pending" }]);

  const visitors = await team("select distinct visitor from private.attempts");
  assert.equal(visitors.length, 1);
  assert.match(visitors[0].visitor, /^[0-9a-f]{64}$/);

  const { getSiteData } = await load(siteData, { ...live, ...keys });
  assert.deepEqual((await getSiteData()).dares.wall, []);
  await team("update private.dares set status = 'approved'");
  assert.deepEqual((await getSiteData()).dares.wall, [{ text: "Sing one song" }]);

  for (let i = 0; i < 3; i++) await sendDare({ ...buyer, order: `NK-${i}`, text: "Sing" });
  assert.deepEqual(await checkBuyer(buyer), { status: "too-many" });
  next.headers = { "x-forwarded-for": "203.0.113.7, 198.51.100.1" };
  assert.deepEqual(await checkBuyer(buyer), { status: "already-sent" }, "the last address in the header is the one that counts");

  for (const { url, headers, body } of api.requests.filter((request) => request.method === "POST")) {
    const { p_order, p_phone } = JSON.parse(body);
    assert.match(`${p_order} ${p_phone}`, /^[A-Za-z0-9]+ \d+$/, "nothing odd reaches the database");
    assert.match(url, /\/rest\/v1\/rpc\/(verify_order|submit_dare)$/, "nothing typed goes in an address");
    assert.deepEqual(headers, { apikey: keys.SUPABASE_SECRET_KEY, "content-type": "application/json" });
  }
});

test("a database that fails says unavailable and logs nothing anyone typed", async () => {
  const { sendDare } = await load(actions, { ...live, ...keys });
  const dare = { ...buyer, text: "Sing loudly" };
  const failures = [
    async () => { throw new Error(`could not send ${JSON.stringify(dare)}`); },
    async () => Response.json({ code: "23505", message: JSON.stringify(dare) }, { status: 409 }),
    async () => Response.json({ code: JSON.stringify(dare) }, { status: 500 }),
    async () => Response.json("something new"),
    async () => Response.json(null),
  ];
  for (const fail of failures) {
    globalThis.fetch = fail;
    const { result, log } = await logged(() => sendDare(dare));
    assert.deepEqual(result, { status: "unavailable" });
    assert.doesNotMatch(log, /NK-?1024|98765|Sing|203\.0|sb_/);
  }
});

test("addresses: one IPv6 network is one visitor", async () => {
  const { network } = await load("lib/server/visitor.ts");
  assert.equal(network("203.0.113.7"), "203.0.113.7");
  assert.equal(network("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(network("2401:4900:1c2a:7f::1"), "2401:4900:1c2a:7f");
  assert.equal(network("2401:4900:1C2A:007f:dead:beef:0:1"), "2401:4900:1c2a:7f");
  assert.equal(network("2401:4900::1"), "2401:4900:0:0");
  assert.equal(network("::1"), "0:0:0:0");
  for (const junk of ["", "unknown", "<script>", "1.2.3.4.5"]) assert.equal(network(junk), "unknown");
});

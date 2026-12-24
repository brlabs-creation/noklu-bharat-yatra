-- NoKlu Bharat Yatra: everything the team edits, and the dares buyers send in.
--
-- Two schemas, on purpose:
--   public   what the website may read. Supabase's Data API (PostgREST) serves this schema to anyone with the
--            publishable key, so every table here has row level security and only published rows come out.
--   private  buyers, dares and attempts. The Data API does not serve this schema at all, whatever a grant or
--            policy says. Do not add it to "Exposed schemas". The Table Editor still shows it: pick "private"
--            in the schema menu. It connects as the owner of these tables, so the team can edit everything.
--
-- The site's server reaches the private tables through two functions only, verify_order and submit_dare. The
-- secret key can call those two and read no table, so a leaked key does not hand over the buyers.
--
-- Supabase gives anon, authenticated and service_role full rights on new things in public, so every object
-- below takes them back and then grants exactly what is needed.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema private;
revoke all on schema private from public, anon, authenticated, service_role;


-- Published content ------------------------------------------------------------------------------------------

create table public.stops (
  -- Leave gaps (10, 20, 30) so a city can be added in between.
  position integer primary key check (position > 0),
  city text not null check (btrim(city) <> ''),
  -- India's own bounds, which also catches the two numbers swapped round.
  lat double precision not null check (lat between 6 and 38),
  lon double precision not null check (lon between 68 and 98),
  date_label text,
  happening text,
  published boolean not null default false,
  constraint published_stop_is_complete check (not published or (btrim(coalesce(date_label, '')) <> '' and btrim(coalesce(happening, '')) <> ''))
);

create table public.site_status (
  -- The only allowed value is true, and it is the primary key, so there can only be one row.
  id boolean primary key default true check (id),
  preorder_count integer check (preorder_count >= 0),
  preorder_updated_at timestamptz,
  current_stop integer references public.stops (position) on update cascade,
  stop_updated_at timestamptz,
  dares_open boolean not null default false
);
insert into public.site_status default values;

create table public.milestones (
  goal integer primary key check (goal > 0),
  reward text not null check (btrim(reward) <> ''),
  published boolean not null default false
);

create table public.postcards (
  id uuid primary key default gen_random_uuid(),
  city text not null check (btrim(city) <> ''),
  happened_on date not null,
  note text not null check (btrim(note) <> ''),
  photo_path text check (btrim(photo_path) <> '' and photo_path !~ '^/|://|\.\.'),
  photo_width integer check (photo_width > 0),
  photo_height integer check (photo_height > 0),
  photo_alt text,
  published boolean not null default false,
  constraint photo_has_size_and_alt_text check (
    photo_path is null or (photo_width is not null and photo_height is not null and btrim(coalesce(photo_alt, '')) <> '')
  )
);

create table public.faqs (
  position integer primary key check (position > 0),
  question text not null check (btrim(question) <> ''),
  answer text,
  published boolean not null default false,
  constraint published_faq_has_an_answer check (not published or btrim(coalesce(answer, '')) <> '')
);

comment on table public.site_status is 'One row. preorder_count and current_stop stay empty until they are real. The two updated_at values set themselves.';
comment on column public.site_status.current_stop is 'The position, from stops, of the city the auto is in. Change it a few hours late, for the crew''s safety. That stop must be published.';
comment on column public.site_status.dares_open is 'Nobody can send a dare until this is true.';
comment on table public.stops is 'Shown when published is true. A published stop needs a date and a happening.';
comment on table public.milestones is 'Shown when published is true, together with a real preorder_count.';
comment on table public.postcards is 'Shown when published is true. A photo needs its size in pixels and alt text.';
comment on column public.postcards.photo_path is 'The file''s path inside the public "postcards" storage bucket, such as delhi/fog.webp. Anyone with the address can open a file there, published or not.';
comment on table public.faqs is 'Shown when published is true. A question cannot be published without an answer.';

create function private.stamp_site_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.preorder_count is distinct from old.preorder_count then
    new.preorder_updated_at := case when new.preorder_count is not null then now() end;
  else
    new.preorder_updated_at := old.preorder_updated_at;
  end if;
  if tg_op = 'INSERT' or new.current_stop is distinct from old.current_stop then
    new.stop_updated_at := case when new.current_stop is not null then now() end;
  else
    new.stop_updated_at := old.stop_updated_at;
  end if;
  return new;
end $$;

create trigger stamp before insert or update on public.site_status
for each row execute function private.stamp_site_status();

alter table public.site_status enable row level security;
alter table public.milestones enable row level security;
alter table public.stops enable row level security;
alter table public.postcards enable row level security;
alter table public.faqs enable row level security;

revoke all on public.site_status, public.milestones, public.stops, public.postcards, public.faqs from public, anon, authenticated, service_role;
grant select on public.site_status, public.milestones, public.stops, public.postcards, public.faqs to anon, authenticated;

create policy "anyone reads the status" on public.site_status for select to anon, authenticated using (true);
create policy "anyone reads published rows" on public.milestones for select to anon, authenticated using (published);
create policy "anyone reads published rows" on public.stops for select to anon, authenticated using (published);
create policy "anyone reads published rows" on public.postcards for select to anon, authenticated using (published);
create policy "anyone reads published rows" on public.faqs for select to anon, authenticated using (published);

-- Postcard photos. Skipped where Supabase Storage does not exist, as in the tests.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('postcards', 'postcards', true, 5242880, array['image/webp', 'image/avif', 'image/jpeg', 'image/png'])
    on conflict (id) do nothing;
  end if;
end $$;


-- Buyers -----------------------------------------------------------------------------------------------------

-- How an order number is stored and compared: "#nk 1024", "NK-1024" and "nk1024" are the same order.
create function private.order_key(typed text) returns text
language sql immutable set search_path = '' as $$
  select nullif(upper(regexp_replace(typed, '[^A-Za-z0-9]', '', 'g')), '')
$$;

-- The ten digits of an Indian mobile number, with or without +91, 0091, 0, spaces and dashes. Null for anything else,
-- and for a spreadsheet's 9.8765432E+09, whose digits would read as somebody else's number.
create function private.mobile(typed text) returns text
language sql immutable set search_path = '' as $$
  select case when digits ~ '^(0091|91|0)?[6-9][0-9]{9}$' and typed !~* '[0-9]e[+-]?[0-9]' then right(digits, 10) end
  from (select regexp_replace(typed, '[^0-9]', '', 'g') as digits) as cleaned
$$;

create table private.buyers (
  order_number text primary key,
  phone text check (phone like '$2_$%'),
  problem text
);

comment on table private.buyers is 'Import the shop''s order export here (Insert, Import data from CSV) with two columns only: order_number and phone. Delete every other column first. Importing the same orders again is safe. Rows with something in "problem" cannot send a dare until the phone is fixed.';

-- The phone is replaced by a bcrypt hash, with its own salt, before the row is written.
--
-- What this protects: nobody reading this table, an export of it or a backup sees a phone number. Two buyers
-- with the same number do not look alike, and there is no way to list the numbers.
-- What it does not: there are only about four billion Indian mobile numbers. Someone who copies the table can
-- try every number against one row. bcrypt turns that into days on a fast graphics card for each buyer, where a
-- plain hash would give up everyone in seconds, but it is a delay and not a wall. The raw numbers also still sit in the shop, in the
-- CSV on whoever's laptop, and in whatever the database logs if an import statement itself fails. So this
-- function does not raise on a bad row, which would write the numbers to that log. It notes the problem instead.
create function private.protect_buyer() returns trigger
language plpgsql set search_path = '' as $$
declare
  digits constant text := private.mobile(new.phone);
begin
  new.order_number := private.order_key(new.order_number);

  if tg_op = 'INSERT' then
    -- Shop exports end in blank rows, and repeat an order once per item with the phone on the first row only.
    if new.order_number is null then return null; end if;
    if exists (select from private.buyers where order_number = new.order_number) then
      if digits is not null then
        update private.buyers set phone = new.phone where order_number = new.order_number;
      end if;
      return null;
    end if;
  elsif new.phone is not distinct from old.phone then
    return new;
  end if;

  new.problem := case
    when digits is not null then null
    when btrim(coalesce(new.phone, '')) = '' then 'No phone number'
    else 'Not an Indian mobile number. If a spreadsheet turned it into something like 9.19E+11, export it as text.'
  end;
  -- 8 is the cost. Each step up doubles the time to guess a number and the time to import a file.
  new.phone := case when digits is not null then extensions.crypt(digits, extensions.gen_salt('bf', 8)) end;
  return new;
end $$;

create trigger protect before insert or update on private.buyers
for each row execute function private.protect_buyer();


-- Dares ------------------------------------------------------------------------------------------------------

-- Enums, so the Table Editor offers a menu instead of a text box.
create type private.dare_status as enum ('pending', 'approved', 'rejected');
create type private.dare_outcome as enum ('Milestone', 'Event');

-- The last line of defence, for reviewers' edits as much as for the site. src/lib/server/dare-text.ts removes the
-- same characters before it sends, counts the 80 letters (Postgres cannot count letters as people do) and turns
-- away links, phone numbers and emails. tests/database.test.mjs checks that the two character lists agree.
create function private.dare_ok(body text) returns boolean
language sql immutable set search_path = '' as $$
  select char_length(body) <= 400 and btrim(body) <> ''
    -- Control characters, and invisible or blank ones that hide text or flip its direction. The two joiners that Hindi and
    -- emoji need, U+200C and U+200D, are allowed.
    and body !~ '[\u0001-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B\u200E\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\uFFF9-\uFFFB\U000E0000-\U000E0FFF]'
$$;

create table private.dares (
  id uuid primary key default gen_random_uuid(),
  body text not null check (private.dare_ok(body)),
  status private.dare_status not null default 'pending',
  became private.dare_outcome,
  order_number text not null,
  created_at timestamptz not null default now(),
  -- DECISION for NoKlu: one dare per order, even if it was rejected. Drop this constraint and the two
  -- "already-sent" lines in check_buyer and submit_dare to change it. To give one buyer another go, delete their row.
  constraint one_dare_per_order unique (order_number)
);

comment on table private.dares is 'Read each dare, fix its wording in body if needed, then set status to approved or rejected. Only approved ones reach the site. Set became once it turns into something real.';

-- The site reads approved dares through a view that runs with the visitor's own rights, so row level security
-- applies to it. A normal view would run as its owner and skip that. anon has rights on four columns and no
-- rights on the schema, so the order number and the time stay out of reach even if one of these layers slips.
alter table private.dares enable row level security;
revoke all on private.dares from public, anon, authenticated, service_role;
grant select (id, body, became, status) on private.dares to anon, authenticated;
create policy "anyone reads approved dares" on private.dares for select to anon, authenticated using (status = 'approved');

create view public.approved_dares with (security_invoker = true) as
  select id, body, became from private.dares where status = 'approved';
revoke all on public.approved_dares from public, anon, authenticated, service_role;
grant select on public.approved_dares to anon, authenticated;


-- Checking an order and sending a dare -----------------------------------------------------------------------

create table private.attempts (
  id bigint generated always as identity primary key,
  -- A keyed hash made by the site's server. The key is never here, so this cannot be turned back into an address.
  visitor text not null,
  order_number text not null,
  created_at timestamptz not null default now()
);
create index attempts_by_visitor on private.attempts (visitor, created_at);
create index attempts_by_order on private.attempts (order_number, created_at);
create index attempts_by_age on private.attempts (created_at);
comment on table private.attempts is 'Failed order checks from the last hour. Older rows are deleted at the next check.';

alter table private.buyers enable row level security;
alter table private.attempts enable row level security;
revoke all on private.buyers, private.attempts from public, anon, authenticated, service_role;

-- Returns a status instead of raising, because raising would roll back the failed try it has just written down.
create function private.check_buyer(p_order text, p_phone text, p_visitor text) returns text
language plpgsql set search_path = '' as $$
declare
  tries_per_visitor constant integer := 5;
  -- Changing address does not help past this many. The cost: someone can keep one real buyer out by failing on
  -- purpose with their order number, for as long as they keep at it.
  tries_per_order constant integer := 10;
  since constant timestamptz := now() - interval '1 hour';
  this_order constant text := coalesce(private.order_key(p_order), '');
  stored text;
begin
  if not coalesce((select dares_open from public.site_status), false) then return 'closed'; end if;

  -- One at a time per visitor and per order, so a burst of parallel guesses cannot all see the same count.
  -- Always taken in this order, so two calls cannot wait for each other.
  perform pg_advisory_xact_lock(1, hashtext(p_visitor));
  perform pg_advisory_xact_lock(2, hashtext(this_order));

  delete from private.attempts where id in (
    select id from private.attempts where created_at < since order by created_at limit 500 for update skip locked
  );

  if (select count(*) from private.attempts where visitor = p_visitor and created_at >= since) >= tries_per_visitor
    or (select count(*) from private.attempts where order_number = this_order and created_at >= since) >= tries_per_order
  then return 'too-many'; end if;

  select phone into stored from private.buyers where order_number = this_order;
  -- An unknown order is compared with a made-up hash, so it takes as long to answer as a wrong phone number.
  if extensions.crypt(coalesce(private.mobile(p_phone), ''), coalesce(stored, '$2a$08$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234')) = stored then
    if exists (select from private.dares where order_number = this_order) then return 'already-sent'; end if;
    return 'ok';
  end if;

  insert into private.attempts (visitor, order_number) values (p_visitor, this_order);
  return 'not-found';
end $$;

create function public.verify_order(p_order text, p_phone text, p_visitor text) returns text
language sql security definer set search_path = '' as $$
  select private.check_buyer(p_order, p_phone, p_visitor)
$$;

create function public.submit_dare(p_order text, p_phone text, p_visitor text, p_body text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  answer constant text := private.check_buyer(p_order, p_phone, p_visitor);
begin
  if answer <> 'ok' then return answer; end if;
  if private.dare_ok(p_body) is not true then return 'bad-text'; end if;

  insert into private.dares (body, order_number) values (p_body, private.order_key(p_order))
  on conflict on constraint one_dare_per_order do nothing;
  if not found then return 'already-sent'; end if;
  return 'ok';
end $$;

-- Every function can be run by everyone until it is taken back.
revoke all on all functions in schema private from public, anon, authenticated, service_role;
revoke all on all sequences in schema private from public, anon, authenticated, service_role;
revoke all on function public.verify_order(text, text, text), public.submit_dare(text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.verify_order(text, text, text), public.submit_dare(text, text, text, text) to service_role;

# Team guide

How to keep the site up to date. You need access to NoKlu's Supabase project, and no code.

Everything here happens in the **Table Editor**. Changes show on the site within a minute or two: refresh twice.

A row only shows when **published** is ticked.

## The auto reaches a new city

1. Open the table `site_status`. It has one row.
2. Set `current_stop` to the city's `position` number from the table `stops`.

Do this **a few hours late**, once the crew has settled or moved on. Never add live location. Leave `current_stop` empty until the trip starts.

## The pre-order count changes

In `site_status`, set `preorder_count`. The site shows the date it was last updated by itself. Never type an estimate. Empty means "coming soon".

Milestones live in the table `milestones`: a number, a reward of up to four words, and published.

## Add or change a city

In `stops`, each city needs a position, name, latitude, longitude, `date_label` (such as `9 January`) and `happening` (one line). Positions go 10, 20, 30, so a new city fits in between. After adding a city that is not on the original list, look at the map on a phone, because names are placed by hand and may need a developer.

## Post a postcard

1. **Storage**, bucket `postcards`: upload the photo (JPG, PNG, WebP or AVIF, up to 5 MB). Only use photos NoKlu took or has permission for, and get a yes from anyone recognisable. A photo there is public to anyone with its address, even before you publish the postcard.
2. Table `postcards`, new row: city, `happened_on`, note, then the photo's path (such as `delhi/fog.jpg`), width and height in pixels, and `photo_alt`, one sentence saying what is in the picture.
3. Tick published.

A postcard can also be words only. Leave the photo boxes empty.

## Answer a question

In `faqs`, fill in `answer` and tick published. A question without an answer cannot be published.

## Dares

Switch the schema menu from `public` to **`private`** to see these tables.

**Let buyers in.** Export orders from the shop as CSV and keep two columns only, named `order_number` and `phone`. Import it into `buyers`. Importing the same orders again is safe. Phone numbers are scrambled as they arrive, so check the `problem` column: a row with something there needs its phone fixed. Delete the CSV afterwards.

**Open the box.** In `site_status`, tick `dares_open`. Untick it to stop.

**Review.** In `dares`, read each row marked `pending`:

- Fix spelling in `body` if you need to.
- Set `status` to `approved` or `rejected`. Nothing shows until it is approved.
- When a dare turns into something real, set `became` to `Milestone` or `Event`.

Reject anything dangerous, illegal or cruel, anything about a private person, and anything with a phone number or address in it, including ones spelled out in words.

**Give someone a second go.** Each order gets one dare. Delete their row to let them send another.

**"Too many tries".** Five wrong tries from one connection, or ten on one order, lock it for an hour. It clears by itself.

## Before launch

- [ ] Every "Launch" item in [founder-decisions.md](founder-decisions.md) is settled
- [ ] One real order imported, one real dare sent, approved and seen on the wall, then removed
- [ ] The live site checked on a real iPhone and a real Android phone, and inside Instagram's browser
- [ ] Privacy, terms, shipping and contact pages linked in `legalLinks`
- [ ] Two people have access to Supabase, both with two-step sign-in
- [ ] Backups are on. Supabase's free plan does not include them, so check the plan

## If something goes wrong

- **The site shows old content:** wait two minutes and refresh twice. If Supabase is down, the site keeps the last good content for up to an hour.
- **A section went empty:** check that its rows are published.
- **Something must come down now:** untick published, or set the dare to `rejected`.
- **A secret key leaked:** replace it in Supabase and in the host's settings, then deploy again.

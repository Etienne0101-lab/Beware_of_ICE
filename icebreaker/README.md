# ICEBreaker — Capacitor app for the Beware of ICE platform

**ICEBreaker** wraps the live Beware of ICE web platform
(`~/workspace/beware-of-ice/`, GitHub Pages build v5) as a standalone
Android + iOS app. App ID: **`com.ecogreen.icebreaker`**
(bundle ID — keep it identical on both platforms; Stephen can change it
before store submission, but it must stay consistent across Android and
iOS, and changing it later means re-creating the store listings).

No analytics. No tracking. No new web features. The site's copy, links,
and phone numbers are byte-identical to the web version.

## What is inside

| Path | What it is |
|---|---|
| `www/` | The site, copied from `~/workspace/beware-of-ice/`: `index.html`, `call.html`, `report.html`, `legal-help.html`, `.nojekyll`, plus `capacitor-bridge.js` (see below) |
| `capacitor.config.ts` | `appId com.ecogreen.icebreaker`, `appName ICEBreaker`, `webDir www`, `androidScheme https` |
| `android/` | Capacitor Android project (Gradle 8.11.1, compileSdk/targetSdk 35, minSdk 23) |
| `ios/` | Capacitor iOS project (`ios/App/App.xcworkspace`) |
| `resources/` | Icon master + all generated sizes + splash screens (see Icons) |
| `dist/` | Built Android artifacts — `ICEBreaker-debug-v1.0.apk` (5,250,013 bytes, sha256 `b82ada3f…`) + `ICEBreaker-release-unsigned-v1.0.aab` from the first successful Actions build (run #3, Dec 5, 2026); `ICEBreaker-debug-v4.apk` (5,318,124 bytes, sha256 `79cccd19…`) + `ICEBreaker-release-unsigned-v4.aab` from the v4 build (run #4, Dec 5, 2026; see Build status) |

## v4 — Dec 5, 2026: Locator, Legal Aid, Court Case, Alerts, Activity Feed

The site grew from 3 tracks to 9 pages. All five new pages mirror the
Template v3 design (same CSS, sticky top/bottom bars, crumbs nav, v4
stamp) and are live in `www/` (synced to Android + iOS public/):

- **`locator.html` — Detainee Locator.** Guided search: A-Number (9 digits,
  0-prepended if 8) or name + country of birth. The search itself runs on
  the official ICE Online Detainee Locator (locator.ice.gov — a federal
  system with no public API), so the page prepares the details and opens
  the locator for the user. On-device watch list (`icebreaker-detainees-v1`).
- **`legal-aid.html` — Legal Aid directory.** ZIP search into the National
  Immigration Legal Services Directory (Immigration Advocates Network —
  the same directory behind ImmigrationLawHelp.org; the ZIP-prefill URL is
  `immigrationadvocates.org/legaldirectory/search?zip=`), plus a built-in
  directory of 10 verified organizations in four categories (legal aid:
  AILA, CLINIC, NIPNLG, EOIR pro bono list; nonprofits: RAICES, NIJC, ACLU,
  CLINIC; agencies: EOIR list; programs: ImmigrationLawHelp.org, IAN,
  Pro Bono Net/Scale Justice). On-device "my list" (`icebreaker-legalaid-v1`).
- **`court.html` — Court Case.** EOIR Automated Case Information Hotline
  1-800-898-7180 (also 240-314-1500, TDD 800-828-1120), 24/7, EN 1 / ES 2,
  with the full menu walkthrough (1 = next hearing, 2 = case processing,
  3 = decision; NOT bond/motions), plus the two online routes (EOIR ACIS at
  acis.eoir.justice.gov/en, ICE portal at portal.ice.gov/eoir). On-device
  case tracker (`icebreaker-cases-v1`).
- **`alerts.html` — Alerts (feed-based, no backend).** See below.
- **`feed.html` — Activity Feed.** Renders `alerts.json` as static HTML
  (search engines can read it) and polls it every 5 minutes for live updates.
- **`alerts.json` / `sitemap.xml` / `robots.txt`.** The feed starts with
  `alerts: []` (no fabricated sightings — honest) and one real update (the
  v4 launch). Sitemap lists all 9 pages; robots allows all.

### Feed alerts now — how they work

No backend, no Firebase, no accounts. The platform team publishes alerts
to `alerts.json` in the repo (each alert: id, area, zip, type
sighting/detention/court/community, title, detail, reported_at, source,
status verified/unverified). The Alerts page:

1. **Subscribes on-device** — ZIP + city/state + alert types, stored in
   localStorage `icebreaker-alerts-v1`. Nothing is sent to a server.
2. **Polls the feed** — fetches `alerts.json` on load and every 5 minutes
   while the page/app is open.
3. **Alerts on match** — when a new alert's ZIP/area matches the
   subscriber's area (and its type is subscribed), the page shows a
   prominent red banner + an alert card, and fires a browser Notification
   if permission was granted. In the app the banner + card are the alert
   (the Notification API is a browser feature; in the WebView it may not
   surface, so the banner is the reliable path).
4. **Report form** — the user composes a sighting report and Copies,
   Shares (Web Share API, copy fallback), or texts it to StopICE
   (877-322-2299). There is **no backend intake yet**: the page does not
   submit anything; the user shares the report with their local
   rapid-response network, and the platform team reviews reports and
   publishes verified ones to the feed.
5. **Verify before you act** — every alert is marked verified or
   unverified; an unverified report is a heads-up, never a fact.

### Push notifications later — the Firebase steps (NOT done in v4)

Full push (alerts that reach the phone even when the app is closed) needs
a Firebase project. Stephen's steps, when he is ready:

1. In the Firebase console (his Google account), create a project
   (e.g. `icebreaker`) — no paid plan needed for FCM.
2. Add an Android app with package name `com.ecogreen.icebreaker` and
   download `google-services.json` into `android/app/`.
3. Add an iOS app with bundle ID `com.ecogreen.icebreaker` and download
   `GoogleService-Info.plist` into `ios/App/App/` (and add it to the Xcode
   project on a Mac).
4. Install the plugin: `npm install @capacitor/push-notifications`
   (do NOT install it before the Firebase project exists), then register
   for push + request permission in the app (wire into
   `capacitor-bridge.js` or a small push module: `PushNotifications.requestPermissions()`,
   `PushNotifications.register()`, listen for `registration` to capture the
   device token).
5. `npx cap sync` (android + ios) and rebuild via GitHub Actions.
6. A sender: something has to call FCM when a new alert lands in
   `alerts.json` — the simplest is a GitHub Action on changes to
   `alerts.json` that sends an FCM message to the subscribed tokens
   (tokens must be stored somewhere the sender can read — that is the
   one piece that needs a real backend or a managed service; a
   no-backend option is to send a topic message per ZIP/area and have
   the app subscribe to its area topic).

Until then, feed alerts (above) are the working system — they need the
page/app open, and the user checking back.

## v5 — Dec 5, 2026: geolocation fix + live Leaflet/OpenStreetMap map

Stephen reported "Use my location" not working on the Alerts page (the
page rendered fine, but the location never filled in). Two causes, both
fixed in v5:

1. **A syntax error killed the whole Alerts page script.** In
   `alerts.html` `rpBuild()`, the report text was built with literal
   newlines inside single-quoted JS strings — a `SyntaxError`, so the
   entire second `<script>` block never ran: no subscription save/load,
   no feed polling, and `alLocate()` was never defined, so the button
   did nothing at all. Fixed with `\n` escapes (two spots in `rpBuild`,
   the report text and the share fallback). This was a pre-existing v4
   bug — it is why the page looked fine but the button was dead. All 9
   pages' inline scripts now pass `node --check`.
2. **Nominatim-only reverse-geocoding.** `alLocate()`, `autoLocate()`,
   and the Call page `btn-loc` handler all depended on a single
   Nominatim reverse-geocode fetch to fill the ZIP/area. If that fetch
   fails inside the Capacitor WebView (Nominatim rate-limits / enforces
   its usage policy there), the fields stay empty and the user only sees
   "address lookup failed". New shared `geo.js` (`BOI.reverseGeocode`)
   tries Nominatim first, then falls back to Photon
   (`photon.komoot.io/reverse`), and returns `{zip, area, label}` or
   null. BigDataCloud does NOT respond — it is not used.

Coordinates-first on every page: on geolocation success the visible
location field is filled immediately with the coordinates (e.g.
`40.71280, -74.00600`), then upgraded to the human-readable
address/ZIP when the reverse-geocode returns. If both services fail,
the coordinates stay visible and the page says to type the ZIP — the
user is never left staring at "Getting your location…" with nothing
filled in. Applied to `alLocate()` (alerts), `autoLocate()` + the
`geoBtn` manual button (report), `btn-loc` (call), and `useLocation()`
(index — the upgrade also fills the ZIP field for `findReps`). No
element IDs, localStorage keys, phone numbers, URLs, or EN+ES copy
changed; alert subscription, report composition, and call lookup logic
are untouched.

### Live map — Leaflet 1.9.4 + OpenStreetMap (no API key)

New shared `map.js` (`BOI.initMap`) loads Leaflet 1.9.4 CSS + JS from
unpkg and OSM tiles (`tile.openstreetmap.org/{z}/{x}/{y}.png`, with the
required OpenStreetMap attribution). Live tracking via
`navigator.geolocation.watchPosition`: the user's location shows as a
marker + accuracy circle, updating in real time as they move, with a
visible status line ("Live — updating as you move" / "En vivo — se
actualiza al moverte"). The map recentres on the first fix only — it
does not yank on every update — and a "Centre on me" button recentres
on tap. Tap-to-set: tapping the map reverse-geocodes that point
(through the same geo.js fallback chain) and fills the page's
location/ZIP/area fields. If Leaflet fails to load (offline / CDN
blocked), the map container hides and the page shows the coordinates +
a short message — the page still works fully without the map. 320px
tall, touch-friendly, Template v3 dark theme.

Embedded on all four pages, after the location controls:
- **`alerts.html`** — live location + a marker for each alert in
  `alerts.json` whose ZIP forward-geocodes (Nominatim postalcode
  search, US only; failures skipped silently). This is the page
  Stephen reported broken — the map is the visual proof the location
  works.
- **`report.html`** — live location + tap-to-set the report location.
- **`call.html`** — live location (supports the ZIP/area lookup).
- **`index.html`** — live location on the hub.

The map needs network for the Leaflet CDN + OSM tiles; without it the
page degrades gracefully (above). The site and the app's `www/` carry
the "GitHub Pages build v5 · Dec 5, 2026" stamp on all 9 pages.

Verification (Dec 5, 2026): Node test `/tmp/test-v5.js` — **114
passed, 0 failed** (geo/map loading on all 4 pages, Nominatim+Photon
fallback chain, `watchPosition` + OSM tiles + Leaflet CDN, map
containers, v5 stamp on all 9 pages, inline-JS syntax on all 9 pages,
no invented phone numbers/URLs, no placeholder text). Reachability
re-confirmed from this VM: Leaflet JS/CSS 200, OSM tile 200, Photon
reverse 200, Nominatim reverse 200. `www/` (incl. `geo.js`, `map.js`,
the 4 updated pages, bridge line exactly once per page) synced with
`npx cap sync android` + `npx cap sync ios`; all 6 files are
md5-identical across `www/`, `android/app/src/main/assets/public/`,
and `ios/App/App/public/`. NOT pushed to GitHub yet — the parent agent
pushes v5 and triggers the Actions build for the v5 APK.

## v6 — Dec 5, 2026: in-house multi-source feed + live map data

The app no longer depends on a hand-written `alerts.json`. v6 builds its
own feed from a public inventory of 75 live sources, researched Dec 5–6,
2026 (report: `~/workspace/research_notes/ice-sighting-sources-inventory-20261206-0147/report.md`).

### The inventory — `sources.json` + `sources.html`

`beware-of-ice/sources.json` lists one entry per live source: `id`,
`name`, `url`, `category` (news / nonprofit / coalition / rapid-response
/ government / social), `what` it publishes, `coverage`, `consumption`
(rss / bluesky-rss / dataset / web / phone / app / manual), the exact
verified `feed` URL where one exists (otherwise `null`), the verified
`phone` hotline where one exists, and honest `notes` ("no public feed",
"behind ALTCHA", "member-gated"). Every URL is verbatim from the research
report, except Bluesky profile/RSS URLs, which are built from a handle
the report gives plus the report-verified
`bsky.app/profile/<handle>/rss` pattern. Deliberately NOT listed:
defunct sources (ICEBlock, Red Dot/DEICER, the removed Facebook ICE
Sightings Chicagoland group), the People Over Papers copycats
(peopleoverpapers.net / peopleoverpapersmap.org — not official), and
sources the report could not verify a URL for (Border Network for Human
Rights, ILRC, Documented NY, Notifica). Rapid-response hotlines whose
number is verified but which have no homepage URL in the report
(Migrant Solidarity, Florida RAISE, Minnesota, Houston, Austin, AMOR,
Seattle) are also left out — the inventory requires a verbatim URL per
entry. `sources.html` renders the same inventory grouped by category in
the Template v3 design, with the honest note up top: no single source
shows live ICE-officer locations; crowdsourced reports are tips to
corroborate with a local rapid-response network before treating as
confirmed. Sitemap now lists 11 URLs; the footer stamp is
"GitHub Pages build v6 · Dec 5, 2026" on all 10 pages.

One correction to the report, verified by the parent agent: **StopICE
does have a public API** at `https://stopice.net/api/?key=<API_KEY>`
(JSON, CORS open) — a unique key is obtained by contacting StopICE. The
report said "no API found"; `sources.json` records the API fact in the
StopICE notes. People Over Papers has no RSS/API URL anywhere — it is
behind an ALTCHA check and is web/manual only.

### The feed pipeline — `scripts/build-feed.js`

Plain Node 18+, built-in `fetch` only, no npm packages. Run from the
repo root: `node scripts/build-feed.js`. It fetches the verified
machine-readable backbone — ACLU, NILC, American Immigration Council,
and ICE.gov RSS, plus Bluesky RSS for the ACLU and the Chicago ICE
accounts (`@thetriibe.com`, `@unraveledpress.com`, `@djbyrnes1.bsky.social`,
`@Mulchy.bsky.social`, `@bpncchicago`, `@ocadchicago`, `@icirr_il`) —
keeps only items matching the ICE/raid/detention/deportation keyword
filter, extracts a location (ZIP, or a US city/state from a built-in
list), and forward-geocodes it with the same Nominatim-then-Photon chain
as v5 `geo.js` (max 1 request/second, max 40 geocodes per run; no
location or failed geocode → the item stays feed-only with null
coordinates, never a fabricated pin).

Two kinds, load-bearing. **`news`** — ACLU/NILC/AIC/ICE.gov items and
the ACLU's own Bluesky posts: policy, litigation, and official releases.
News is NEVER a sighting and is never plotted on the map. **`sighting`**
— ONLY the Chicago Bluesky sighting-account posts (crowdsourced tips)
and merged community alerts. Every crowdsourced sighting is
`verified=false`; `verified=true` only where the feed itself is the
publishing organisation's own feed. The builder merges the existing
community alerts from `alerts.json` (kept, kind `sighting`, source
`community`) and dedupes by link and by normalised title+source, sorts
newest first, caps at 200 items. It also fetches the Strait Research
JSON and the Vera Institute current-detained CSV ONLY to record their
latest figures in `data.json` — statistics, never alerts. It never
crashes on one source failing, and never scrapes StopICE, People Over
Papers, FireICE, ICE Radar, IceRaidar, ICE in My Area, Reddit, or any
Signal/WhatsApp/Facebook/Instagram group.

Outputs: `feed.json` (`{version, updated, sources, counts: {sighting,
news}, items[]}` — items carry `id, kind, title, summary, link, source,
sourceName, published, area, zip, lat, lon, verified`) and `alerts.json`
(unchanged schema — `alerts[]` now holds the feed's kind=`sighting`
items that have coordinates, so the Alerts map and the subscription
matching keep working; the v4 launch update stays in `updates[]`).

First real run (Dec 6, 2026, 01:56 UTC): 23 items (6 sightings, 17
news); 6 alerts with coordinates. Per-source: ACLU RSS 2/10, NILC RSS
0/0 (the feed is genuinely empty — channel only, last build Dec 4),
American Immigration Council 6/10, ICE.gov 3/10 (fresh — latest Dec 2,
2026; the report's Feb 2025 crawl was stale), ACLU Bluesky 6/28,
@thetriibe 0/21, @unraveledpress 5/11, @djbyrnes1 1/1, @Mulchy 0/10.
Three Chicago handles FAIL with HTTP 400 and are skipped per run:
`@bpncchicago`, `@ocadchicago`, `@icirr_il` — Bluesky's own
`resolveHandle` confirms they are not valid handles as written
(`bpncchicago`/`ocadchicago` lack a domain, `icirr_il` has an
underscore, which handles forbid). They need corrected handles from the
source newsletter before they can feed; nothing is guessed. Two
consecutive runs are idempotent (identical counts) — the builder skips
previous feed-derived alerts instead of re-merging them as community
items.

### Scheduled refresh — `.github/workflows/build-feed.yml` (PASTE THIS)

The workflow is NOT in the repo yet — the GitHub App cannot write
`.github/`, so Stephen pastes it via the web UI, exactly like
`build-android.yml`. The file itself carries the paste steps in a
comment at the top; short version:

1. Open the repo on GitHub: **Etienne0101-lab/Beware_of_ICE**
2. Go to **.github/workflows/ > Add file > Create new file**
3. Name the file: **build-feed.yml**
4. Paste the whole file, then **Commit directly to main**.

The workflow runs every hour (`0 * * * *`) plus `workflow_dispatch`,
checks out main, runs `node scripts/build-feed.js` from the repo root
(Node 20), and if `feed.json` / `alerts.json` / `data.json` changed,
commits and pushes them as `feed: refresh from sources [skip ci]`.
The `[skip ci]` keeps a feed-only change from triggering the Android
build. Do NOT touch `build-android.yml`.

### Alerts map + feed page (v6)

- **`alerts.html` map** now plots `feed.json` sightings that carry
  coordinates (no more ZIP-geocoding for feed items). Each popup shows
  title, source name, time, and "UNVERIFIED tip — corroborate before
  acting" where `verified=false`. A small kind filter sits under the
  map — **All / Sightings / News**. News is never pinned: choosing News
  shows "News items are listed in the Activity Feed — they are never
  pinned on the map, because news is not a sighting." `alerts.json`
  items not already in the feed (e.g. a hand-added community alert with
  a ZIP) still plot via the v5 ZIP-geocode fallback. Live-location
  marker, tap-to-set, subscription, report, and call logic are
  untouched — same element IDs, localStorage keys, phone numbers, URLs.
- **`feed.html`** now renders the multi-source feed grouped by kind —
  Sightings first, then News — each item with source name, time, area,
  a link to the original, and its verified/unverified label, polling
  `feed.json` as well as `alerts.json` every 5 minutes. Platform updates
  still come from `alerts.json`.

### App copy — one honest limit

`www/` carries `sources.json`, `sources.html`, the freshly built
`feed.json` and `data.json`, and the 10 updated HTML pages plus
`geo.js`/`map.js` (each HTML page keeps exactly one
`capacitor-bridge.js` line), synced with `npx cap sync android` +
`npx cap sync ios` and md5-verified across `www/`,
`android/app/src/main/assets/public/`, and `ios/App/App/public/`.
**Limit:** the app bundles a snapshot of `feed.json` at build time —
the hourly workflow refreshes the live GitHub Pages site immediately,
but the installed app only gets a fresher feed on the next APK build.
The live site is always the freshest copy.

### v7 — full link audit (Dec 5, 2026)

Stephen asked for every link on the entire app checked front to back.
175 distinct links across the 10 pages (12 internal, 129 external,
26 tel:, 4 sms:, 4 anchors) were extracted and each one verified.

- **Fixed (2 real broken links, both in `sources.json` + `sources.html`):**
  - NNIRR hotline list — the path was missing a hyphen
    (`recursoscomunitarios` → `recursos-comunitarios`); corrected to
    `https://nnirr.org/education-resources/community-resources-legal-assistance-recursos-comunitarios-asistencia-legal/immigration-hotlines-lineas-directas-de-inmigracion/`
    (verified 200).
  - ICIRR Eyes on ICE — the old `/EyesonICE` page is gone (404);
    corrected to `https://www.icirr.org/fsn`, the Family Support
    Network page (Eyes on ICE text network + hotline 1-855-435-7693,
    verified 200).
- **Paused (3 invalid Bluesky handles, feed only):** `bpncchicago`,
  `ocadchicago`, `icirr_il` all return HTTP 400 on the RSS endpoint.
  Their feed entries are commented out in `scripts/build-feed.js`
  and `feed: null` in `sources.json` until the correct handles come
  from the Chicago CIRR newsletter — nothing was guessed. The orgs
  stay listed; their profile URLs return 200.
- **Not broken (false alarms):** the bare `fonts.googleapis.com` /
  `fonts.gstatic.com` URLs are `<link rel="preconnect">` hints, not
  links (the real font CSS URL works); the bare `#` hrefs are
  download buttons whose `href` is set by JS at click time; the
  Nominatim search URL is a JS template (the ZIP is appended at
  runtime — verified with a real ZIP); NIJC and the CLINIC affiliate
  directory both load in a browser (curl 000/403 was bot-blocking /
  transient); the 10 curl-403 URLs (ACIS, CLINIC, NIP, IceRaidar,
  Deportation Data, etc.) all load in a browser.
- `sources.html` was regenerated from the fixed `sources.json`
  (`node scripts/build-sources-page.js`); all 10 pages now carry the
  `GitHub Pages build v7` stamp. `build-feed.js` re-ran cleanly
  (23 feed items, no errors from the paused handles).

### v8 — Evidence Kit (Dec 6, 2026)

Stephen asked for a way to get witness reports of ICE activity to the
right nonprofits, legal orgs, and coalitions faster — with no API
access to StopICE or People Over Papers, and with the record preserved
even if the app or site goes down. The answer is an on-device package,
not a server upload.

- **New shared module `evidence.js`** (site + `www/`, no build step):
  `BOI.evidence` holds the recipient directory, `buildReportText()`
  (the formatted witness report), `sharePackage()` (native share
  sheet with a fallback chain), `downloadReport()` (saves the report
  as `icebreaker-report-YYYYMMDD-HHmm.txt` on the phone),
  `localHotlineFor(state, city, area)` (state-matched rapid-response
  line), and `SAFETY_NOTE`. **Nothing is uploaded anywhere.**
- **Report page — new "Evidence Kit" section (step 4):** structured
  fields (type Sighting/Raid/Checkpoint/Detention/Other, editable
  date/time prefilled with now, location prefilled from auto-locate,
  description, optional agents/vehicles), a video input (file size
  shown; video is sent as recorded — metadata is NOT stripped, and
  the page says so), the safety note, a "Send to" recipient picker,
  a "Share package" button, and a "Save a copy on this phone" button.
  The existing photo input + EXIF strip is reused (the cleaned photo
  is included in the package automatically). Existing composer, SMS,
  iceout handoff, map, and auto-locate behaviour is untouched.
- **Recipients (verified channels only, nothing invented):** StopICE
  by SMS (877-322-2299, report text in the body — same SMS path as the
  existing compose flow), People Over Papers (copy + open iceout.org
  form, reusing the existing handoff function), NIJC (call
  1-773-672-6599), RAICES (call 1-800-409-2893), the state-matched
  local rapid-response line (IL/WA/CO/OR + CA by city: LA, SF, Orange
  County, else the CCIJ county directory; no match → the NNIRR
  national list), representatives (opens the Call page), and emailing
  a copy to yourself (mailto, user types their own address). No ACLU
  — no verified intake channel for it in v8.
- **Alerts page:** one link in the report section — "Open the full
  Evidence Kit (photos, video, send to legal orgs)" → report.html.
- **New plugins:** `@capacitor/share@7.0.4` + `@capacitor/filesystem@7.1.9`
  (v7, matching Capacitor 7.6.11 — the unversioned install pulled v9,
  which needs Capacitor 9, so the versions are pinned `@7`). Both
  sync cleanly (`cap sync android` + `cap sync ios` list all 3
  plugins). Share fallback chain: (1) Capacitor Share + Filesystem
  in the app (media written to the app cache as base64, then shared
  by URI), (2) `navigator.share` with files, (3) copy the report text
  and tell the user to attach the media manually. Every path returns
  a visible status string; nothing fails silently.
- **Stamps:** all 10 pages now carry `GitHub Pages build v8 · Dec 6,
  2026`; `scripts/build-sources-page.js` STAMP is v8 too.
- **Not built:** no backend relay, no upload endpoint, no keystore.
  A server relay would need org consent and a privacy review first —
  the on-device kit is the resilient path (the record lives on the
  phone and in the recipient's inbox, not on our servers).

## The one addition to the site: `www/capacitor-bridge.js`

The copied HTML files are identical to the originals except for a single
injected line before `</body>`:

```html
<script src="capacitor-bridge.js"></script>
```

That script (an app-shell integration, not a site change) does one thing:
every **external `http(s)` link** (stopice.net, iceout.org,
ziplook.house.gov, 5calls.org, …) is opened in the **system browser**
via the `@capacitor/browser` plugin, never inside the WebView. `tel:`,
`sms:` and `mailto:` links are left alone — the OS opens the native
dialer / messaging app. Same-origin links navigate inside the WebView.
When the files are served on the web (no Capacitor runtime) the script
does nothing. Verified: `diff` of each copied file against the original
shows only that one line.

## Icons

- **Source:** Stephen's screenshot
  `~/workspace/user/files/1000018336_0_2es6.jpg` (945×2048 phone
  screenshot, black bars top/bottom, the rainbow low-poly shield with
  white figures on a white field).
- **Master:** the shield was cropped out of the white field (black bars
  removed) and placed centered on white at 1024×1024:
  `resources/icon-master-1024.png` (visually verified).
- **Android:** adaptive icon — foreground
  `resources/android/ic_launcher_foreground-432.png` (shield inside the
  66dp safe zone, verified visually) + solid-white background
  (`#FFFFFF`, `android/app/src/main/res/values/ic_launcher_background.xml`);
  legacy `ic_launcher.png` + `ic_launcher_round.png` at mdpi 48 / hdpi
  72 / xhdpi 96 / xxhdpi 144 / xxxhdpi 192, wired into every
  `mipmap-*` folder. `aapt2 compile` passes on the full `res/` tree.
- **iOS:** full `AppIcon.appiconset` (17 entries, points × scale
  validated: 20/29/40/60/76/83.5/1024 pt at 1x/2x/3x, including the
  1024 App Store icon).
- **Splash:** shield centered on white — `resources/splash-2732.png`
  (2732×2732, iOS `Splash.imageset` at 1x/2x/3x) and
  `resources/splash-1080x1920.png`; all Android `drawable*/splash.png`
  variants replaced at their native sizes.

## Permissions (geolocation)

The site's "Use my location" buttons use `navigator.geolocation`
(`index.html`, `report.html`, `call.html`).

- **Android** (`android/app/src/main/AndroidManifest.xml`):
  `ACCESS_COARSE_LOCATION` + `ACCESS_FINE_LOCATION` declared.
  Capacitor's `BridgeWebChromeClient.onGeolocationPermissionsShowPrompt`
  requests those permissions at runtime and grants the WebView callback
  — verified in the Capacitor 7.6.11 source in `node_modules`.
- **iOS** (`ios/App/App/Info.plist`):
  `NSLocationWhenInUseUsageDescription` — "ICEBreaker uses your
  location only when you tap 'Use my location' — to find your
  representatives and the nearest legal help. Your location is never
  stored or sent anywhere except to the public lookup services the site
  already uses (Nominatim and the House district finder) when you
  choose to share it."

Geolocation is wired end-to-end in code. It has **not** been proven on a
device yet — the first install on a real phone should tap "Use my
location" once and confirm the prompt appears and the lookup works.

## Toolchain (installed on this VM, Dec 4, 2026)

| Tool | Location | Version |
|---|---|---|
| Node / npm | system | Node v24.22.1, npm 10.9.4 |
| JDK | `~/Android/jdk-17.0.21.1+2` | Temurin 17.0.21.1+2 (OpenJDK 17) |
| Android SDK | `~/Android` (`ANDROID_HOME`) | cmdline-tools latest, platform-tools r37.0.3, platforms;android-35, build-tools 35.0.0 |
| Gradle | `~/Android/gradle-8.11.1` | 8.11.1 (matches the project's wrapper) |
| Capacitor | `node_modules` | @capacitor/core + cli + android + ios 7.6.11, @capacitor/browser 7.0.5, TypeScript 5.9.3 |

Notes for reproducibility:
- `apt-get` was unusable here (its update hung for 12+ minutes), so the
  JDK came from Adoptium (Temurin tarball) and the SDK packages were
  downloaded directly with `curl` from `dl.google.com` (platform-tools,
  platform-35_r02, build-tools r35) — the Android `sdkmanager` cannot
  reach the network in this sandbox (its `HttpURLConnection` proxy
  tunneling fails), so SDK packages were installed by hand into the
  standard layout instead. SDK licenses were accepted via
  `~/Android/licenses/` (standard acceptance hashes).
- The egress proxy password rotates per shell session; before any
  Gradle run, refresh `~/.gradle/gradle.properties` from the live
  `$https_proxy` env var (the file is the runtime's own proxy config —
  keep the host/port/user lines, replace only the password values).
- The runtime's egress CA bundle was imported into the Temurin
  `cacerts` so JVM HTTPS through the proxy verifies.
- Low-memory note: this VM runs with ~0.5–1 GB free, so
  `android/gradle.properties` sets `org.gradle.jvmargs=-Xmx1024m
  -XX:MaxMetaspaceSize=384m` and `kotlin.daemon.jvmargs=-Xmx768m`;
  build with `--max-workers=1`.
- Two quirks worth knowing: (1) `npm install typescript` first pulled
  TypeScript 7, which the Capacitor 7 CLI cannot parse — pinned to
  TypeScript 5.9.3. (2) `npx cap init` refuses to run when a `.ts`
  config already exists, so `capacitor.config.ts` was authored directly
  (identical to what init would write). (3) The Capacitor 7.6.11 iOS
  template ships **no** `contents.xcworkspacedata`; one was created
  pointing at `App.xcodeproj` (CocoaPods regenerates the workspace on
  `pod install` anyway — see iOS steps).

## Build status — READ THIS FIRST

**Dec 5, 2026 — v7 BUILD (GitHub Actions, run #7) — current.**
Run #7
(https://github.com/Etienne0101-lab/Beware_of_ICE/actions/runs/47598971121,
commit `e2d3e389`, 2m 14s) built both v7 artifacts; they are in `dist/`:
- `ICEBreaker-debug-v7.apk` — 5,367,258 bytes, sha256
  `0c3263c09b76cca3dc56a629958ff66e584fdb6262403aa587018534ff6e79d4`
- `ICEBreaker-release-unsigned-v7.aab` — 4,189,916 bytes, sha256
  `7c442ecd74651f826c02a7ba646db82012c1954afa255c5524022e9f8ad1a41b`

Verified before delivery: `aapt2 dump badging` — package
`com.ecogreen.icebreaker`, version 1.0 (Android version unchanged;
v7 is the content version), targetSdk 35, label `ICEBreaker`;
`apksigner verify` — Verifies (v1 + v2); all 10 pages + all data
files + `capacitor-bridge.js` packaged; packaged index/sources.html/
sources.json/feed.json/geo.js/map.js/alerts.html md5-match `www/`;
v7 stamp in packaged files; fixed ICIRR URL present, stale URL
absent; packaged feed 23 items, packaged sources 75; manifest
declares INTERNET + ACCESS_COARSE_LOCATION + ACCESS_FINE_LOCATION.
**File-size note (Dec 6):** Stephen reported the v7 APK he received
was only 1.79 MB. The file on disk and the file uploaded to Muse
storage are both the full 5,367,258 bytes (sha256 above) — the 1.79 MB
copy was a truncated download, not a truncated build. Re-delivered
via a direct Muse-storage link (expires Dec 8, 2026) so the complete
file downloads cleanly; the expected size and sha256 are printed in
the delivery message so the download can be checked. Runs #5 (v5,
5,325,729 bytes) and #6 (v6, 5,367,050 bytes) also succeeded and are
in `dist/` with their AABs.

**Dec 5, 2026 — v4 BUILD (GitHub Actions, run #4).**
Run #4
(https://github.com/Etienne0101-lab/Beware_of_ICE/actions/runs/47559071260,
commit `38aa3c7f`, 2m 6s) built both v4 artifacts; they are in `dist/`:
- `ICEBreaker-debug-v4.apk` — 5,318,124 bytes, sha256
  `79cccd19ff622f7d1d8802bb268856f7af6f078b3f0ea6af5eb9c6d5bf6bda39`
- `ICEBreaker-release-unsigned-v4.aab` — 4,147,324 bytes, sha256
  `d95b768daad6b47d9e150a820d3f4fa090a2c3f8a634cd3346b11d4927b42d62`

Verified before delivery: `aapt2 dump badging` — package
`com.ecogreen.icebreaker`, version 1.0 (Android version unchanged;
v4 is the content version), targetSdk 35, MainActivity, label
`ICEBreaker`; `apksigner verify` — Verifies (v1 + v2); all five new
pages (locator, legal-aid, court, alerts, feed) + alerts.json +
sitemap.xml are packaged; packaged index + locator carry the
"GitHub Pages build v4" stamp; packaged alerts.json has 0 alerts and
1 update; packaged index.html md5-matches `www/index.html` exactly.

**Dec 5, 2026 — FIRST SUCCESSFUL BUILD (GitHub Actions, run #3).**
The APK exists and is verified. Run #3
(https://github.com/Etienne0101-lab/Beware_of_ICE/actions/runs/47554740877,
commit `ed56eaae`, 2m 50s) built both artifacts; they are in `dist/`:
- `ICEBreaker-debug-v1.0.apk` — 5,250,013 bytes, sha256
  `b82ada3f0eaf409117ee447a69d674212284e1796e7bd1aaf6e43f409b74494a`
- `ICEBreaker-release-unsigned-v1.0.aab` — 4,089,374 bytes, sha256
  `aec91a16c7679d0f175dad118056489e953b0c4669ac9ad66cd76e4a90c6868c`

Verified before delivery: `aapt2 dump badging` — package
`com.ecogreen.icebreaker`, version 1.0, targetSdk 35, launchable activity
`MainActivity`, label `ICEBreaker`; `apksigner verify` — Verifies (v1 +
v2 schemes, the normal debug signature); the packaged `index.html`
md5-matches `www/index.html` exactly and carries the "GitHub Pages
build v3" stamp + the `capacitor-bridge.js` line; launcher icons present
in all densities; the AAB contains `base/manifest`, `base/dex`, and
`base/assets/public/index.html`. What is **not** yet proven: installing
and running it on a real phone (geolocation prompt, external links,
tel:/sms:) — that is Stephen's first-install test.

How run #3 got there (all three runs are in the repo's Actions history):
run #1 failed at "Set up Android SDK" — `android-actions/setup-android@v3`
is broken on current runners (tries to install the obsolete `tools`
package); fixed by installing the SDK directly from Google's
commandline-tools zip (`commandlinetools-linux-17093898_latest.zip`).
Run #2 failed at "Build debug APK" — `invalid source release: 21`:
Capacitor 7's Android library compiles with Java 21
(`sourceCompatibility JavaVersion.VERSION_21` in
`@capacitor/android/capacitor/build.gradle`), but the workflow installed
JDK 17; fixed by installing JDK 21 (Gradle 8.11 + AGP 8.7.2 both run on
21). **Capacitor 7 requires JDK 21 — do not downgrade the workflow's
`java-version` back to 17.**

**Local Gradle builds still cannot run in this sandbox** (see below) —
the Actions path is the only working build route.

No Android artifact has been built yet locally, and the reason is specific
and fixable — it is not the project.

The Gradle build fails in this sandbox with:

```
FAILURE: Build failed with an exception.
* What went wrong:
Could not receive a message from the daemon.
```

Root cause, proven by direct experiment (Dec 4, 2026): this sandbox
denies **outbound TCP connections from Java processes** — the Gradle
client (Java) cannot reach its own daemon on loopback (`127.0.0.1`),
so every build dies a few seconds in. The matrix was tested
explicitly: Python→Python loopback works, Python→Java works,
Java→Java and Java→Python both return the sandbox message *"Other TCP
connections is turned off for this assistant. To allow it, ask the user
to open Muse settings -> Permissions -> Direct network protocols and
switch other_tcp from Deny to Ask."*

**Update Dec 5, 2026 — the setting was flipped to Ask, and the build
still fails, on a narrower cause.** Stephen switched `other_tcp` to Ask
at ~12:46 EST Dec 5. After the flip, external Java networking works:
the Gradle wrapper downloaded `gradle-8.11.1-all.zip` (100%) through the
proxy, and the Gradle daemon starts, listens on `127.0.0.1`, and
advertises itself normally (see `/root/.gradle/daemon/8.11.1/` logs).
What still fails is the Gradle **client → daemon loopback connection**
(`127.0.0.1`): "A new daemon was started but could not be connected
to" / "The first result from the daemon was empty." No permission
prompt appears for it and no approval is pending (`permissions` shows
none) — the loopback connection seems not to trigger an Ask prompt at
all. Workarounds tried and proven not to work: `--no-daemon` (Gradle
8.11 still forks a single-use daemon), matching JVM args exactly via
`GRADLE_OPTS` and via direct `java ... GradleMain` invocation (the
fork decision is not only about JVM args).

**Dec 5, 2026, 13:00 EST — DEFINITIVE: `other_tcp` = Allow does NOT fix
it either, and Gradle cannot build in this sandbox.** Stephen set
`other_tcp` to Allow; two retries still failed identically. A controlled
test proves why: a Java server listening on `127.0.0.1` + a Java client
that `connect()`s to it — the client's `connect()` succeeds, but the
server's `accept()` NEVER delivers the connection and no bytes flow
(server logged "accept timeout, no connection delivered" after 30 s).
The sandbox completes the TCP handshake but drops the connection before
the application layer, for Java clients, on every loopback port, even
with an Allow rule recorded for that exact port (rules for 44357 and
35791 appeared in the permission list after the failed Gradle attempts
and still did not let data flow). Manually starting a Gradle daemon is
also a dead end — it reads its startup parameters from stdin (Kryo,
EOF without the client). Do **not** retry Gradle builds in this sandbox
and do not try to evade the permission (e.g. renaming the Java binary).
The two remaining paths to an APK are: (1) **GitHub Actions** — the
working path (see below); (2) **hand-assemble the APK locally** (`aapt2`
+ `d8` + `zipalign` + `apksigner`, dependencies fetched by `curl`
through the proxy) — no repo needed, but it needs manual manifest
merging and is the longer road. **Decided Dec 5, 2026: GitHub Actions in
the `Beware_of_ICE` repo** (Stephen's pick — the "break the ice" repo
does not exist; the app lives under `icebreaker/` in `Beware_of_ICE`).

## GitHub Actions build — the working path

- **Repo:** `Etienne0101-lab/Beware_of_ICE`, branch `main`. The app
  lives under `icebreaker/` (the full Capacitor project); the workflow
  lives at the repo root, `.github/workflows/build-android.yml` (GitHub
  only runs workflows from the repo-root `.github/`).
- **What it does:** on push to `main` (paths `icebreaker/**`) or manual
  dispatch, the Ubuntu runner restores the PNG assets, runs
  `npm ci` + `npx cap sync android`, installs JDK 21 + Android SDK 35
  (SDK installed directly from Google's commandline-tools zip —
  `android-actions/setup-android@v3` is broken on current runners),
  runs `./gradlew assembleDebug` and `./gradlew bundleRelease`, and
  uploads two artifacts: `icebreaker-debug-apk` (the installable APK)
  and `icebreaker-release-aab-unsigned` (for the Play Console later).
  First success: run #3, Dec 5, 2026 (commit `ed56eaae`) — see Build
  status above for the verified artifacts in `dist/`.
- **Getting the APK:** open the workflow run on GitHub → Artifacts →
  download `icebreaker-debug-apk` → install `app-debug.apk` on a phone.
- **Binary assets:** the snapshot-push tool only carries UTF-8 text, so
  all 72 PNGs (launcher icons, splash screens, the shield master) are
  stored as base64 text under `icebreaker/assets-b64/` (with a sha256
  `MANIFEST.txt`) and restored by `icebreaker/scripts/decode-assets.sh`
  as the workflow's first step (verified byte-identical on restore).
  Never commit a raw `.png` through the snapshot-push tool — it rejects
  the whole snapshot. The project's own `.github/workflows/` copy of the
  workflow is the standalone-repo layout (project at repo root); the
  copy at the `Beware_of_ICE` repo root is the subdir-adjusted one.
- **Push staging:** pushes to `Beware_of_ICE` are staged from
  `~/workspace/icebreaker-push/` (project nested under `icebreaker/` +
  repo-root `.github/`), built from `~/workspace/icebreaker/`; sync
  record `~/workspace/icebreaker-push.muse-github-snapshot-sync.json`.
  The live site (Pages, main/root) is unaffected — the workflow only
  builds the APK and does not deploy Pages.

After the setting is flipped, build from `~/workspace/icebreaker`:

```bash
export JAVA_HOME=$HOME/Android/jdk-17.0.21.1+2
export ANDROID_HOME=$HOME/Android
export PATH=$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH
# refresh the rotating proxy password in the same shell, then:
PW=$(echo "$https_proxy" | sed -n 's|.*://[^:]*:\([^@]*\)@.*|\1|p')
sed -i "s|^systemProp.http.proxyPassword=.*|systemProp.http.proxyPassword=$PW|; s|^systemProp.https.proxyPassword=.*|systemProp.https.proxyPassword=$PW|" ~/.gradle/gradle.properties

npm run build:android:debug    # -> android/app/build/outputs/apk/debug/app-debug.apk
npm run build:android:release  # -> android/app/build/outputs/bundle/release/app-release.aab (UNSIGNED, see below)
```

Or the raw commands: `cd android && ./gradlew assembleDebug` /
`./gradlew bundleRelease` (add `--max-workers=1` on this VM).
Copy the finished artifacts into `dist/` and record their sizes.

**Emulator:** not attempted on this VM (headless, memory-constrained).
Verify the debug APK on a real device instead: `adb install
app-debug.apk`, then check the four pages load, "Use my location"
prompts, and an external link opens in the browser.

## Release signing (Stephen's — not done here)

The release AAB built above is **unsigned**. No keystore was generated
by Muse and none should be — the release key is Stephen's to create and
guard. On the machine that signs the release:

```bash
keytool -genkeypair -v -keystore icebreaker-release.keystore \
  -alias icebreaker -keyalg RSA -keysize 2048 -validity 10000
# then in android/gradle.properties (or gradle.properties in the project):
# storeFile, storePassword, keyAlias, keyPassword — or sign the AAB
# afterwards with: apksigner / jarsigner from build-tools 35.0.0
```

Keep the keystore file and its passwords **outside** this repo, backed
up in exactly one safe place. Losing it means the app can never be
updated on Google Play under the same identity. Never commit it.

## iOS (project only — cannot build on this Linux VM)

`npx cap add ios` succeeded. `ios/App/App.xcworkspace` is a complete
Xcode project (bundle ID `com.ecogreen.icebreaker`, deployment target
iOS 14.0, icon set + splash in place, location permission in
`Info.plist`). It **cannot** be compiled here — there is no Xcode or
macOS on this VM, and that is not something to work around.

On a Mac, Stephen (or a Mac builder) needs to:

1. `cd ios/App && pod install` (installs the Capacitor pods; also
   regenerates the `.xcworkspace` with the Pods project).
2. Open `ios/App/App.xcworkspace` in Xcode (never the `.xcodeproj`
   alone once pods are installed).
3. Select the App target → Signing & Capabilities → set the
   **Development Team** (Stephen's Apple ID team).
4. Build & run on a device/simulator to verify.
5. Product → Archive, then Distribute App → App Store Connect.

**App Store distribution requires an Apple Developer Program
membership — $99/year, on Stephen's own Apple ID.** Muse did not sign
him up for anything and must not. A Google Play Console account
($25 one-time) is likewise Stephen's for the Android submission.

## Development workflow

```bash
cd ~/workspace/icebreaker
# after any change to www/ or capacitor.config.ts:
npm run sync            # copies www/ into android/ + ios/
npm run open:android    # Android Studio (needs a GUI machine)
npm run open:ios        # Xcode (Mac only)
```

Native-side edits (manifest, Info.plist, icons, splash) live in
`android/` and `ios/` and survive `cap sync` — sync only refreshes the
web assets and plugin files. If `www/` changes upstream in
`~/workspace/beware-of-ice/`, re-copy the four HTML files + `geo.js` +
`map.js` + `.nojekyll` and re-inject the one bridge line (see above),
then `npm run sync`.

## Honest limits

- **Android APK/AAB: built and verified** (GitHub Actions run #4,
  Dec 5, 2026 — `dist/ICEBreaker-debug-v4.apk` + the unsigned release
  AAB; the v1.0 APK from run #3 is also in `dist/`; see Build status).
  What is **not** yet proven is installing and running it on a real
  phone — that is Stephen's first-install test. Local Gradle builds
  remain blocked by the sandbox's `other_tcp` denial for Java (see
  Build status).
- **No iOS binary exists** — cannot compile on Linux; needs a Mac.
- **No store accounts, no signing keys, no payments** were created.
  Play Console ($25) and Apple Developer ($99/yr) are Stephen's.
- Geolocation: v5 fixed the real cause of the Alerts-page failure (a
  `SyntaxError` in `alerts.html` that killed the whole page script,
  plus a Nominatim-only reverse-geocode with a Photon fallback now in
  `geo.js`) and added a live Leaflet/OSM map — wired in code and
  verified by the 114-check Node test, but **not yet proven on a
  device** — the first install of the v5 APK is the proof. External-link
  handling and tel:/sms: are likewise wired in code, not yet proven on
  a device.
- The site loads Google Fonts from the network; offline it falls back
  to system fonts (unchanged from the web version).

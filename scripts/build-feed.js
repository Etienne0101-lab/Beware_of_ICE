#!/usr/bin/env node
/* Beware of ICE — feed aggregator (v6).
   Plain Node 18+, built-in fetch only, no npm packages.
   Run from the repo root:  node scripts/build-feed.js
   (Paths resolve from this file's parent directory, so it also works
   when run from anywhere else.)

   What it does:
   - Fetches the VERIFIED machine-readable backbone from sources.json:
     ACLU / NILC / American Immigration Council / ICE.gov RSS, plus the
     Bluesky RSS feeds for the ACLU and the Chicago ICE accounts.
   - Keeps only items mentioning ICE/raid/detention/deportation
     (case-insensitive keyword filter).
   - TWO kinds, load-bearing: kind "news" for ACLU/NILC/AIC/ICE.gov
     items (policy/litigation/news — NEVER a sighting) and for ACLU's
     own Bluesky posts; kind "sighting" ONLY for the Chicago Bluesky
     sighting-account posts (crowdsourced tips). Every crowdsourced
     sighting gets verified=false — a Bluesky post is never presented
     as confirmed. verified=true only where the feed itself is the
     publishing organisation's own feed (primary source for its own
     statements/releases).
   - Extracts a location (ZIP, or US city/state from a built-in list)
     and forward-geocodes it with the same fallback chain as v5 geo.js
     (Nominatim first, then Photon). No location / failed geocode ->
     the item stays in the feed with lat/lon null (feed-only, no pin).
     At most 1 geocode request/second, max 40 per run.
   - Merges the existing community alerts from alerts.json (kept, kind
     "sighting", source "community"), dedupes by link and by
     normalised title+source, sorts newest first, caps at 200 items.
   - Writes feed.json (full multi-source feed) and alerts.json
     (unchanged schema; alerts[] = the feed's kind="sighting" items
     that have coordinates, so the Alerts map keeps working).
   - Also fetches the Strait Research JSON and the Vera Institute
     current-detained CSV ONLY to record their latest figures in
     data.json (statistics, not alerts). Unreachable -> skipped + logged.
   - Never crashes because one source failed. Never fabricates an
     item, a location, or a coordinate.
   - Does NOT scrape StopICE, People Over Papers, FireICE, ICE Radar,
     IceRaidar, or ICE in My Area (web/manual, link-out only), does
     NOT touch Reddit, and does NOT attempt to join or scrape
     Signal/WhatsApp/Facebook/Instagram groups.
*/
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const UA = 'BewareOfICE-feed-builder/1.0 (https://etienne0101-lab.github.io/Beware_of_ICE/)';
const MAX_ITEMS = 200;
const MAX_GEOCODES = 40;
const GEOCODE_DELAY_MS = 1000;

/* --- The verified backbone: source id (from sources.json), feed URL, kind.
   ACLU Bluesky is the ACLU's own account -> news (primary source).
   The Chicago Bluesky accounts are crowdsourced sighting tips -> sighting. */
const FEEDS = [
  { source: 'aclu', url: 'https://www.aclu.org/feed/', kind: 'news' },
  { source: 'nilc', url: 'https://www.nilc.org/feed/', kind: 'news' },
  { source: 'american-immigration-council', url: 'https://www.americanimmigrationcouncil.org/feed/', kind: 'news' },
  { source: 'ice-gov', url: 'https://www.ice.gov/rss.xml', kind: 'news' },
  { source: 'aclu-bluesky', url: 'https://bsky.app/profile/did:plc:bg5vuqejktlwjgcdsm3jyv73/rss', kind: 'news' },
  { source: 'bluesky-thetriibe', url: 'https://bsky.app/profile/thetriibe.com/rss', kind: 'sighting' },
  { source: 'bluesky-unraveledpress', url: 'https://bsky.app/profile/unraveledpress.com/rss', kind: 'sighting' },
  { source: 'bluesky-djbyrnes', url: 'https://bsky.app/profile/djbyrnes1.bsky.social/rss', kind: 'sighting' },
  { source: 'bluesky-mulchy', url: 'https://bsky.app/profile/Mulchy.bsky.social/rss', kind: 'sighting' },
  // PAUSED Dec 5, 2026 — invalid handle (HTTP 400); needs the correct handle from the Chicago CIRR newsletter, not guessed.
  // { source: 'bluesky-bpnc', url: 'https://bsky.app/profile/bpncchicago/rss', kind: 'sighting' },
  // PAUSED Dec 5, 2026 — invalid handle (HTTP 400); needs the correct handle from the Chicago CIRR newsletter, not guessed.
  // { source: 'bluesky-ocad', url: 'https://bsky.app/profile/ocadchicago/rss', kind: 'sighting' },
  // PAUSED Dec 5, 2026 — invalid handle (HTTP 400); needs the correct handle from the Chicago CIRR newsletter, not guessed.
  // { source: 'bluesky-icirr', url: 'https://bsky.app/profile/icirr_il/rss', kind: 'sighting' },
];

const KEYWORDS = ['ice', 'raid', 'detention', 'deportation', 'deported', 'border patrol', 'cbp', 'dhs enforcement', 'migrant arrest',
  /* Intent-preserving additions to the brief's list: the brief's filter is
     "items that mention ICE/raid/detention/deportation". "Immigration
     enforcement" is the same subject without the acronym, and "detainee(s)"
     is the same subject as "detention" (e.g. ICE.gov detainee-death reports). */
  'immigration enforcement', 'detainee', 'detainees'];
/* "ice" alone matches too much (ice cream, police...). Require a word-boundary
   match for "ice" and treat the longer phrases as substring matches. */
function mentionsEnforcement(text) {
  const t = ' ' + text.toLowerCase() + ' ';
  if (/\bice\b/.test(t)) return true;
  const noIce = t.replace(/\bice\b/g, ' ');
  return KEYWORDS.filter((k) => k !== 'ice').some((k) => noIce.includes(k));
}

/* --- US cities (major metros + every city/region named in the report's
   coverage areas) and state names/abbreviations, for location extraction. --- */
const CITIES = [
  'New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia', 'San Antonio', 'San Diego', 'Dallas', 'San Jose',
  'Austin', 'Jacksonville', 'Fort Worth', 'Columbus', 'Charlotte', 'San Francisco', 'Indianapolis', 'Seattle', 'Denver', 'Oklahoma City',
  'Nashville', 'Washington', 'Las Vegas', 'Portland', 'Louisville', 'Memphis', 'Baltimore', 'Milwaukee', 'Albuquerque', 'Tucson',
  'Mesa', 'Sacramento', 'Atlanta', 'Kansas City', 'Colorado Springs', 'Omaha', 'Raleigh', 'Miami', 'Long Beach', 'Virginia Beach',
  'Oakland', 'Minneapolis', 'Tulsa', 'Bakersfield', 'Wichita', 'Arlington', 'Tampa', 'New Orleans', 'Aurora', 'Anaheim',
  'Santa Ana', 'St. Louis', 'Saint Louis', 'Pittsburgh', 'Corpus Christi', 'Riverside', 'Cincinnati', 'Lexington', 'Anchorage', 'Stockton',
  'Saint Paul', 'St. Paul', 'Greensboro', 'Lincoln', 'Plano', 'Orlando', 'Irvine', 'Newark', 'Durham', 'Chula Vista',
  'Toledo', 'Fort Wayne', 'St. Petersburg', 'Laredo', 'Jersey City', 'Chandler', 'Madison', 'Lubbock', 'Scottsdale', 'Reno',
  'Buffalo', 'Gilbert', 'Glendale', 'North Las Vegas', 'Winston-Salem', 'Chesapeake', 'Norfolk', 'Fremont', 'Boise', 'Richmond',
  'Baton Rouge', 'Spokane', 'Des Moines', 'Tacoma', 'San Bernardino', 'Modesto', 'Fontana', 'Santa Clarita', 'Birmingham', 'Oxnard',
  'Fayetteville', 'Moreno Valley', 'Rochester', 'Hialeah', 'Yonkers', 'Salt Lake City', 'Amarillo', 'Grand Rapids', 'El Paso', 'Goshen',
  'Queens', 'Brooklyn', 'Bronx', 'Staten Island', 'Manhattan', 'Livermore', 'Ventura', 'Chillum', 'Walnut', 'Blandon',
  'Lancaster', 'Peoria', 'Bloomington', 'Springfield', 'Elgin', 'Boyle Heights', 'Long Beach', 'Santa Cruz', 'Monterey', 'Santa Barbara',
  'Kern', 'Santa Clara', 'Contra Costa', 'Alameda', 'Marin', 'San Mateo', 'Santa Rosa', 'Fresno', 'Visalia', 'Bakersfield',
  'San Marcos', 'McAllen', 'Brownsville', 'Harlingen', 'Lubbock', 'Abilene', 'Waco', 'Denton', 'Garland', 'Mesquite',
  'Pasadena', 'Pomona', 'Torrance', 'Inglewood', 'Compton', 'Downey', 'Norwalk', 'Whittier', 'Burbank', 'Glendale',
  'Huntington Beach', 'Costa Mesa', 'Fullerton', 'Orange', 'Garden Grove', 'Westminster', 'Newport Beach', 'Laguna Beach', 'Mission Viejo', 'Lake Forest',
  'Chula Vista', 'Oceanside', 'Escondido', 'Carlsbad', 'El Cajon', 'Vista', 'San Marcos', 'National City', 'La Mesa', 'Santee',
];
const STATES = [
  ['Alabama', 'AL'], ['Alaska', 'AK'], ['Arizona', 'AZ'], ['Arkansas', 'AR'], ['California', 'CA'], ['Colorado', 'CO'],
  ['Connecticut', 'CT'], ['Delaware', 'DE'], ['Florida', 'FL'], ['Georgia', 'GA'], ['Hawaii', 'HI'], ['Idaho', 'ID'],
  ['Illinois', 'IL'], ['Indiana', 'IN'], ['Iowa', 'IA'], ['Kansas', 'KS'], ['Kentucky', 'KY'], ['Louisiana', 'LA'],
  ['Maine', 'ME'], ['Maryland', 'MD'], ['Massachusetts', 'MA'], ['Michigan', 'MI'], ['Minnesota', 'MN'], ['Mississippi', 'MS'],
  ['Missouri', 'MO'], ['Montana', 'MT'], ['Nebraska', 'NE'], ['Nevada', 'NV'], ['New Hampshire', 'NH'], ['New Jersey', 'NJ'],
  ['New Mexico', 'NM'], ['New York', 'NY'], ['North Carolina', 'NC'], ['North Dakota', 'ND'], ['Ohio', 'OH'], ['Oklahoma', 'OK'],
  ['Oregon', 'OR'], ['Pennsylvania', 'PA'], ['Rhode Island', 'RI'], ['South Carolina', 'SC'], ['South Dakota', 'SD'],
  ['Tennessee', 'TN'], ['Texas', 'TX'], ['Utah', 'UT'], ['Vermont', 'VT'], ['Virginia', 'VA'], ['Washington', 'WA'],
  ['West Virginia', 'WV'], ['Wisconsin', 'WI'], ['Wyoming', 'WY'], ['District of Columbia', 'DC'],
];
const STATE_NAMES = STATES.map(([n]) => n);
const STATE_ABBRS = new Set(STATES.map(([, a]) => a));

const log = [];
function say(msg) { log.push(msg); console.log(msg); }

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function fetchText(url, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.text();
  } finally { clearTimeout(t); }
}

async function fetchJson(url, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}

/* --- Small RSS parser (string/regex only, no deps) --- */
function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => { try { return String.fromCodePoint(parseInt(n, 10)); } catch (e) { return ''; } })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => { try { return String.fromCodePoint(parseInt(n, 16)); } catch (e) { return ''; } });
}
function stripTags(s) {
  return decodeEntities(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function tagContent(block, tag) {
  const re = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i');
  const m = block.match(re);
  if (!m) return '';
  let v = m[1].trim();
  const cd = v.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cd) v = cd[1];
  return decodeEntities(v.trim());
}
function parseRss(xml) {
  const items = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const b of blocks) {
    const title = tagContent(b, 'title');
    const link = tagContent(b, 'link');
    let desc = tagContent(b, 'description');
    if (!desc) desc = tagContent(b, 'content:encoded');
    const rawDate = tagContent(b, 'pubDate') || tagContent(b, 'dc:date') || tagContent(b, 'updated');
    items.push({ title, link, description: stripTags(desc), rawDate });
  }
  return items;
}
function parseDate(raw) {
  if (!raw) return null;
  const d = new Date(raw);
  if (!isNaN(d.getTime())) return d;
  /* ICE.gov also emits "Wed, 12/02/2026 - 12:01" (MM/DD/YYYY - HH:MM, no
     zone). Those times are US Eastern: EST (UTC-5) in Nov-Mar, EDT (UTC-4)
     in Mar-Nov. */
  const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s*-\s*(\d{1,2}):(\d{2})/);
  if (m) {
    const mo = parseInt(m[1], 10), day = parseInt(m[2], 10), yr = parseInt(m[3], 10);
    const hh = parseInt(m[4], 10), mm = parseInt(m[5], 10);
    const dst = mo > 3 && mo < 11; // crude DST window; Dec/Jan/Feb are EST
    const offHours = dst ? 4 : 5;
    const utc = Date.UTC(yr, mo - 1, day, hh + offHours, mm);
    const d2 = new Date(utc);
    return isNaN(d2.getTime()) ? null : d2;
  }
  return null;
}

/* --- Location extraction --- */
/* Regional nicknames that name a metro area without a city name. */
const ALIASES = [
  { re: /\bchicagoland\b/i, city: 'Chicago', state: 'Illinois', query: 'Chicago, IL' },
];

function extractLocation(text) {
  // 1) ZIP code
  const zipM = text.match(/\b(\d{5})(?:-\d{4})?\b/);
  if (zipM) {
    const zip = zipM[1];
    const n = parseInt(zip, 10);
    if (n >= 501 && n <= 99950) return { zip, area: '', query: zip, isZip: true };
  }
  // 2) City, State — earliest city mention wins; look for a state right after it.
  const lower = text.toLowerCase();
  let best = null;
  const cities = [...new Set(CITIES)].sort((a, b) => b.length - a.length);
  for (const city of cities) {
    const idx = lower.indexOf(city.toLowerCase());
    if (idx === -1) continue;
    // word boundaries around the city name
    const before = idx === 0 ? ' ' : lower[idx - 1];
    const afterIdx = idx + city.length;
    const after = afterIdx >= lower.length ? ' ' : lower[afterIdx];
    if (/[a-z0-9]/.test(before) || /[a-z0-9]/.test(after)) continue;
    if (!best || idx < best.idx) best = { idx, city };
  }
  if (best) {
    const rest = text.slice(best.idx + best.city.length, best.idx + best.city.length + 30);
    let state = '';
    const abbrM = rest.match(/^\s*,?\s*([A-Z]{2})\b/);
    if (abbrM && STATE_ABBRS.has(abbrM[1])) state = abbrM[1];
    if (!state) {
      for (const name of STATE_NAMES) {
        if (new RegExp('^\\s*,?\\s*' + name + '\\b', 'i').test(rest)) { state = name; break; }
      }
    }
    const area = state ? best.city + ', ' + state : best.city;
    return { zip: '', area, query: area, isZip: false };
  }
  // 3) Regional nickname ("Chicagoland" -> Chicago, IL) — before the
  // standalone-state fallback, so a metro nickname wins over a bare state.
  for (const al of ALIASES) {
    if (al.re.test(text)) return { zip: '', area: al.city + ', ' + al.state, query: al.query, isZip: false };
  }
  // 4) Standalone full state name ("in Texas", "across Florida")
  for (const name of STATE_NAMES) {
    const m = text.match(new RegExp('\\b' + name.replace(/ /g, '\\s+') + '\\b', 'i'));
    if (m) return { zip: '', area: name, query: name, isZip: false };
  }
  return null;
}

/* --- Geocoding: Nominatim first, Photon fallback (same chain as v5 geo.js) --- */
const geoCache = new Map();
let geoCount = 0;
async function geocode(loc) {
  if (!loc || geoCount >= MAX_GEOCODES) return null;
  if (geoCache.has(loc.query)) return geoCache.get(loc.query);
  geoCount++;
  await sleep(GEOCODE_DELAY_MS);
  const q = encodeURIComponent(loc.query);
  // Nominatim
  try {
    const url = loc.isZip
      ? `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us&postalcode=${q}`
      : `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us&q=${q}`;
    const j = await fetchJson(url, 15000);
    if (j && j.length) {
      const lat = parseFloat(j[0].lat), lon = parseFloat(j[0].lon);
      if (!isNaN(lat) && !isNaN(lon)) {
        const a = j[0].address || {};
        const zip = ((a.postcode || '').replace(/\D/g, '').slice(0, 5)) || loc.zip || '';
        const city = a.city || a.town || a.village || a.municipality || '';
        const state = a.state || '';
        const area = (city && state) ? city + ', ' + state : (state || city || loc.area || '');
        const r = { lat, lon, zip, area };
        geoCache.set(loc.query, r);
        return r;
      }
    }
  } catch (e) { /* fall through to Photon */ }
  // Photon
  try {
    const j = await fetchJson(`https://photon.komoot.io/api/?q=${q}&limit=1`, 15000);
    const f = j && j.features && j.features[0];
    if (f && f.geometry && f.geometry.coordinates) {
      const p = f.properties || {};
      const lon = f.geometry.coordinates[0], lat = f.geometry.coordinates[1];
      const zip = ((p.postcode || '').replace(/\D/g, '').slice(0, 5)) || loc.zip || '';
      const city = p.city || p.town || p.village || '';
      const state = p.state || '';
      const area = (city && state) ? city + ', ' + state : (state || city || loc.area || '');
      const r = { lat, lon, zip, area };
      geoCache.set(loc.query, r);
      return r;
    }
  } catch (e) { /* give up on this location */ }
  geoCache.set(loc.query, null);
  return null;
}

function stableId(link, title, source) {
  const base = (link || '') + '|' + (title || '') + '|' + source;
  return crypto.createHash('sha256').update(base).digest('hex').slice(0, 16);
}
function normTitle(t) { return (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

async function main() {
  const started = new Date();
  say('=== Beware of ICE feed build — ' + started.toISOString() + ' ===');

  // Sources inventory (for names + validation)
  let inventory = { sources: [] };
  try {
    inventory = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources.json'), 'utf8'));
  } catch (e) { say('WARN: could not read sources.json (' + e.message + '); continuing with feed list only.'); }
  const nameById = new Map((inventory.sources || []).map((s) => [s.id, s.name]));

  // Existing alerts.json (community alerts + updates to preserve)
  let prevAlerts = { version: 1, updated: null, alerts: [], updates: [] };
  try {
    prevAlerts = JSON.parse(fs.readFileSync(path.join(ROOT, 'alerts.json'), 'utf8'));
  } catch (e) { say('WARN: could not read alerts.json (' + e.message + '); starting fresh.'); }

  const items = [];
  const perSource = [];
  const usedSources = [];

  for (const feed of FEEDS) {
    const sourceName = nameById.get(feed.source) || feed.source;
    let xml;
    try {
      xml = await fetchText(feed.url);
    } catch (e) {
      say('FAIL ' + feed.source + ' (' + feed.url + '): ' + e.message);
      perSource.push({ source: feed.source, ok: false, error: String(e.message), fetched: 0, kept: 0 });
      continue;
    }
    const raw = parseRss(xml);
    let kept = 0;
    let latestPub = null;
    for (const r of raw) {
      const d = parseDate(r.rawDate);
      if (d && (!latestPub || d > latestPub)) latestPub = d;
      if (!r.title && !r.description) continue;
      const hay = (r.title || '') + ' ' + (r.description || '');
      if (!mentionsEnforcement(hay)) continue;
      if (!d) { say('  skip (no parseable date): ' + (r.title || r.link || '').slice(0, 80)); continue; }
      /* Bluesky RSS items carry no <title> — use the post text itself. */
      let title = (r.title || '').trim();
      if (!title) {
        const plain = (r.description || '').trim();
        title = plain.length > 140 ? plain.slice(0, 137).replace(/\s+\S*$/, '') + '…' : plain;
      }
      const summary = (r.description || title || '').slice(0, 500);
      const loc = extractLocation(hay);
      items.push({
        id: stableId(r.link, title, feed.source),
        kind: feed.kind,
        title: title.slice(0, 300),
        summary,
        link: (r.link || '').trim(),
        source: feed.source,
        sourceName,
        published: d.toISOString(),
        area: loc ? loc.area : '',
        zip: loc ? loc.zip : '',
        lat: null,
        lon: null,
        verified: feed.kind === 'news', // feed is the publishing org's own feed (primary source)
        _loc: loc, // stripped before writing
      });
      kept++;
    }
    say('OK   ' + feed.source + ': fetched ' + raw.length + ' items, kept ' + kept + (latestPub ? ', latest ' + latestPub.toISOString().slice(0, 10) : ''));
    if (feed.source === 'ice-gov' && latestPub) {
      const ageDays = (Date.now() - latestPub.getTime()) / 86400000;
      if (ageDays > 14) say('WARN ice.gov RSS looks stale: latest item ' + latestPub.toISOString().slice(0, 10) + ' (' + Math.round(ageDays) + ' days old)');
      else say('     ice.gov RSS is fresh (latest ' + latestPub.toISOString().slice(0, 10) + '; the report\'s Feb 2025 crawl was stale).');
    }
    perSource.push({ source: feed.source, ok: true, fetched: raw.length, kept });
    if (kept > 0) usedSources.push(feed.source);
  }

  // Merge existing community alerts (kept, kind sighting, source "community").
  // CRITICAL: alerts.json also holds the feed-derived sightings this builder
  // wrote on the previous run. Those must NOT be re-merged as "community"
  // items, or every run would duplicate them. Skip any previous alert that
  // matches an already-fetched feed item (same id, or same published time
  // plus same normalised summary/detail). Only genuinely hand-added
  // community alerts survive the merge.
  const community = (prevAlerts.alerts || []).filter((a) => a && a.id);
  const fetchedIds = new Set(items.map((i) => i.id));
  const fetchedText = new Set(items.map((i) => i.published + '|' + normTitle(i.summary)));
  let mergedCommunity = 0, skippedFeedDerived = 0;
  for (const a of community) {
    const d = parseDate(a.reported_at) || parseDate(a.published);
    const pub = d ? d.toISOString() : '';
    if (fetchedIds.has(String(a.id)) || (pub && fetchedText.has(pub + '|' + normTitle(a.detail || a.summary || a.title || '')))) {
      skippedFeedDerived++;
      continue;
    }
    items.push({
      id: String(a.id),
      kind: 'sighting',
      title: a.title || '',
      summary: a.detail || a.summary || '',
      link: a.link || '',
      source: 'community',
      sourceName: 'Community report',
      published: d ? d.toISOString() : started.toISOString(),
      area: a.area || '',
      zip: a.zip || '',
      lat: (typeof a.lat === 'number') ? a.lat : null,
      lon: (typeof a.lon === 'number') ? a.lon : null,
      verified: a.status === 'verified',
      _loc: (a.area || a.zip) ? { zip: a.zip || '', area: a.area || '', query: a.zip || a.area, isZip: !!a.zip } : null,
    });
    mergedCommunity++;
  }
  if (mergedCommunity) say('Merged ' + mergedCommunity + ' community alert(s) from alerts.json.');
  if (skippedFeedDerived) say('Skipped ' + skippedFeedDerived + ' previous alert(s) that came from the feed itself (not re-merged as community).');

  // Dedupe by link, then by normalised title+source
  const seenLinks = new Set();
  const seenTitles = new Set();
  let deduped = 0;
  const unique = [];
  for (const it of items) {
    const linkKey = (it.link || '').replace(/\/$/, '').toLowerCase();
    const norm = normTitle(it.title);
    const titleKey = norm ? it.source + '|' + norm : '';
    if ((linkKey && seenLinks.has(linkKey)) || (titleKey && seenTitles.has(titleKey))) { deduped++; continue; }
    if (linkKey) seenLinks.add(linkKey);
    if (titleKey) seenTitles.add(titleKey);
    unique.push(it);
  }
  say('Deduped ' + deduped + ' item(s); ' + unique.length + ' unique before geocoding.');

  // Geocode items that have an extracted location but no coordinates yet
  let geoNeeded = unique.filter((it) => it._loc && (it.lat === null || it.lon === null));
  say('Geocoding up to ' + Math.min(geoNeeded.length, MAX_GEOCODES) + ' located item(s) (1 req/s, Nominatim then Photon)...');
  for (const it of geoNeeded) {
    if (geoCount >= MAX_GEOCODES) { say('Geocode cap reached (' + MAX_GEOCODES + '); remaining items stay feed-only.'); break; }
    const g = await geocode(it._loc);
    if (g) {
      it.lat = g.lat; it.lon = g.lon;
      if (g.zip) it.zip = g.zip;
      if (g.area) it.area = g.area;
    }
  }
  say('Geocoded ' + geoCount + ' location(s) this run (cache hits included in unique lookups).');

  // Finalise: strip internals, sort newest first, cap
  for (const it of unique) delete it._loc;
  unique.sort((a, b) => String(b.published).localeCompare(String(a.published)));
  const capped = unique.slice(0, MAX_ITEMS);
  if (unique.length > MAX_ITEMS) say('Capped feed at ' + MAX_ITEMS + ' items (' + (unique.length - MAX_ITEMS) + ' oldest dropped).');

  const counts = { sighting: 0, news: 0 };
  for (const it of capped) counts[it.kind] = (counts[it.kind] || 0) + 1;

  const updated = new Date().toISOString();
  const feedOut = {
    version: 1,
    updated,
    sources: [...new Set(capped.map((i) => i.source))],
    counts,
    items: capped,
  };
  fs.writeFileSync(path.join(ROOT, 'feed.json'), JSON.stringify(feedOut, null, 2) + '\n');

  // alerts.json — unchanged schema; alerts[] = feed sightings WITH coordinates
  const alertsOut = {
    version: prevAlerts.version || 1,
    updated,
    alerts: capped
      .filter((i) => i.kind === 'sighting' && typeof i.lat === 'number' && typeof i.lon === 'number')
      .map((i) => ({
        id: i.id,
        kind: 'sighting',
        title: i.title,
        detail: i.summary,
        type: 'sighting',
        status: i.verified ? 'verified' : 'unverified',
        verified: !!i.verified,
        area: i.area || '',
        zip: i.zip || '',
        lat: i.lat,
        lon: i.lon,
        link: i.link || '',
        reported_at: i.published,
        source: i.sourceName,
      })),
    updates: prevAlerts.updates || [],
  };
  fs.writeFileSync(path.join(ROOT, 'alerts.json'), JSON.stringify(alertsOut, null, 2) + '\n');

  // data.json — statistics only (Strait Research + Vera), never alerts
  const dataOut = { version: 1, updated, strait: null, vera: null, notes: [] };
  try {
    const sj = await fetchJson('https://removal-numbers.straitresearch.org/removal-numbers.json');
    const rows = Array.isArray(sj) ? sj : [];
    const latestByMeasure = {};
    for (const r of rows) {
      if (!r || typeof r.value !== 'number' || !r.measure) continue;
      const key = r.measure + '|' + (r.period_type || '');
      const cur = latestByMeasure[key];
      const better = !cur || (r.fy || 0) > (cur.fy || 0) ||
        ((r.fy || 0) === (cur.fy || 0) && String(r.period_label || '') > String(cur.period_label || ''));
      if (better) latestByMeasure[key] = { ...r };
    }
    const measures = Object.values(latestByMeasure)
      .sort((a, b) => String(a.measure).localeCompare(String(b.measure)));
    dataOut.strait = {
      source: 'Strait Research — Removal Numbers, Honest',
      url: 'https://removal-numbers.straitresearch.org/removal-numbers.json',
      latest: measures,
    };
    say('OK   strait: ' + rows.length + ' rows, ' + measures.length + ' latest-measure figures recorded.');
  } catch (e) {
    dataOut.notes.push('Strait Research JSON unreachable this run: ' + e.message);
    say('FAIL strait: ' + e.message + ' (skipped, logged in data.json)');
  }
  try {
    const csv = await fetchText('https://raw.githubusercontent.com/vera-institute/ice-fytd-stats/main/processed_data/current_detained.csv');
    const lines = csv.trim().split('\n');
    const header = lines[0].split(',');
    const last = lines[lines.length - 1].split(',');
    const row = {};
    header.forEach((h, i) => { row[h.trim()] = last[i]; });
    dataOut.vera = {
      source: 'Vera Institute of Justice — ICE FYTD Detention Statistics (processed_data/current_detained.csv)',
      url: 'https://raw.githubusercontent.com/vera-institute/ice-fytd-stats/main/processed_data/current_detained.csv',
      latest: {
        table_date: row.table_date,
        fiscal_year: row.fiscal_year,
        total_currently_detained: Number(row.total),
        arrested_by_ice: Number(row.arresting_agency_ice),
        arrested_by_cbp: Number(row.arresting_agency_cbp),
        criminal_conviction: Number(row.crim_conviction),
        criminal_pending_charge: Number(row.crim_pending_charge),
        no_criminal_conviction_or_pending_charge: Number(row.crim_other),
        file_date: row.file_date,
      },
    };
    say('OK   vera: latest snapshot table_date ' + row.table_date + ', total detained ' + row.total + '.');
  } catch (e) {
    dataOut.notes.push('Vera CSV unreachable this run: ' + e.message);
    say('FAIL vera: ' + e.message + ' (skipped, logged in data.json)');
  }
  fs.writeFileSync(path.join(ROOT, 'data.json'), JSON.stringify(dataOut, null, 2) + '\n');

  // Build summary
  const feedSize = fs.statSync(path.join(ROOT, 'feed.json')).size;
  const alertsSize = fs.statSync(path.join(ROOT, 'alerts.json')).size;
  const dataSize = fs.statSync(path.join(ROOT, 'data.json')).size;
  say('--- build summary ---');
  say('per-source: ' + perSource.map((p) => p.source + '=' + (p.ok ? ('ok kept ' + p.kept + '/' + p.fetched) : ('FAIL ' + p.error))).join('; '));
  say('feed items: ' + capped.length + ' (sighting ' + counts.sighting + ', news ' + counts.news + ')');
  say('alerts.json alerts (sightings with coordinates): ' + alertsOut.alerts.length);
  say('geocoded: ' + geoCount + ' location(s); deduped: ' + deduped + ' item(s)');
  say('output sizes: feed.json ' + feedSize + ' bytes, alerts.json ' + alertsSize + ' bytes, data.json ' + dataSize + ' bytes');
  say('done in ' + ((Date.now() - started.getTime()) / 1000).toFixed(1) + 's');
}

main().catch((e) => {
  console.error('FATAL: ' + (e && e.stack || e));
  process.exit(1);
});

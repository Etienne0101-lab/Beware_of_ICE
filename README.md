# Beware of ICE

A public, mobile-first civic-action site: three separate tools for one scan each.

**Live site:** https://etienne0101-lab.github.io/Beware_of_ICE/

| Track | Page | What it does |
|---|---|---|
| A — Report | [report.html](report.html) | Opens and asks for your location, fills in the nearest road and ZIP, and composes a prefilled text to StopICE (text REPORT to 877-322-2299). Scan → allow location → tap Send. It can also hand the report to the iceout.org People Over Papers map, with an optional photo. |
| B — Call | [call.html](call.html) | Finds your ZIP from your location, routes you to the official House finder for your Representative, and pre-writes the call/message script. One-tap Capitol Switchboard: (202) 224-3121. |
| C — Legal Help | [legal-help.html](legal-help.html) | For anyone being interrogated or detained by ICE: rights reminder, on-phone photo/video recording (never uploads; face and name only if you opt in), and one-tap calls to nonprofit legal hotlines. |

## Verified facts (checked live, Dec 4, 2026)

- **StopICE is real:** stopice.net is live. Text **REPORT** to **877-322-2299** to send an alert; text **JOIN + ZIP** for local alerts. There is **no verified stopice.net/report page** — Track A points to stopice.net itself.
- **iceout.org is a reporting map, not a call tool:** it hosts the People Over Papers community map. There is **no verified iceout.org/call**. The map has no public submission API — the Report page prepares the report and opens the official form; map photos must show no faces, names, plates, or addresses.
- **The bills are different:** H.R. 7284 (ICE OUT Act, Rep. Goldman, Jan 30, 2026) reforms qualified immunity for ICE/CBP officers — it does **not** defund ICE. H.R. 7190 (Melt ICE Act, Reps. Ramirez & Clark) would end DHS detention authority/funding. The call script names each one correctly.
- **Legal hotlines:** United We Dream MigraWatch 1-844-363-1423 · RAICES Detention Hotline 1-800-409-2893 · National Immigrant Justice Center (312) 660-1370 · Immigrant Defense Project (646) 760-0599 · Freedom for Immigrants 1-209-757-3733 (dial 9233# from inside a facility).
- **The 5Calls API now requires authorization**, so only its website is linked. The U.S. Census district lookup was removed from the Call page after a hosting check refused it — the page routes by ZIP to the official House finder instead.

## Privacy

The site is fully static. Nothing a visitor types, records, or allows is saved or sent by the site — reports are composed on the visitor's own phone, recordings stay on the device until the visitor shares them, and location is used only in the visitor's browser to fill in the report or find their ZIP.

## QR codes and print pack

The print pack (posters, sticker sheet, Know Your Rights card, distributor log) and the QR code PNGs are generated from these pages — see the `qr/` sources in the project folder. Each track has its own QR code pointing at its own page; there are no tracking tags in the codes.

## Status

This is an independent routing layer. It is not owned by, affiliated with, or endorsed by StopICE, the Immigrant Defense Project, Detention Watch Network, Indivisible, or People Over Papers. Verify destinations yourself before a large print run — organizations change URLs.

## Design v2 (Dec 4, 2026)

Template v2 overhauled the layout without changing any content or destination: sticky top bar (brand + EN/ES) and sticky bottom action bar (Report / Call / Legal Help) on all four pages, a "What do you need right now?" situation picker on the hub, tools tucked into accordions so the hub reads as a launcher, and a breadcrumb strip on each track page. The v1 design is kept in the local `v1-backup/` folder, not in this repo.

## Landing content v3 (Dec 4, 2026)

The hub gained a landing section between the hero and the situation picker, in the same v2 template: "What is this?" (a community safety hub that does three things — alert, call, legal help — free, no accounts, EN/ES), "How to use it" (three steps: open it, pick your situation, act), and "What this page does not do" (doesn't send for you, doesn't track you, isn't legal advice, isn't the organizations). No splash page in front of the tools — an extra click would slow down an emergency report.

# Testing and release requirements

Internal document revision: rev.10. External version: 0.1.0. Last edited: 2027-01-02T14:00:34+00:00.

## What is tested today

- **98 test groups** in the six modules of `engine/`. They also check that all memory is released.
- **1,000 random rules** compared with a reference in Python. `tests/recurrence_compare.py` makes the rules, and `tests/recurrence_answers.txt` holds the answers, so CI needs no extra package.
- **2,419 questions about time zones** compared with Python's zoneinfo, which reads the IANA database. `tests/zones_compare.py` makes them for 18 places, 7 of them also written as rules and asked about until 2100. `tests/zones_answers.txt` holds the answers. On December 27, 2026, all 597 zones of the database (version 2026f) were compared, and 15,814 of 15,814 answers agreed. One of them is Cuba, whose yearly rule pauses: it keeps its summer clock from March 2026 to November 2027.
- **400 random calendars** compared with recurring-ical-events 3.10.3, another program for calendar files. `tests/events_compare.py` makes them, and `tests/events_answers.txt` holds the answers. The other program finds the starts and matches changed occurrences. The ends are worked out by the script from the standard.
- **300 random calendars with reminders** compared with answers that Python works out. `tests/reminders_compare.py` makes them, and `tests/reminders_answers.txt` holds the answers. On January 2, 2027, 10,000 more were compared once, and all agreed.
- **10,000 random changes of repeating events** compared with recurring-ical-events 3.10.3. `tests/edits_compare.py` lets the engine change or remove one, this and later, or all, and the other program reads the file before and after. All agreed on January 2, 2027. It needs a Python package, so it is run by hand and not by CI.
- **Several devices at once:** `tests/sync_sim.mjs` lets two or three devices change one calendar, with connections that break and programs that stop at any moment, and then checks that everybody has the same and that no change was lost. CI runs 6,000 rounds, 3,000 of them new each time. 18,000 more were run on January 2, 2027.
- **A real CalDAV server:** `tests/sync_dav.mjs` lets three devices share a calendar over Radicale 3.9.4, the engine of GoreeCloud DAV, and throws away every third answer. Radicale runs on the same computer, with invented events. It is not GoreeCloud DAV itself.
- **The connection in Codi:** `tests/dav_server.py` keeps two databases in step over Radicale. A relay in between cuts connections before and after the server has heard them, and answers with faults. On January 2, 2027, the same was done once by hand with the server of [GoreeCloud DAV](https://github.com/GoreeCloud/dav) at `83905a5`: 153 events, 59 broken connections, a device that may only read, and one that was withdrawn. It ran on one computer with invented people.
- **The engine in a page** compared with the same engine as a program. `tests/desk_web.mjs` makes calendars for up to four people, 240 rounds in each run, and works out the free times a second time in JavaScript, except around days when the clocks change.
- **A real browser:** `tests/desk_page.mjs` loads the engine in Chrome, on a page that may load nothing from elsewhere.
- **The web app:** its types, its rules for days, and 19 tests on a phone and on a computer in Chrome, Firefox and WebKit. They look at every view, save, find, change, delete and bring back an event, change one day or several of a series, go to other months, and check that nothing is wider than the screen, that texts have enough contrast in light and dark, that nothing is loaded from elsewhere, and that the page works without a connection. The last one is not run in WebKit. The device of the tests is in another time zone than the calendar on purpose.
- **The documents:** links work, and the six required files are there.

The reference uses python-dateutil 2.8.2. Rules within a day are also worked out one step at a time by a second method, and both must agree. The top of the script explains where Calendar differs from dateutil on purpose, and two faults found in dateutil. For weeks that do not begin on Monday, only the project's own Python code checks the week number.

Both checks, `core` and `docs`, are required on `main`. To run them, with `codi` as the pinned compiler:

```bash
codi test engine/calendar.codi --check-memory
codi test engine/recurrence.codi --check-memory
codi test engine/ical.codi --check-memory
codi test engine/zone.codi --check-memory
codi test engine/event.codi --check-memory
codi build engine/expand.codi -o expand
python3 tests/recurrence_compare.py check tests/recurrence_answers.txt ./expand
codi build engine/zones.codi -o zones
python3 tests/zones_compare.py check tests/zones_answers.txt ./zones
codi build engine/events.codi -o events
python3 tests/events_compare.py check tests/events_answers.txt ./events
python3 tests/reminders_compare.py check tests/reminders_answers.txt ./events
codi test engine/desk.codi --check-memory
codi build engine/desk.codi --library --target web -o web
codi build engine/desks.codi -o desks
node tests/desk_web.mjs web ./desks
node tests/desk_page.mjs web
codi test engine/merge.codi --check-memory
codi test engine/sync.codi --check-memory
codi build engine/sync.codi --library --target web -o sync
node tests/sync_sim.mjs sync
node tests/sync_dav.mjs sync python3
codi build engine/keep.codi -o keep
python3 tests/dav_server.py ./keep
cd apps/web && npm ci && CODI=<path to codi> npm run engine && npm run check && npm run build && npm test
python3 tests/check_docs.py
```

Not tested yet: everything that is not built, such as storage, sync, booking and other platforms. The web app has not been tried with a screen reader by a person, or on a real phone.

## What a release needs

The project requires unit/property/fuzz tests of recurrence, DST ambiguous/nonexistent, floating/all-day, leap dates, international date changes, exception import, UTF-8 and unknown properties; independent CalDAV and provider round trips; concurrent booking holds and capacity; external race disclosure, outbox failure/recovery; offline restart/conflict/no loss; permission and cross-user isolation; key lifecycle/revocation/recovery; malicious feed/ICS/SSRF/invite; backup restoration into empty environment; process interruption, device reboot/timezone changes and reminder fallback; keyboard/screen-reader/reduced motion/RTL and native devices; SBOM/vulnerability/secret scans. Targets (not benchmarks): cached navigation <100ms, local search <250ms, typical availability <1s, smooth 60 FPS, 100k event scale, zero overlapping internally exclusive confirmed bookings caused by internal races. Specify hardware, percentile, workload and network; no invented performance claims. Stages Development, Preview, Anchor, Alpha, Beta, Candidate, Stable follow exact controlling governance, no automatic promotion. Self-review exact revision; separate independent technical clients and restore verification, not mandatory separate human reviewer. Qualification of builds, packages, deployment and live behavior separate.

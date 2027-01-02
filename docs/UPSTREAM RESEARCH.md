# Upstream research and dependencies

Internal document revision: rev.5. External version: 0.1.0. Last edited: 2027-01-02T12:35:59+00:00.

The project evaluates Cal.diy (https://github.com/calcom/cal.diy, MIT declaration, booking engine, not commercial Cal.com code); Mitra (https://github.com/a11delavar/mitra, AGPL-3.0 declaration, planning and adapters); DAV (https://github.com/GoreeCloud/dav, GPL-3.0, separate service); Radicale (https://github.com/Kozea/Radicale, existing storage); libical (https://github.com/libical/libical), ical.js (https://github.com/kewisch/ical.js), vdirsyncer (https://github.com/pimutils/vdirsyncer), DAVx5 (https://github.com/bitfireAT/davx5-ose). Audit exact commit/tag, files, build graph, dependencies, advisories, licenses/headers, attribution, maintenance, tests, selected/excluded manifest and reproduction before adoption. Assess qualified existing GC UI, Identity, Mesh, DAV contracts. No upstream code or assets imported. Prefer protocol integration over copying; license compatibility of each linked/combined component must be verified (including Qt distribution and AGPL obligations). No implied endorsement or license for proprietary services. Revisit source pin and issue corpus under CAL-001.

## Reviewed so far

| Project | Commit | License it declares | What was looked at |
| --- | --- | --- | --- |
| Cal.diy | `f54cedca20f59de526c432f06d26e26ecd71b9ee` | MIT | List of files and details about the project |
| Mitra | `72b438d5d39dcf314c21d0700397cfd72283bad4` | AGPL-3.0 | List of files and details about the project |
| GoreeCloud DAV | `d2b81be6e2f9c5a75c7fbef2331e3dae47264e9e` | GPL-3.0 | List of server files and tests, no live connection |

Nothing from them is in Calendar. A review of the code, rights, dependencies and security of each is still open.

**Inside the web app:** Svelte 5.64.0 and SvelteKit 3.7.1 (MIT), devalue 6.0.4 (MIT), and the font Inter in the package 6.0.3 of Fontsource (OFL-1.1). Their licenses are beside the built page in `licenses.txt`. Vite, TypeScript, svelte-check and Playwright are used to build and test it. `package-lock.json` fixes every version and its checksum, and CI fails on a known vulnerability that is high or critical.

**Used for tests only:** python-dateutil 2.8.2, under Apache-2.0 or BSD. It was run to make the answers in `tests/recurrence_answers.txt`. Its code is not in this repository, and Calendar does not need it. recurring-ical-events 3.10.3 (LGPL-3.0-or-later) and icalendar 7.3.3 (BSD-2-Clause) were run in the same way for `tests/events_answers.txt`, and are not included either. `tests/edits_compare.py` uses both when somebody runs it. Radicale 3.9.4 (GPL-3.0-or-later) is the server in `tests/sync_dav.mjs`. CI installs it for that test, and it is not included. The IANA time zone database, version 2026f, is in the public domain. Changes of 18 places were taken from it into `tests/zones_answers.txt`.

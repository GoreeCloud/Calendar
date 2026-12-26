# Testing and release requirements

Internal document revision: rev.1. External version: 0.1.0. Last edited: 2026-12-26T17:39:52+00:00.

## What is tested today

- **20 test groups** in `engine/calendar.codi` and `engine/recurrence.codi`. They also check that all memory is released.
- **1,000 random rules** compared with a reference in Python. `tests/recurrence_compare.py` makes the rules, and `tests/recurrence_answers.txt` holds the answers, so CI needs no extra package.
- **The documents:** links work, and the six required files are there.

The reference uses python-dateutil 2.8.2. Rules within a day are also worked out one step at a time by a second method, and both must agree. The top of the script explains where Calendar differs from dateutil on purpose, and two faults found in dateutil. For weeks that do not begin on Monday, only the project's own Python code checks the week number.

Both checks, `core` and `docs`, are required on `main`. To run them, with `codi` as the pinned compiler:

```bash
codi test engine/calendar.codi --check-memory
codi test engine/recurrence.codi --check-memory
codi build engine/expand.codi -o expand
python3 tests/recurrence_compare.py check tests/recurrence_answers.txt ./expand
python3 tests/check_docs.py
```

Not tested yet: everything that is not built, such as time zones, storage, sync, booking, screens and other platforms.

## What a release needs

The project requires unit/property/fuzz tests of recurrence, DST ambiguous/nonexistent, floating/all-day, leap dates, international date changes, exception import, UTF-8 and unknown properties; independent CalDAV and provider round trips; concurrent booking holds and capacity; external race disclosure, outbox failure/recovery; offline restart/conflict/no loss; permission and cross-user isolation; key lifecycle/revocation/recovery; malicious feed/ICS/SSRF/invite; backup restoration into empty environment; process interruption, device reboot/timezone changes and reminder fallback; keyboard/screen-reader/reduced motion/RTL and native devices; SBOM/vulnerability/secret scans. Targets (not benchmarks): cached navigation <100ms, local search <250ms, typical availability <1s, smooth 60 FPS, 100k event scale, zero overlapping internally exclusive confirmed bookings caused by internal races. Specify hardware, percentile, workload and network; no invented performance claims. Stages Development, Preview, Anchor, Alpha, Beta, Candidate, Stable follow exact controlling governance, no automatic promotion. Self-review exact revision; separate independent technical clients and restore verification, not mandatory separate human reviewer. Qualification of builds, packages, deployment and live behavior separate.

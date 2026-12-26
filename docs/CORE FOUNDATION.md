# Core foundation — development only

Original Codi code, no third-party source imported. Compiler source pin `1f050263a2e5f610f72a16bbd9b139dda830c873` (0.0.32 stage-0); DAV source reviewed at `d2b81be6e2f9c5a75c7fbef2331e3dae47264e9e`. Civil dates are Gregorian 0001–9999 and parse exactly eight ASCII digits. Date-only values have no timezone; increment validates before advancing and fails at upper boundary. Availability uses half-open ranges of already-resolved integer instant seconds. It clips, sorts, merges overlaps/adjacency and returns gaps, rejects invalid intervals, bounds busy input to 10,000. It is a pure calculation, not authorization, a public availability service, or atomic booking. Callers must enforce access, resolve recurrence and timezones, and distinguish unknown provider state from free time. No runtime deployment.

Verification: nine test groups including 146,097 days/97 leap days in a 400-year cycle and 6,084 pairs of busy intervals compared against a discrete occupancy oracle. Compiler reports all allocations released. Hosted CI builds the pinned compiler; local reused compiler at same checked-out pin. RFC 5545 DATE and non-inclusive DTEND semantics inform the model: https://www.rfc-editor.org/rfc/rfc5545.html . Full RFC parsing, IANA time zones/DST, leap seconds, event persistence, DAV writes, transactional reservations and UI remain unimplemented. No performance claims or real user data.

Upstream inventory only: Cal.diy `f54cedca20f59de526c432f06d26e26ecd71b9ee` MIT declaration, booking service/repository paths; Mitra `72b438d5d39dcf314c21d0700397cfd72283bad4` AGPL-3.0 declaration, availability and CalDAV documentation. Neither codebase is admitted; file-level rights, dependency and security review remain open. Codi std.time supports RFC3339 fixed offsets and UTC nanosecond instants, not IANA named-zone resolution in the inspected module. Do not silently treat local time as UTC.

## Repeating events

`engine/recurrence.codi` reads the value of an RRULE and lists the starts of an event in a window of time. It is original code and follows RFC 5545, section 3.3.10.

- **Covers:** every FREQ from YEARLY to SECONDLY, INTERVAL, COUNT, UNTIL, WKST, all BY parts including BYSETPOS and days counted from the end, extra dates (RDATE) and exceptions (EXDATE).
- **Clocks stay apart.** A start is a whole day, a floating time or a UTC time. An end, an extra date or an exception on another clock is refused. RFC 5545 writes UNTIL in UTC when an event has a time zone. Whoever knows the zone converts it first with `Rule.ending`.
- **The start always counts.** It is the first occurrence, also when the rule alone would not give it, and COUNT includes it.
- **Refused, never guessed:** unknown or repeated parts, values out of range, combinations that RFC 5545 forbids, and RSCALE and SKIP from RFC 7529.
- **Bounded:** at most 4,096 bytes of rule, 10,000 starts and 1,000,000 steps for one question. Going over is an error, because part of an answer would look like all of it. Without COUNT the work begins at the window, not at the start of the event.
- **BYWEEKNO** counts a week for the calendar year in which its day falls. RFC 5545 does not say which year INTERVAL should use for a week that crosses New Year.

Not included: time zones, a changed single occurrence (RECURRENCE-ID), RDATE with a period, and reading whole iCalendar files.

**Compared with another program.** `tests/recurrence_compare.py` makes random rules and asks python-dateutil. `tests/recurrence_answers.txt` holds its answers, so CI needs no extra package. Rules within a day are also worked out one step at a time by a second method, and both have to agree. All 1,000 agree. Deliberate differences from dateutil, and two faults found in it, are explained at the top of the script.

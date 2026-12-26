# Core foundation

Internal document revision: rev.1. External version: 0.1.0. Last edited: 2026-12-26T17:39:52+00:00.

What the Calendar core does today, how it behaves and what it leaves to others. Everything here is original Codi code. No third-party source is imported.

| File | What it is |
| --- | --- |
| `engine/calendar.codi` | Dates, days of the week and free time |
| `engine/recurrence.codi` | Times and repeating events |
| `engine/expand.codi` | A small program for the tests: it answers one question about a rule on each line |

The compiler is Codi 0.0.32 at commit `1f050263a2e5f610f72a16bbd9b139dda830c873`. CI builds it from source.

## Dates

- The calendar is Gregorian, from year 1 to 9999. A date is read from exactly eight digits, such as `20261226`.
- A date has no time zone. Going one day further checks the date first, and fails after the last day.
- A day also has a number, counted from 1970-01-01, and a day of the week.

## Free time

- `availability` takes a window and a list of busy times, and gives back the gaps. Busy times are clipped, sorted and merged.
- A time ends just before its end, so two meetings back to back do not overlap.
- A busy time that ends before it starts is an error. At most 10,000 busy times are accepted.
- It only calculates. It does not check who may ask, and it does not reserve anything. The caller must resolve time zones, and must never treat an unknown calendar as free.

## Repeating events

The engine reads the value of an RRULE and lists the starts of an event in a window of time. It follows RFC 5545, section 3.3.10.

- **Covers:** every FREQ from YEARLY to SECONDLY, INTERVAL, COUNT, UNTIL, WKST, all BY parts including BYSETPOS and days counted from the end, extra dates (RDATE) and exceptions (EXDATE).
- **Clocks stay apart.** A start is a whole day, a floating time or a UTC time. An end, an extra date or an exception on another clock is refused. RFC 5545 writes UNTIL in UTC when an event has a time zone. Whoever knows the zone converts it first with `Rule.ending`.
- **The start always counts.** It is the first occurrence, also when the rule alone would not give it, and COUNT includes it.
- **Refused, never guessed:** unknown or repeated parts, values out of range, combinations that RFC 5545 forbids, and RSCALE and SKIP from RFC 7529.
- **Bounded:** at most 4,096 bytes of rule, 10,000 starts and 1,000,000 steps for one question. The limit also counts inside one year or month. Going over is an error, because part of an answer would look like all of it. Without COUNT the work begins at the window, not at the start of the event.
- **BYWEEKNO** counts a week for the calendar year in which its day falls. RFC 5545 does not say which year INTERVAL should use for a week that crosses New Year.
- **Second 60** is read as 59, as RFC 5545 allows for programs without leap seconds.

## Not built

Time zones, a changed single occurrence (RECURRENCE-ID), RDATE with a period, whole iCalendar files, storage, DAV, reservations and screens. Codi can't resolve named time zones yet ([Codi #45](https://github.com/GoreeCloud/codi/issues/45)), so a local time is never quietly treated as UTC.

[Testing](TESTING.md) says how all of this is checked.

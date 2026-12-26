# Implemented features

Internal document revision: rev.1. External version: 0.1.0. Last edited: 2026-12-26T17:39:52+00:00.

Only what is built, merged and tested. It is a core for developers: there is no application, server, storage, screen, release or deployment yet.

| Feature | What works | Evidence |
| --- | --- | --- |
| Dates | Read, check and move to the next day, from year 1 to 9999. Day numbers and days of the week. | Every day from year 1 to 9999 is tested |
| Free time | Gaps between busy times in a window | 6,084 pairs of busy times compared with a second method |
| Repeating events | RRULE, RDATE and EXDATE for whole days, floating and UTC times | 10 test groups, and 1,000 random rules compared with an outside reference |

**Platforms:** tested on Linux only. No other platform has been built or tried.

**Limits:** no time zones, no changed single occurrences and no iCalendar files. [Core foundation](CORE%20FOUNDATION.md) has the details, and [Testing](TESTING.md) the way it is checked.

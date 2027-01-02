# Implemented features

Internal document revision: rev.4. External version: 0.1.0. Last edited: 2027-01-02T07:40:25+00:00.

Only what is built, merged and tested. It is a core for developers: there is no application, server, storage, screen, release or deployment yet.

| Feature | What works | Evidence |
| --- | --- | --- |
| Dates | Read, check and move to the next day, from year 1 to 9999. Day numbers and days of the week. | Every day from year 1 to 9999 is tested |
| Free time | Gaps between busy times in a window | 6,084 pairs of busy times compared with a second method |
| Repeating events | RRULE, RDATE and EXDATE for whole days, floating and UTC times | 10 test groups, and 1,000 random rules compared with an outside reference |
| iCalendar files, outer form | Read and write lines, parameters and parts without losing what is unknown | 6 test groups, with broken and hostile files |
| Time zones | Zones that a file carries: skipped and double hours, and the starts of an event | 6 test groups, and 2,419 questions compared with the IANA database. On December 27, 2026, all 597 zones of the database (version 2026f) were compared, and 15,814 of 15,814 answers agreed. |
| Several people together | What happens for everybody in a stretch of time, and when nobody has plans. Built for web pages too | 6 test groups. The page, the program and a second calculation agree for random calendars, and it runs in Chrome under a strict content security policy |
| Free time of one calendar | Only the gaps, without titles. It fails when a calendar is incomplete | 1 test group |
| Events | Read them from a file, find what happens in a stretch of time, and add, change or remove an event or one occurrence | 13 test groups, and 400 random calendars compared with another program |

**Platforms:** tested on Linux. The part for several people is also built as WebAssembly, and tested in Node and Chrome. No other platform has been built or tried.

**Limits:** no change of this and all later occurrences, no reminders and guests, and no zones that are known only by name. [Core foundation](CORE%20FOUNDATION.md) has the details, and [Testing](TESTING.md) the way it is checked.

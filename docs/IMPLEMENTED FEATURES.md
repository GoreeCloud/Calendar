# Implemented features

Internal document revision: rev.10. External version: 0.1.0. Last edited: 2027-01-02T14:00:34+00:00.

Only what is built, merged and tested. There is a core, and a web app that shows it with invented data. There is no server of its own, release or published site yet.

| Feature | What works | Evidence |
| --- | --- | --- |
| Dates | Read, check and move to the next day, from year 1 to 9999. Day numbers and days of the week. | Every day from year 1 to 9999 is tested |
| Free time | Gaps between busy times in a window | 6,084 pairs of busy times compared with a second method |
| Repeating events | RRULE, RDATE and EXDATE for whole days, floating and UTC times | 10 test groups, and 1,000 random rules compared with an outside reference |
| iCalendar files, outer form | Read and write lines, parameters and parts without losing what is unknown | 6 test groups, with broken and hostile files |
| Time zones | Zones that a file carries: skipped and double hours, and the starts of an event | 6 test groups, and 2,419 questions compared with the IANA database. On December 27, 2026, all 597 zones of the database (version 2026f) were compared, and 15,814 of 15,814 answers agreed. |
| Several people together | What happens for everybody in a stretch of time, and when nobody has plans. An event can be added, changed, removed, or given to another person. Built for web pages too | 14 test groups. The page, the program and a second calculation agree for random calendars, and it runs in Chrome under a strict content security policy |
| Web app, with invented data | Month, week, day with people side by side, list, search, one event, and a form for a new or an old one that warns about clashes. A change or a deletion is for one day, for this and all later ones, or for all, and can be undone. Notes, whole days, events that repeat, and a light and a dark look. It fits phones and computers, works without a connection after the first visit, and says so when a calendar can’t be read | 19 tests on a phone and on a computer, in Chrome, Firefox and WebKit |
| Reminders | When somebody is to be reminded, for every kind of trigger in RFC 5545. Nothing reminds anybody yet | 6 test groups, and 300 random calendars compared with answers from Python |
| Changes that wait to be sent | Keeps a calendar on a device in step with a server, without losing or doubling a change. Joins changes of two people, or asks. No app uses it yet | 19 test groups, a real CalDAV server, and thousands of rounds with several devices, broken connections and sudden stops |
| Connection to a CalDAV server | Keeps a calendar in a database in step with a server, also over a bad connection. Passwords only go encrypted or to the same computer. No app uses it yet | 8 test groups, Radicale with a connection that breaks, and once GoreeCloud DAV's own server with invented people |
| Free time of one calendar | Only the gaps, without titles. It fails when a calendar is incomplete | 1 test group |
| Events | Read them from a file, find what happens in a stretch of time, and add, change or remove an event, one occurrence, this and all later ones, or a whole series | 19 test groups. 400 random calendars and 10,000 random changes compared with another program |

**Platforms:** tested on Linux. The part for several people is also built as WebAssembly, and tested in Node and Chrome. The web app is tested in Chrome, Firefox and WebKit on Linux. No other platform has been built or tried.

**Limits:** no reminders in the app, no guests, no other rule for an event that repeats already, and no zones that are known only by name. [Core foundation](CORE%20FOUNDATION.md) has the details, and [Testing](TESTING.md) the way it is checked.

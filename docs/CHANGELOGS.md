# Changelogs

Internal document revision: rev.10. External version: 0.1.0. Last edited: 2027-01-02T14:00:34+00:00.

There is no application release yet. These are changes to the source.

## 2027-01-02

- **The connection to a CalDAV server,** written in Codi, with a database on the device. Two invented devices stayed in step over GoreeCloud DAV. No app uses it yet.
- **Changes that wait to be sent:** the engine can keep a device in step with a server, also after broken connections and sudden stops. Two changes of the same event are joined, or a person decides. It was tried with a real CalDAV server. No app uses it yet ([#14](https://github.com/GoreeCloud/Calendar/pull/14)).
- **Reminders:** the engine says when somebody is to be reminded, also over a change of the clocks. No app does it yet ([#13](https://github.com/GoreeCloud/Calendar/pull/13)).
- **The web app changes events:** everything about an event, for one day, for this and all later ones, or for all. Events can have notes, last whole days and repeat.
- **A series can be changed** for one day, for this and all later ones, or for all, in the engine. 10,000 random changes agree with another program. Notes and repeating are in the part for pages too ([#11](https://github.com/GoreeCloud/Calendar/pull/11)).
- **A web app to look at:** month, week, day, list, search, one event and new event, on phones and computers, in light and dark. Codi’s engine works in the browser, with an invented household. Nothing is sent or kept ([#10](https://github.com/GoreeCloud/Calendar/pull/10)).
- **The engine for pages** can also add and remove an event, give back a whole calendar, and tell what the clock on the wall shows.
- **Several people together:** one place for a page to ask what happens for everybody, and when everyone is free. It is built for web pages, and tested in a real browser ([#9](https://github.com/GoreeCloud/Calendar/pull/9)).
- **Free time of one calendar** ([#8](https://github.com/GoreeCloud/Calendar/pull/8)): only the gaps, without titles, and never from an incomplete calendar.
- **Codi 0.0.35** builds the engine now. It repairs a fault with loops that never end, in programs for browsers.

## 2026-12-27

- **Events:** read from calendar files, found in a stretch of time, added, changed and removed. One occurrence of a series can be changed or left out.
- **Speed:** a time zone is worked out once for a file, and yearly rules look only at the months they name.
- **Time zone test corrected:** the test's own rule for Cuba missed that the clock change of November 2026 was cancelled. The time zone code was right and did not change.
- **Security reports** now go to GoreeCloud Support.

## 2026-12-26

- **Time zones:** the zones that calendar files carry, with skipped and double hours, compared with the IANA database.
- **iCalendar files:** the outer form is read and written without losing what is unknown.
- **Documents:** describe what exists today, how it is tested and what is protected. Each changed document now has a revision and the time of its last edit.
- **Repeating events** ([#3](https://github.com/GoreeCloud/Calendar/pull/3)): RRULE, RDATE and EXDATE in Codi, compared with python-dateutil. Day numbers and days of the week. Each check runs once for a pull request. The competitive objectives moved to the required file name.
- **Security fix before the merge of #3:** the work limit also counts inside one year or month, so a single rule can't fill the memory.
- **Core foundation** ([#2](https://github.com/GoreeCloud/Calendar/pull/2)): dates and free time in Codi, with tests.
- **Start:** the plan for scope, architecture, privacy, integrations, platforms and acceptance.

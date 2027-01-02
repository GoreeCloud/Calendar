# Core foundation

Internal document revision: rev.9. External version: 0.1.0. Last edited: 2027-01-02T14:00:34+00:00.

What the Calendar core does today, how it behaves and what it leaves to others. Everything here is original Codi code. No third-party source is imported.

| File | What it is |
| --- | --- |
| `engine/calendar.codi` | Dates, days of the week and free time |
| `engine/recurrence.codi` | Times and repeating events |
| `engine/ical.codi` | The outer form of an iCalendar file: lines, parameters and parts |
| `engine/zone.codi` | Time zones, and the starts of an event in one |
| `engine/event.codi` | The events in a file, when they happen, and changing them |
| `engine/desk.codi` | The calendars of several people together. The only part that a page or an app talks to |
| `engine/expand.codi`, `engine/zones.codi`, `engine/events.codi`, `engine/desks.codi` | Small programs for the tests: they answer one question on each line |

The compiler is Codi 0.0.35 at commit `de07d11f18789e9cb011c2ba0255356a3fe575f5`. CI builds it from source.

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

## iCalendar files

`engine/ical.codi` reads the outer form of a file, as in RFC 5545, section 3.1, and writes it back.

- **Nothing is lost.** It does not know what a line means, so a part that Calendar has never seen comes back unchanged. Names are written in capitals, because the standard makes no difference there.
- **Tolerant where it is safe:** bare line ends, empty lines and a mark at the front are accepted. A line that was cut in the middle of a letter is joined correctly.
- **Refused:** parts that are not closed or cross each other, lines without a name or value, open quotes and control characters.
- **Writing is checked too.** A value that would break out of its line is an error, so nobody can slip a guest or another event into a file. Lines have at most 75 bytes, and a letter is never cut.
- **Bounded:** 8 MiB, 200,000 lines, 1,000 parameter values on a line, and 8 parts inside each other.

## Time zones

`engine/zone.codi` reads the time zones that a calendar file carries (VTIMEZONE). The zone of the computer is never used.

- **A time that is skipped** when the clocks go forward is read with the clock from before the change, so 2:30 becomes 3:30. **A time that happens twice** means the first one. RFC 5545, section 3.3.5, says so. The answer also tells that this happened, and gives the second moment.
- **An event keeps its hour.** A rule runs on the wall clock, so 9:00 stays 9:00 when the clocks change. A start in a skipped hour is moved, not dropped, so that a reminder still comes. RFC 5545 says both things in section 3.3.10.
- **UNTIL has to be in UTC** for an event with a time zone, as the standard asks.
- **Before the first change that a zone tells,** the clock that was right until then counts. The standard leaves that open.
- **Refused:** zones without a name or parts, changes that are not in local time, distances from UTC that do not exist, and rules that are not yearly.
- **Bounded:** 2,000 parts, 60 rules and 10,000 changes. A rule that found nothing for a hundred years is an error.

## Events

`engine/event.codi` reads the events in a calendar file and says when they happen for a person in a given zone.

- **The file stays the truth.** An event is changed in its own part of the file. What Calendar does not know, such as another program's reminders, is still there afterwards.
- **Nothing disappears in silence.** An event that can't be read is named with the reason, such as "the time zone Mars/Base is not in the file". The others work.
- **Series and single occurrences:** a changed occurrence takes the place of the old one, also when it was moved or cancelled. If an event is there twice, the one with the higher SEQUENCE counts, and that is reported.
- **Whole days and times without a zone** are those of the person who looks. A whole day can have 23 or 25 hours.
- **Lengths** follow RFC 5545. With an end (DTEND), every occurrence takes exactly the same time. With a length in days (DURATION), a day stays a day when the clocks change.
- **Changing:** add, change and remove an event. In a series, that is possible for one occurrence, for this and all later ones, or for all. The later ones become an event of their own, with their exceptions and with what is left of COUNT. An occurrence that was changed before keeps what is its own. An event can also go to another person's calendar.
- **Reminders** (VALARM) are found for any stretch of time: before or after the start or the end, at a fixed moment, and again a few times. A day before is the same hour of the day before, also when the clocks change. Cancelled events remind nobody, and dismissed reminders (RFC 9074) don't come again. A reminder that can't be read is named. This only says when; no app reminds anybody yet.
- **What is refused:** moving a whole series when its rule can't say the new days, such as “the first Monday” to a Tuesday, or when it repeats every hour or faster. One occurrence can still be moved. Each change gives a new calendar and keeps the old one, so it can be undone. An event that could not be saved and read back the same is refused.
- **Bounded:** 50,000 events in a file, 10,000 occurrences of one event and 100,000 of all in one question. Each event has a limit on work, and all share one too. An event that is too much, such as one that repeats every second, is named, and the others are shown.

### Changes that wait to be sent

`engine/sync.codi` keeps a calendar on a device and knows what the server still has to hear. It opens no connection and no file. The program around it asks the server, and keeps one row for each event in its own storage.

- **A change is sent for the version that it was made from** (If-Match), and a new event only as a new one (If-None-Match). So nobody's change is overwritten.
- **Before something is sent, that is saved.** If the program stops or the answer is lost, the server is asked first what it has. So nothing is sent twice.
- **Both changed the same event:** `engine/merge.codi` joins them when they changed different things. A new title and a new place are both kept. Start, end and repeating belong together.
- **Both changed the same thing differently,** or one deleted what the other changed: nothing is decided. The person chooses mine, theirs or both.
- **A server that suddenly seems nearly empty** deletes nothing here until a person confirms it.
- **What can't be read or is refused** is named, doesn't stop the rest, and is not overwritten.
- **One case where too much is better than too little:** if a device never hears that its new event arrived, and somebody else deletes the event in the meantime, the device sends it again.

### The connection to a CalDAV server

`engine/dav.codi` is the part that asks. It keeps a calendar in a database (`store.codi`) in step with a CalDAV server. `caldav.codi` holds the questions and reads the answers, with a strict reader for XML (`xml.codi`) that takes no document types.

- **It asks only for what has changed** (RFC 6578), and for 50 files in one go. A server without such lists is asked for everything.
- **Each step is saved at once or not at all.** If the program stops, it goes on from there the next time.
- **A password is only sent encrypted,** or to the same computer. Another address, or an answer about another place, is refused.
- **It follows no redirect,** so a password never goes to an address that nobody named.
- **Limits:** it finds no calendars by itself yet, and works with one user name and password for each calendar. `engine/keep.codi` is a small program to try it.

### Free time of one calendar

`Book.free_times` gives only the gaps, in UTC and without titles. Cancelled events, events that are marked as free, and events without a length keep nobody busy. If anything in the calendar can't be read, or the answer would be incomplete, it fails and says nothing else. The caller has to check who may ask.

## Several people on one desk

`engine/desk.codi` is built as a library, for web pages and apps. It has no permissions: no files, no network and no clock. It gets calendar files as text, and answers with JSON.

- **`Desk.new`** takes a file with the time zone of the person who looks. The zone of the browser is never used.
- **`put` and `take`** add the calendar of a person, change it or take it away. A file that can't be read changes nothing.
- **`look`** says what happens from one time to another, for everybody, in order. Events that can't be read are named.
- **`together`** says when nobody has plans, for at least so many minutes. If one calendar can't be read completely, it fails: a page must never say that everyone is free when it does not know.
- **Times** are those of the wall clock, such as `20270114T090000`.
- **Bounded:** 64 calendars, and 5,000 events in one answer.

## Not built

Guests, RDATE with a period, finding calendars on a server, and reservations. A zone that is known only by its name can't be used yet: Codi has no time zone database ([Codi #45](https://github.com/GoreeCloud/codi/issues/45)). A local time is never quietly treated as UTC.

[Testing](TESTING.md) says how all of this is checked.


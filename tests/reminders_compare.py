# SPDX-License-Identifier: AGPL-3.0-or-later
"""Compare the reminders of the Codi engine with an answer that is worked out here.

    reminders_compare.py make COUNT SEED FILE   write calendars with the answers (needs recurring-ical-events)
    reminders_compare.py check FILE PROGRAM     ask PROGRAM (built from engine/events.codi) about the same calendars

The calendars are those of events_compare.py, with reminders in them. recurring-ical-events finds the starts, and says which
changed occurrence takes the place of which. When somebody is reminded is worked out here from RFC 5545 with Python's
zoneinfo: a day before is the same hour of the day before, and an hour is always an hour.
"""
import random
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).parent))
from events_compare import PLACES, UTC, answer, check, make_event, stamp  # noqa: E402
from zones_compare import ruled  # noqa: E402


def make_alarm(rng, number):
    """Lines of one reminder, and what it means: days, seconds, after the end, how often again, every so many seconds."""
    days, seconds = rng.choice([(0, 0), (0, 600), (0, 1800), (0, 5400), (1, 0), (2, 0), (7, 0), (1, 3600), (0, 54000)])
    after = rng.random() < 0.2
    length = "P" + (f"{days}D" if days else "") + (f"T{seconds // 60}M" if seconds or not days else "")
    if days == 7 and rng.random() < 0.5:
        length = "P1W"
    at_end = rng.random() < 0.25
    related = ";RELATED=END" if at_end else rng.choice(["", "", ";RELATED=START"])
    again, every = rng.choice([(0, 0), (0, 0), (0, 0), (2, 300), (3, 86400)])
    lines = ["BEGIN:VALARM", f"ACTION:{rng.choice(['DISPLAY', 'AUDIO', 'EMAIL', 'display'])}", f"DESCRIPTION:r{number}",
             f"TRIGGER{related}:{'' if after else '-'}{length}"]
    if again:
        lines += [f"REPEAT:{again}", f"DURATION:PT{every // 60}M"]
    sign = 1 if after else -1
    return lines + ["END:VALARM"], (sign * days, sign * seconds, at_end, again, every)


def with_alarms(rng, text):
    """The events with up to three reminders each, by the title of the event."""
    out, alarms, title = [], {}, ""
    for line in text.splitlines():
        if line.startswith("SUMMARY:"):
            title = line[8:]
        if line == "END:VEVENT":
            alarms[title] = []
            for number in range(rng.choice([0, 1, 1, 2, 3])):
                lines, means = make_alarm(rng, number)
                out += lines
                alarms[title].append((f"r{number}", means))
        out.append(line)
    return "\n".join(out) + "\n", alarms


def reminders(text, lengths, alarms, viewer, begin, end):
    out = []
    month = timedelta(days=30)
    for start, finish, title in answer(text, lengths, viewer, begin - month, end + month):
        kind = lengths[title][0]
        for name, (days, seconds, at_end, again, every) in alarms[title]:
            at = finish if at_end else start
            if days:
                zone = UTC if kind == "utc" else ZoneInfo(viewer if kind in ("day", "here") else kind)
                at = (at.astimezone(zone).replace(tzinfo=None, fold=0) + timedelta(days=days)).replace(tzinfo=zone).astimezone(UTC)
            for n in range(again + 1):
                moment = at + timedelta(seconds=seconds + n * every)
                if begin <= moment < end:
                    out.append((moment, start, f"{title}.{name}"))
    return out


def make(count, seed, path):
    rng = random.Random(seed)
    zones = "".join(ruled(p).replace("/rules", "") + "\n" for p in PLACES)
    with open(path, "w", encoding="ascii", newline="\n") as file:
        file.write(f"# {count} calendars, seed {seed}. Made by tests/reminders_compare.py with recurring-ical-events.\n")
        for _ in range(count):
            viewer = rng.choice(PLACES)
            head, text, lengths = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//GoreeCloud//Calendar test//EN\n" + zones, "", {}
            for number in range(rng.randint(1, 3)):
                part, more = make_event(rng, number, viewer)
                text += part
                lengths.update(more)
            text, alarms = with_alarms(rng, text)
            text = head + text + "END:VCALENDAR\n"
            begin = datetime(2026, rng.choice([2, 3, 3, 10, 10, 11]), rng.randint(1, 28), rng.randint(0, 23), tzinfo=UTC)
            end = begin + timedelta(hours=rng.choice([1, 24, 168, 700]))
            shown = " ".join(sorted(f"{name}/{stamp(start)}Z/{stamp(at)}Z" for at, start, name in reminders(text, lengths, alarms, viewer, begin, end)))
            file.write(text.replace(zones, "@ZONES\n") + f"==== {viewer} {stamp(begin)}Z {stamp(end)}Z reminders\n>>>> {shown}\n")


if __name__ == "__main__":
    if len(sys.argv) == 5 and sys.argv[1] == "make":
        make(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
    elif len(sys.argv) == 4 and sys.argv[1] == "check":
        sys.exit(check(sys.argv[2], sys.argv[3], column=2, what="reminders"))
    else:
        sys.exit(__doc__)

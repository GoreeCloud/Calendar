# SPDX-License-Identifier: AGPL-3.0-or-later
"""Compare the events of the Codi engine with recurring-ical-events, another program for calendar files.

    events_compare.py make COUNT SEED FILE   write calendars with its answers (needs recurring-ical-events)
    events_compare.py check FILE PROGRAM     ask PROGRAM (built from engine/events.codi) about the same calendars

The other program finds the starts, and says which changed occurrence takes the place of which. The ends are worked out
here from RFC 5545: with DTEND, every occurrence takes exactly the same time; a DURATION in days follows the wall clock.
Times without a zone and whole days are read in the zone of the person who looks.
"""
import random
import subprocess
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).parent))
from zones_compare import ruled  # noqa: E402

UTC = timezone.utc
PLACES = ["America/Chicago", "Europe/Berlin", "Australia/Sydney", "America/St_Johns"]
DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]


def stamp(value):
    return value.strftime("%Y%m%dT%H%M%S") if isinstance(value, datetime) else value.strftime("%Y%m%d")


def line(name, value, kind):
    if kind == "day":
        return f"{name};VALUE=DATE:{stamp(value)}"
    return f"{name}:{stamp(value)}Z" if kind == "utc" else f"{name}:{stamp(value)}" if kind == "here" else f"{name};TZID={kind}:{stamp(value)}"


def to_utc(value, kind, viewer):
    if not isinstance(value, datetime):
        value = datetime(value.year, value.month, value.day)
    if kind == "utc":
        return value.replace(tzinfo=UTC)
    return value.replace(tzinfo=ZoneInfo(viewer if kind in ("day", "here") else kind)).astimezone(UTC)


def make_event(rng, number, viewer):
    """Lines of one event with its changed occurrences, and how long each of its titles takes."""
    kind = rng.choice(["day", "utc", "here", *PLACES, *PLACES])
    start = date(2026, rng.choice([2, 3, 3, 9, 10, 10, 11]), rng.randint(1, 28))
    if kind != "day":
        start = datetime(start.year, start.month, start.day, rng.randint(0, 23), rng.choice([0, 15, 30, 45]))
    lengths = {}

    def end(title, begin):
        if kind == "day":
            days = rng.randint(1, 4)
            lengths[title] = ("days", days, 0)
            return [rng.choice([line("DTEND", begin + timedelta(days=days), kind), f"DURATION:P{days}D"])] if days > 1 or rng.random() < 0.5 else []
        if rng.random() < 0.3:
            days, minutes = rng.randint(0, 2), rng.randint(1, 300)
            lengths[title] = ("days", days, minutes * 60)
            return [f"DURATION:P{days}DT{minutes}M" if days else f"DURATION:PT{minutes}M"]
        finish = begin + timedelta(minutes=rng.choice([0, 15, 60, 90, 480, 2000]))
        seconds = int((to_utc(finish, kind, viewer) - to_utc(begin, kind, viewer)).total_seconds())
        if kind == "here":
            seconds = int((finish - begin).total_seconds())
        if seconds < 0:
            finish, seconds = begin, 0
        lengths[title] = ("exact", 0, seconds)
        return [line("DTEND", finish, kind)]

    name = f"E{number}"
    body = [f"UID:{name}", f"SUMMARY:{name}", "DTSTAMP:20260101T000000Z", line("DTSTART", start, kind), *end(name, start)]
    starts = [start]
    if rng.random() < 0.75:
        step, rule = rng.choice([(1, "FREQ=DAILY"), (2, "FREQ=DAILY;INTERVAL=2"), (7, "FREQ=WEEKLY"), (14, "FREQ=WEEKLY;INTERVAL=2"),
                                 (7, f"FREQ=WEEKLY;BYDAY={DAYS[start.weekday()]}")])
        count = rng.randint(2, 40)
        starts = [start + timedelta(days=step * n) for n in range(count)]
        if rng.random() < 0.5:
            rule += f";COUNT={count}"
        else:
            last = starts[-1]
            rule += ";UNTIL=" + (stamp(last) if kind in ("day", "here") else stamp(to_utc(last, kind, viewer)) + "Z")
        body.append("RRULE:" + rule)
        gone = rng.sample(starts[1:], min(len(starts) - 1, rng.choice([0, 0, 1, 3])))
        body += [line("EXDATE", at, kind) for at in gone]
        if rng.random() < 0.3:
            # At a time of day of its own, so that it never meets the rule.
            more = start + (timedelta(days=rng.randint(1, 50)) if kind == "day" else timedelta(days=rng.randint(1, 50), minutes=7))
            if more not in starts:
                body.append(line("RDATE", more, kind))
        starts = [s for s in starts if s not in gone]
    parts = [body]
    for n, at in enumerate(rng.sample(starts[1:], min(len(starts) - 1, rng.choice([0, 1, 2])))):
        title = f"{name}c{n}"
        moved = at + (timedelta(days=rng.randint(-3, 3)) if kind == "day" else timedelta(minutes=rng.choice([0, 30, -90, 1500])))
        key = line("RECURRENCE-ID", at, kind)
        if kind not in ("day", "here", "utc") and rng.random() < 0.3:
            key = f"RECURRENCE-ID:{stamp(to_utc(at, kind, viewer))}Z"
        parts.append([f"UID:{name}", f"SUMMARY:{title}", "DTSTAMP:20260101T000000Z", key, line("DTSTART", moved, kind), *end(title, moved)])
    rng.shuffle(parts)
    return "".join("BEGIN:VEVENT\n" + "\n".join(p) + "\nEND:VEVENT\n" for p in parts), {t: (kind, *v) for t, v in lengths.items()}


def answer(text, lengths, viewer, begin, end):
    import icalendar
    import recurring_ical_events

    found = recurring_ical_events.of(icalendar.Calendar.from_ical(text)).between(begin - timedelta(days=9), end + timedelta(days=9))
    out = set()
    for event in found:
        title, start = str(event["SUMMARY"]), event["DTSTART"].dt
        kind, how, days, seconds = lengths[title]
        wall = start.replace(tzinfo=None) if isinstance(start, datetime) else start
        first = to_utc(wall, kind, viewer)
        finish = to_utc(wall + timedelta(days=days), kind, viewer) + timedelta(seconds=seconds) if how == "days" and days else first + timedelta(seconds=seconds)
        if first < end and (finish > begin or (first == finish and first >= begin)):
            out.add((first, finish, title))
    return out


def make(count, seed, path):
    rng = random.Random(seed)
    zones = "".join(ruled(p).replace("/rules", "") + "\n" for p in PLACES)
    with open(path, "w", encoding="ascii", newline="\n") as file:
        file.write(f"# {count} calendars, seed {seed}. Made by tests/events_compare.py with recurring-ical-events.\n")
        for _ in range(count):
            viewer = rng.choice(PLACES)
            text, lengths = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//GoreeCloud//Calendar test//EN\n" + zones, {}
            for number in range(rng.randint(1, 5)):
                part, more = make_event(rng, number, viewer)
                text += part
                lengths.update(more)
            text += "END:VCALENDAR\n"
            begin = datetime(2026, rng.choice([2, 3, 3, 10, 10, 11]), rng.randint(1, 28), rng.randint(0, 23), tzinfo=UTC)
            end = begin + timedelta(hours=rng.choice([1, 24, 168, 700, 2000]))
            found = answer(text, lengths, viewer, begin, end)
            shown = " ".join(sorted(f"{title}/{stamp(a)}Z/{stamp(b)}Z" for a, b, title in found))
            # The zones are the same every time, so the file tells them once.
            file.write(text.replace(zones, "@ZONES\n") + f"==== {viewer} {stamp(begin)}Z {stamp(end)}Z\n>>>> {shown}\n")


def check(path, program, column=1, what="occurrences"):
    zones = "".join(ruled(p).replace("/rules", "") + "\n" for p in PLACES)
    asked, wanted = [], []
    for text in Path(path).read_text(encoding="ascii").splitlines():
        if text.startswith(">>>> "):
            wanted.append(text[5:].split())
        elif not text.startswith("#"):
            asked.append(zones.rstrip("\n") if text == "@ZONES" else text)
    run = subprocess.run([program], input="\n".join(asked) + "\n", capture_output=True, text=True, timeout=900)
    assert run.returncode == 0, run.stderr[-500:]
    answers = [a.split() for a in run.stdout.split("\n")[:-1]]
    assert wanted and len(answers) == len(wanted), f"{len(wanted)} calendars, {len(answers)} answers"
    wrong = 0
    for n, (want, got) in enumerate(zip(wanted, answers)):
        starts = [g.split("/")[column] for g in got if g.count("/") == 2]
        if sorted(got) != want or starts != sorted(starts):
            wrong += 1
            if wrong <= 6:
                print(f"DIFFERENT calendar {n}\n  only expected {sorted(set(want) - set(got))}\n  only answered {sorted(set(got) - set(want))}")
    print(f"{len(wanted) - wrong} of {len(wanted)} calendars agree, with {sum(map(len, wanted))} {what}")
    return 1 if wrong else 0


if __name__ == "__main__":
    if len(sys.argv) == 5 and sys.argv[1] == "make":
        make(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
    elif len(sys.argv) == 4 and sys.argv[1] == "check":
        sys.exit(check(sys.argv[2], sys.argv[3]))
    else:
        sys.exit(__doc__)

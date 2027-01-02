# SPDX-License-Identifier: AGPL-3.0-or-later
"""Compares changes of repeating events with another program, recurring-ical-events 3.10.3.

python3 tests/edits_compare.py ROUNDS SEED ./edits

It makes random series, lets the engine change or remove one, this and later, or all, and reads the files before and after
with the other program. What should happen afterwards is worked out here from what happened before. It needs the package
recurring-ical-events, so it is run by hand and not by CI.
"""
import random
import subprocess
import sys
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import icalendar
import recurring_ical_events

HOME, UTC = ZoneInfo("America/Chicago"), timezone.utc
ZONE = Path(__file__).with_name("desk_zone.ics").read_text().replace("\r\n", "\n")
ZONE = ZONE[ZONE.index("BEGIN:VTIMEZONE"):ZONE.index("END:VTIMEZONE") + len("END:VTIMEZONE")]
FROM, TO, CUT = datetime(2025, 1, 1, tzinfo=UTC), datetime(2028, 1, 1, tzinfo=UTC), datetime(2027, 11, 1, tzinfo=UTC)
DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]


def wall(t): return t.astimezone(HOME).replace(tzinfo=None)
def moment(w): return w.replace(tzinfo=HOME).astimezone(UTC)
def text(w): return w.strftime("%Y%m%dT%H%M%S")
def event(*lines): return "\n".join(["BEGIN:VEVENT", *lines, "END:VEVENT"])
def calendar(parts): return "\n".join(["BEGIN:VCALENDAR", "VERSION:2.0", ZONE, *parts, "END:VCALENDAR"])


def happens(source):
    """Key, title, start and end of everything, as the other program sees it."""
    out = []
    for e in recurring_ical_events.of(icalendar.Calendar.from_ical(source)).between(FROM, TO):
        start, end = (e[n].dt.astimezone(UTC) for n in ("DTSTART", "DTEND"))
        key = e["RECURRENCE-ID"].dt.astimezone(UTC) if "RECURRENCE-ID" in e else start
        out.append((key, str(e["SUMMARY"]), start, end))
    return sorted(out)


def make(r):
    # Not in the hour that is there twice or never, where programs rightly differ.
    start = datetime(2026, r.randint(1, 12), r.randint(1, 28), r.randint(6, 20), r.choice([0, 15, 30]))
    length = timedelta(minutes=r.choice([30, 60, 90]))
    kind = r.choice(["DAILY", "WEEKLY", "WEEKLY", "WEEKLY", "MONTHLY"])
    rule = [f"FREQ={kind}"]
    if r.random() < 0.5: rule.append(f"INTERVAL={r.randint(2, 4)}")
    if kind == "WEEKLY" and r.random() < 0.7:
        rule.append("BYDAY=" + ",".join(sorted({DAYS[start.weekday()], *r.sample(DAYS, r.randint(0, 3))}, key=DAYS.index)))
        if r.random() < 0.3: rule.append("WKST=" + r.choice(DAYS))
    how = r.random()
    if how < 0.4: rule.append(f"COUNT={r.randint(2, 30)}")
    elif how < 0.8: rule.append("UNTIL=" + text(moment(start + timedelta(days=r.randint(5, 400), minutes=r.choice([0, 0, 0, 300])))) + "Z")
    lines = ["UID:s", "SUMMARY:Same", f"DTSTART;TZID=America/Chicago:{text(start)}", f"DTEND;TZID=America/Chicago:{text(start + length)}", "RRULE:" + ";".join(rule)]
    all_of = [k for k, *_ in happens(calendar([event(*lines)]))]
    picks = r.sample(all_of, min(len(all_of), r.choice([0, 0, 1, 2, 4])))
    gone, own, cut = [], [], len(picks) // 2
    for key in picks[:cut]:
        gone.append(key)
        lines.append(f"EXDATE:{text(key)}Z" if r.random() < 0.3 else f"EXDATE;TZID=America/Chicago:{text(wall(key))}")
    parts = []
    for key in picks[cut:]:
        begin = wall(key) + r.choice([timedelta(), timedelta(hours=1), timedelta(days=1)])
        own.append(key)
        parts.append(event("UID:s", "SUMMARY:Own", f"RECURRENCE-ID;TZID=America/Chicago:{text(wall(key))}", f"DTSTART;TZID=America/Chicago:{text(begin)}", f"DTEND;TZID=America/Chicago:{text(begin + length)}"))
    return calendar([event(*lines), *parts]), kind, length


def expected(before, chosen, reach, by, longer, length):
    out = []
    for h in before:
        key, title, start, end = h
        if h == chosen: out.append(("New", moment(wall(start) + by), moment(wall(start) + by) + length + longer)); continue
        if reach == "one" or (reach == "later" and key < chosen[0]): out.append((title, start, end)); continue
        follows = start == key and end - start == length
        begin = moment(wall(start) + by) if follows else start
        out.append((title if title == "Own" else "New", begin, begin + length + longer if follows and (by or longer) else end))
    return Counter(x for x in out if x[1] < CUT)


def main():
    rounds, r, program = int(sys.argv[1]), random.Random(int(sys.argv[2])), sys.argv[3]
    asked, blocks = [], []
    while len(asked) < rounds:
        source, kind, length = make(r)
        before = happens(source)
        near = [h for h in before if h[2] < CUT - timedelta(days=40)]
        if not near: continue
        chosen, reach = r.choice(near), r.choice(["one", "later", "all"])
        if r.random() < 0.3:
            line = f"remove {text(chosen[0])}Z {reach}"
            want = Counter((t, s, e) for k, t, s, e in before if s < CUT and not (reach == "all" or (k == chosen[0] if reach == "one" else k >= chosen[0])))
        else:
            start = wall(chosen[2])
            hour = r.choice([0, 0, 1, -2, 2])
            by = timedelta(days=r.choice([0, 0, 0, 1, -1, 3]) if kind != "MONTHLY" else 0, hours=hour)
            longer = r.choice([timedelta(), timedelta(), timedelta(minutes=45)])
            line = f"change {text(chosen[0])}Z {reach} {text(start + by)} {text(start + by + length + longer)}"
            want = expected(before, chosen, reach, by, longer, length)
        asked.append((source, line, want))
        blocks.append(f"{source}\n==== {line}")
    # The engine gives one file for each question.
    files = subprocess.run([program], input="\n".join(blocks), capture_output=True, text=True, check=True).stdout.split("====\n")
    wrong = 0
    for (source, line, want), after in zip(asked, files):
        got = None if after.startswith("error") else Counter((t, s, e) for _, t, s, e in happens(after) if s < CUT)
        if got != want:
            wrong += 1
            if wrong <= 3: print(f"DIFFERENT\n{source}\n{line}\n{after[:300] if got is None else ''}\nonly wanted: {sorted(((want - (got or Counter())).elements()))[:4]}\nonly there: {sorted(((got or Counter()) - want).elements())[:4]}")
    print(f"{rounds - wrong} of {rounds} changes agree with recurring-ical-events")
    return wrong != 0


if __name__ == "__main__":
    sys.exit(main())

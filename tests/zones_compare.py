# SPDX-License-Identifier: AGPL-3.0-or-later
"""Compare the Codi time zones with Python's zoneinfo, which reads the IANA database of the computer.

    zones_compare.py make SEED FILE [ZONE ...]   write zones and questions with zoneinfo's answers. No ZONE means all
    zones_compare.py check FILE PROGRAM          ask PROGRAM (built from engine/zones.codi) the same questions

Every change of a zone from 1970 to 2037 is looked up in zoneinfo and written as single dates (RDATE). Zones in RULES
are written with rules (RRULE) as well, under the name `ZONE/rules`, and asked about until 2100.
"""
import random
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo, available_timezones

UTC = timezone.utc
FIRST, LAST = datetime(1970, 1, 1, tzinfo=UTC), datetime(2037, 12, 31, tzinfo=UTC)
# Since when a rule holds, and each part: name, month, day, time on the wall, from, to.
RULES = {
    "America/Chicago": (2008, [("DAYLIGHT", 3, "2SU", "020000", -360, -300), ("STANDARD", 11, "1SU", "020000", -300, -360)]),
    "America/St_Johns": (2012, [("DAYLIGHT", 3, "2SU", "020000", -210, -150), ("STANDARD", 11, "1SU", "020000", -150, -210)]),
    "Europe/London": (1997, [("DAYLIGHT", 3, "-1SU", "010000", 0, 60), ("STANDARD", 10, "-1SU", "020000", 60, 0)]),
    "Europe/Berlin": (1997, [("DAYLIGHT", 3, "-1SU", "020000", 60, 120), ("STANDARD", 10, "-1SU", "030000", 120, 60)]),
    "Australia/Sydney": (2009, [("STANDARD", 4, "1SU", "030000", 660, 600), ("DAYLIGHT", 10, "1SU", "020000", 600, 660)]),
    "Australia/Lord_Howe": (2009, [("STANDARD", 4, "1SU", "020000", 660, 630), ("DAYLIGHT", 10, "1SU", "020000", 630, 660)]),
    "America/Havana": (2014, [("DAYLIGHT", 3, "2SU", "000000", -300, -240), ("STANDARD", 11, "1SU", "010000", -240, -300)]),
}
# A rule that stops for a while: the last year before the pause and the first year after it.
# Cuba keeps its summer clock from March 2026 to November 2027 (IANA 2026f).
PAUSES = {("America/Havana", "STANDARD"): (2025, 2027), ("America/Havana", "DAYLIGHT"): (2026, 2028)}


def text(moment, end=""):
    return moment.strftime("%Y%m%dT%H%M%S") + end


def ahead(zone, moment):
    return int(moment.astimezone(zone).utcoffset().total_seconds())


def distance(seconds):
    sign, seconds = "-" if seconds < 0 else "+", abs(seconds)
    out = f"{sign}{seconds // 3600:02}{seconds % 3600 // 60:02}"
    return out + (f"{seconds % 60:02}" if seconds % 60 else "")


def changes(zone):
    """Every moment at which the distance from UTC changes, found by halving six-hour steps."""
    out, at, was = [], FIRST, ahead(zone, FIRST)
    while at < LAST:
        after = at + timedelta(hours=6)
        now = ahead(zone, after)
        if now != was:
            low, high = at, after
            while high - low > timedelta(seconds=1):
                middle = low + timedelta(seconds=int((high - low).total_seconds()) // 2)
                low, high = (middle, high) if ahead(zone, middle) == was else (low, middle)
            out.append((high, was, now))
        at, was = after, now
    return out


def component(name, parts):
    return "\n".join(["BEGIN:VTIMEZONE", f"TZID:{name}", *parts, "END:VTIMEZONE"])


def dated(name, zone, found):
    groups = {}
    for at, was, now in found:
        groups.setdefault((was, now), []).append(text(at + timedelta(seconds=was)))
    first = ahead(zone, FIRST)
    parts = ["BEGIN:STANDARD", "DTSTART:19000101T000000", f"TZOFFSETFROM:{distance(first)}", f"TZOFFSETTO:{distance(first)}", "END:STANDARD"]
    for (was, now), walls in groups.items():
        kind = "DAYLIGHT" if now > was else "STANDARD"
        parts += [f"BEGIN:{kind}", f"DTSTART:{walls[0]}", f"TZOFFSETFROM:{distance(was)}", f"TZOFFSETTO:{distance(now)}"]
        parts += [f"RDATE:{','.join(walls[1:])}"] if walls[1:] else []
        parts.append(f"END:{kind}")
    return component(name, parts)


def ruled(name):
    since, rules = RULES[name]
    parts = []

    def sunday(year, month, day):
        nth, days = int(day[:-2]), [datetime(year, month, 1) + timedelta(days=n) for n in range(31)]
        return [d for d in days if d.month == month and d.weekday() == 6][nth - 1 if nth > 0 else nth]

    runs = []
    for rule in rules:
        last, again = PAUSES.get((name, rule[0]), (None, None))
        runs += [(since, last, rule)] + ([(again, None, rule)] if last else [])
    for first, last, (kind, month, day, time, was, now) in runs:
        start, until = sunday(first, month, day), ""
        if last:
            wall = datetime.strptime(f"{sunday(last, month, day):%Y%m%d}{time}", "%Y%m%d%H%M%S")
            until = f";UNTIL={text(wall - timedelta(minutes=was), 'Z')}"
        parts += [f"BEGIN:{kind}", f"DTSTART:{start:%Y%m%d}T{time}", f"TZOFFSETFROM:{distance(was * 60)}", f"TZOFFSETTO:{distance(now * 60)}",
                  f"RRULE:FREQ=YEARLY;BYMONTH={month};BYDAY={day}{until}", f"END:{kind}"]
    return component(name + "/rules", parts)


def meaning(zone, wall):
    """What zoneinfo makes of a time on the wall. `fold` is Python's word for the second of two equal times."""
    one, two = (wall.replace(tzinfo=zone, fold=f).astimezone(UTC) for f in (0, 1))
    real = [m for m in (one, two) if m.astimezone(zone).replace(tzinfo=None) == wall]
    word = "skipped" if not real else "exact" if one == two else "twice"
    # With fold=0 a skipped time is read with the clock from before the change, as in RFC 5545.
    return f"{word} {text(one, 'Z')} {text(two if word == 'twice' else one, 'Z')}"


def questions(rng, name, zone, begin, end, found, count):
    def some():
        if found and rng.random() < 0.7:
            at = rng.choice(found)[0]
            return at + timedelta(seconds=rng.choice([-1, 0, 1, rng.randint(-9000, 9000), rng.randint(-90000, 90000)]))
        return begin + timedelta(seconds=rng.randint(0, int((end - begin).total_seconds())))

    for _ in range(count):
        at = some()
        yield f"U {name} {text(at, 'Z')}", str(ahead(zone, at))
        wall = some().astimezone(zone).replace(tzinfo=None) + timedelta(seconds=rng.choice([0, 1800, 3599, -1800]))
        yield f"L {name} {text(wall)}", meaning(zone, wall)
    for _ in range(max(1, count // 8)):
        start = some().astimezone(zone).replace(tzinfo=None, second=0)
        rule, step = rng.choice([("DAILY", 1), ("DAILY;INTERVAL=3", 3), ("WEEKLY", 7)])
        first = start.replace(tzinfo=zone).astimezone(UTC) - timedelta(days=1)
        until = first + timedelta(days=rng.randint(5, 40))
        starts = [(start + timedelta(days=step * n)).replace(tzinfo=zone).astimezone(UTC) for n in range(50 // step)]
        starts = sorted({s for s in starts if first <= s < until})
        yield f"R {name} {text(start)} {text(first, 'Z')} {text(until, 'Z')} FREQ={rule}", " ".join(text(s, "Z") for s in starts)


def make(seed, path, names):
    rng = random.Random(seed)
    every = not names
    zones, asked = [], []
    for name in names or sorted(n for n in available_timezones() if not n.startswith(("posix/", "right/")) and n not in ("localtime", "Factory")):
        zone = ZoneInfo(name)
        found = changes(zone)
        zones.append(dated(name, zone, found))
        asked += questions(rng, name, zone, FIRST + timedelta(days=9), LAST - timedelta(days=60), found, 12 if every else 40)
        if name in RULES:
            zones.append(ruled(name))
            begin = datetime(RULES[name][0] + 1, 1, 1, tzinfo=UTC)
            late = [(begin + timedelta(days=rng.randint(0, 27000)), 0, 0) for _ in range(5)]
            recent = [c for c in found if c[0] > begin]
            asked += questions(rng, name + "/rules", zone, begin, datetime(2100, 1, 1, tzinfo=UTC), recent + late, 60)
    import importlib.resources
    try:
        version = (importlib.resources.files("tzdata") / "zoneinfo/tzdata.zi").read_text().split("\n")[0]
    except ModuleNotFoundError:
        version = open("/usr/share/zoneinfo/tzdata.zi", encoding="ascii").readline().strip()
    with open(path, "w", encoding="ascii", newline="\n") as file:
        file.write(f"# Seed {seed}. Made by tests/zones_compare.py from the IANA time zone database, which is in the public domain ({version}).\n")
        file.write("\n".join(["BEGIN:VCALENDAR", "VERSION:2.0", *zones, "END:VCALENDAR"]) + "\n====\n")
        for question, answer in asked:
            file.write(f"{question}|{answer}\n")


def check(path, program):
    with open(path, encoding="ascii") as file:
        head, zones = file.readline(), file.read()
    zones, asked = zones.split("\n====\n")
    assert head.startswith("#")
    lines = [line.split("|") for line in asked.splitlines()]
    run = subprocess.run([program], input=zones + "\n====\n" + "\n".join(q for q, _ in lines) + "\n", capture_output=True, text=True, timeout=900)
    assert run.returncode == 0, run.stderr[-500:]
    answers = run.stdout.split("\n")[:-1]
    assert lines and len(answers) == len(lines), f"{len(lines)} questions, {len(answers)} answers"
    wrong = [(q, want, got) for (q, want), got in zip(lines, answers) if want != got]
    for q, want, got in wrong[:12]:
        print(f"DIFFERENT {q}\n  expected {want}\n  answered {got}")
    print(f"{len(lines) - len(wrong)} of {len(lines)} answers agree, in {zones.count('BEGIN:VTIMEZONE')} zones")
    return 1 if wrong else 0


if __name__ == "__main__":
    if len(sys.argv) >= 4 and sys.argv[1] == "make":
        make(int(sys.argv[2]), sys.argv[3], sys.argv[4:])
    elif len(sys.argv) == 4 and sys.argv[1] == "check":
        sys.exit(check(sys.argv[2], sys.argv[3]))
    else:
        sys.exit(__doc__)

# SPDX-License-Identifier: AGPL-3.0-or-later
"""Compare the Codi recurrence engine with python-dateutil on random rules.

    recurrence_compare.py make COUNT SEED FILE   write questions with dateutil's answers (needs python-dateutil)
    recurrence_compare.py check FILE PROGRAM     ask PROGRAM (built from engine/expand.codi) the same questions

python-dateutil is an independent program. Where RFC 5545 leaves room and the two differ on purpose, the difference
is spelled out in `expected`, not hidden:

- The event's own start is always the first one, and COUNT counts it. dateutil leaves it out if the rule does not give it.
- BYWEEKNO without a day means the weekday of the start. dateutil takes all seven days.

Two things dateutil 2.8.2 gets wrong are not left to it:

- "2SU,MO" means the second Sunday and every Monday. It wants a day to be both. The list is written out for it.
- For BYWEEKNO it misses some weeks around New Year, such as 2052-12-30, which is in week 1 of 2053. Here it
  finds the days and `week_of` counts the weeks, which is held against Python's own ISO calendar.

dateutil looks at the end only when it finds something, so a rule that never fits would keep it busy until the year
9999. It gets two seconds at most. Hours, minutes and seconds are also worked out step by step in `one_by_one`, and both
answers have to agree when there are two.
"""
import random
import signal
import subprocess
import sys
from datetime import datetime, timedelta
from itertools import groupby

DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]
FREQS = ["YEARLY", "MONTHLY", "WEEKLY", "DAILY", "HOURLY", "MINUTELY", "SECONDLY"]
SPAN = {"YEARLY": 9000, "MONTHLY": 1500, "WEEKLY": 500, "DAILY": 200, "HOURLY": 40, "MINUTELY": 3, "SECONDLY": 1}


def some(rng, values, most):
    return sorted(rng.sample(list(values), rng.randint(1, most)))


def both_ends(rng, top, most):
    return some(rng, [n for n in range(-top, top + 1) if n], most)


def question(rng):
    freq = rng.choices(FREQS, [5, 5, 4, 3, 2, 1, 1])[0]
    whole_day = freq in FREQS[:4] and rng.random() < 0.3
    start = datetime(1970, 1, 1) + timedelta(days=rng.randint(-20000, 40000))
    if not whole_day:
        start += timedelta(seconds=rng.choice([0, 32400, 86399, rng.randint(0, 86399)]))
    parts = {"FREQ": freq}
    if rng.random() < 0.5:
        parts["INTERVAL"] = rng.choice([1, 2, 3, 4, 5, 7, 12, 13, 90])
    if rng.random() < 0.35:
        parts["BYMONTH"] = some(rng, range(1, 13), 4)
    if freq == "YEARLY" and rng.random() < 0.3:
        parts["BYWEEKNO"] = some(rng, [1, 2, 20, 52, 53, -1, -2, -52, -53], 3)
    if freq in ("YEARLY", "HOURLY", "MINUTELY", "SECONDLY") and rng.random() < 0.2:
        parts["BYYEARDAY"] = some(rng, [1, 59, 60, 61, 100, 200, 365, 366, -1, -2, -306, -307, -365, -366], 4)
    if freq != "WEEKLY" and rng.random() < 0.3:
        parts["BYMONTHDAY"] = both_ends(rng, 31, 6)
    if rng.random() < 0.45:
        days = rng.sample(DAYS, rng.randint(1, 4))
        if freq in ("YEARLY", "MONTHLY") and "BYWEEKNO" not in parts and rng.random() < 0.6:
            top = 5 if freq == "MONTHLY" or "BYMONTH" in parts else 53
            days = [rng.choice([str(rng.randint(1, top)), str(-rng.randint(1, top)), ""]) + d for d in days]
        parts["BYDAY"] = days
    if not whole_day:
        for name, top, chance in (("BYHOUR", 24, 0.2), ("BYMINUTE", 60, 0.15), ("BYSECOND", 60, 0.1)):
            if rng.random() < chance:
                parts[name] = some(rng, range(top), 3)
    if any(name.startswith("BY") for name in parts) and rng.random() < 0.25:
        parts["BYSETPOS"] = both_ends(rng, rng.choice([2, 5, 40]), 3)
    if rng.random() < 0.4:
        parts["WKST"] = rng.choice(DAYS)
    ending = rng.random()
    if ending < 0.3:
        parts["COUNT"] = rng.randint(1, 40)
    elif ending < 0.55:
        parts["UNTIL"] = start + timedelta(days=rng.randint(0, SPAN[freq]))
    offset = 0 if rng.random() < 0.5 else rng.randint(-SPAN[freq] // 4, SPAN[freq])
    begin = start + timedelta(days=offset, seconds=0 if whole_day else rng.randint(-5, 5))
    end = begin + timedelta(days=rng.randint(1, SPAN[freq]))
    return start, whole_day, begin, end, parts


def write(moment, whole_day):
    return moment.strftime("%4Y%m%d" if whole_day else "%4Y%m%dT%H%M%S").zfill(8 if whole_day else 15)


def rule_text(parts, whole_day):
    out = []
    for name, value in parts.items():
        if isinstance(value, datetime):
            value = write(value, whole_day)
        elif isinstance(value, list):
            value = ",".join(str(v) for v in value)
        out.append(f"{name}={value}")
    return ";".join(out)


def one_by_one(start, begin, end, parts):
    """The plain meaning of a rule within a day: go through every step and look at each part."""
    step = {"HOURLY": 3600, "MINUTELY": 60, "SECONDLY": 1}[parts["FREQ"]]
    at = start - timedelta(seconds=(start.minute * 60 + start.second) % step)
    last = min(end - timedelta(seconds=1), parts.get("UNTIL", end))
    out, most = [start], parts.get("COUNT", 10**9)

    def fits(name, *values):
        return name not in parts or any(v in parts[name] for v in values)

    while at <= last:
        month = (at.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
        year = datetime(at.year, 12, 31).timetuple().tm_yday
        nth = at.timetuple().tm_yday
        if (fits("BYMONTH", at.month) and fits("BYMONTHDAY", at.day, at.day - month.day - 1)
                and fits("BYYEARDAY", nth, nth - year - 1) and fits("BYDAY", DAYS[at.weekday()])
                and fits("BYHOUR", at.hour) and (step == 3600 or fits("BYMINUTE", at.minute))
                and (step > 1 or fits("BYSECOND", at.second))):
            minutes = parts.get("BYMINUTE", [start.minute]) if step == 3600 else [at.minute]
            seconds = parts.get("BYSECOND", [start.second]) if step > 1 else [at.second]
            turn = [at.replace(minute=m, second=s) for m in minutes for s in seconds]
            if "BYSETPOS" in parts:
                turn = [t for i, t in enumerate(turn) if fits("BYSETPOS", i + 1, i - len(turn))]
            for found in turn:
                if start < found <= last and len(out) < most:
                    out.append(found)
        at += timedelta(seconds=step * parts.get("INTERVAL", 1))
    return [t for t in out if begin <= t < end]


class TooLong(Exception):
    pass


def give_up(*_):
    raise TooLong


def expected(start, begin, end, parts):
    signal.signal(signal.SIGALRM, give_up)
    within_a_day = parts["FREQ"] in ("HOURLY", "MINUTELY", "SECONDLY")
    signal.setitimer(signal.ITIMER_REAL, 0.5 if within_a_day else 2)
    try:
        answer = from_dateutil(start, begin, end, parts)
    except TooLong:
        answer = None
    except ValueError as error:
        # dateutil refuses some steps that can never reach the asked hour, minute or second.
        if "empty" not in str(error):
            raise
        answer = [start] if begin <= start < end else []
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
    if within_a_day:
        second = one_by_one(start, begin, end, parts)
        assert answer is None or answer == second, (start, begin, end, parts, answer, second)
        return second
    return answer


def week_of(day, first):
    """The week of a day, counted from both ends of the year that holds the week's fourth day."""
    middle = day - timedelta(days=(day.weekday() - first) % 7) + timedelta(days=3)
    place = middle.timetuple().tm_yday - 1
    weeks = (datetime(middle.year, 12, 31).timetuple().tm_yday - 1 - place % 7) // 7 + 1
    week = place // 7 + 1
    if first == 0:
        last = datetime(middle.year, 12, 28).isocalendar()[1]
        assert (middle.year, week, weeks) == (*day.isocalendar()[:2], last), day
    return week, week - weeks - 1


def rule_of(rrule, start, end, parts):
    names = {"BYMONTH": "bymonth", "BYYEARDAY": "byyearday", "BYMONTHDAY": "bymonthday",
             "BYHOUR": "byhour", "BYMINUTE": "byminute", "BYSECOND": "bysecond", "BYSETPOS": "bysetpos"}
    asked = {names[k]: v for k, v in parts.items() if k in names}
    days = [(d[-2:], int(d[:-2] or 0)) for d in parts.get("BYDAY", [])]
    # "2SU,MO" means the second Sunday and every Monday. dateutil wants a day to be both, so it gets every Monday counted.
    if any(n for _, n in days):
        top = 5 if parts["FREQ"] == "MONTHLY" or "BYMONTH" in parts else 53
        days = [(d, k) for d, n in days for k in ([n] if n else range(1, top + 1))]
    if days:
        asked["byweekday"] = [getattr(rrule, d)(n) if n else getattr(rrule, d) for d, n in days]
    if "WKST" in parts:
        asked["wkst"] = getattr(rrule, parts["WKST"])
    return rrule.rrule(getattr(rrule, parts["FREQ"]), dtstart=start, interval=parts.get("INTERVAL", 1),
                       until=min(parts.get("UNTIL", end), end), **asked)


def by_week(start, end, parts):
    """A rule with BYWEEKNO: dateutil gives the days without it, and the weeks and BYSETPOS follow here."""
    from dateutil import rrule

    plain = {k: v for k, v in parts.items() if k not in ("BYWEEKNO", "BYSETPOS", "COUNT", "UNTIL", "WKST")}
    if not any(k in parts for k in ("BYDAY", "BYMONTHDAY", "BYYEARDAY")):
        plain["BYDAY"] = [DAYS[start.weekday()]]
    for name, value in (("BYHOUR", start.hour), ("BYMINUTE", start.minute), ("BYSECOND", start.second)):
        plain.setdefault(name, [value])
    # Whole years, because BYSETPOS counts in them.
    days = rule_of(rrule, datetime(start.year, 1, 1), datetime(end.year, 12, 31, 23, 59, 59), plain)
    first = DAYS.index(parts.get("WKST", "MO"))
    fits = (at for at in days if any(w in parts["BYWEEKNO"] for w in week_of(at, first)))
    for _, turn in groupby(fits, key=lambda at: at.year):
        turn = list(turn)
        for i, at in enumerate(turn):
            chosen = "BYSETPOS" not in parts or i + 1 in parts["BYSETPOS"] or i - len(turn) in parts["BYSETPOS"]
            if chosen and at <= parts.get("UNTIL", at):
                yield at


def from_dateutil(start, begin, end, parts):
    from dateutil import rrule

    rule = by_week(start, end, parts) if "BYWEEKNO" in parts else rule_of(rrule, start, end, parts)
    out, counted = [start], 1
    for at in rule:
        if at <= start:
            continue
        if at >= end or counted >= parts.get("COUNT", 10**9):
            break
        counted += 1
        out.append(at)
    return [at for at in out if begin <= at < end]


def make(count, seed, path):
    rng = random.Random(seed)
    empty = 0
    with open(path, "w", encoding="ascii", newline="\n") as file:
        file.write(f"# {count} questions, seed {seed}. Made by tests/recurrence_compare.py with python-dateutil.\n")
        made = 0
        while made < count:
            start, whole_day, begin, end, parts = question(rng)
            answer = expected(start, begin, end, parts)
            if answer is None or len(answer) > 60:
                continue
            # Few empty answers: they say little.
            if len(answer) < 2:
                if empty * 8 > made:
                    continue
                empty += 1
            asked = [write(m, whole_day) for m in (start, begin, end)] + [rule_text(parts, whole_day)]
            file.write(" ".join(asked) + "|" + " ".join(write(m, whole_day) for m in answer) + "\n")
            made += 1


def check(path, program):
    with open(path, encoding="ascii") as file:
        lines = [line.rstrip("\n").split("|") for line in file if not line.startswith("#")]
    asked = "\n".join(question for question, _ in lines) + "\n"
    run = subprocess.run([program], input=asked, capture_output=True, text=True, check=True, timeout=600)
    answers = run.stdout.split("\n")[:-1]
    assert lines and len(answers) == len(lines), f"{len(lines)} questions, {len(answers)} answers"
    wrong = [(q, want, got) for (q, want), got in zip(lines, answers) if want != got]
    for q, want, got in wrong[:10]:
        print(f"DIFFERENT {q}\n  expected {want}\n  answered {got}")
    print(f"{len(lines) - len(wrong)} of {len(lines)} answers agree")
    return 1 if wrong else 0


if __name__ == "__main__":
    if len(sys.argv) == 5 and sys.argv[1] == "make":
        make(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
    elif len(sys.argv) == 4 and sys.argv[1] == "check":
        sys.exit(check(sys.argv[2], sys.argv[3]))
    else:
        sys.exit(__doc__)

// SPDX-License-Identifier: AGPL-3.0-or-later
// The engine as a web page uses it, next to the same engine as a program: both have to say the same.
//
// node tests/desk_web.mjs FOLDER PROGRAM: FOLDER has desk.mjs and desk.wasm, and PROGRAM is engine/desks.codi. The
// calendars are invented, and the same number makes the same ones again.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const [folder, program, seed = '20270114', rounds = '40'] = process.argv.slice(2);
let state = Number(seed), bad = 0, done = 0;
const roll = (n) => { state = (state * 48271) % 2147483647; return state % n; };
const pick = (list) => list[roll(list.length)];
const two = (n) => String(n).padStart(2, '0');
const ok = (good, what) => { done++; if (!good) { bad++; console.log(`FAIL  ${what}`); } };

// The zone comes from the answers that CI checks against the IANA database, so nothing is written twice.
const zone = readFileSync(new URL('./desk_zone.ics', import.meta.url), 'utf8');
const day = () => `2027${two(1 + roll(12))}${two(1 + roll(28))}`;
function plan(i) {
  const d = day(), h = roll(23), rule = pick(['', '', '', 'RRULE:FREQ=WEEKLY;COUNT=20\n', 'RRULE:FREQ=MONTHLY;BYDAY=2TU\n', 'RRULE:FREQ=DAILY;INTERVAL=3;UNTIL=20271201T000000Z\n']);
  const whole = roll(5) === 0, zoned = roll(3) > 0;
  const time = whole ? `DTSTART;VALUE=DATE:${d}\nDURATION:P${1 + roll(4)}D\n` : zoned
    ? `DTSTART;TZID=America/Chicago:${d}T${two(h)}${pick(['00', '15', '30'])}00\nDURATION:PT${15 * (1 + roll(12))}M\n`
    : `DTSTART:${d}T${two(h)}0000Z\nDURATION:PT${1 + roll(5)}H\n`;
  // A rule that ends at a moment is not allowed for whole days.
  return `BEGIN:VEVENT\nUID:${i}\nSUMMARY:${pick(['Piano', 'Zahnarzt für Ömer', 'Dinner 🍲', 'Long\\, long run'])} ${i}\n${time}${whole && rule.includes('UNTIL') ? '' : rule}${pick(['', '', 'STATUS:CANCELLED\n', 'TRANSP:TRANSPARENT\n'])}END:VEVENT\n`;
}
const file = (n) => `BEGIN:VCALENDAR\nVERSION:2.0\n${Array.from({ length: n }, (_, i) => plan(i)).join('')}END:VCALENDAR\n`;

const { load, CodiError } = await import(pathToFileURL(resolve(folder, 'desk.mjs')));
const { Desk } = await load(readFileSync(resolve(folder, 'desk.wasm')));
const attempt = (f) => { try { return f(); } catch (e) { if (!(e instanceof CodiError) || e.stopped) throw e; return `error: ${e.message}`; } };

let events = 0, free = 0, slowest = 0, again = 0;
for (let round = 0; round < Number(rounds); round++) {
  const people = ['Robin', 'Sam', 'Mia', 'Everyone'].slice(0, 1 + roll(4)), files = people.map(() => file(1 + roll(40)));
  const month = 1 + roll(11), from = `2027${two(month)}01T000000`, to = `2027${two(month + 1)}08T000000`, minutes = pick([1, 30, 90, 600]);
  const desk = Desk.new(zone), began = performance.now();
  people.forEach((p, i) => desk.put(p, files[i]));
  const look = attempt(() => desk.look(from, to)), together = attempt(() => desk.together(from, to, minutes));
  slowest = Math.max(slowest, performance.now() - began); desk.free();
  const native = spawnSync(program, { input: [zone, `${from} ${to} ${minutes}`, ...people.flatMap((p, i) => [p, files[i]])].join('\n====\n'), maxBuffer: 1 << 28 });
  ok(native.status === 0, `round ${round}: the program ran: ${native.stderr}`);
  ok(native.stdout.toString() === `${look}\n${together}\n`, `round ${round}: the page and the program say the same`);
  const seen = JSON.parse(look); events += seen.events.length; ok(seen.problems.length === 0, `round ${round}: every event was read`);
  // Worked out a second time here, without the engine. On days when the clocks change, the wall clock is no help for that.
  const wall = (t) => Date.UTC(t.slice(0, 4), t.slice(4, 6) - 1, t.slice(6, 8), t.slice(9, 11), t.slice(11, 13)) / 60000;
  const gaps = JSON.parse(together); free += gaps.length;
  if (month !== 3 && month !== 10 && month !== 11 && month !== 2) {
    const a = wall(from), z = wall(to), mine = []; let at = a;
    for (const e of seen.events.filter((e) => e.busy && e.start !== e.end).map((e) => [wall(e.start), wall(e.end)]).sort((x, y) => x[0] - y[0])) { if (e[0] - at >= minutes) mine.push([at, e[0]]); at = Math.max(at, e[1]); }
    if (z - at >= minutes) mine.push([at, z]);
    again++; ok(JSON.stringify(gaps.map((g) => [wall(g.start), wall(g.end)])) === JSON.stringify(mine), `round ${round}: the free times are right`);
  }
}
const desk = Desk.new(zone);
ok(attempt(() => desk.together('20270114T080000', '20270114T200000', 30)) === 'error: there is no calendar yet', 'an empty desk is not free time');
ok(attempt(() => desk.put('Sam', 'nonsense')).startsWith('error: '), 'nonsense is refused'); desk.free();
console.log(`the engine in a page and as a program: ${done} checks, ${bad} failed, ${events} events and ${free} free times, ${again} rounds worked out twice, slowest ${slowest.toFixed(0)} ms, seed ${seed}`);
process.exitCode = bad ? 1 : 0;

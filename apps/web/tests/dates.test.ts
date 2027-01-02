import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, dateInput, dayOf, near, otherMonth, parts, readDate, readTime, readWall, short, wallText, weekOf, weeksOf } from '../src/lib/dates.ts';
import { blocks, lastDay, long, often, ribbons, when, type Hit } from '../src/lib/events.ts';

const at = (text: string) => readWall(text);
const hit = (uid: string, start: string, end: string, wholeDay = false): Hit => ({ key: `${uid}/${start}`, owner: 'A', uid, title: uid, place: '', notes: '', start: at(start), end: at(end), wholeDay, repeats: false, rule: '', occurrence: '', cancelled: false, busy: true });

test('days and weeks', () => {
  assert.deepEqual(parts(dayOf(2028, 2, 29)), { year: 2028, month: 2, day: 29 }); assert.deepEqual(parts(dayOf(1969, 12, 31)), { year: 1969, month: 12, day: 31 });
  assert.equal(weekOf(dayOf(2027, 1, 14)), dayOf(2027, 1, 10)); assert.equal(weekOf(dayOf(1969, 12, 31)), dayOf(1969, 12, 28));
  const weeks = weeksOf(2027, 1); assert.equal(weeks[0], dayOf(2026, 12, 27)); assert.equal(weeks.at(-1), dayOf(2027, 1, 31));
  assert.equal(otherMonth(dayOf(2027, 1, 31), 1), dayOf(2027, 2, 28)); assert.equal(otherMonth(dayOf(2027, 1, 31), -2), dayOf(2026, 11, 30)); assert.equal(otherMonth(dayOf(2026, 12, 5), 1), dayOf(2027, 1, 5));
});
test('what is read and written', () => {
  assert.equal(wallText(at('20270114T093000')), '20270114T093000'); assert.deepEqual(at('20270114'), { day: dayOf(2027, 1, 14), minute: 0 });
  assert.equal(dateInput(readDate('2027-01-14')!), '2027-01-14'); assert.equal(readDate('tomorrow'), undefined); assert.equal(readTime('09:30'), 570); assert.equal(readTime(''), undefined);
  assert.deepEqual([0, 570, 720, 1439].map(clock), ['12 AM', '9:30 AM', '12 PM', '11:59 PM']); assert.equal(short(780), '1p');
  assert.deepEqual([-1, 0, 1, 4].map((n) => near(dayOf(2027, 1, 14) + n, dayOf(2027, 1, 14))), ['Yesterday', 'Today', 'Tomorrow', 'Monday']);
});
test('how an event repeats, in words', () => {
  const said = (rule: string) => often({ ...hit('a', '20270114T090000', '20270114T100000'), repeats: true, rule });
  assert.deepEqual(['FREQ=WEEKLY;COUNT=4', 'INTERVAL=2;FREQ=WEEKLY;BYDAY=MO', 'freq=daily', 'FREQ=MONTHLY;BYDAY=1MO;BYSETPOS=1', 'FREQ=YEARLY;BYMONTH=3', 'FREQ=HOURLY', ''].map(said), ['Every week', 'Every 2 weeks', 'Every day', 'Repeats', 'Repeats', 'Repeats', 'Repeats']);
  assert.equal(often(hit('a', '20270114T090000', '20270114T100000')), 'Does not repeat');
});
test('the end of a day belongs to that day', () => {
  const late = hit('late', '20270114T200000', '20270115T000000'); assert.equal(lastDay(late), dayOf(2027, 1, 14)); assert.equal(long(late), false);
  const over = hit('over', '20270114T220000', '20270115T010000'); assert.equal(lastDay(over), dayOf(2027, 1, 15));
  const whole = hit('whole', '20270116', '20270119', true); assert.equal(lastDay(whole), dayOf(2027, 1, 18)); assert.match(when(whole), /3 days/);
});
test('ribbons of a week do not lie over each other', () => {
  const trip = hit('trip', '20270116', '20270119', true), all = [hit('a', '20270118T090000', '20270118T100000'), trip, hit('b', '20270118T110000', '20270118T120000')];
  const first = ribbons(all, dayOf(2027, 1, 10)).find((r) => r.hit === trip)!, next = ribbons(all, dayOf(2027, 1, 17));
  assert.deepEqual([first.from, first.to, first.cut, first.goes], [6, 6, false, true]); const again = next.find((r) => r.hit === trip)!; assert.deepEqual([again.from, again.to, again.cut, again.goes], [0, 1, true, false]);
  assert.deepEqual(next.map((r) => r.row).sort(), [0, 1, 2]);
});
test('blocks at the same time share the width, and one after another do not', () => {
  const b = blocks([hit('a', '20270114T090000', '20270114T100000'), hit('b', '20270114T093000', '20270114T103000'), hit('c', '20270114T103000', '20270114T113000')], dayOf(2027, 1, 14)), by = (n: string) => b.find((x) => x.hit.uid === n)!;
  assert.deepEqual([by('a').of, by('b').of, by('c').of], [2, 2, 1]); assert.notEqual(by('a').column, by('b').column);
});

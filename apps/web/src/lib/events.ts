import { clock, type Day, type Wall } from './dates.ts';

export type Hit = { key: string; owner: string; uid: string; title: string; place: string; notes: string; start: Wall; end: Wall; wholeDay: boolean; repeats: boolean; rule: string; occurrence: string; cancelled: boolean; busy: boolean };
export type Gap = { start: Wall; end: Wall };

// The last day on which an event is still seen. One that ends at midnight does not reach into the next day.
export const lastDay = (h: Hit): Day => (h.end.minute === 0 && h.end.day > h.start.day ? h.end.day - 1 : h.end.day);
export const long = (h: Hit) => h.wholeDay || lastDay(h) > h.start.day;
export const on = (h: Hit, day: Day) => h.start.day <= day && lastDay(h) >= day;
export const length = (g: Gap) => (g.end.day - g.start.day) * 1440 + g.end.minute - g.start.minute;
export function when(h: Hit) {
  if (!long(h)) return `${clock(h.start.minute)} to ${clock(h.end.minute)}`;
  const n = lastDay(h) - h.start.day + 1; return h.wholeDay ? (n === 1 ? 'All day' : `${n} days`) : `${n} days, from ${clock(h.start.minute)}`;
}

// How an event repeats, for the rules that can be said in a few words.
export const REPEATS = [['', 'Does not repeat'], ['FREQ=DAILY', 'Every day'], ['FREQ=WEEKLY', 'Every week'], ['FREQ=WEEKLY;INTERVAL=2', 'Every 2 weeks'], ['FREQ=MONTHLY', 'Every month'], ['FREQ=YEARLY', 'Every year']] as const;
export function often(h: Hit) {
  if (!h.repeats) return 'Does not repeat';
  const part = (name: string) => new RegExp(`(?:^|;)${name}=([^;]*)`, 'i').exec(h.rule)?.[1]?.toUpperCase(), n = Number(part('INTERVAL') ?? 1), word = ({ DAILY: 'day', WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' } as Record<string, string>)[part('FREQ') ?? ''];
  return !word || /BY(SETPOS|MONTH|YEARDAY|WEEKNO|HOUR)/i.test(h.rule) ? 'Repeats' : n === 1 ? `Every ${word}` : `Every ${n} ${word}s`;
}

// The ribbons of one week: each gets the first row that is free, and long ones come first.
export type Ribbon = { hit: Hit; from: number; to: number; row: number; cut: boolean; goes: boolean };
export function ribbons(hits: Hit[], week: Day): Ribbon[] {
  const rows: Ribbon[][] = [];
  const seen = hits.filter((h) => h.start.day <= week + 6 && lastDay(h) >= week).map((hit) => ({ hit, from: Math.max(hit.start.day - week, 0), to: Math.min(lastDay(hit) - week, 6), row: 0, cut: hit.start.day < week, goes: lastDay(hit) > week + 6 }));
  seen.sort((a, b) => b.to - b.from - (a.to - a.from) || a.from - b.from || a.hit.start.minute - b.hit.start.minute);
  for (const r of seen) {
    while ((rows[r.row] ?? []).some((o) => o.from <= r.to && r.from <= o.to)) r.row++;
    (rows[r.row] ??= []).push(r);
  }
  return seen;
}

// Events of one day side by side where they overlap. `of` is how many columns the group needs.
export type Block = { hit: Hit; from: number; to: number; column: number; of: number };
export function blocks(hits: Hit[], day: Day): Block[] {
  const out: Block[] = [], all = hits.filter((h) => !long(h) && h.start.day === day).sort((a, b) => a.start.minute - b.start.minute || b.end.minute - a.end.minute);
  let group: Block[] = [], until = -1;
  const close = () => { const of = Math.max(0, ...group.map((b) => b.column)) + 1; for (const b of group) b.of = of; out.push(...group); group = []; };
  for (const hit of all) {
    const from = hit.start.minute, to = hit.end.day > day ? 1440 : Math.max(hit.end.minute, from + 15);
    if (from >= until) close();
    let column = 0; while (group.some((b) => b.column === column && b.to > from)) column++;
    group.push({ hit, from, to, column, of: 1 }); until = Math.max(until, to);
  }
  close(); return out;
}

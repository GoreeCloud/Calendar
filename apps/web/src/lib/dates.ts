// Days are numbers, counted from 1970-01-01, and times are minutes of a day. Both are those of the wall clock. Only the
// engine knows about time zones: nothing here asks the browser what time it is.
export type Day = number;
export type Wall = { day: Day; minute: number };

const LENGTH = 86_400_000;
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
const two = (n: number) => String(n).padStart(2, '0');

export const dayOf = (year: number, month: number, day: number): Day => Date.UTC(year, month - 1, day) / LENGTH;
export function parts(day: Day) { const d = new Date(day * LENGTH); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }; }
export const weekday = (day: Day) => (((day + 4) % 7) + 7) % 7;
export const weekOf = (day: Day): Day => day - weekday(day);
export const dayName = (day: Day) => DAYS[weekday(day)]!;
export const monthName = (day: Day) => MONTHS[parts(day).month - 1]!;

// `20270114` and `20270114T090000`, as the engine writes them.
export function dayText(day: Day) { const p = parts(day); return `${String(p.year).padStart(4, '0')}${two(p.month)}${two(p.day)}`; }
export const wallText = (w: Wall) => `${dayText(w.day)}T${two(Math.floor(w.minute / 60))}${two(w.minute % 60)}00`;
export function readWall(text: string): Wall {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d)?$/.exec(text); if (!m) throw new Error(`not a time: ${text}`);
  return { day: dayOf(Number(m[1]), Number(m[2]), Number(m[3])), minute: Number(m[4] ?? 0) * 60 + Number(m[5] ?? 0) };
}
// As `<input type="date">` and `<input type="time">` have them.
export function dateInput(day: Day) { const t = dayText(day); return `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6)}`; }
export const readDate = (text: string): Day | undefined => (/^\d{4}-\d\d-\d\d$/.test(text) ? readWall(text.replaceAll('-', '')).day : undefined);
export const timeInput = (minute: number) => `${two(Math.floor(minute / 60))}:${two(minute % 60)}`;
export function readTime(text: string) { const m = /^(\d\d):(\d\d)/.exec(text); return m ? Number(m[1]) * 60 + Number(m[2]) : undefined; }

export function clock(minute: number) {
  const h = Math.floor(minute / 60) % 24, m = minute % 60;
  return `${h % 12 || 12}${m ? `:${two(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}
export const short = (minute: number) => clock(minute).replace(' AM', 'a').replace(' PM', 'p');
export const longDay = (day: Day) => `${dayName(day)}, ${monthName(day)} ${parts(day).day}`;
export const near = (day: Day, today: Day) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : day === today - 1 ? 'Yesterday' : dayName(day));

// The weeks that a month touches, each by its first day.
export function weeksOf(year: number, month: number): Day[] {
  const first = dayOf(year, month, 1), last = dayOf(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1) - 1, out: Day[] = [];
  for (let w = weekOf(first); w <= last; w += 7) out.push(w);
  return out;
}
export function otherMonth(day: Day, step: number): Day {
  const p = parts(day), m = p.year * 12 + p.month - 1 + step, year = Math.floor(m / 12), month = (m % 12) + 1;
  const last = dayOf(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1) - 1;
  return Math.min(dayOf(year, month, p.day), last);
}

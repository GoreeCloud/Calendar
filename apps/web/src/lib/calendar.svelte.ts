import { load, type Desk } from './engine/desk.mjs';
import engine from './engine/desk.wasm?url';
import { parts, readWall, wallText, weekOf, weeksOf, type Day, type Wall } from './dates.ts';
import { length, lastDay, long, type Gap, type Hit } from './events.ts';
import { household, people, zone } from './household.ts';

type Told = { owner: string; uid: string; title: string; place: string; start: string; end: string; wholeDay: boolean; busy: boolean; repeats: boolean; occurrence: string; cancelled: boolean };
export type Trouble = { owner: string; uid: string; why: string };
export type Draft = { owner: string; title: string; place: string; day: Day; from: number; to: number };
export type Find = { text: string; ahead: boolean; month: boolean; place: boolean; who: string; most: number };
export const empty = (): Find => ({ text: '', ahead: true, month: false, place: false, who: '', most: 8 });
export type View = 'month' | 'week' | 'day' | 'list';

const WAKE = 8 * 60, SLEEP = 21 * 60, LEAST = 60;

// Everything that the page shows. What happens when is always asked of the engine, and never worked out here.
export class Calendar {
  #desk: Desk | undefined;
  #turn = $state(0);
  ready = $state(false);
  broken = $state('');
  now = $state<Wall>({ day: 0, minute: 0 });
  view = $state<View>('month');
  day = $state<Day>(0);
  who = $state('Everyone');
  // It stays while an event that was found is open.
  find = $state<Find>(empty());
  hidden = $state<string[]>([]);
  undo = $state<{ text: string; back: () => void } | undefined>();

  async open() {
    try {
      const { Desk } = await load(engine);
      this.#desk = Desk.new(zone); this.tick(); this.day = this.now.day; this.#fill(); this.ready = true;
    } catch (e) { this.broken = e instanceof Error ? e.message : String(e); }
  }
  // The moment comes from the device, and what the clock on the wall shows then from the engine.
  tick() {
    if (!this.#desk) return;
    const now = readWall(this.#desk.clock(new Date().toISOString().replace(/[-:]|\.\d+/g, '')));
    if (now.day !== this.now.day || now.minute !== this.now.minute) this.now = now;
  }
  #fill() { for (const [owner, file] of household(this.now.day)) this.#desk!.put(owner, file); this.#turn++; }
  reset() { this.#fill(); this.undo = undefined; this.who = 'Everyone'; this.hidden = []; this.day = this.now.day; }

  #look(from: Day, to: Day): { hits: Hit[]; problems: Trouble[] } {
    void this.#turn; if (!this.#desk || !this.ready) return { hits: [], problems: [] };
    const told = JSON.parse(this.#desk.look(wallText({ day: from, minute: 0 }), wallText({ day: to, minute: 0 }))) as { events: Told[]; problems: Trouble[] };
    return { problems: told.problems, hits: told.events.map(({ start, end, ...t }) => ({ ...t, key: `${t.owner}/${t.uid}/${start}`, start: readWall(start), end: readWall(end) })) };
  }
  // The days that can be seen, with enough around them for the day and the list.
  weeks = $derived.by(() => { const p = parts(this.day); return weeksOf(p.year, p.month); });
  #seen = $derived.by(() => {
    const first = Math.min(this.weeks[0]!, weekOf(this.day), this.now.day), last = Math.max(this.weeks.at(-1)! + 7, this.day + 8);
    return this.#look(first, last);
  });
  problems = $derived(this.#seen.problems);
  shown = (h: Hit) => (this.who === 'Everyone' || h.owner === this.who || h.owner === 'Everyone') && !this.hidden.includes(h.owner);
  hits = $derived(this.#seen.hits.filter(this.shown));
  coming = $derived(this.#look(this.now.day, this.now.day + 60).hits.filter(this.shown).filter((h) => lastDay(h) > this.now.day || long(h) || h.end.minute > this.now.minute));
  all(from: Day, to: Day) { return this.#look(from, to).hits; }

  // The longest time of a day when nobody has plans, if it is at least an hour. Undefined also when the engine can't be sure.
  free(day: Day): Gap | undefined {
    void this.#turn; if (!this.#desk || !this.ready || day < this.now.day) return;
    const from = day === this.now.day ? Math.max(WAKE, this.now.minute) : WAKE; if (from >= SLEEP) return;
    return this.#gaps({ day, minute: from }, { day, minute: SLEEP }, LEAST)?.sort((a, b) => length(b) - length(a))[0];
  }
  #gaps(from: Wall, to: Wall, minutes: number): Gap[] | undefined {
    try { return (JSON.parse(this.#desk!.together(wallText(from), wallText(to), minutes)) as { start: string; end: string }[]).map((g) => ({ start: readWall(g.start), end: readWall(g.end) })); } catch { return; }
  }
  // Who has plans at a time that somebody is choosing.
  clash(d: Draft): Hit[] {
    if (!this.#desk || d.to <= d.from) return [];
    const start = { day: d.day, minute: d.from }, end = { day: d.day, minute: d.to }, at = (w: Wall) => w.day * 1440 + w.minute;
    return this.all(d.day, d.day + 1).filter((h) => h.busy && at(h.start) < at(end) && at(start) < at(h.end) && (d.owner === 'Everyone' || h.owner === d.owner || h.owner === 'Everyone'));
  }

  #change(owner: string, said: string, what: (desk: Desk) => void) {
    const desk = this.#desk!, before = desk.file(owner); what(desk); this.#turn++;
    const undo = { text: said, back: () => { desk.put(owner, before); this.#turn++; if (this.undo === undo) this.undo = undefined; } };
    this.undo = undo; setTimeout(() => { if (this.undo === undo) this.undo = undefined; }, 10_000);
  }
  add(d: Draft) {
    const now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    this.#change(d.owner, `Saved “${d.title.trim()}”`, (desk) => desk.add(d.owner, crypto.randomUUID(), d.title, d.place, '', wallText({ day: d.day, minute: d.from }), wallText({ day: d.day, minute: d.to }), '', now));
    this.day = d.day;
  }
  remove(h: Hit) { this.#change(h.owner, `Deleted “${h.title}”`, (desk) => desk.remove(h.owner, h.uid, h.occurrence, 'all', new Date().toISOString().replace(/[-:]|\.\d+/g, ''))); }
}
export const tone = (owner: string) => people.find((p) => p.id === owner)?.tone ?? 'gray';

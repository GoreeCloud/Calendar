// SPDX-License-Identifier: AGPL-3.0-or-later
// Several devices change one calendar, with a connection that breaks and programs that stop at any moment.
//
//   node tests/sync_sim.mjs FOLDER [SEED] [ROUNDS]     FOLDER has `sync.mjs` from `codi build engine/sync.codi --library --target web`
//
// Each round has a server, two or three devices, and some hundred steps by chance. At the end everybody must have the same
// calendar, and no change may be lost: the value that somebody gave a field is still there, or somebody changed it later after
// seeing it, or a person decided about that event.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const folder = resolve(process.argv[2]), seed = Number(process.argv[3] ?? 20270102) >>> 0, rounds = Number(process.argv[4] ?? 300);
const { load } = await import(pathToFileURL(join(folder, 'sync.mjs'))), { Sync } = await load(await readFile(join(folder, 'sync.wasm')));

let state = seed; // mulberry32
const chance = () => { state = (state + 0x6d2b79f5) >>> 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const upto = (n) => Math.floor(chance() * n), pick = (l) => l[upto(l.length)];

const HEAD = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:test\r\n', FOOT = 'END:VCALENDAR\r\n', FIELDS = ['SUMMARY', 'LOCATION', 'DESCRIPTION', 'TIME'];
function read(file) {
  const events = new Map();
  for (const m of file.replace(/\r\n[ \t]/g, '').matchAll(/BEGIN:VEVENT\r\n([^]*?)END:VEVENT\r\n/g)) {
    const line = (n) => new RegExp(`^${n}:(.*)\\r$`, 'm').exec(m[1])?.[1] ?? '', uid = line('UID'); assert.ok(!events.has(uid), `${uid} is there twice`);
    events.set(uid, { SUMMARY: line('SUMMARY'), LOCATION: line('LOCATION'), DESCRIPTION: line('DESCRIPTION'), TIME: `${line('DTSTART')}/${line('DTEND')}` });
  }
  return events;
}
const write = (events) => HEAD + [...events].map(([uid, e]) => { const [a, b] = e.TIME.split('/'); return `BEGIN:VEVENT\r\nUID:${uid}\r\nSUMMARY:${e.SUMMARY}\r\n${e.LOCATION ? `LOCATION:${e.LOCATION}\r\n` : ''}${e.DESCRIPTION ? `DESCRIPTION:${e.DESCRIPTION}\r\n` : ''}DTSTART:${a}\r\nDTEND:${b}\r\nEND:VEVENT\r\n`; }).join('') + FOOT;
// Another program may write the same event in another order, with its own technical lines.
const rewritten = (text) => text.replace(/(BEGIN:VEVENT\r\n)([^]*?)(END:VEVENT)/g, (_, a, b, c) => `${a}DTSTAMP:20270102T00000${upto(10)}Z\r\n${b.split('\r\n').filter((l) => l && !l.startsWith('DTSTAMP')).sort(() => chance() - 0.5).join('\r\n')}\r\n${c}`);

const totals = { edits: 0, sent: 0, lost: 0, stops: 0, joined: 0, clashes: 0, undone: 0 };
function round(number) {
  let clock = 0, names = 0;
  const server = { files: new Map(), log: [], answersEtag: chance() < 0.7, rewrites: chance() < 0.5 }, edits = [], decided = new Set();
  const value = () => `v${++clock}`, time = () => { clock++; const t = (h) => `202701${String(1 + clock % 28).padStart(2, '0')}T${String(h).padStart(2, '0')}${String(upto(60)).padStart(2, '0')}${String(clock % 60).padStart(2, '0')}Z`; return `${t(8 + upto(4))}/${t(13 + upto(4))}`; };
  const start = () => ({ sync: Sync.new(), rows: new Map(), seen: 0 }), devices = Array.from({ length: 2 + upto(2) }, start);

  const save = (d) => { for (const href of JSON.parse(d.sync.touched())) { const row = d.sync.row(href); if (row) d.rows.set(href, row); else d.rows.delete(href); } };
  const stop = (d) => { totals.stops++; d.sync = Sync.new(); for (const row of d.rows.values()) d.sync.load(row); };
  function edit(d) {
    const before = d.sync.file(), events = read(before), uids = [...events.keys()], what = upto(10); totals.edits++;
    if (d.undo && chance() < 0.5) { const { uid, e } = d.undo; d.undo = undefined; if (!events.has(uid)) { events.set(uid, e); totals.undone++; edits.push({ uid, back: true, by: d, seen: { ...e } }); d.sync.take(before, write(events)); save(d); return; } }
    if (!uids.length || what < 2) {
      const uid = `e${number}-${++names}`, e = { SUMMARY: value(), LOCATION: '', DESCRIPTION: '', TIME: time() }; events.set(uid, e); edits.push({ uid, made: true, seen: { ...e } });
    } else if (what < 3) { const uid = pick(uids); edits.push({ uid, gone: true, by: d, seen: { ...events.get(uid) } }); d.undo = { uid, e: events.get(uid) }; events.delete(uid); }
    else { const uid = pick(uids), field = pick(FIELDS), e = events.get(uid), from = e[field]; e[field] = field === 'TIME' ? time() : chance() < 0.1 ? '' : value(); if (e[field] === from) return; if (field === 'SUMMARY' && !e[field]) e[field] = value(); edits.push({ uid, field, from, to: e[field] }); }
    d.sync.take(before, write(events)); save(d);
  }
  // The server does what CalDAV says: a change needs the version that it was made from.
  function serve(ask) {
    const there = server.files.get(ask.href);
    if (ask.ask === 'get') return there ? { said: 'found', ...there } : { said: 'missing' };
    if (ask.etag ? there?.etag !== ask.etag : ask.ask === 'put' ? there : true) return { said: 'changed' };
    totals.sent++; server.log.push(ask.href); if (ask.ask === 'delete') { server.files.delete(ask.href); return { said: 'done', etag: '' }; }
    const etag = `"${server.log.length}"`; server.files.set(ask.href, { etag, text: server.rewrites ? rewritten(ask.body) : ask.body }); return { said: 'done', etag: server.answersEtag && !server.rewrites ? etag : '' };
  }
  function exchange(d, safe = false) {
    const next = d.sync.next(); if (!next) return false; const ask = JSON.parse(next), luck = safe ? 1 : chance();
    if (ask.ask !== 'get') { d.sync.going(ask.href); save(d); }
    if (luck < 0.08) { totals.lost++; if (chance() < 0.5) stop(d); else if (ask.ask !== 'get') { d.sync.answered(ask.href, 'unsure', '', ''); save(d); } return true; }
    const answer = serve(ask);
    if (luck < 0.2) { totals.lost++; if (chance() < 0.5) stop(d); else if (ask.ask !== 'get') { if (chance() < 0.3) edit(d); d.sync.answered(ask.href, 'unsure', '', ''); save(d); } return true; }
    if (!safe && chance() < 0.1) edit(d); // Somebody writes on while the answer is under way.
    if (answer.said === 'found') { const had = JSON.parse(d.sync.state()).clashes; d.sync.found(ask.href, answer.etag, answer.text); const row = JSON.parse(d.sync.row(ask.href)); if (row.mine && row.known && row.mine !== row.known && JSON.parse(d.sync.state()).clashes === had) totals.joined++; }
    else if (answer.said === 'missing') d.sync.missing(ask.href); else d.sync.answered(ask.href, answer.said, answer.etag ?? '', '');
    save(d); return true;
  }
  function look(d) {
    const seen = [...server.files].map(([href, f]) => ({ href, etag: f.etag }));
    if (chance() < 0.5) d.sync.heard(JSON.stringify({ seen, whole: true }), true);
    else { const changed = new Set(server.log.slice(d.seen)); d.sync.heard(JSON.stringify({ seen: seen.filter((s) => changed.has(s.href)), gone: [...changed].filter((h) => !server.files.has(h)) }), true); }
    d.seen = server.log.length; save(d); if (chance() < 0.05) { d.seen = 0; stop(d); }
  }
  function decide(d) {
    for (const c of JSON.parse(d.sync.clashes())) { totals.clashes++; decided.add(c.uid); const way = pick(c.mine && c.theirs ? ['mine', 'theirs', 'both'] : ['mine', 'theirs']), fresh = `e${number}-${++names}`; if (way === 'both') decided.add(fresh); d.sync.settle(c.href, way, fresh); save(d); }
  }

  for (let step = 0; step < 60 + upto(200); step++) { const d = pick(devices), what = chance(); if (what < 0.3) edit(d); else if (what < 0.45) look(d); else if (what < 0.48) stop(d); else if (what < 0.5) decide(d); else exchange(d); }
  // Now the connection is good, and everybody comes to rest.
  for (let quiet = 0, turns = 0; quiet < devices.length; turns++) {
    assert.ok(turns < 400, `round ${number} does not come to rest`); const d = devices[turns % devices.length], before = server.log.length; look(d); decide(d); while (exchange(d, true)) decide(d); quiet = server.log.length === before ? quiet + 1 : 0;
  }

  const last = new Map(); for (const { text } of server.files.values()) for (const [uid, e] of read(text)) { assert.ok(!last.has(uid), `${uid} is on the server twice`); last.set(uid, e); }
  const plain = (events) => JSON.stringify([...events].sort(([a], [b]) => (a < b ? -1 : 1)));
  for (const d of devices) { assert.equal(plain(read(d.sync.file())), plain(last), `round ${number}: a device differs`); assert.equal(d.sync.next(), ''); stop(d); assert.equal(plain(read(d.sync.file())), plain(last), `round ${number}: what was saved differs`); }
  for (const uid of new Set(edits.map((e) => e.uid))) {
    if (decided.has(uid)) continue; const own = edits.filter((e) => e.uid === uid), made = own.find((e) => e.made), gone = own.filter((e) => e.gone), end = last.get(uid);
    // Deleting was undone last, and nobody else deleted it, so it is there.
    if (own.at(-1).back && gone.every((g) => g.by === own.at(-1).by)) assert.ok(end, `round ${number}: ${uid} was brought back, and is gone`);
    if (!end) assert.ok(gone.length, `round ${number}: ${uid} is gone, and nobody deleted it`);
    for (const field of FIELDS) {
      // Every value that somebody saw when they wrote the last one, back to the first. Who deleted an event saw it too. It can be back
      // after that: if a device never heard that its new event arrived, it sends it again when it is not there.
      const known = new Set(), open = [...(end ? [end[field]] : []), ...gone.map((g) => g.seen[field])];
      while (open.length) { const v = open.pop(); if (known.has(v)) continue; known.add(v); for (const e of own) if (e.field === field && e.to === v) open.push(e.from); }
      assert.ok(known.has(made.seen[field]), `round ${number}: the first ${field} of ${uid} is lost`);
      for (const e of own) if (e.field === field) assert.ok(known.has(e.to), `round ${number}: ${field} ${e.to} of ${uid} is lost, and nobody was asked`);
    }
  }
}
for (let n = 0; n < rounds; n++) round(n);
assert.ok(totals.joined && totals.clashes && totals.stops && totals.lost);
console.log(`${rounds} rounds with seed ${seed}: ${totals.edits} edits, ${totals.sent} changes sent, ${totals.lost} broken connections, ${totals.stops} sudden stops, ${totals.joined} joined, ${totals.undone} brought back, ${totals.clashes} decided by a person. Nothing was lost or sent twice.`);

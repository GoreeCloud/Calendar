// SPDX-License-Identifier: AGPL-3.0-or-later
// The store of changes with a real CalDAV server. Two devices change one calendar over HTTP, and some answers are thrown away.
//
//   node tests/sync_dav.mjs FOLDER RADICALE     RADICALE is a Python with the package radicale; it runs on this computer only
//
// It reads the answers of the server with a few expressions, which is enough for this one server and not for an app.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const folder = resolve(process.argv[2]), { load } = await import(pathToFileURL(join(folder, 'sync.mjs'))), { Sync } = await load(await readFile(join(folder, 'sync.wasm')));
const port = await new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const files = await mkdtemp(join(tmpdir(), 'calendar-dav-')), server = spawn(process.argv[3], ['-m', 'radicale', '--config', '', '--server-hosts', `127.0.0.1:${port}`, '--auth-type', 'none', '--storage-filesystem-folder', files, '--logging-level', 'error'], { stdio: 'inherit' });
const base = `http://127.0.0.1:${port}/test/family/`, call = (method, href = '', headers = {}, body = undefined) => fetch(base + href, { method, headers, body });
try {
  for (let n = 0; ; n++) { try { await fetch(`http://127.0.0.1:${port}/.web/`); break; } catch (e) { if (n > 100) throw e; await new Promise((r) => setTimeout(r, 100)); } }
  await fetch(`http://127.0.0.1:${port}/test/`, { method: 'MKCOL' }); const made = await call('MKCALENDAR'); assert.equal(made.status, 201, await made.text());
  const device = () => ({ sync: Sync.new(), rows: new Map(), token: '' }), save = (d) => { for (const h of JSON.parse(d.sync.touched())) { const r = d.sync.row(h); if (r) d.rows.set(h, r); else d.rows.delete(h); } };
  const again = (d) => { d.sync = Sync.new(); for (const r of d.rows.values()) d.sync.load(r); };
  async function look(d) {
    const answer = await call('REPORT', '', { 'content-type': 'application/xml', depth: '0' }, `<?xml version="1.0"?><sync-collection xmlns="DAV:"><sync-token>${d.token}</sync-token><sync-level>1</sync-level><prop><getetag/></prop></sync-collection>`), xml = await answer.text(); assert.equal(answer.status, 207, xml);
    const seen = [], gone = [], plain = (t) => t.replaceAll('&quot;', '"').replaceAll('&amp;', '&');
    for (const [, r] of xml.matchAll(/<(?:\w+:)?response>([^]*?)<\/(?:\w+:)?response>/g)) { const href = decodeURIComponent(/href>([^<]*)</.exec(r)[1]).split('/').pop(), etag = /getetag>([^<]+)</.exec(r)?.[1]; if (etag) seen.push({ href, etag: plain(etag) }); else gone.push(href); }
    d.sync.heard(JSON.stringify({ seen, gone, whole: d.token === '' }), false); d.token = /sync-token>([^<]*)</.exec(xml)[1]; save(d);
  }
  async function run(d, lose = () => false) {
    for (let next, n = 0; (next = d.sync.next()); n++) {
      assert.ok(n < 500, 'it does not come to rest'); const ask = JSON.parse(next), href = encodeURIComponent(ask.href);
      if (ask.ask === 'get') { const a = await call('GET', href), text = await a.text(); if (lose()) { again(d); continue; } if (a.status === 200) d.sync.found(ask.href, a.headers.get('etag'), text); else { assert.ok([404, 410].includes(a.status), String(a.status)); d.sync.missing(ask.href); } save(d); continue; }
      d.sync.going(ask.href); save(d); const condition = ask.etag ? { 'if-match': ask.etag } : { 'if-none-match': '*' };
      const a = await call(ask.ask.toUpperCase(), href, ask.ask === 'put' ? { ...condition, 'content-type': 'text/calendar; charset=utf-8' } : condition, ask.ask === 'put' ? ask.body : undefined); await a.text(); if (lose()) { again(d); continue; }
      d.sync.answered(ask.href, a.ok ? 'done' : [404, 409, 412].includes(a.status) ? 'changed' : a.status < 500 ? 'refused' : 'unsure', a.headers.get('etag') ?? '', `the server said ${a.status}`); save(d);
    }
  }
  const event = (uid, title, place = '') => `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTAMP:20270102T000000Z\r\nSUMMARY:${title}\r\n${place && `LOCATION:${place}\r\n`}DTSTART:20270114T160000Z\r\nDTEND:20270114T170000Z\r\nEND:VEVENT\r\n`, file = (...e) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:test\r\n${e.join('')}END:VCALENDAR\r\n`;
  const titles = (d) => [...d.sync.file().matchAll(/^SUMMARY:(.*?)\r?$/gm)].map((m) => m[1]).sort(), change = (d, from, to) => { const before = d.sync.file(), after = before.replace(from, to); assert.notEqual(before, after); d.sync.take(before, after); save(d); };

  const a = device(), b = device(); await look(a); a.sync.take('', file(event('swim', 'Swim'), event('odd / name?', 'Yoga'), event('taco', 'Taco night'))); save(a); await run(a); await look(b); await run(b); assert.deepEqual(titles(b), ['Swim', 'Taco night', 'Yoga']);
  change(a, 'SUMMARY:Swim', 'SUMMARY:Dive'); change(b, 'SUMMARY:Swim', 'LOCATION:Pool\r\nSUMMARY:Swim'); await run(a); await run(b); await look(a); await run(a); assert.match(a.sync.file(), /Dive/); assert.match(a.sync.file(), /Pool/); assert.equal(a.sync.clashes(), '[]');
  change(a, 'SUMMARY:Yoga', 'SUMMARY:Yoga at home'); change(b, 'SUMMARY:Yoga', 'SUMMARY:Yoga outside'); await run(a); await run(b); const [clash] = JSON.parse(b.sync.clashes()); assert.deepEqual(clash.about, ['the title']); b.sync.settle(clash.href, 'both', 'yoga-2'); save(b); await run(b); await look(a); await run(a); assert.deepEqual(titles(a), ['Dive', 'Taco night', 'Yoga at home', 'Yoga outside']);
  { const before = a.sync.file(); a.sync.take(before, before.replace(/BEGIN:VEVENT\r\n(?:(?!END:VEVENT)[^])*UID:taco\r\n[^]*?END:VEVENT\r\n/, '')); save(a); await run(a); await look(b); await run(b); assert.deepEqual(titles(b), ['Dive', 'Yoga at home', 'Yoga outside']); }
  // Many changes, with every third answer lost and a new start after each.
  let count = 0; const lose = () => ++count % 3 === 0; for (let n = 0; n < 20; n++) { const d = n % 2 ? a : b; await look(d); await run(d, lose); const before = d.sync.file(); d.sync.take(before, before.replace('END:VCALENDAR', `${event(`many-${n}`, `Many ${n}`)}END:VCALENDAR`).replace(/SUMMARY:Dive[^\r]*/, `SUMMARY:Dive ${n}`)); save(d); await run(d, lose); }
  for (const d of [a, b, a]) { await look(d); await run(d); assert.equal(d.sync.clashes(), '[]'); } assert.deepEqual(titles(a), titles(b)); assert.equal(titles(a).length, 23); assert.ok(titles(a).includes('Dive 19')); const c = device(); await look(c); await run(c); assert.deepEqual(titles(c), titles(a));
  console.log(`three devices agree over CalDAV, with ${titles(a).length} events and ${Math.floor(count / 3)} lost answers`);
} finally { server.kill(); await rm(files, { recursive: true, force: true }); }

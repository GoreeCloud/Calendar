// SPDX-License-Identifier: AGPL-3.0-or-later
// The engine in a real browser, on a page that may load nothing from elsewhere and run no scripts of others.
//
// node tests/desk_page.mjs FOLDER: FOLDER has desk.mjs and desk.wasm. CHROME names the browser.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const folder = resolve(process.argv[2]), here = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const policy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; base-uri 'none'; form-action 'none'";
const plan = (uid, title, from, to) => `BEGIN:VEVENT\nUID:${uid}\nSUMMARY:${title}\nDTSTART;TZID=America/Chicago:${from}\nDTEND;TZID=America/Chicago:${to}\nEND:VEVENT\n`;
const file = (...plans) => `BEGIN:VCALENDAR\nVERSION:2.0\n${plans.join('')}END:VCALENDAR\n`;
const calendars = { Robin: file(plan('r', 'Team call', '20270114T090000', '20270114T100000')), Mia: file(plan('m', 'Art show 🎨', '20270114T140000', '20270114T160000')), Everyone: file(plan('e', 'Taco night', '20270114T183000', '20270114T193000')) };
const script = `import { load } from './desk.mjs';
let said;
try {
  const { Desk } = await load(), { zone, calendars } = await (await fetch('/data.json')).json(), desk = Desk.new(zone);
  for (const [who, text] of Object.entries(calendars)) desk.put(who, text);
  const events = JSON.parse(desk.look('20270114T000000', '20270115T000000')).events.map((e) => [e.owner, e.title, e.start]);
  said = JSON.stringify({ events, free: JSON.parse(desk.together('20270114T120000', '20270114T200000', 120)) });
} catch (e) { said = 'failed: ' + e; }
await fetch('/said', { method: 'POST', body: said });`;
const files = {
  '/': ['text/html; charset=utf-8', '<!doctype html><html lang="en"><title>Test</title><script type="module" src="/page.mjs"></script></html>'],
  '/page.mjs': ['text/javascript', script], '/data.json': ['application/json', JSON.stringify({ zone: here('./desk_zone.ics'), calendars })],
  '/desk.mjs': ['text/javascript', readFileSync(join(folder, 'desk.mjs'))], '/desk.wasm': ['application/wasm', readFileSync(join(folder, 'desk.wasm'))],
};
let hear; const heard = new Promise((go) => { hear = go; });
const server = createServer((q, a) => {
  if (q.method === 'POST' && q.url === '/said') { const parts = []; q.on('data', (d) => parts.push(d)).on('end', () => { a.writeHead(204).end(); hear(Buffer.concat(parts).toString()); }); return; }
  const f = files[q.url]; if (!f) { a.writeHead(404).end(); return; }
  a.writeHead(200, { 'content-type': f[0], 'content-security-policy': policy, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' }).end(f[1]);
});
await new Promise((go) => server.listen(0, '127.0.0.1', go));
const profile = mkdtempSync(join(tmpdir(), 'desk-page-'));
// The page tells its answer when it is done. Nobody has to guess how long that takes.
let noise = '';
const chrome = spawn(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--disable-gpu', '--no-first-run', ...(process.getuid() === 0 ? ['--no-sandbox'] : []), `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: ['ignore', 'ignore', 'pipe'] });
chrome.stderr.on('data', (d) => { noise += d; });
const ended = new Promise((go) => { chrome.on('error', (e) => go(`no browser: ${e.message}`)); chrome.on('exit', (code) => go(`the browser ended with ${code}`)); });
let timer; const late = new Promise((go) => { timer = setTimeout(() => go('no answer within a minute'), 60000); });
const said = await Promise.race([heard, ended, late]); clearTimeout(timer); chrome.kill(); await ended;
server.closeAllConnections(); server.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
const expected = JSON.stringify({
  events: [['Robin', 'Team call', '20270114T090000'], ['Mia', 'Art show 🎨', '20270114T140000'], ['Everyone', 'Taco night', '20270114T183000']],
  free: [{ start: '20270114T120000', end: '20270114T140000' }, { start: '20270114T160000', end: '20270114T183000' }],
});
if (said !== expected) { console.log(`FAIL  the page says:\n${said}\n${noise.slice(-2000)}`); process.exitCode = 1; } else console.log('ok    the engine works in a real browser, under a strict content security policy');

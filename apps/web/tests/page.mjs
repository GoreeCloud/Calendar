// Runs the built page in real browsers, on a phone and on a computer. The clock of the page stands at Thursday, January 14, 2027,
// 1:18 PM in Chicago, and the device is somewhere else, so a mistake with time zones shows.
//   node tests/page.mjs [chromium|firefox|webkit ...]        SHOTS=<folder> keeps pictures, CHROMIUM=<file> uses that browser.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import * as browsers from 'playwright-core';
import { serve } from './site.mjs';

const engines = process.argv.length > 2 ? process.argv.slice(2) : ['chromium'], site = await serve(), shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
let passed = 0; const failed = [];

for (const engine of engines) {
  const browser = await browsers[engine].launch(engine === 'chromium' && process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  for (const kind of ['phone', 'computer']) {
    const phone = kind === 'phone', size = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    async function open(more = {}, before = undefined, time = '2027-01-14T19:18:00Z') {
      const context = await browser.newContext({ viewport: size, timezoneId: 'Asia/Tokyo', locale: 'de-DE', reducedMotion: 'reduce', serviceWorkers: 'block', ...(phone ? { hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true }) } : {}), ...more });
      const page = await context.newPage(), bad = page.bad = [], asked = [];
      page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('blocked by Playwright')) bad.push(m.text()); }); page.on('pageerror', (e) => bad.push(e.message)); page.on('request', (r) => asked.push(r.url()));
      await page.clock.install({ time: new Date(time) }); await before?.(page); await page.goto(site.address); await page.locator('.grid, .alone').waitFor();
      return { page, context, bad, asked };
    }
    async function test(name, work) { try { await work(); passed++; } catch (e) { failed.push(name); console.log(`FAIL ${engine}, ${kind}: ${name}\n${e.stack ?? e}`); } }
    const view = (page, name) => page.locator(phone ? '.dock nav' : '.tabs').getByRole('button', { name }).click();
    const add = (page) => page.locator(phone ? '.dock .add' : 'aside .main').click();
    const gone = (page) => page.locator('dialog').waitFor({ state: 'detached' });
    const agenda = (page) => page.locator(phone ? '.under' : '.side');
    const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    // To take a picture, Playwright adds a style of its own in WebKit, which the page refuses. That is no fault of the page.
    const shot = async (page, name) => { if (!shots) return; const known = page.bad.length; await page.screenshot({ path: `${shots}/${engine}-${kind}-${name}.png` }); page.bad.length = known; };

    await test('the month shows today, the plans and the free time, and nothing comes from elsewhere', async () => {
      const { page, context, bad, asked } = await open();
      assert.match(await page.locator('h1').innerText(), /^January\s*2027$/); assert.equal((await page.locator('.cell.today').innerText()).trim().replace(/\D*\+\d+/, ''), '14');
      assert.equal(await page.locator('.cell').count(), 42);
      const today = agenda(page); await today.getByText('4 PM to 6:30 PM').waitFor(); assert.equal(await today.getByText('Art show').count(), 1);
      assert.equal(await page.getByText('Demo', { exact: true }).locator('visible=true').count(), 1);
      assert.ok(asked.every((u) => u.startsWith(site.address)), asked.join('\n')); assert.deepEqual(bad, []); await shot(page, 'month'); await context.close();
    });
    await test('no view is wider than the screen, also on a small one', async () => {
      const { page, context } = await open(phone ? { viewport: { width: 320, height: 568 } } : { viewport: { width: 1100, height: 640 } });
      for (const name of ['List', 'Day', 'Week', 'Month']) for (let turn = 0; turn < (name === 'List' ? 1 : name === 'Week' ? 53 : 12); turn++) {
        if (turn) await page.locator('.steps button').last().evaluate((e) => e.click()); else await view(page, name); assert.ok(await wide(page) <= 0, `${name} is ${await wide(page)} too wide: ${await page.locator('h1').innerText()}`);
        const cut = await page.locator('.head :is(h1, .demo, .icon):visible').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 || e.scrollWidth > e.clientWidth + 1).map((e) => e.outerHTML.slice(0, 80))); assert.deepEqual(cut, [], `${name}: ${await page.locator('h1').innerText()}`);
      }
      if (!phone) for (const width of [1099, 768, 600]) { await page.setViewportSize({ width, height: 800 }); assert.ok(await wide(page) <= 0, `${width}`); }
      await page.setViewportSize(phone ? { width: 320, height: 568 } : { width: 1100, height: 640 }); await add(page); await page.locator('dialog .field-row').first().click(); assert.ok(await page.locator('dialog .body').evaluate((e) => e.scrollWidth <= e.clientWidth)); await context.close();
    });
    await test('the week and the day stand at the morning and show who is where', async () => {
      const { page, context, bad } = await open();
      for (const name of ['Week', 'Day']) {
        await view(page, name); await page.locator('.block').getByText('Art show').waitFor();
        const at = await page.locator('.scroll').evaluate((s) => s.scrollTop / (s.querySelector('.field').clientHeight / 24)); assert.ok(at > 7 && at < 8, String(at));
        assert.equal(await page.locator('.now').count(), 1); assert.equal(await page.locator('.gap').count(), 1); await shot(page, name.toLowerCase());
      }
      const mia = await page.locator('.person').nth(2).boundingBox(), show = await page.locator('.block', { hasText: 'Art show' }).boundingBox(), taco = await page.locator('.block', { hasText: 'Taco night' }).boundingBox();
      assert.ok(show.x >= mia.x - 4 && show.x + show.width <= mia.x + mia.width + 4); assert.ok(taco.width > 2.8 * mia.width); assert.deepEqual(bad, []); await context.close();
    });
    await test('a new event is saved, found, seen as a clash, deleted and brought back', async () => {
      const { page, context, bad } = await open();
      await add(page); await page.getByText('Everyone is free then').waitFor(); await page.getByRole('button', { name: 'Save' }).click(); await page.getByText('Give it a name first.').waitFor();
      await page.getByRole('textbox', { name: 'Name' }).fill('Pizza, a movie; and “more”'); await page.getByPlaceholder('Add a place').fill('At home'); await shot(page, 'new');
      await page.getByRole('button', { name: 'Save' }).click(); await gone(page);
      const row = agenda(page).getByText('Pizza, a movie; and “more”'); await row.waitFor(); assert.equal(await agenda(page).getByText('5 PM to 6:30 PM').count(), 1);
      await add(page); await page.locator('dialog .field-row').first().click(); await page.getByLabel('Start', { exact: true }).fill('16:30'); await page.getByText('You all have Pizza').waitFor();
      await page.getByLabel('Start', { exact: true }).fill('20:00'); await page.getByLabel('End', { exact: true }).fill('19:00'); await page.getByText('The end has to be after the start.').waitFor(); await page.keyboard.press('Escape'); await gone(page);
      await row.click(); await page.getByText('At home').waitFor(); await shot(page, 'event'); await page.getByRole('button', { name: 'Delete event' }).click(); await gone(page); assert.equal(await row.count(), 0);
      await page.getByRole('button', { name: 'Undo' }).click(); await row.waitFor(); assert.deepEqual(bad, []); await context.close();
    });
    await test('an event is changed, goes to another person and lasts for days', async () => {
      const { page, context, bad } = await open(); const list = agenda(page), change = () => page.getByRole('button', { name: 'Change', exact: true }).click(), save = async () => { await page.getByRole('button', { name: 'Save' }).click(); await gone(page); };
      await list.getByText('Art show').click(); await change(); await page.getByText('Mia is free then').waitFor(); await page.getByRole('textbox', { name: 'Name' }).fill('Art and music'); await page.getByPlaceholder('Add a note').fill('Bring the blue painting.\nAnd a frame.');
      await page.locator('dialog').getByText('Sam', { exact: true }).click(); await page.locator('dialog .field-row').first().click(); await page.getByLabel('Start', { exact: true }).fill('17:00'); assert.equal(await page.getByLabel('End', { exact: true }).inputValue(), '19:00'); await page.getByText('You all have Taco night then').waitFor();
      await page.getByLabel('End', { exact: true }).fill('18:00'); await page.getByText('Sam is free then').waitFor(); await shot(page, 'change'); await save();
      assert.match((await list.locator('.row', { hasText: 'Art and music' }).innerText()).replace(/\s+/g, ' '), /5 PM 6 PM Art and music Sam/); await list.getByText('Art and music').click(); await page.getByText('And a frame.').waitFor(); await page.getByText('Maple Street School, main hall').waitFor();
      await change(); await page.locator('dialog .field-row').first().click(); await page.getByText('All day', { exact: true }).click(); await page.getByLabel('Last day').fill('2027-01-16'); await save(); await list.getByText('3 days').first().waitFor();
      await page.getByRole('button', { name: 'Undo' }).click(); await list.locator('.row', { hasText: /5 PM\s*6 PM\s*Art and music/ }).waitFor(); assert.match(await page.locator('h1').innerText(), /January/); assert.deepEqual(bad, []); await context.close();
    });
    await test('one, this and later, or all of a series', async () => {
      const { page, context, bad } = await open(); const change = () => page.getByRole('button', { name: 'Change', exact: true }).click(), names = () => page.evaluate(() => [...document.querySelectorAll('.ribbon')].map((r) => r.getAttribute('aria-label')).filter((l) => /Swim|Dive/.test(l)).map((l) => l.replace(/, Mia, \w+, /, ' ')));
      const start = await names(), day = async (n) => page.locator('.cell:not(.out)', { hasText: new RegExp(`^(Jan )?${n}(\\+\\d)?$`) }).click({ position: { x: 8, y: 8 } });
      const turn = async (way) => { await day(25); await agenda(page).getByText(/Swim|Dive/).first().click(); await change(); await page.getByRole('textbox', { name: 'Name' }).fill('Dive'); await page.getByRole('button', { name: 'Save' }).click(); await page.getByText('Change which ones?').waitFor(); assert.deepEqual(await page.evaluate(contrast), []); await shot(page, 'which'); await page.getByText(way).click(); await gone(page); };
      const dives = start.filter((n) => /Swim January 25|Swim January 29|Swim January 30|Swim February/.test(n)).length; assert.ok(dives >= 2);
      await turn('Only this one'); assert.equal((await names()).filter((n) => n.startsWith('Dive')).length, 1); assert.ok((await names()).includes('Dive January 25')); await page.getByRole('button', { name: 'Undo' }).click(); assert.deepEqual(await names(), start);
      await turn('This and all later ones'); assert.equal((await names()).filter((n) => n.startsWith('Dive')).length, dives); await page.getByRole('button', { name: 'Undo' }).click(); assert.deepEqual(await names(), start);
      await turn('All of them'); assert.ok((await names()).filter((n) => n.startsWith('Dive')).length > dives); assert.equal((await names()).filter((n) => n.startsWith('Swim')).length, 1); await page.getByRole('button', { name: 'Undo' }).click();
      await day(25); await agenda(page).getByText('Swim').first().click(); await page.getByRole('button', { name: 'Delete event' }).click(); await page.getByText('Delete which ones?').waitFor(); assert.ok((await page.locator('.ask').boundingBox()).height < 420); await page.keyboard.press('Escape'); await page.getByText('Delete which ones?').waitFor({ state: 'detached' }); assert.equal(await page.locator('dialog').count(), 1);
      await page.getByRole('button', { name: 'Delete event' }).click(); await page.getByText('This and all later ones').click(); await gone(page); assert.equal((await names()).length, start.length - dives); assert.deepEqual(bad, []); await context.close();
    });
    await test('a new event that repeats', async () => {
      const { page, context } = await open(); await add(page); await page.getByRole('textbox', { name: 'Name' }).fill('Walk'); await page.getByRole('combobox', { name: 'Repeats' }).selectOption('Every 2 weeks'); await page.getByRole('button', { name: 'Save' }).click(); await gone(page);
      const walks = await page.locator('.ribbon[aria-label^="Walk"]').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label'))); assert.ok(walks.includes('Walk, Everyone, Thursday, January 28') && !walks.some((w) => w.includes('January 21')), walks.join()); await agenda(page).getByText('Walk').click(); await page.getByText('Every 2 weeks').waitFor(); await context.close();
    });
    await test('text with markup stays text', async () => {
      const { page, context, bad } = await open(); const text = '<img src=x onerror=alert(1)>';
      await add(page); await page.getByRole('textbox', { name: 'Name' }).fill(text); await page.getByRole('button', { name: 'Save' }).click(); await gone(page);
      await agenda(page).getByText(text).waitFor(); assert.equal(await page.locator('img[src="x"]').count(), 0); assert.deepEqual(bad, []); await context.close();
    });
    await test('the plan button takes over the free time', async () => {
      const { page, context } = await open(); await agenda(page).getByRole('button', { name: 'Plan' }).first().click();
      await page.getByText('Today, 4 PM to 5:30 PM').waitFor(); await context.close();
    });
    await test('the search finds, narrows down and opens', async () => {
      const { page, context } = await open(); await page.getByRole('button', { name: 'Search', exact: true }).click(); const box = page.getByRole('searchbox'); assert.ok(await box.evaluate((e) => e === document.activeElement));
      await box.fill('MAPLE art'); await page.getByText('1 found').waitFor(); await box.fill('swim'); await page.getByText('found', { exact: false }).first().waitFor(); const many = Number.parseInt(await page.locator('.found-list .heading b').innerText()); assert.ok(many > 8);
      await page.getByRole('button', { name: 'This month' }).click(); assert.equal(Number.parseInt(await page.locator('.found-list .heading b').innerText()), 3); await shot(page, 'search');
      await page.locator('.found-list .row').nth(1).click(); await page.getByText('Every week', { exact: true }).waitFor(); await page.goBack(); await page.getByText('3 found').waitFor(); await context.close();
    });
    await test('the back button closes what is open, and the focus comes back', async () => {
      const { page, context } = await open(); const button = page.getByRole('button', { name: 'Search', exact: true }); await button.focus(); await page.keyboard.press('Enter'); await page.locator('dialog').waitFor(); await page.goBack(); await gone(page);
      assert.match(await page.locator('h1').innerText(), /January/); assert.ok(await button.evaluate((e) => e === document.activeElement)); await context.close();
    });
    await test('another month, and back to today', async () => {
      const { page, context } = await open(); const title = page.locator('h1');
      if (phone) {
        await page.locator('.grid').evaluate((e) => { const go = (type, x) => { const t = { identifier: 1, target: e, clientX: x, clientY: 300 }, event = new Event(type, { bubbles: true }); Object.assign(event, { touches: type === 'touchend' ? [] : [t], changedTouches: [t] }); e.dispatchEvent(event); }; go('touchstart', 300); go('touchend', 100); });
        await page.getByRole('heading', { level: 1, name: /February/ }).waitFor(); await view(page, 'Month');
      } else { await page.getByRole('button', { name: 'Later', exact: true }).click(); await page.getByRole('heading', { level: 1, name: /February/ }).waitFor(); await page.getByRole('button', { name: 'Today', exact: true }).click(); }
      assert.match(await title.innerText(), /January/); await page.locator('.cell.chosen').focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight');
      assert.match(await page.locator('.cell.chosen').getAttribute('aria-label'), /Friday, January 22/); await context.close();
    });
    await test('one person, and a calendar that is switched off', async () => {
      const { page, context } = await open(); const all = await page.locator('.ribbon').count();
      if (phone) await page.locator('.who').getByRole('button', { name: 'Sam' }).click(); else await page.getByRole('checkbox', { name: 'Mia' }).uncheck({ force: true });
      assert.ok(await page.locator('.ribbon').count() < all); assert.equal(await agenda(page).getByText('Everyone is free').count() > 0, true); await context.close();
    });
    await test('a calendar that cannot be read says so and hides the free time', async () => {
      const { page, context } = await open({}, (page) => page.route(/\.js$/, async (route) => { const text = await readFile(new URL(`../build${new URL(route.request().url()).pathname}`, import.meta.url), 'utf8'); await route.fulfill({ contentType: 'text/javascript', body: text.replaceAll('FREQ=WEEKLY', 'FREQ=NEVER') }); }));
      await page.getByText('calendar can’t be read').waitFor(); assert.equal(await page.getByText('Everyone is free').count(), 0); await shot(page, 'unread');
      await page.getByRole('button', { name: 'See why' }).click(); await page.getByText('Its reason:').waitFor(); await add(page); await page.getByText(/not known if this time is free|has .* then/).waitFor(); await context.close();
    });
    await test('an engine that does not come says so', async () => {
      const { page, context } = await open({}, (page) => page.route(/\.wasm$/, (route) => route.abort())); await page.getByText('Calendar can’t start').waitFor(); await context.close();
    });
    await test('the look is remembered, and the demo starts again', async () => {
      const { page, context } = await open(); const about = () => page.locator(phone ? '.me' : '.foot').click(), back = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
      assert.equal(await back(), 'rgb(252, 251, 255)'); await about(); await page.getByText('Dark', { exact: true }).click(); assert.equal(await back(), 'rgb(18, 13, 34)'); await shot(page, 'settings');
      await page.reload(); await page.locator('.grid').waitFor(); assert.equal(await back(), 'rgb(18, 13, 34)');
      if (await page.locator('dialog').count()) { await page.keyboard.press('Escape'); await gone(page); }
      await agenda(page).getByText('Taco night').click(); await page.getByRole('button', { name: /Delete/ }).click(); await gone(page); assert.equal(await agenda(page).getByText('Taco night').count(), 0);
      await about(); await page.getByText('Start the demo again').click(); await gone(page); await agenda(page).getByText('Taco night').waitFor(); await context.close();
    });
    await test('texts can be read in light and in dark', async () => {
      for (const colorScheme of ['light', 'dark']) {
        const { page, context } = await open({ colorScheme });
        for (const name of ['Month', 'Week', 'Day', 'List', 'New', 'Search']) {
          if (name === 'New') await add(page); else if (name === 'Search') { await page.keyboard.press('Escape'); await gone(page); await page.getByRole('button', { name: 'Search', exact: true }).click(); await page.getByRole('searchbox').fill('swim'); } else await view(page, name);
          const weak = await page.evaluate(contrast); assert.deepEqual(weak, [], `${name}, ${colorScheme}`);
        }
        await context.close();
      }
    });
    if (engine !== 'webkit') await test('it works without a connection after the first visit', async () => {
      const { page, context } = await open({ serviceWorkers: 'allow' }); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(async () => (await caches.keys()).length > 0);
      await context.setOffline(true); await page.reload(); await page.locator('.grid').waitFor(); await agenda(page).getByText('Taco night').waitFor(); await context.close();
    });
    await test('when the clocks change, the day still has its plans', async () => {
      const { page, context, bad } = await open({}, undefined, '2027-03-14T15:00:00Z'); assert.match(await page.locator('.cell.today').innerText(), /14/); await view(page, 'Week'); await page.locator('.block').first().waitFor();
      const at = await page.locator('.now').evaluate((e) => Number(e.style.getPropertyValue('--at'))); assert.equal(at, 10); assert.deepEqual(bad, []); await context.close();
    });
  }
  await browser.close();
}
await site.stop();
console.log(`${passed} passed, ${failed.length} failed`); if (failed.length || !passed) process.exit(1);

// Texts whose color is less than 4.5 to 1 (3 to 1 when large) against the first solid color behind them. Days of other months are faint on purpose.
function contrast() {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), read = (c) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const light = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const out = [], root = [...document.querySelectorAll('dialog')].at(-1) ?? document.body, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement, style = getComputedStyle(e); if (!n.textContent.trim() || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || !Number.parseFloat(style.fontSize) || e.closest('.hide, .out, .jump, :disabled, .avatar') || e.closest('.steps')?.clientWidth === 1) continue;
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE'].includes(e.tagName)) continue;
    const layers = []; let at = e; for (; at; at = at.parentElement) { const s = getComputedStyle(at); if (s.backgroundImage.includes('linear') && !s.backgroundImage.includes('repeating')) { layers.push([105, 62, 235, 1]); break; } const c = read(s.backgroundColor); if (c[3]) layers.push(c); if (c[3] === 1) break; }
    let under = [0, 0, 0]; for (const [r, g, b, a] of layers.reverse()) under = [r * a + under[0] * (1 - a), g * a + under[1] * (1 - a), b * a + under[2] * (1 - a)];
    const a = light(read(style.color)), b = light(under), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), size = Number.parseFloat(style.fontSize), need = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < need) out.push(`${n.textContent.trim().slice(0, 30)}: ${ratio.toFixed(2)}`);
  }
  return [...new Set(out)];
}

// The real app in a real browser, with a stand-in for the account server. Run: npm run test:app
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { after, before, describe, test } from 'node:test';
const load = () => { for (const from of [import.meta.url, '/opt/node-tools/']) { try { return createRequire(from)('playwright'); } catch {} } throw new Error('npm i --no-save playwright first'); };
const { chromium } = load();
const root = new URL('../', import.meta.url), types = { html: 'text/html', js: 'text/javascript', css: 'text/css', webmanifest: 'application/json' };
let server, browser, base;
before(async () => {
  server = createServer(async (q, r) => {
    let p = new URL(q.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(new URL('.' + p, root)); r.writeHead(200, { 'Content-Type': types[p.split('.').pop()] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  }).listen(0);
  base = `http://localhost:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => { await browser.close(); server.close(); });

const NOW = new Date(2026, 11, 9, 10, 7); // a Wednesday
async function open({ phone = false, cloud = false, setup, path = '/app/' } = {}) {
  const ctx = await browser.newContext({ viewport: phone ? { width: 360, height: 780 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.clock.setFixedTime(NOW);
  await page.route(/^https:/, r => r.abort());
  if (cloud) await page.route('**/js/cloud.js', async r => r.fulfill({ contentType: 'text/javascript', body: await readFile(new URL('fake-cloud.js', import.meta.url), 'utf8') }));
  if (setup) await page.addInitScript(setup);
  await page.goto(base + path);
  await page.waitForTimeout(400);
  return page;
}
const done = async p => { assert.deepEqual(p.errors, []); await p.context().close(); };
const cell = d => `.mcell[data-date="2026-12-${d}"]`;
const has = async (p, d, text) => (await p.locator(cell(d)).innerText()).includes(text);

describe('app', { concurrency: 4 }, () => {
test('add, edit, search and delete an event', async () => {
  const p = await open();
  assert.equal(await p.innerText('#logo'), 'CALENDERPIX');
  await p.click('#newBtn'); await p.fill('[name=title]', 'Dentist'); await p.fill('[name=sdate]', '2026-12-17'); await p.locator('[name=sdate]').dispatchEvent('change'); await p.click('text=SAVE');
  await p.locator(cell(17)).getByText('Dentist').click(); await p.click('[data-act=edit]'); await p.fill('[name=title]', 'Dentist 2'); await p.click('text=SAVE');
  assert.ok(await has(p, 17, 'Dentist 2'));
  await p.fill('#search', 'dentist'); await p.press('#search', 'Enter'); await p.locator('.arow').getByText('Dentist 2').click();
  await p.click('[data-act=delete]'); await p.locator('.modal.small').getByText('DELETE', { exact: true }).click();
  await p.waitForTimeout(200);
  assert.match(await p.innerText('#main'), /nothing found/);
  await done(p);
});

test('repeating events: this one, this and later, all', async () => {
  const p = await open();
  // The sample "every weekday" quest starts today.
  const act = async (d, scope) => { await p.locator(cell(d)).getByText('Morning quest').click(); await p.click('[data-act=delete]'); await p.locator('.modal.small').getByText(scope, { exact: true }).click(); await p.waitForTimeout(150); };
  assert.ok(await has(p, 14, 'Morning'));
  await act(14, 'THIS EVENT'); assert.ok(!await has(p, 14, 'Morning') && await has(p, 15, 'Morning'));
  await act(17, 'THIS + LATER ONES'); assert.ok(await has(p, 16, 'Morning') && !await has(p, 17, 'Morning') && !await has(p, 18, 'Morning'));
  await act(10, 'ALL OF THEM'); assert.ok(!await has(p, 16, 'Morning'));
  await done(p);
});

const START = `window.START_USER = { id: 'u1', email: 'a@b.c' };
  window.DB = { bitcal_calendars: [{ id: 'c1', kind: 'events', name: 'WORK', color: '#16165d', hidden: false, ext: null }, { id: 'l1', kind: 'tasks', name: 'TODO', color: '#b388ff', hidden: false, ext: null }], bitcal_tasks: [], wait: 0, fail: null,
  bitcal_events: [{ id: 'g1', calendar_id: 'c1', title: 'Standup', starts_at: new Date(2026, 11, 7, 9).toISOString(), ends_at: new Date(2026, 11, 7, 10).toISOString(), all_day: false, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, rrule: 'FREQ=WEEKLY;BYDAY=MO', exdates: ['2026-12-21'], reminder: 15 }] };`;

test('dragging a whole Google-style series moves its weekday and its skipped days', async () => {
  const p = await open({ cloud: true, setup: START });
  await p.locator(cell(14)).getByText('Standup').dragTo(p.locator(cell(15)), { targetPosition: { x: 60, y: 90 } });
  await p.getByText('ALL OF THEM').click(); await p.waitForTimeout(300);
  for (const [d, on] of [['07', 0], [14, 0], ['08', 1], [15, 1], [21, 0], [22, 0], [29, 1]]) assert.equal(await has(p, d, 'Standup'), !!on, `Dec ${d}`);
  await done(p);
});

test('changing this and later ones splits the series', async () => {
  const p = await open({ cloud: true, setup: START });
  await p.locator(cell(14)).getByText('Standup').click(); await p.click('[data-act=edit]'); await p.fill('[name=title]', 'Sync-up'); await p.click('text=SAVE');
  await p.getByText('THIS + LATER ONES').click(); await p.waitForTimeout(300);
  assert.ok(await has(p, '07', 'Standup') && await has(p, 14, 'Sync-up') && !await has(p, 14, 'Standup') && !await has(p, 21, 'Sync-up') && await has(p, 28, 'Sync-up'));
  assert.equal(await p.evaluate(() => DB.bitcal_events.length), 2);
  await done(p);
});

test('refreshing never blanks the calendar, and a late answer never undoes an edit', async () => {
  const p = await open({ cloud: true, setup: START });
  await p.evaluate(() => { DB.wait = 400; });
  await p.click('#refreshBtn');
  for (let i = 0; i < 12; i++) { assert.ok(await has(p, 14, 'Standup'), 'blank while refreshing'); await p.waitForTimeout(100); }
  // An answer asked for before the edit arrives after it.
  await p.evaluate(() => { DB.wait = 600; });
  await p.click('#refreshBtn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { DB.wait = 0; });
  await p.locator(cell(14)).getByText('Standup').click(); await p.click('[data-act=edit]'); await p.fill('[name=title]', 'Renamed'); await p.click('text=SAVE'); await p.getByText('ALL OF THEM').click();
  await p.waitForTimeout(1200);
  assert.ok(await has(p, 14, 'Renamed'));
  await done(p);
});

test('moving into an account survives a dropped connection without copying twice', async () => {
  const p = await open({ cloud: true });
  for (const t of ['One', 'Two', 'Three']) { await p.click('#newBtn'); await p.fill('[name=title]', t); await p.click('text=SAVE'); await p.waitForTimeout(100); }
  await p.evaluate(() => { let k = 0; DB.fail = name => name === 'insert bitcal_events' && ++k === 2; });
  const signIn = async () => { await p.click('#connectBtn'); await p.fill('[name=email]', 'a@b.c'); await p.fill('[name=password]', 'secret1'); await p.click('[type=submit]'); await p.waitForTimeout(400); };
  await signIn();
  assert.equal(await p.innerText('#acctBtn'), 'A'); // it opened anyway
  await p.evaluate(() => { DB.fail = null; });
  await p.click('#acctBtn'); await p.click('[data-act=out]'); await p.locator('.modal.small').getByText('SIGN OUT', { exact: true }).click(); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('bitcal.offline')).length), 0, 'saved copy left behind');
  await signIn();
  assert.deepEqual(await p.evaluate(() => DB.bitcal_events.map(e => e.title).sort()), ['One', 'Three', 'Two']);
  await done(p);
});

test('typing is never lost to a stray tap', async () => {
  const p = await open();
  await p.click('#newBtn'); await p.fill('[name=title]', 'Half typed'); await p.mouse.click(5, 500);
  await p.getByText('KEEP EDITING').click();
  assert.equal(await p.inputValue('[name=title]'), 'Half typed');
  await p.keyboard.press('Escape'); await p.getByText('THROW AWAY', { exact: true }).click(); await p.waitForTimeout(100);
  assert.equal(await p.locator('.modal').count(), 0);
  await done(p);
});

test('phone: tap a day to read it, add to it, swipe months', async () => {
  const p = await open({ phone: true });
  await p.tap('.pmonth [data-mini="2026-12-12"]');
  assert.match(await p.innerText('.pmonth .events'), /DECEMBER 12[\s\S]*Birthday dinner/);
  await p.tap('#newBtn'); assert.equal(await p.inputValue('[name=sdate]'), '2026-12-12'); await p.tap('[data-act=cancel]');
  await p.evaluate(() => { const m = document.querySelector('#main'); const at = (t, x) => { const o = new Touch({ identifier: 1, target: m, clientX: x, clientY: 300 }); m.dispatchEvent(new TouchEvent(t, { touches: t === 'touchend' ? [] : [o], changedTouches: [o], bubbles: true })); }; at('touchstart', 300); at('touchend', 100); });
  assert.equal(await p.innerText('#rangeTitle'), 'JANUARY 2027');
  await done(p);
});

// Nothing may stick out past the edge or be cut off, at any size, on any screen.
for (const [w, h] of [[320, 640], [360, 780], [412, 915], [768, 1024], [1024, 768], [1280, 720], [1920, 1080]]) test(`everything fits at ${w}x${h}`, async () => {
  const p = await open({ phone: w < 760, cloud: true, setup: START });
  await p.setViewportSize({ width: w, height: h });
  const check = async what => {
    const bad = await p.evaluate(() => {
      const out = document.documentElement.scrollWidth > innerWidth ? ['page wider than screen'] : [];
      const top = document.querySelector('#modalRoot').lastElementChild || document.body;
      for (const el of top.querySelectorAll('button, h2, h3, input, select, .modal, .panel, .widget, .events, .label, .acct')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !el.checkVisibility({ visibilityProperty: true }) || el.closest('.mcell, .week') || el.matches('[type=checkbox], [type=radio]')) continue;
        if (r.left < -1 || r.right > innerWidth + 1) out.push(`${el.id || el.className || el.tagName} off screen`);
        if (el.matches('.btn') && el.scrollWidth > el.clientWidth + 1) out.push(`${el.id || el.textContent} text cut`);
      }
      return out;
    });
    assert.deepEqual(bad, [], what);
  };
  for (const m of ['month', 'week', 'day', 'agenda']) { await p.click(`[data-mode=${m}]`); await check(m); }
  await p.click('#tasksBtn'); await check('tasks'); await p.click('#tasksClose');
  await p.click('#newBtn'); await check('editor'); await p.click('[data-act=cancel]');
  await p.click('#acctBtn'); await check('accounts'); await p.click('[data-act=settings]'); await check('settings'); await p.click('[data-act=cancel]');
  if (w < 760) { await p.click('#menuBtn'); await p.waitForTimeout(250); await check('side'); }
  await done(p);
});

test('landing page works with GitHub unreachable', async () => {
  const p = await open({ path: '/' });
  await p.click('#next'); assert.equal(await p.innerText('#monthYear'), 'JANUARY 2027');
  assert.match(await p.getAttribute('#apk', 'href'), /releases\/latest$/);
  await done(p);
});
});

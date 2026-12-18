// Layout check for every page, every role and every screen size, against the Firebase
// emulators (never the real project). For each page it fails on:
//   - sideways scrolling (the page is wider than the screen),
//   - overlapping elements (any two visible texts, buttons, inputs or images whose boxes cross,
//     neither inside the other),
//   - text spilling out of a button,
//   - a script error.
// It also saves a screenshot of each, for a person to look at.
// Run:  npm run test:layout            (screens: 360 390 768 1024 1440 1920, and the shop TV)
//       LAYOUT_WIDTHS=390,1440 npm run test:layout   (fewer sizes)
import puppeteer from 'puppeteer-core';
import { readFile, stat, mkdir } from 'node:fs/promises';
import path from 'node:path';

const OUT = path.resolve(process.argv[2] ?? '.check', 'layout');
await mkdir(OUT, { recursive: true });
const DIST = path.resolve('dist'), ORIGIN = process.env.HB_ORIGIN ?? 'http://127.0.0.1:4599';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.vtt': 'text/vtt', '.mp4': 'video/mp4', '.json': 'application/json' };
const WIDTHS = (process.env.LAYOUT_WIDTHS ?? '360,390,768,1024,1440,1920').split(',').map(Number);
const P = 'hampton-barbers';
const DOCS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const enc = (v) => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const put = (p, data) => fetch(`${DOCS}/${p}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: enc(data).mapValue.fields }) });
const account = async (email) => (await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'test-pass-1', returnSecureToken: true }) })).json()).localId;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const ok = (c, label, detail = '') => res.push(`${c ? 'PASS' : 'FAIL'}  ${label}${!c && detail ? ': ' + detail : ''}`);

// ---------- data: a busy Saturday at Hampton Barbers, with long names ----------
// Start from empty emulators, so the test can run again and again.
await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' });
const now = Date.now();
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
const uid = {};
for (const who of ['super', 'owner', 'co', 'desk', 'barber', 'money', 'sam', 'newcust']) uid[who] = await account(`${who}@layout.test`);
await put('site/owner', { uid: uid.super });
await put('shops/hampton-vale', { name: 'Hampton Barbers', area: 'Hampton Vale', place: '110 Four Chimneys Crescent, Hampton Vale, Peterborough PE7 8FH', phone: '01733 247848', hours: 'Mon to Sat 9am to 7pm, Sun 10am to 4pm', directionsUrl: '', status: 'live', queue: 1, loyalty: 6, offer: 10, tryOn: 1, tryCap: 0, website: '', updatedAt: now });
await put('agreements/ag1', { shop: 'hampton-vale', status: 'active', title: 'ChairQueue partner agreement', version: '1', body: 'Terms.', hash: 'x', partnerEmail: 'owner@layout.test', ownerName: 'Ali Khan', createdAt: now, createdBy: uid.super, signed: { uid: uid.owner, email: 'owner@layout.test', name: 'Ali Khan', at: now, hash: 'x' }, counter: { uid: uid.super, name: 'Saeed', at: now } });
const staff = { owner: ['Ali Khan', 'admin', '', { agreement: 'ag1' }], co: ['Bilal', 'coadmin', ''], desk: ['Front Desk', 'desk', ''], barber: ['Jay', 'barber', 'b1'], money: ['Accountant', 'staff', '', { perms: ['reports'] }] };
for (const [k, [name, role, b, extra]] of Object.entries(staff)) await put(`staff/${uid[k]}`, { email: `${k}@layout.test`, name, shop: 'hampton-vale', b, role, at: now, ...(extra ?? {}) });
const t = {};
const names = ['Maximilian Alexander', 'Sam', 'Oluwaseun', 'Jo', 'Christopher-James', 'Ahmed', 'Lee', 'Tom'];
names.forEach((n, i) => { t[`w${i}`] = { n: i + 1, s: i < 2 ? 'chair' : i < 6 ? 'here' : 'way', at: now - (40 - i * 4) * 60000, src: i % 3 ? 'desk' : 'web', eta: 20, ...(i < 2 ? { b: `b${i + 1}`, ct: now - (i + 1) * 9 * 60000 } : {}), ...(i >= 2 && i < 6 ? { arr: now - (30 - i * 3) * 60000 } : {}) }; });
t[uid.sam] = { n: 9, s: 'way', at: now - 5 * 60000, src: 'web', eta: 30 };
await put('boards/hampton-vale', { v: 2, day, online: true, seq: 9, avg: 20, mode: 'auto', note: 'Card payments welcome. Back from lunch at 2pm.', done: 14, updatedAt: now, call: null, obs: { m: 0, k: 0 },
  staff: { b1: { name: 'Jay', chair: 1, on: true, brk: false, done: 6 }, b2: { name: 'Maximilian-Alexandr', chair: 2, on: true, brk: false, done: 5 }, b3: { name: 'Kev', chair: 3, on: true, brk: true, done: 3 }, b4: { name: 'Dan', chair: 4, on: false, brk: false, done: 0 } }, t });
for (const [id, n] of Object.entries({ w0: names[0], w1: names[1], w2: names[2], w4: names[4] })) await put(`boards/hampton-vale/names/${id}`, { name: n, at: now });
await put(`customers/${uid.sam}`, { name: 'Sam', email: 'sam@layout.test', mobile: '07700900123', at: now, seen: now });
await put(`boards/hampton-vale/names/${uid.sam}`, { name: 'Sam', at: now });
await put(`boards/hampton-vale/loyalty/${uid.sam}`, { at: now - 9e8, stamps: 4, visits: 4, free: 0, last: now - 9e7 });
for (let i = 0; i < 12; i++) await put(`boards/hampton-vale/sales/s${i}`, { shop: 'hampton-vale', day, at: now - i * 18e5, ts: new Date(now - i * 18e5).toISOString().replace(/\.\d+Z/, 'Z'), b: `b${(i % 2) + 1}`, bn: i % 2 ? 'Maximilian-Alexandr' : 'Jay', chair: (i % 2) + 1, n: i + 1, src: 'desk', svc: i % 3 ? 'Gents Skin Fade' : 'Gents Cut', price: i % 3 ? 1800 : 1500, pay: i % 2 ? 'cash' : 'online', wait: 10, mins: 22, by: uid.desk });

// ---------- the pages each role opens ----------
const Q = '?emulator';
const ROLES = {
  guest: ['/', '/how-it-works/', '/help/', '/privacy/', '/signin/', '/queue/hampton-vale/', '/try/hampton-vale/', '/account/', '/admin/live/', '/barber/', '/super/', '/admin/reports/', '/agreement/'],
  sam: ['/', '/account/', '/queue/hampton-vale/', '/admin/live/', '/signin/'],
  newcust: ['/account/'],
  barber: ['/barber/', '/admin/live/', '/admin/reports/'],
  desk: ['/admin/live/', '/admin/live/#settings', '/admin/reports/', '/super/'],
  owner: ['/admin/live/', '/admin/live/#team', '/admin/live/#settings', '/admin/reports/', '/agreement/', '/barber/'],
  co: ['/admin/live/#team'],
  money: ['/admin/reports/', '/admin/live/'],
  super: ['/super/', '/admin/live/', '/admin/reports/', '/admin/', '/agreement/'],
};
const KIOSK = [['/board/hampton-vale/', [[1920, 1080], [1366, 768], [1280, 720], [3840, 2160], [1080, 1920]]], ['/poster/hampton-vale/', [[794, 1123], [390, 844]]]];

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium', headless: true, args: ['--no-sandbox', '--mute-audio', '--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,BlockInsecurePrivateNetworkRequests'], protocolTimeout: 90000 });
const serve = async (page, errs, tag) => {
  page.on('pageerror', (e) => errs.push(`${tag}: ${e.message}`));
  page.on('dialog', (d) => d.dismiss());
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const u = new URL(req.url());
    if (u.origin !== ORIGIN) return req.continue();
    let f = path.join(DIST, decodeURIComponent(u.pathname));
    if (u.pathname.endsWith('/')) f = path.join(f, 'index.html');
    try { await stat(f); req.respond({ status: 200, contentType: MIME[path.extname(f)] ?? 'application/octet-stream', body: await readFile(f) }); }
    catch { req.respond({ status: 404, contentType: 'text/html', body: '<h1>Not found</h1>' }); }
  });
};

// Everything a person sees as a separate thing: text blocks, controls and pictures.
const inspect = () => {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return null;
      if (e.tagName === 'DIALOG' && !e.open) return null;
      if (e.tagName === 'DETAILS' && !e.open && !el.closest('summary')) return null;
      if (e.classList?.contains('staff-toast') || e.classList?.contains('sr') || e.classList?.contains('skip')) return null;
      if (cs.position === 'fixed') return null; // the tab bar and messages float by design
    }
    if (el.closest('[aria-hidden="true"]') && el.tagName !== 'IMG') return null;
    return r;
  };
  const sel = 'a, button, input, select, textarea, h1, h2, h3, h4, p, label, img, summary, small, .u-chip, .u-num, li > b, td, th, dt, dd';
  const items = [...document.querySelectorAll(sel)].map((el) => ({ el, r: vis(el) })).filter((x) => x.r && !x.el.closest('.cq-hd__menu[hidden]'));
  const overlaps = [];
  const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}“${(el.textContent || el.getAttribute('aria-label') || el.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 28)}”`;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 3 && h > 3) overlaps.push(`${name(a.el)} × ${name(b.el)} (${Math.round(w)}×${Math.round(h)})`);
    }
  }
  const spill = [...document.querySelectorAll('button, a.u-btn, .u-btn, .cq-btn')].filter((el) => vis(el) && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'hidden').map(name);
  const sc = document.scrollingElement;
  return { wide: sc.scrollWidth - window.innerWidth, overlaps: overlaps.slice(0, 6), count: overlaps.length, spill: spill.slice(0, 4) };
};

let shots = 0;
const check = async (page, label, file) => {
  await sleep(250);
  const r = await page.evaluate(inspect);
  ok(r.wide <= 1, `${label}: no sideways scrolling`, `${r.wide}px too wide`);
  ok(r.count === 0, `${label}: nothing overlaps`, `${r.count}: ${r.overlaps.join(' | ')}`);
  ok(r.spill.length === 0, `${label}: button text fits`, r.spill.join(' | '));
  if (file) { await page.screenshot({ path: `${OUT}/${file}.png`, fullPage: false }); shots++; }
};

const errs = [];
const signInAs = async (ctx, who) => {
  const page = await ctx.newPage();
  await serve(page, errs, `signin-${who}`);
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(`${ORIGIN}/signin/${Q}`, { waitUntil: 'load' });
  await page.waitForSelector('#si-form input[name=email]', { timeout: 15000 });
  await page.$eval('#si-form input[name=email]', (el, v) => { el.value = v; }, `${who}@layout.test`);
  await page.$eval('#si-form input[name=password]', (el) => { el.value = 'test-pass-1'; });
  await page.$eval('#si-form', (f) => f.requestSubmit());
  await page.waitForNavigation({ timeout: 20000 }).catch(() => {});
  await sleep(1500);
  const landed = new URL(page.url()).pathname;
  await page.close();
  return landed;
};

const HOME = { sam: '/account/', newcust: '/account/', barber: '/barber/', desk: '/admin/live/', owner: '/admin/live/', co: '/admin/live/', money: '/admin/reports/', super: '/super/' };
try {
  for (const [who, pages] of Object.entries(ROLES)) {
    const ctx = await browser.createBrowserContext();
    if (who !== 'guest') {
      const landed = await signInAs(ctx, who);
      ok(landed === HOME[who], `${who}: signing in lands on their home (${HOME[who]})`, `landed on ${landed}`);
    }
    const page = await ctx.newPage();
    await serve(page, errs, who);
    for (const p of pages) {
      const [pathPart, hash = ''] = p.split('#');
      for (const w of WIDTHS) {
        await page.setViewport({ width: w, height: w < 700 ? 800 : w < 1100 ? 1000 : 900 });
        const go = () => page.goto(`${ORIGIN}${pathPart}${Q}${hash ? '#' + hash : ''}`, { waitUntil: 'load' });
        await go().catch(async () => { await sleep(800); await go(); });
        await sleep(who === 'guest' ? 1200 : 2600);
        const file = `${who}${pathPart.replace(/[/#]+/g, '-').replace(/-$/, '') || '-home'}${hash ? '-' + hash : ''}-${w}`;
        await check(page, `${who} ${p} @${w}`, file);
      }
    }
    await ctx.close();
  }
  // The shop TV and the door poster: their own screens, no site header.
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await serve(page, errs, 'kiosk');
  for (const [p, sizes] of KIOSK) for (const [w, h] of sizes) {
    await page.setViewport({ width: w, height: h });
    await page.goto(`${ORIGIN}${p}${Q}`, { waitUntil: 'load' });
    await sleep(3000);
    await check(page, `${p} @${w}×${h}`, `kiosk${p.replace(/\//g, '-').replace(/-$/, '')}-${w}x${h}`);
    if (p.startsWith('/board/')) {
      const fits = await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1);
      ok(fits, `${p} @${w}×${h}: the TV fits the screen without scrolling`);
    }
  }
} catch (e) { ok(false, 'CRASH', String(e?.stack ?? e).slice(0, 500)); }
ok(errs.length === 0, 'no script errors on any page', errs.slice(0, 8).join(' | '));
await browser.close();
const fails = res.filter((r) => !r.startsWith('PASS'));
console.log(fails.join('\n'));
console.log(`\n${res.length - fails.length} of ${res.length} passed · ${shots} screenshots in ${OUT}`);
process.exit(fails.length ? 1 : 0);

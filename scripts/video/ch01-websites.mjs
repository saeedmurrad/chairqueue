// Chapter 1: the websites. Also the welcome at the start of the film and the close at the end.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { launch, open, sleep, errs, ORIGIN, BASE } from '../harness.mjs';
import { PHONE, LAPTOP, V, rec, timeline, composePart, composeChapter, stillPart, joinFiles, closeDrawing, prepareVoices, point, scrollTo, brand } from './kit.mjs';
import { shops, openDesk } from './setup.mjs';

console.log('voice lines', prepareVoices(import.meta.url));
await shops();
const browser = await launch();
async function scene(id, page, vp, layout, slot, beats) {
  await page.bringToFront();
  const T = timeline();
  const r = await rec(page, id, vp);
  await sleep(400); T.start();
  for (const [line, cap, fn] of beats) await T.beat(line, cap, fn);
  await T.wait(0.6);
  const end = T.at();
  const s = await r.stop();
  return composePart({ id, layout, t0: T.t0, end, streams: [{ slot, ...s }], beats: T.beats });
}
const glide = (pg, px, ms = 2600) => pg.evaluate((y) => window.scrollBy({ top: y, behavior: 'smooth' }), px).then(() => sleep(ms));
const goto = async (pg, p) => { await pg.goto(`${ORIGIN}${BASE}${p}`, { waitUntil: 'load' }); await sleep(1800); };
try {
  await openDesk(browser, { walkIns: ['Tom', 'Ravi', 'Jake', 'Leo'], seat: 3 });
  const K = 'The websites';
  const parts = [];
  {
    const W = await open(await browser.createBrowserContext(), '/?emulator', LAPTOP, 'front');
    await sleep(2500);
    parts.push(await scene('ch01a', W, LAPTOP, 'laptop', 'laptop', [
      ['Customers find their barber on the ChairQueue website. Every partner shop is listed with its live wait, so they can pick the quickest shop right now.',
        { kicker: K, title: 'Every partner shop, *with its live wait*.' }, async () => { await sleep(1500); await scrollTo(W, '#partners', 'start'); await sleep(2500); }],
      ['It explains how it works, and what a free account gets them.',
        { kicker: K, title: 'How it works, *in plain words*.' }, async () => { await scrollTo(W, '#customers', 'start'); await sleep(2000); await glide(W, 600, 2000); }],
    ]));
    await goto(W, '/hampton-barbers/?emulator');
    parts.push(await scene('ch01b', W, LAPTOP, 'laptop', 'laptop', [
      ['Each shop also gets its own website, in its own design, with the live wait at the very top and a button to join the queue.',
        { kicker: K, title: 'Each shop, *its own website*.' }, () => sleep(4000)],
      ['Below it: prices, opening hours, special holiday hours, photos, reviews, and a map. The shop updates its own prices, hours and notices, and the website changes when they publish.',
        { kicker: K, title: 'Prices, hours, photos, *reviews and a map*.' }, async () => { await glide(W, 900); await glide(W, 900); await glide(W, 900); await glide(W, 1200); }],
    ]));
    await W.evaluate(() => window.scrollTo(0, 0));
    await goto(W, '/kings-barbers/?emulator');
    parts.push(await scene('ch01c', W, LAPTOP, 'laptop', 'laptop', [
      ['The same system can wear a completely different design, to match each shop’s own style. Here is Kings Barbers, and then Rivergate. Underneath, the queue works exactly the same.',
        { kicker: K, title: 'One system, *a different look for each shop*.' }, async () => { await sleep(2500); await glide(W, 800, 2200); await goto(W, '/rivergate-barbers/?emulator'); await sleep(1500); await glide(W, 800, 2200); }],
    ]));
  }
  {
    const M = await open(await browser.createBrowserContext(), '/hampton-barbers/?emulator', PHONE, 'site-phone');
    await sleep(2500);
    parts.push(await scene('ch01d', M, PHONE, 'phone', 'phone', [
      ['And they all work beautifully on a phone, where most customers will see them, as well as on a laptop or a big screen.',
        { kicker: K, title: 'Made for the phone *first*.', sub: 'And just as good on a laptop or a big screen.' }, async () => { await sleep(1500); await glide(M, 700, 2000); await glide(M, 700, 2000); }],
    ]));
  }
  console.log(await composeChapter('ch01', 1, 'The *websites*', 'Where customers find the shop, and see the wait.', parts));
} finally {
  await browser.close();
}

// ---------- the welcome: a still built from real frames of the film ----------
const grab = (file, t, out) => { const p = path.join(V, 'cards', out); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(t), '-i', path.join(V, 'raw', file), '-frames:v', '1', '-q:v', '2', p]); return `file://${p}`; };
const tvImg = grab('ch05a-tv.mp4', 2, 'shot-tv.jpg');
const phoneImg = grab('ch02b-phone.mp4', 37, 'shot-turn.jpg');
const tryImg = grab('ch08a-phone.mp4', 34, 'shot-try.jpg');
const deskImg = grab('ch06a-desk.mp4', 30, 'shot-desk.jpg');
const dev = (src, x, y, w, r, z = 1) => `<img src="${src}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;border-radius:${r}px;border:10px solid #17141f;box-shadow:0 50px 100px -30px rgb(0 0 0 / .85), 0 0 0 1.5px rgb(255 255 255 / .12);z-index:${z}">`;
const welcome = await stillPart('ch00', `
  <div style="position:absolute;left:130px;top:0;bottom:0;width:720px;display:grid;align-content:center;gap:30px">
    <img src="${brand('chairqueue-icon.svg')}" width="120" height="120" style="border-radius:28px;box-shadow:0 30px 70px -20px rgb(124 58 237 / .7)">
    <h1 style="font-size:120px">ChairQueue</h1>
    <p class="sub" style="font-size:36px;color:#e4defa">The live walk-in queue for <span class="grad" style="font-weight:700">barber shops</span></p>
    <p class="kicker" style="margin-top:30px;color:#a8a2b8">A full walk-through of the system</p>
  </div>
  ${dev(deskImg, 900, 120, 760, 14, 1)}${dev(tvImg, 1010, 560, 640, 12, 2)}${dev(tryImg, 1560, 210, 250, 30, 3)}${dev(phoneImg, 1690, 470, 200, 26, 4)}`, [
  'Welcome to ChairQueue: a live walk-in queue for barber shops, built by S N A Tech.',
  'Customers see the wait before they leave home, and take a number from their phone. The shop runs the whole day from one simple desk, and the TV calls each number to a free chair.',
  'In this video, we walk through every part of the system: what customers see, what barbers see, and what you, the owner, control.',
]);
joinFiles([welcome], path.join(V, 'chapters', 'ch00.mp4'));

// ---------- the close ----------
const li = (t) => `<li style="font:600 34px/1.3 'Body';color:#e4defa;display:flex;gap:18px;align-items:baseline"><span class="grad" style="font-weight:800">✓</span>${t}</li>`;
const custom = await stillPart('ch13a', `<div style="position:absolute;inset:0;padding:0 160px;display:grid;align-content:center;gap:46px">
    <div style="display:grid;gap:16px"><p class="kicker">Made for your shop</p><h2 style="font-size:88px">Everything you’ve seen <span class="grad">can be changed</span></h2></div>
    <ul style="list-style:none;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:26px 80px">
      ${li('Your design, colours and wording')}${li('Your services and prices')}${li('How long a place is held')}${li('Member discounts and free previews')}${li('Which screens and features you use')}${li('New features when you need them')}
    </ul></div>`, [
  'Everything you have seen can be changed to suit your shop: the design and the wording, your services and prices, and the rules, such as how long a place is held, the member discount, and the number of free previews.',
  'ChairQueue is a living system. When you need something new, it can be added.',
]);
const end = await stillPart('ch13b', `<div style="position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:30px;text-align:center">
    <div style="display:flex;align-items:center;gap:30px"><img src="${brand('chairqueue-icon.svg')}" width="130" height="130" style="border-radius:30px"><h1 style="font-size:120px">ChairQueue</h1></div>
    <p class="sub" style="font-size:34px">Live queue · Shop TV · Barber panel · Try-on · Takings</p>
    <div style="margin-top:56px;display:grid;justify-items:center;gap:18px">
      <p class="kicker" style="color:#a8a2b8;letter-spacing:.3em">Built by</p>
      <img src="${brand('sna-tech-light.svg')}" style="height:92px">
      <p class="sub" style="font-size:28px;color:#a8a2b8">snatech.co.uk</p>
    </div></div>`, ['ChairQueue. Built by S N A Tech. Thank you for watching.']);
console.log(await composeChapter('ch13', 13, 'Made for *your shop*', '', [custom, end]));
await closeDrawing();
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');

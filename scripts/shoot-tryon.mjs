// Screenshots of the haircut try-on page at each step, for checking the look by eye.
// The picture service is replaced by a stand-in, so no real picture is made.
//   firebase emulators:exec --only auth,firestore,functions --project hampton-barbers "node scripts/shoot-tryon.mjs"
import http from 'node:http';
import { existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { launch, open, sleep, tap, submit, signIn, newAccount, PHONE, LAPTOP } from './harness.mjs';

const DOCS = 'http://127.0.0.1:8080/v1/projects/hampton-barbers/databases/(default)/documents';
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const OUT = '.check';
mkdirSync(OUT, { recursive: true });
// The same person in every screen: the photo "taken", the picture that comes back and the side and back.
const pick = (...files) => files.find((f) => existsSync(f));
const face = pick('tryon-trial/work/real-2-tshirt.jpg', 'public/tryon/crew-cut.jpg');
const picture = `data:image/jpeg;base64,${(await readFile(pick('tryon-trial/results-final/real-2-tshirt/french-crop+mid-fade+keep.jpg', 'public/tryon/french-crop.jpg'))).toString('base64')}`;
const turnFile = 'tryon-trial/results-turn/real-2-tshirt-french-crop.jpg';
const turned = existsSync(turnFile) ? `data:image/jpeg;base64,${(await readFile(turnFile)).toString('base64')}` : picture;
const fake = http.createServer((req, res) => { let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => setTimeout(() => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ images: [{ url: /two equal panels/.test(body) ? turned : picture }] })); }, 2500)); });
await new Promise((r) => fake.listen(5899, '127.0.0.1', r));

const str = (v) => ({ stringValue: v }), int = (v) => ({ integerValue: String(v) });
for (const [id, nm] of [['kings', 'Kings Barbers'], ['rivergate', 'Rivergate Barbers']]) await fetch(`${DOCS}/shops/${id}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: { name: str(nm), place: str(''), phone: str(''), hours: str(''), directionsUrl: str(''), offer: int(0), tryOn: int(3), tryCap: int(0), updatedAt: int(Date.now()) } }) });
await fetch(`${DOCS}/shops/hampton-vale`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: { name: str('Hampton Barbers'), place: str(''), phone: str(''), hours: str(''), directionsUrl: str(''), offer: int(10), tryOn: int(9), tryCap: int(0), updatedAt: int(Date.now()) } }) });
// One member per screen size: each member has three free previews in total.
for (const tag of ['phone', 'small', 'laptop']) {
  const made = await (await newAccount(`sam-${tag}@test.local`)).json();
  await fetch(`${DOCS}/customers/${made.localId}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: { name: str('Sam'), email: str(`sam-${tag}@test.local`), mobile: str('07700900123'), at: int(1), seen: int(Date.now()) } }) });
}

const browser = await launch();
try {
  for (const [vp, tag] of [[PHONE, 'phone'], [{ width: 320, height: 640, isMobile: true, hasTouch: true }, 'small'], [LAPTOP, 'laptop']]) {
    const ctx = await browser.createBrowserContext();
    const shot = (pg, name) => pg.screenshot({ path: `${OUT}/tryon-${tag}-${name}.png`, fullPage: true });
    const step = (pg, name) => pg.waitForFunction((n) => { const el = document.querySelector(`[data-step="${n}"]`); return el && !el.hidden; }, { timeout: 20000 }, name);
    const T = await open(ctx, '/try/hampton-vale/?emulator', vp, `shoot-${tag}`);
    await step(T, 'signin'); await shot(T, '1-signin');
    await signIn(T, '[data-step="signin"] [data-si-form]', `sam-${tag}@test.local`);
    await step(T, 'consent'); await shot(T, '2-consent');
    await tap(T, '[data-consent] input[name=ok]');
    await submit(T, '[data-consent]');
    await step(T, 'photo'); await sleep(600); await shot(T, '3-photo');
    await (await T.$('[data-pick]')).uploadFile(face);
    await step(T, 'style');
    await sleep(900);
    await T.screenshot({ path: `${OUT}/tryon-${tag}-4a-style-top.png` });            // what the screen shows first
    await tap(T, '[data-look="french-crop"]');
    await sleep(700);
    await T.screenshot({ path: `${OUT}/tryon-${tag}-4b-style-picked.png` });         // a look picked: the bar names it
    await T.evaluate(() => document.querySelector('.tr__build').scrollIntoView({ block: 'center' }));
    await sleep(700);
    await T.screenshot({ path: `${OUT}/tryon-${tag}-4c-style-build.png` });          // scrolled to "build your own"
    // Does the bar's button lie over any haircut picture or choice that is on screen and not behind the bar?
    const covered = await T.evaluate(() => { const bar = document.querySelector('.tr__dock').getBoundingClientRect(); const btn = document.querySelector('[data-go]').getBoundingClientRect(); return { barTop: Math.round(bar.top), barBottom: Math.round(bar.bottom), screen: window.innerHeight, btnInsideBar: btn.top >= bar.top && btn.bottom <= bar.bottom + 1, solid: getComputedStyle(document.querySelector('.tr__dock')).backgroundColor }; });
    console.log(`${tag}: bar ${JSON.stringify(covered)}`);
    await T.evaluate(() => window.scrollTo(0, 0));
    await tap(T, '[data-go]');
    await step(T, 'working'); await sleep(500); await shot(T, '5-working');
    await step(T, 'result'); await sleep(700); await shot(T, '6-result');
    await tap(T, '[data-turn]');
    await T.waitForFunction(() => { const b = document.querySelector('[data-turn-box]'); return b && !b.hidden; }, { timeout: 30000 });
    await sleep(900); await shot(T, '6b-side-and-back');
    await tap(T, '[data-want]');
    await sleep(1500); await shot(T, '7-wanted');
    const overflow = await T.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(`${tag}: sideways overflow ${overflow}px`);
    if (tag === 'phone') { const Q = await open(ctx, '/queue/hampton-vale/?emulator', vp, 'shoot-queue'); await sleep(2500); await Q.screenshot({ path: `${OUT}/tryon-${tag}-0-queue.png` }); }
    {
      const F = await open(ctx, '/?emulator', vp, `shoot-front-${tag}`);
      await F.waitForFunction(() => { const el = document.querySelector('[data-perk="tryon"]'); return el && !el.hidden; }, { timeout: 20000 });
      await sleep(1200);
      await F.screenshot({ path: `${OUT}/front-${tag}-1-top.png` });
      await (await F.$('#customers')).screenshot({ path: `${OUT}/front-${tag}-2-customers.png` });
      await F.close();
    }
    if (tag !== 'small') for (const site of ['hampton-barbers', 'kings-barbers', 'rivergate-barbers']) {
      const W = await open(ctx, `/${site}/?emulator`, vp, `shoot-${site}`);
      await W.waitForFunction(() => { const el = document.querySelector('[data-tryon-strip]'); return el && !el.hidden; }, { timeout: 20000 });
      await sleep(800);
      await (await W.$('[data-tryon-strip]')).screenshot({ path: `${OUT}/tryon-${tag}-strip-${site}.png` });
      await W.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  fake.close();
}

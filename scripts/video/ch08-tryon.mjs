// Chapter 8: haircut try-on. The picture service is replaced by a stand-in that hands back real
// pictures made earlier by the real service for the same face, so no paid picture is made here.
//   firebase emulators:exec --config firebase.alt-ports.json --only auth,firestore,functions --project hampton-barbers \
//     "HB_AUTH=9391 HB_FS=8391 HB_FN=5391 node --import ./scripts/ports.mjs scripts/video/ch08-tryon.mjs"
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { launch, open, sleep, waitText, errs } from '../harness.mjs';
import { PHONE, LAPTOP, rec, timeline, composePart, composeChapter, closeDrawing, prepareVoices, press, typeIn, point, scrollTo } from './kit.mjs';
import { shops, openDesk, customer } from './setup.mjs';

console.log('voice lines', prepareVoices(import.meta.url));
const face = 'tryon-trial/work/real-2-tshirt.jpg';
const b64 = async (f) => `data:image/jpeg;base64,${(await readFile(f)).toString('base64')}`;
const picture = await b64('tryon-trial/results-final/real-2-tshirt/french-crop+mid-fade+keep.jpg');
const turned = await b64('tryon-trial/results-turn/real-2-tshirt-french-crop.jpg');
const fake = http.createServer((req, res) => { let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => setTimeout(() => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ images: [{ url: /two equal panels/.test(body) ? turned : picture }] })); }, 3500)); });
await new Promise((r) => fake.listen(5899, '127.0.0.1', r));

await shops();
await customer('sam@test.local', 'Sam');
const browser = await launch();
const K = 'Haircut try-on';
const parts = [];
try {
  const D = await openDesk(browser, { walkIns: ['Tom', 'Ravi'], seat: 2 });
  const samCtx = await browser.createBrowserContext();
  const P = await open(samCtx, '/try/hampton-vale/?emulator', PHONE, 'try');
  await P.waitForSelector('[data-step="signin"]:not([hidden])', { timeout: 20000 }); await sleep(800);
  const step = (name) => P.waitForFunction((n) => { const el = document.querySelector(`[data-step="${n}"]`); return el && !el.hidden; }, { timeout: 30000 }, name);

  // ---------- part A: the member's phone ----------
  {
    const T = timeline();
    const r = await rec(P, 'ch08a-phone', PHONE);
    await sleep(400); T.start();
    await T.beat('Members can try a new haircut on their own photo, before they come in.',
      { kicker: K, title: 'See the cut *before the chair*.', sub: 'On the shop’s own page, for members.' }, async () => {
        await sleep(1200);
        await typeIn(P, '[data-step="signin"] [data-si-form] input[name=email]', 'sam@test.local', 45);
        await typeIn(P, '[data-step="signin"] [data-si-form] input[name=password]', 'test-pass-1', 35);
        await P.$eval('[data-step="signin"] [data-si-form]', (f) => f.requestSubmit());
        await step('consent');
      });
    await T.beat('The first time, they agree to how the photo is used: only to make the picture, and it is not kept.',
      { kicker: K, title: 'The photo is used once, *and not kept*.' }, async () => {
        await sleep(1500); await press(P, '[data-consent] input[name=ok]'); await sleep(500); await P.$eval('[data-consent]', (f) => f.requestSubmit()); await step('photo');
      });
    await T.beat('They take a selfie, or choose a photo they already have.',
      { kicker: K, title: 'A selfie, *or any photo*.' }, async () => {
        await sleep(800); await point(P, '[data-step="photo"] .u-btn', 1000);
        await (await P.$('[data-pick]')).uploadFile(face); await step('style'); await sleep(800);
      });
    await T.beat('Then they choose a look: one of the popular cuts, or build their own, from the length and the fade to the top and the beard.',
      { kicker: K, title: 'Pick a look, *or build your own*.' }, async () => {
        await sleep(1200); await press(P, '[data-look="french-crop"]'); await sleep(1200);
        await scrollTo(P, '.tr__build', 'center'); await sleep(2200); await P.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await sleep(800);
      });
    await T.beat('A few moments later, they see themselves with the new cut. It takes about fifteen seconds. Drag the slider to compare before and after.',
      { kicker: K, title: 'Themselves, *with the new cut*.' }, async () => { await press(P, '[data-go]'); await step('result'); await sleep(2500); });
    await T.beat('They can see it from the side and the back, too. Made from the same photo, so there are no surprises when the cut is finished.',
      { kicker: K, title: 'From the side *and the back*.' }, async () => {
        await press(P, '[data-turn]');
        await P.waitForFunction(() => { const b = document.querySelector('[data-turn-box]'); return b && !b.hidden; }, { timeout: 30000 });
        await sleep(600); await scrollTo(P, '[data-turn-box]', 'center'); await sleep(2500);
      });
    await T.beat('Each member gets three free previews. When they find the look they want, one tap keeps it for the barber.',
      { kicker: K, title: 'Three free previews. *One tap to keep it.*' }, async () => { await press(P, '[data-want]'); await sleep(2500); });
    await T.wait(0.6);
    const end = T.at();
    const s = await r.stop();
    parts.push(await composePart({ id: 'ch08a', layout: 'phone', t0: T.t0, end, streams: [{ slot: 'phone', ...s }], beats: T.beats }));
  }

  // ---------- part B: the look reaches the barber ----------
  {
    // The barber's phone is its own device (its own window), signed in with the owner's login here.
    const Bp = await open(await browser.createBrowserContext(), '/barber/?emulator', PHONE, 'barber');
    await Bp.waitForSelector('#bp-signin', { timeout: 20000 });
    await Bp.$eval('#bp-signin input[name=email]', (el) => { el.value = 'owner@test.local'; });
    await Bp.$eval('#bp-signin input[name=password]', (el) => { el.value = 'test-pass-1'; });
    await Bp.$eval('#bp-signin', (f) => f.requestSubmit());
    await Bp.waitForSelector('[data-me="b3"]', { timeout: 20000 }); await Bp.$eval('[data-me="b3"]', (el) => el.click()); await sleep(1500);
    const Q = await open(samCtx, '/queue/hampton-vale/?emulator&here=1', PHONE, 'sam-queue');
    await Q.waitForSelector('#join-dialog [data-step="join"]:not([hidden])', { timeout: 20000 }).catch(async () => { await Q.$eval('[data-join]', (el) => el.click()); });
    await D.evaluate(() => window.scrollTo(0, 0));
    const T = timeline();
    const rd = await rec(D, 'ch08b-desk', LAPTOP), rb = await rec(Bp, 'ch08b-barber', PHONE);
    await sleep(400); T.start();
    await T.beat('When Sam reaches the shop and takes a number, the look they chose goes with their ticket.',
      { kicker: K, title: 'The chosen look *travels with the ticket*.' }, async () => {
        await sleep(1200); await Q.$eval('[data-join-form]', (f) => f.requestSubmit());
        await Bp.waitForSelector('[data-want]', { timeout: 15000 }); await sleep(500); await point(D, '[data-queue] li', 1200);
      });
    await T.beat('The barber sees it on their own phone, before Sam even sits down, and again once Sam is in the chair. No more explaining with your hands.',
      { kicker: K, title: 'The barber knows *before the customer sits down*.' }, async () => {
        await point(Bp, '[data-want]', 1500); await press(Bp, '[data-call]'); await sleep(2000); await point(Bp, '[data-want]', 1500);
      });
    await T.beat('The owner switches try-on on or off for each shop, and sets a monthly limit, so the cost never runs away.',
      { kicker: K, title: 'On or off per shop, *with a monthly limit*.' }, () => sleep(1500));
    await T.wait(0.6);
    const end = T.at();
    const [sd, sb] = [await rd.stop(), await rb.stop()];
    parts.push(await composePart({ id: 'ch08b', layout: 'laptop+phone', t0: T.t0, end, streams: [{ slot: 'laptop', ...sd }, { slot: 'phone', ...sb }], beats: T.beats }));
  }
  console.log(await composeChapter('ch08', 8, 'Haircut *try-on*', 'Customers see the new cut on their own photo first.', parts));
} finally {
  await browser.close();
  await closeDrawing();
  fake.close();
}
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');

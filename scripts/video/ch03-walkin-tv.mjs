// Chapter 3: a customer walks in (the desk adds them, or they scan the code on the door).
// Chapter 5: the shop TV and the poster.
import { launch, open, sleep, errs } from '../harness.mjs';
import { PHONE, LAPTOP, TV, rec, timeline, composePart, composeChapter, closeDrawing, prepareVoices, press, typeIn, point } from './kit.mjs';
import { shops, openDesk, signedInPhone } from './setup.mjs';

console.log('voice lines', prepareVoices(import.meta.url));
await shops();
const browser = await launch();
try {
  const D = await openDesk(browser, { walkIns: ['Tom', 'Ravi', 'Jake'], seat: 3 });
  const tvCtx = await browser.createBrowserContext();
  const B = await open(tvCtx, '/board/hampton-vale/?emulator', TV, 'tv');
  await B.waitForFunction(() => /Live/.test(document.querySelector('[data-conn]')?.textContent ?? ''), { timeout: 20000 });
  await sleep(9000); // the first calls' full-screen notices clear
  const phoneCtx = await signedInPhone(browser, 'priya@test.local', 'Priya', PHONE);

  // ---------- chapter 3 ----------
  const K = 'A customer walks in';
  const parts3 = [];
  {
    const T = timeline();
    const rd = await rec(D, 'ch03a-desk', LAPTOP), rt = await rec(B, 'ch03a-tv', TV);
    await sleep(400); T.start();
    await T.beat('Not everyone joins online, and they don’t have to. There are two ways for a walk-in to join, and both go into the same line.',
      { kicker: K, title: 'Walk-ins join *the same line*.' }, () => sleep(1000));
    await T.beat('The first: someone at the front desk types the customer’s first name, and taps Add walk-in.',
      { kicker: K, title: 'The desk adds them *by name*.' }, async () => {
        await typeIn(D, '[data-add] input', 'Kemal', 110); await sleep(300); await press(D, '[data-add] button[type=submit]');
      });
    await T.beat('No name? That’s fine too. One tap, and the customer simply gets the next number.', null, async () => {
      await sleep(600); await press(D, '[data-add] button[type=submit]');
    });
    await T.beat('The shop TV picks them up at once. It shows numbers only, never names, with a rough time for each one.',
      { kicker: K, title: 'The TV shows *numbers, never names*.' }, () => sleep(2500));
    await T.wait(0.4);
    const end = T.at();
    const [sd, st] = [await rd.stop(), await rt.stop()];
    parts3.push(await composePart({ id: 'ch03a', layout: 'laptop+tv', t0: T.t0, end, streams: [{ slot: 'laptop', ...sd }, { slot: 'tv', ...st }], beats: T.beats }));
  }
  {
    const P = await open(phoneCtx, '/queue/hampton-vale/?emulator&here=1', PHONE, 'phone-priya');
    await P.waitForSelector('[data-join]:not([disabled])', { timeout: 20000 });
    await sleep(1200);
    const T = timeline();
    const rt = await rec(B, 'ch03b-tv', TV), rp = await rec(P, 'ch03b-phone', PHONE);
    await sleep(400); T.start();
    await T.beat('The second way: the customer scans the code on the door, or on the TV, with their phone camera.',
      { kicker: K, title: 'Or they *scan the code* at the door.' }, () => sleep(1500));
    await T.beat('Because the code is in the shop, ChairQueue knows they are already here. They tap Join, and go straight into the line.',
      { kicker: K, title: 'Already here: *straight into the line*.' }, async () => {
        await press(P, '[data-join]');
        await P.waitForSelector('#join-dialog [data-step="join"]:not([hidden])', { timeout: 15000 });
        await sleep(2600); await press(P, '#join-dialog [data-join-submit]');
        await P.waitForSelector('[data-ticket]:not([hidden])', { timeout: 15000 });
      });
    await T.beat('Online customers and walk-ins share one line, in number order, and the TV and every phone update together.',
      { kicker: K, title: 'One line, *one order*, for everyone.' }, () => sleep(2500));
    await T.wait(0.4);
    const end = T.at();
    const [st, sp] = [await rt.stop(), await rp.stop()];
    parts3.push(await composePart({ id: 'ch03b', layout: 'tv+phone', t0: T.t0, end, streams: [{ slot: 'tv', ...st }, { slot: 'phone', ...sp }], beats: T.beats }));
  }
  console.log(await composeChapter('ch03', 3, 'A customer *walks in*', 'Added at the desk, or by scanning the code on the door.', parts3));

  // ---------- chapter 5 ----------
  const K5 = 'The shop TV and the poster';
  const parts5 = [];
  await sleep(9000); // the TV's last call notice clears
  {
    const T = timeline();
    const rt = await rec(B, 'ch05a-tv', TV);
    await sleep(400); T.start();
    await T.beat('Put the board on any TV or tablet in the shop. It shows each chair and the number in it, who is next, and the wait for anyone walking in now.',
      { kicker: K5, title: 'Any TV or tablet becomes *the shop board*.' }, () => sleep(1500));
    await T.beat('When a barber finishes and calls the next number, it fills the screen, so nobody misses their turn. The TV can also play a chime, and even say the number out loud.',
      { kicker: K5, title: 'Each call *fills the screen*.', sub: '' }, async () => {
        await sleep(1500);
        await D.evaluate(() => document.querySelector('[data-finish="b2"]').click());
        await D.waitForSelector('dialog.pay[open]', { timeout: 6000 });
        await D.evaluate(() => document.querySelector('.pay [data-svc="1"]').click()); await D.evaluate(() => document.querySelector('.pay [data-pay="online"]').click()); await D.evaluate(() => document.querySelector('.pay [data-save]').click());
        await sleep(1200); await D.evaluate(() => document.querySelector('[data-call="b2"]').click());
        await sleep(3000);
      });
    await T.beat('The board stays live all day. If the shop’s internet drops, it says so, and it catches up by itself as soon as the connection is back.',
      { kicker: K5, title: 'Internet drops? It *catches up by itself*.' }, async () => {
        await sleep(3500); await B.setOfflineMode(true); await sleep(4500); await B.setOfflineMode(false);
      });
    await T.wait(1.5);
    const end = T.at();
    const st = await rt.stop();
    parts5.push(await composePart({ id: 'ch05a', layout: 'tv', t0: T.t0, end, streams: [{ slot: 'tv', ...st }], beats: T.beats }));
  }
  {
    const Pp = await open(await browser.createBrowserContext(), '/poster/hampton-vale/?emulator', LAPTOP, 'poster');
    await sleep(1200);
    const T = timeline();
    const r = await rec(Pp, 'ch05b-poster', LAPTOP);
    await sleep(400); T.start();
    await T.beat('Each shop also gets a poster to print, for the door and the till. Scan the code, get your number, and watch the screen.',
      { kicker: K5, title: 'A poster for the *door and the till*.' }, async () => { await sleep(2500); await Pp.evaluate(() => window.scrollBy({ top: 500, behavior: 'smooth' })); await sleep(2500); });
    await T.beat('And for anyone without a phone, the barber simply gives them a number from the desk.', null, async () => { await Pp.evaluate(() => window.scrollBy({ top: 600, behavior: 'smooth' })); await sleep(2000); });
    await T.wait(0.5);
    const end = T.at();
    const s = await r.stop();
    parts5.push(await composePart({ id: 'ch05b', layout: 'laptop', t0: T.t0, end, streams: [{ slot: 'laptop', ...s }], beats: T.beats }));
  }
  console.log(await composeChapter('ch05', 5, 'The shop *TV* and the *poster*', 'Numbers on the wall, and a code on the door.', parts5));
} finally {
  await browser.close();
  await closeDrawing();
}
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');

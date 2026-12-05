// Chapter 4: the rule of the queue, and the awkward cases.
import { launch, open, sleep, tap, waitText, editBoard, errs } from '../harness.mjs';
import { PHONE, LAPTOP, TV, rec, timeline, composePart, composeChapter, stillPart, closeDrawing, prepareVoices, press, typeIn, point } from './kit.mjs';
import { shops, openDesk, signedInPhone, joinOnline, ticketId } from './setup.mjs';

console.log('voice lines', prepareVoices(import.meta.url));
await shops();
const browser = await launch();
const K = 'The rules, and the awkward cases';
const parts = [];
const finishAndCall = async (D, b, svc = 0) => {
  await press(D, `[data-finish="${b}"]`);
  await D.waitForSelector('dialog.pay[open]', { timeout: 6000 }); await sleep(400);
  await press(D, `.pay [data-svc="${svc}"]`); await press(D, '.pay [data-pay="cash"]'); await press(D, '.pay [data-save]');
  await sleep(1300); await press(D, `[data-call="${b}"]`);
};
try {
  const D = await openDesk(browser, { walkIns: ['Tom', 'Ravi', 'Jake'], seat: 3 });
  // Kings is open too, and quiet: used for "a quieter branch" below.
  await tap(D, '[data-tab="kings"]'); await D.waitForSelector('[data-open]', { timeout: 20000 }); await tap(D, '[data-open]'); await sleep(1500); await tap(D, '[data-tab="hampton-vale"]'); await sleep(1000);
  const samCtx = await signedInPhone(browser, 'sam@test.local', 'Sam', PHONE);
  const S = await joinOnline(samCtx, PHONE, 'Sam', { eta: 20 });
  await D.$eval('[data-add] input', (el) => { el.value = 'Leo'; }); await D.$eval('[data-add]', (f) => f.requestSubmit()); await sleep(1200);
  const samId = await ticketId(4);

  // ---------- part A: on the way, and never turning up ----------
  {
    const T = timeline();
    const rd = await rec(D, 'ch04a-desk', LAPTOP), rp = await rec(S, 'ch04a-phone', PHONE);
    await sleep(400); T.start();
    await T.beat('One rule keeps the queue fair: only people who are in the shop are called, in number order.',
      { kicker: K, title: 'The rule: *only people in the shop are called*.' }, () => sleep(1200));
    await T.beat('Here, Sam is number four, but is still on the way. Leo, number five, is already sitting in the shop.',
      { kicker: K, title: 'Number 4 is *on the way*. Number 5 is *here*.' }, async () => { await point(D, '[data-queue] .is-way', 1500); await point(D, '[data-queue] li:not(.is-way)', 1200); });
    await T.beat('When Danny’s chair comes free, it goes to Leo, who is here. Sam keeps their place, and is seated as soon as they arrive.',
      { kicker: K, title: 'Sam *keeps their place*.' }, () => finishAndCall(D, 'b1'));
    await T.beat('But what if an online customer never turns up? Their place lapses on its own, ten minutes after the time they gave. Nobody has to chase them, and their phone tells them why.',
      { kicker: K, title: 'No-show? The place *lapses by itself*.', tag: 'Time skipped: 35 minutes later' }, async () => {
        await sleep(2500);
        await editBoard({ [`t.\`${samId}\`.at`]: Date.now() - 35 * 60_000 });
        await sleep(600);
        await D.$eval('[data-add] input', (el) => { el.value = 'Omar'; }); await D.$eval('[data-add]', (f) => f.requestSubmit());
        await waitText(S, 'body', /Ticket closed/i, 10000); await sleep(800);
        await S.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      });
    await T.wait(1.2);
    const end = T.at();
    const [sd, sp] = [await rd.stop(), await rp.stop()];
    parts.push(await composePart({ id: 'ch04a', layout: 'laptop+phone', t0: T.t0, end, streams: [{ slot: 'laptop', ...sd }, { slot: 'phone', ...sp }], beats: T.beats }));
  }

  // ---------- part B: a wrong call, and a break, with the TV ----------
  {
    const B = await open(await browser.createBrowserContext(), '/board/hampton-vale/?emulator', TV, 'tv');
    await B.waitForFunction(() => /Live/.test(document.querySelector('[data-conn]')?.textContent ?? ''), { timeout: 20000 });
    await sleep(9500);
    const T = timeline();
    const rd = await rec(D, 'ch04b-desk', LAPTOP), rt = await rec(B, 'ch04b-tv', TV);
    await sleep(400); T.start();
    await T.beat('A barber called the wrong number? Undo the call, and the customer goes straight back to their place in the line. Watch the TV on the right: it changes at the same moment, and nobody loses their turn.',
      { kicker: K, title: 'Wrong call? *Undo it.*' }, async () => {
        await finishAndCall(D, 'b2', 1);
        await sleep(1500);
        await press(D, '[data-more="chair:b2"]'); await sleep(700);
        await press(D, '[data-sheet] [data-uncall]'); await sleep(1500);
      });
    await T.beat('When a barber takes a break, their chair shows it, and the waiting times update for everyone straight away.',
      { kicker: K, title: 'A break? *Everyone’s wait updates.*' }, async () => {
        await press(D, '[data-more="chair:b2"]'); await sleep(700);
        await press(D, '[data-sheet] [data-brk-on]'); await sleep(2500);
      });
    await T.beat('One tap on End break, and they are back on the queue.', null, async () => { await press(D, '[data-brk-off="b2"]'); await sleep(1500); });
    await T.wait(0.8);
    const end = T.at();
    const [sd, st] = [await rd.stop(), await rt.stop()];
    parts.push(await composePart({ id: 'ch04b', layout: 'laptop+tv', t0: T.t0, end, streams: [{ slot: 'laptop', ...sd }, { slot: 'tv', ...st }], beats: T.beats }));
    await B.close();
  }

  // ---------- part C: too busy, and a quieter branch ----------
  {
    for (const nm of ['', '', '']) { await D.$eval('[data-add] input', (el, v) => { el.value = v; }, nm); await D.$eval('[data-add]', (f) => f.requestSubmit()); await sleep(600); }
    const V = await open(await browser.createBrowserContext(), '/queue/hampton-vale/?emulator', PHONE, 'visitor');
    await V.waitForSelector('[data-join]', { timeout: 20000 }); await sleep(1500);
    await press(D, '[data-view-link="settings"]'); await sleep(800);
    const choose = async (sel, value) => { await point(D, sel, 500); await D.select(sel, value); await sleep(600); };
    // A visitor without a ticket re-checks the queue when they open the page (and every minute):
    // shown here as the customer opening the page again after each change.
    const reopen = async () => { await sleep(1200); await V.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500); };
    await D.select('#qd-mode', 'quiet'); await sleep(2000); await reopen();
    await D.evaluate(() => window.scrollTo(0, 0));
    const T = timeline();
    const rd = await rec(D, 'ch04c-desk', LAPTOP), rp = await rec(V, 'ch04c-phone', PHONE);
    await sleep(400); T.start();
    await T.beat('On a very busy day, the shop can pause joining from phones, and take walk-ins only. Anyone opening the queue page sees that at once.',
      { kicker: K, title: 'Too busy? *Walk-ins only.*' }, async () => { await choose('#qd-online', 'off'); await reopen(); await point(V, '[data-join]', 1500); });
    await T.beat('Or the shop can set how busy it looks: quiet, a short wait, busy, very busy, or not cutting right now.',
      { kicker: K, title: 'Set *how busy* the shop looks.' }, async () => { await choose('#qd-online', 'on'); await sleep(1500); await choose('#qd-mode', 'very-busy'); await reopen(); });
    await T.beat('And when one branch is busy while another is quieter, customers are pointed to the quieter branch, so the business keeps them.',
      { kicker: K, title: 'Busy here? *Try our quieter branch.*' }, async () => { await sleep(500); await point(V, '[data-suggest]', 2500); });
    await T.beat('A short message, such as closing early today, shows to every customer on their phone.', null, async () => {
      await typeIn(D, '#qd-note', 'Closing at 6pm today', 80); await D.$eval('#qd-note', (el) => { el.dispatchEvent(new Event('change', { bubbles: true })); el.blur(); });
      await reopen(); await choose('#qd-mode', 'auto');
    });
    await T.wait(1);
    const end = T.at();
    const [sd, sp] = [await rd.stop(), await rp.stop()];
    parts.push(await composePart({ id: 'ch04c', layout: 'laptop+phone', t0: T.t0, end, streams: [{ slot: 'laptop', ...sd }, { slot: 'phone', ...sp }], beats: T.beats }));
  }

  // ---------- part D: the cases that are handled without anyone noticing ----------
  const item = (t, s) => `<li style="display:grid;gap:6px"><b style="font:700 36px/1.2 'Display';letter-spacing:-.02em">${t}</b><span class="sub" style="font-size:25px">${s}</span></li>`;
  parts.push(await stillPart('ch04d', `<div style="position:absolute;inset:0;padding:90px 150px;display:grid;align-content:center;gap:44px">
      <div style="display:grid;gap:16px"><p class="kicker">${K}</p><h2 style="font-size:76px">Also handled, <span class="grad">without anyone noticing</span></h2></div>
      <ul style="list-style:none;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:38px 80px">
        ${item('Two phones tap at the same instant', 'Each gets its own number. No place is lost.')}
        ${item('The internet drops', 'Screens say so, and catch up by themselves.')}
        ${item('A new day', 'Numbers start again from 1 every morning.')}
        ${item('A full queue', 'Up to 40 places, then joining waits for a gap.')}
        ${item('A tap on the wrong button', 'Calls can be undone, and payments changed.')}
        ${item('Strange text typed in a name', 'Cleaned up, so it can never harm a screen.')}
      </ul></div>`, [
    'A few more cases are handled without anyone noticing.',
    'Two phones tapping at the same instant each get their own number. If the internet drops, the screens catch up by themselves. Numbers start again from one every morning. And any wrong tap can be undone.',
  ]));
  console.log(await composeChapter('ch04', 4, 'The rules, and the *awkward cases*', 'Fair to everyone, even when things don’t go to plan.', parts));
} finally {
  await browser.close();
  await closeDrawing();
}
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');

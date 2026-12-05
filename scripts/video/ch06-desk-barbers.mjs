// Chapter 6: the front desk. Chapter 7: barbers, their logins, and the barber panel on a phone.
import { launch, open, sleep, tap, waitText, errs, newAccount, signIn, setValue } from '../harness.mjs';
import { PHONE, LAPTOP, rec, timeline, composePart, composeChapter, closeDrawing, prepareVoices, press, typeIn, point, scrollTo } from './kit.mjs';
import { shops, BARBERS } from './setup.mjs';

console.log('voice lines', prepareVoices(import.meta.url));
await shops();
const browser = await launch();
const pay = async (pg, svc, how) => {
  await pg.waitForSelector('dialog.pay[open]', { timeout: 8000 }); await sleep(600);
  await press(pg, `.pay [data-svc="${svc}"]`); await sleep(300); await point(pg, '.pay input', 500);
  await press(pg, `.pay [data-pay="${how}"]`); await press(pg, '.pay [data-save]');
};
try {
  await newAccount('owner@test.local');
  const D = await open(await browser.createBrowserContext(), '/admin/live/?emulator', LAPTOP, 'desk');
  await signIn(D, '#qd-signin');
  await waitText(D, '#qd-account', /Signed in as owner@test\.local/);
  await D.waitForSelector('[data-open]', { timeout: 20000 });
  for (const [id, nm] of Object.entries(BARBERS)) { await setValue(D, `[data-barber="${id}"] input[data-f="name"]`, nm); await sleep(300); }
  await sleep(1500);

  // ---------- chapter 6: the desk ----------
  const K = 'The front desk';
  const parts6 = [];
  {
    const T = timeline();
    const r = await rec(D, 'ch06a-desk', LAPTOP);
    await sleep(400); T.start();
    await T.beat('The queue desk is where the shop runs the day, on a laptop or a tablet at the counter.',
      { kicker: K, title: 'The shop runs the day *from one screen*.' }, () => sleep(1500));
    await T.beat('Each morning, one tap opens today’s queue. From that moment it is live on the website, on the barbers’ phones, and on the shop TV.',
      { kicker: K, title: 'One tap *opens today’s queue*.' }, async () => { await sleep(1200); await press(D, '[data-open]'); await waitText(D, '#qd-status', /Live for everyone/); });
    await T.beat('Walk-ins are added by name, or without one. Each gets the next number. Tom, Ravi and Jake are now in the line.',
      { kicker: K, title: 'Add walk-ins *in a second*.' }, async () => {
        for (const nm of ['Tom', 'Ravi', 'Jake']) { await typeIn(D, '[data-add] input', nm, 90); await press(D, '[data-add] button[type=submit]'); await sleep(500); }
      });
    await T.beat('Each chair shows its barber and who is next. One tap calls the next number to a free chair, and a timer shows how long each cut has taken.',
      { kicker: K, title: 'Call the next number *to a free chair*.' }, async () => { await press(D, '[data-call="b1"]'); await sleep(900); await press(D, '[data-call="b2"]'); await sleep(1500); });
    await T.beat('Across the top: who is in the shop, who is on the way, the wait for anyone walking in now, and how many cuts are done today.',
      { kicker: K, title: 'The whole shop *at a glance*.' }, async () => { await point(D, '[data-stats]', 3000); });
    await T.beat('When a cut is finished, tap Finish. Pick what the customer had, and the price fills in by itself, and can be changed. Then tap cash or online.',
      { kicker: K, title: 'Finish: *what they had, and how they paid*.' }, async () => { await press(D, '[data-finish="b1"]'); await pay(D, 1, 'cash'); });
    await T.beat('Tapped the wrong thing? The Change button puts it right, and the first version is kept on the record.',
      { kicker: K, title: 'A wrong tap? *Change it.*' }, async () => {
        await press(D, 'button::-p-text(Change)');
        await D.waitForSelector('dialog.pay[open]', { timeout: 8000 }); await sleep(700);
        await press(D, '.pay [data-pay="online"]'); await press(D, '.pay [data-save]'); await sleep(1500);
      });
    await T.beat('ChairQueue only records each payment. No money ever passes through it, so the shop keeps its own till and card machine.',
      { kicker: K, title: 'It records payments. *No money passes through it.*' }, () => sleep(2000));
    await T.wait(0.6);
    const end = T.at();
    const s = await r.stop();
    parts6.push(await composePart({ id: 'ch06a', layout: 'laptop', t0: T.t0, end, streams: [{ slot: 'laptop', ...s }], beats: T.beats }));
  }
  console.log(await composeChapter('ch06', 6, 'The *front desk*', 'Open the day, add walk-ins, call numbers, record each cut.', parts6));

  // ---------- chapter 7: barbers ----------
  const K7 = 'Barbers and their own phones';
  const parts7 = [];
  {
    await press(D, '[data-view-link="barbers"]'); await sleep(900); await D.evaluate(() => window.scrollTo(0, 0));
    const T = timeline();
    const r = await rec(D, 'ch07a-desk', LAPTOP);
    await sleep(400); T.start();
    await T.beat('Every barber has their own profile and their own chair. Add a barber, give them a name and a chair number, and tick who is on shift today.',
      { kicker: K7, title: 'Each barber: *a name and a chair*.' }, async () => {
        await press(D, '[data-add-barber]'); await sleep(900);
        await typeIn(D, '[data-staff] li:last-child input[data-f="name"]', 'Kai', 110); await D.$eval('[data-staff] li:last-child input[data-f="name"]', (el) => el.dispatchEvent(new Event('change', { bubbles: true })));
        await sleep(800); await point(D, '[data-staff] li:last-child input[data-f="on"]', 1200);
      });
    await T.beat('Then give each barber their own login, and one for the shop tablet. A staff login only works at its own shop, and no email is sent: the owner simply hands over the password.',
      { kicker: K7, title: 'A login for each barber, *one shop only*.' }, async () => {
        await scrollTo(D, '[data-new-login]', 'center');
        await typeIn(D, '[data-new-login] input[name=name]', 'Marcus', 80);
        await typeIn(D, '[data-new-login] input[name=email]', 'marcus@test.local', 50);
        await typeIn(D, '[data-new-login] input[name=password]', 'barber-pass-1', 40);
        await point(D, '[data-login-for]', 400); await D.select('[data-login-for]', 'barber/hampton-vale/b3'); await sleep(600);
        await press(D, '[data-new-login] button[type=submit]');
        await waitText(D, '[data-login-list]', /marcus@test\.local/, 15000); await sleep(600); await point(D, '[data-login-list]', 1200);
      });
    await T.wait(0.6);
    const end = T.at();
    const s = await r.stop();
    parts7.push(await composePart({ id: 'ch07a', layout: 'laptop', t0: T.t0, end, streams: [{ slot: 'laptop', ...s }], beats: T.beats }));
  }
  {
    await press(D, '[data-view-link="queue"]'); await sleep(800);
    await typeIn(D, '[data-add] input', 'Leo', 20); await press(D, '[data-add] button[type=submit]'); await sleep(1000);
    await D.evaluate(() => window.scrollTo(0, 0));
    const S = await open(await browser.createBrowserContext(), '/barber/?emulator', PHONE, 'barber');
    await S.waitForSelector('#bp-signin', { timeout: 15000 }); await sleep(800);
    const T = timeline();
    const rd = await rec(D, 'ch07b-desk', LAPTOP), rp = await rec(S, 'ch07b-phone', PHONE);
    await sleep(400); T.start();
    await T.beat('Barbers run their own chair from their own phone. Marcus signs in on the barber panel with the login the owner made.',
      { kicker: K7, title: 'The barber panel, *on their own phone*.' }, async () => {
        await typeIn(S, '#bp-signin input[name=email]', 'marcus@test.local', 50);
        await typeIn(S, '#bp-signin input[name=password]', 'barber-pass-1', 40);
        await S.$eval('#bp-signin', (f) => f.requestSubmit());
        await waitText(S, '[data-who]', /Chair 3/, 15000);
      });
    await T.beat('The panel shows who is next in the shop. One tap calls them to the chair, and the desk and the TV change at the same moment.',
      { kicker: K7, title: 'One tap *calls the next number*.' }, async () => { await sleep(800); await press(S, '[data-call]'); await sleep(2000); });
    await T.beat('When the cut is done: finish, tap the service, and how they paid. It is saved straight away, under the barber’s name.',
      { kicker: K7, title: 'Finish and *record the payment*.' }, async () => { await press(S, '[data-finish]'); await pay(S, 2, 'cash'); await sleep(1200); });
    await T.beat('Each barber sees their own takings for today, and only their own. The shop’s full figures stay with the owner.',
      { kicker: K7, title: 'Their own takings, *and only their own*.' }, async () => { await scrollTo(S, '[data-today]', 'center'); await sleep(1500); });
    await T.beat('A break is one tap, and so is coming back. The waiting times for customers update by themselves.',
      { kicker: K7, title: 'Breaks, *in one tap*.' }, async () => {
        await press(S, '[data-brk="on"]'); await sleep(2200); await press(S, '[data-brk="off"]'); await sleep(1000);
      });
    await T.wait(0.6);
    const end = T.at();
    const [sd, sp] = [await rd.stop(), await rp.stop()];
    parts7.push(await composePart({ id: 'ch07b', layout: 'laptop+phone', t0: T.t0, end, streams: [{ slot: 'laptop', ...sd }, { slot: 'phone', ...sp }], beats: T.beats }));
  }
  console.log(await composeChapter('ch07', 7, 'Barbers and *their own phones*', 'Profiles, logins, and a panel for each chair.', parts7));
} finally {
  await browser.close();
  await closeDrawing();
}
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');

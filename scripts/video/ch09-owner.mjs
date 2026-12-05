// Chapters 9 to 12: takings and reports, prices and shop updates, the owner's panel for several
// shops, and customers' own accounts and privacy.
import { launch, open, sleep, waitText, errs } from '../harness.mjs';
import { PHONE, LAPTOP, rec, timeline, composePart, composeChapter, closeDrawing, prepareVoices, press, typeIn, point, scrollTo } from './kit.mjs';
import { shops, openDesk, seedSales, customer } from './setup.mjs';

console.log('voice lines', prepareVoices(import.meta.url));
await shops();
const browser = await launch();
// Records one page on its own for a list of beats, and returns the finished part.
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
try {
  const D = await openDesk(browser, { walkIns: ['Tom', 'Ravi', 'Jake', 'Leo'], seat: 3 });
  console.log('sales seeded', await seedSales());
  const own = D.browserContext();

  // ---------- chapter 9: takings and reports ----------
  {
    const K = 'Takings and reports';
    const R = await open(own, '/admin/reports/?emulator', LAPTOP, 'reports');
    await R.waitForFunction(() => { const b = document.querySelector('[data-body]'); return b && !b.hidden; }, { timeout: 20000 }); await sleep(1500);
    const part = await scene('ch09a', R, LAPTOP, 'laptop', 'laptop', [
      ['Every finished cut is recorded, so the owner always knows the takings. Here is today: customers, takings, and cash against online.',
        { kicker: K, title: 'Today’s takings, *always up to date*.' }, async () => { await sleep(1200); await point(R, '[data-tiles]', 2500); }],
      ['Switch to the week or the month, and step back to earlier ones. Every total changes to match, with cash and online shown apart.',
        { kicker: K, title: 'A day, a week, *or a month*.' }, async () => { await press(R, '[data-kind="week"]'); await sleep(1500); await press(R, '[data-kind="month"]'); await sleep(1500); await press(R, '[data-step="-1"]'); await sleep(1500); await press(R, '[data-step="1"]'); await sleep(800); }],
      ['See the takings by barber, day by day, and what sold the most. Nothing to add up by hand.',
        { kicker: K, title: 'By barber, by day, *and what sold*.' }, async () => { await scrollTo(R, '[data-barbers]', 'center'); await sleep(1800); await scrollTo(R, '[data-days]', 'center'); await sleep(1800); await scrollTo(R, '[data-svcs]', 'center'); await sleep(1500); }],
      ['Set each barber’s percentage, and ChairQueue works out the barber’s share and the shop’s share, to the penny. A new percentage applies from that day on, so earlier sales keep the one they were made under.',
        { kicker: K, title: 'Each barber’s share, *to the penny*.' }, async () => {
          await scrollTo(R, '[data-pct]', 'center'); await typeIn(R, '[data-pct]', '50', 150); await sleep(400); await press(R, '[data-save-pct]'); await sleep(2000);
        }],
      ['Every single sale is listed. Download it all as a spreadsheet for the accountant, or print it.',
        { kicker: K, title: 'A spreadsheet *for the accountant*.' }, async () => { await scrollTo(R, '[data-sales]', 'start'); await sleep(1500); await point(R, '[data-csv]', 1500); await point(R, '[data-print]', 1200); }],
    ]);
    console.log(await composeChapter('ch09', 9, 'Takings and *reports*', 'Every cut recorded. Every barber’s share worked out.', [part]));
  }

  // ---------- chapter 10: prices and shop updates ----------
  {
    const K = 'Prices and shop updates';
    const A = await open(own, '/admin/?emulator', LAPTOP, 'prices');
    await A.waitForSelector('#editor [data-f="price"]', { timeout: 20000 }); await sleep(1200);
    const part = await scene('ch10a', A, LAPTOP, 'laptop', 'laptop', [
      ['The shop changes its own prices. Services sit in categories, in any order, and a price is changed in a second.',
        { kicker: K, title: 'Change prices *yourself*.' }, async () => { await sleep(1000); await typeIn(A, '#editor [data-f="price"]', '18', 200); await sleep(1200); }],
      ['A new service is one tap away. Give it a name and a price, and it joins the list.',
        { kicker: K, title: 'Add a service *in one tap*.' }, async () => {
          await press(A, '#editor [data-a="add"]'); await sleep(900);
          const last = '#editor [data-a="add"]';
          await A.evaluate((sel) => { const b = document.querySelector(sel); const box = b.closest('section, fieldset, div'); const names = box.querySelectorAll('[data-f="name"]'); names[names.length - 1].setAttribute('data-new', '1'); const prices = box.querySelectorAll('[data-f="price"]'); prices[prices.length - 1].setAttribute('data-new', '1'); }, last);
          await typeIn(A, '[data-f="name"][data-new]', 'Hot Towel Shave', 70); await typeIn(A, '[data-f="price"][data-new]', '15', 150); await sleep(600);
        }],
      ['Add special opening hours for bank holidays, and a short notice for the website.',
        { kicker: K, title: 'Holiday hours *and a shop notice*.' }, async () => {
          await scrollTo(A, '#shop-notice', 'center'); await typeIn(A, '#shop-notice', 'Open on Boxing Day, 10am to 4pm.', 45); await sleep(500);
          await press(A, '#add-hours'); await sleep(1500);
        }],
      ['Then publish, and the website updates. The price list can also be downloaded, to print for the counter.',
        { kicker: K, title: 'Publish, and *the website updates*.' }, async () => { await A.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await sleep(900); await point(A, '#publish', 1500); await point(A, '#export', 1200); }],
    ]);
    console.log(await composeChapter('ch10', 10, 'Prices and *shop updates*', 'The shop keeps its own website up to date.', [part]));
  }

  // ---------- chapter 11: the owner's panel ----------
  {
    const K = 'The owner’s panel';
    const S = await open(own, '/super/?emulator', LAPTOP, 'super');
    await S.waitForFunction(() => { const b = document.querySelector('[data-body]'); return b && !b.hidden; }, { timeout: 20000 }); await sleep(2000);
    const part = await scene('ch11a', S, LAPTOP, 'laptop', 'laptop', [
      ['If you own more than one shop, the owner’s panel shows every shop on one screen: whether its queue is open, who is waiting, and today’s takings.',
        { kicker: K, title: 'Every shop, *on one screen*.' }, async () => { await sleep(1500); await point(S, '[data-shop="hampton-vale"]', 2000); }],
      ['Each shop has its own links: its queue and barbers, its takings, its website, the TV, and the door poster.',
        { kicker: K, title: 'Each shop’s screens, *one tap away*.' }, async () => { await point(S, '[data-shop="hampton-vale"] .u-links', 2500); }],
      ['Open a shop to change its name, address, phone number and opening hours.',
        { kicker: K, title: 'Each shop’s *own details*.' }, async () => {
          await S.$eval('[data-shop="kings"] details', (d) => { d.open = true; }); await sleep(600);
          await scrollTo(S, '[data-details="kings"]', 'start'); await point(S, '[data-details="kings"] input[name=place]', 1200);
        }],
      ['Set a member discount for a customer’s first visit. ChairQueue shows it to members, and records each time it is used, once per customer.',
        { kicker: K, title: 'A first-visit discount *for members*.' }, async () => { await typeIn(S, '[data-details="kings"] input[name=offer]', '10', 200); await sleep(1200); }],
      ['Switch haircut try-on on or off for each shop, with a monthly limit. And to share the work, the owner can make a shop admin, who runs one shop, while the owner keeps the full picture.',
        { kicker: K, title: 'Try-on per shop, and *shop admins*.' }, async () => { await point(S, '[data-details="kings"] select[name=tryOn]', 1500); await point(S, '[data-details="kings"] input[name=tryCap]', 1500); }],
    ]);
    console.log(await composeChapter('ch11', 11, 'The owner’s panel: *several shops*', 'One owner, every shop, one screen.', [part]));
  }

  // ---------- chapter 12: customers' accounts and privacy ----------
  {
    const K = 'Customer accounts and privacy';
    await customer('sam@test.local', 'Sam');
    const C = await browser.createBrowserContext();
    const M = await open(C, '/account/?emulator', PHONE, 'account');
    await M.$eval('[data-si-form] input[name=email]', (el) => { el.value = 'sam@test.local'; });
    await M.$eval('[data-si-form] input[name=password]', (el) => { el.value = 'test-pass-1'; });
    await M.$eval('[data-si-form]', (f) => f.requestSubmit());
    await M.waitForSelector('[data-next]:not([hidden])', { timeout: 15000 }); await sleep(1200);
    const partA = await scene('ch12a', M, PHONE, 'phone', 'phone', [
      ['Customers stay in control of their own details. In My account they see exactly what the shop holds about them.',
        { kicker: K, title: 'Customers *control their details*.' }, async () => { await sleep(1500); await scrollTo(M, '[data-details]', 'center'); await sleep(1500); }],
      ['They can correct it, download a copy, or delete their account, whenever they like.',
        { kicker: K, title: 'Correct, download, *or delete*.' }, async () => { await point(M, '[data-save]', 1200); await scrollTo(M, '[data-download]', 'center'); await point(M, '[data-download]', 1200); await point(M, '[data-delete]', 1200); }],
    ]);
    const V = await open(C, '/privacy/?emulator', PHONE, 'privacy'); await sleep(1200);
    const partB = await scene('ch12b', V, PHONE, 'phone', 'phone', [
      ['ChairQueue keeps only a first name, an email address and a mobile number. No date of birth, no address, and no card details. Details unused for two years are removed.',
        { kicker: K, title: 'Only what’s needed. *Removed after two years.*' }, async () => { await sleep(1500); await V.evaluate(() => window.scrollBy({ top: 700, behavior: 'smooth' })); await sleep(2500); await V.evaluate(() => window.scrollBy({ top: 700, behavior: 'smooth' })); await sleep(1500); }],
    ]);
    const W = await open(await browser.createBrowserContext(), '/admin/reports/?emulator', PHONE, 'signed-out'); await sleep(1200);
    const partC = await scene('ch12c', W, PHONE, 'phone', 'phone', [
      ['And the staff pages show nothing at all to anyone who is not signed in: only a sign-in.',
        { kicker: K, title: 'Staff pages: *sign-in only*.' }, () => sleep(2500)],
    ]);
    console.log(await composeChapter('ch12', 12, 'Customer accounts and *privacy*', 'Only a name, an email and a mobile. The customer stays in control.', [partA, partB, partC]));
  }
} finally {
  await browser.close();
  await closeDrawing();
}
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');

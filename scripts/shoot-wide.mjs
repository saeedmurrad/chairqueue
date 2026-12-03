// Screenshots of the signed-in screens at laptop, tablet and phone size, to check the wide
// layouts by eye: the barber panel with a real queue, "My account" before and after the details
// are saved, and the privacy notice. Runs only against the local test copy (emulators).
//   npm run build && firebase emulators:exec --only auth,firestore --project hampton-barbers "node scripts/shoot-wide.mjs"
import { mkdirSync } from 'node:fs';
import { launch, open, sleep, tap, setValue, submit, waitText, signIn, newAccount, PHONE, LAPTOP, errs } from './harness.mjs';

const OUT = '.check/wide';
mkdirSync(OUT, { recursive: true });
const SIZES = [[LAPTOP, 'laptop'], [{ width: 1024, height: 768 }, 'tablet'], [PHONE, 'phone']];
const shot = async (pg, name) => { await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(500); await pg.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); };

await newAccount('owner@test.local');
const browser = await launch();
try {
  // A queue to look at: the desk opens the day and adds five walk-ins; three barbers take one each.
  const D = await open(await browser.createBrowserContext(), '/admin/live/?emulator', LAPTOP, 'desk');
  await signIn(D, '#qd-signin');
  await waitText(D, '#qd-account', /Signed in as owner@test\.local/);
  await tap(D, '[data-open]');
  await waitText(D, '#qd-status', /Live for everyone/);
  for (const name of ['Tom', 'Ravi', '', 'Jake', '']) { await setValue(D, '[data-add] input', name); await submit(D, '[data-add]'); await sleep(500); }
  for (const b of ['b1', 'b2', 'b3']) { await tap(D, `[data-call="${b}"]`); await sleep(600); }

  for (const [vp, tag] of SIZES) {
    const B = await open(await browser.createBrowserContext(), '/barber/?shop=hampton-vale&emulator', vp, `barber-${tag}`);
    await shot(B, `barber-${tag}-1-signin`);
    await signIn(B, '#bp-signin');
    await waitText(B, '#bp-account', /Signed in/);
    await B.waitForSelector('[data-me="b1"]', { timeout: 15000 });
    await tap(B, '[data-me="b1"]');
    await waitText(B, '[data-chair]', /In your chair/);
    await shot(B, `barber-${tag}-2-working`);

    const email = `sam-${tag}@test.local`;
    await newAccount(email);
    const A = await open(await browser.createBrowserContext(), '/account/?emulator', vp, `account-${tag}`);
    await shot(A, `account-${tag}-1-signin`);
    await setValue(A, '[data-si-form] input[name=email]', email);
    await setValue(A, '[data-si-form] input[name=password]', 'test-pass-1');
    await submit(A, '[data-si-form]');
    await A.waitForSelector('[data-details]:not([hidden])', { timeout: 15000 });
    await shot(A, `account-${tag}-2-details`);
    await setValue(A, '[data-details] input[name=name]', 'Sam');
    await setValue(A, '[data-details] input[name=mobile]', '07700 900123');
    await submit(A, '[data-details]');
    await A.waitForSelector('[data-next]:not([hidden])', { timeout: 15000 });
    await sleep(1500);
    await shot(A, `account-${tag}-3-what-next`);

    const P = await open(await browser.createBrowserContext(), '/privacy/', vp, `privacy-${tag}`);
    await P.screenshot({ path: `${OUT}/privacy-${tag}.png` });
  }
} finally {
  await browser.close();
}
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');
console.log(`saved in ${OUT}/`);

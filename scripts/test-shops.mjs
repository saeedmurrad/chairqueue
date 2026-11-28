// Three shops, three roles: the owner's panel, a shop admin who sees one shop only, shop
// details the owner can change, and a busy shop pointing customers to a quieter branch.
//   firebase emulators:exec --only auth,firestore --project hampton-barbers "node scripts/test-shops.mjs"
import { launch, open, ok, report, sleep, txt, tap, setValue, submit, waitText, signIn, newAccount, PHONE, LAPTOP } from './harness.mjs';

const DOCS = 'http://127.0.0.1:8080/v1/projects/hampton-barbers/databases/(default)/documents';
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const shown = (pg, sel) => pg.$eval(sel, (e) => e.getBoundingClientRect().height > 0 && !e.closest('[hidden]')).catch(() => false);
const view = (pg, name) => pg.evaluate((v) => { const links = [...document.querySelectorAll(`[data-view-link="${v}"]`)]; (links.find((l) => l.getBoundingClientRect().width > 0) ?? links[0]).click(); }, name);

const browser = await launch();
try {
  const made = await (await newAccount('owner@test.local')).json();
  await fetch(`${DOCS}/site?documentId=owner`, { method: 'POST', headers: ADMIN, body: JSON.stringify({ fields: { uid: { stringValue: made.localId } } }) });
  const own = await browser.createBrowserContext();

  // ---------- the owner's panel ----------
  const S = await open(own, '/super/?emulator', LAPTOP, 'owner-panel');
  await signIn(S, '#su-signin');
  ok(await S.waitForFunction(() => { const b = document.querySelector('[data-body]'); return b && !b.hidden; }, { timeout: 20000 }).then(() => true, () => false), 'owner: signs in and the panel opens');
  const names = await S.$$eval('[data-shop] h2', (hs) => hs.map((h) => h.textContent.trim()));
  ok(names.join() === 'Hampton Barbers,Kings Barbers,Rivergate Barbers', 'owner: sees all three shops on one screen', names.join());
  ok(await waitText(S, '[data-shop="kings"] [data-state]', /Not opened today/), 'owner: a shop whose queue is not open says so', await txt(S, '[data-shop="kings"] [data-state]'));
  const links = await S.$$eval('[data-shop="kings"] .u-links a', (as) => as.map((a) => `${a.textContent.trim()}=${a.getAttribute('href').replace(/^.*chairqueue/, '')}`));
  ok(links.join(' ') === 'Queue and barbers=/admin/live/?shop=kings Takings=/admin/reports/?shop=kings Website=/kings-barbers/ Customer page=/queue/kings/ Shop TV=/board/kings/ Door poster=/poster/kings/', 'owner: each shop has its own links', links.join(' '));

  // ---------- the owner changes a shop's details ----------
  await S.$eval('[data-shop="kings"] details', (d) => { d.open = true; });
  const form = '[data-details="kings"]';
  await setValue(S, `${form} input[name=name]`, '');
  await submit(S, form);
  ok(await waitText(S, `${form} [data-msg]`, /needs a name/), 'details: a shop cannot be saved without a name', await txt(S, `${form} [data-msg]`));
  await setValue(S, `${form} input[name=name]`, 'Kings Barbers Orton');
  await setValue(S, `${form} input[name=place]`, '12 Test Road, Orton, Peterborough');
  await setValue(S, `${form} input[name=phone]`, '01733 555000');
  await setValue(S, `${form} input[name=hours]`, 'Mon to Sat 9am to 6pm');
  await submit(S, form);
  ok(await waitText(S, `${form} [data-msg]`, /^Saved/), 'details: the owner saves a new name, address, phone and hours', await txt(S, `${form} [data-msg]`));
  ok(await waitText(S, '[data-shop="kings"] h2', /^Kings Barbers Orton$/), 'details: the panel shows the new name at once');
  const visitor = await browser.createBrowserContext();
  const W = await open(visitor, '/kings-barbers/?emulator', PHONE, 'kings-website');
  ok(await waitText(W, '#visit address', /12 Test Road, Orton/) && await waitText(W, 'footer.foot', /Kings Barbers Orton/), 'details: the shop’s website shows the new name and address', `${await txt(W, '#visit address')} | ${await txt(W, 'footer.foot')}`);
  ok(await shown(W, '#visit [data-s-show="kings:phone"]') && /01733 555000/.test(await txt(W, '#visit')) && /Mon to Sat 9am to 6pm/.test(await txt(W, '#visit')), 'details: and the phone and opening hours now appear', await txt(W, '#visit'));
  ok((await W.$eval('#visit [data-s-href="kings:tel"]', (a) => a.getAttribute('href'))) === 'tel:01733555000', 'details: the phone number is a working call link');
  const WR = await open(visitor, '/rivergate-barbers/?emulator', PHONE, 'rivergate-website');
  ok(/Rivergate\s*Barbers/.test(await txt(WR, 'h1')) && !(await shown(WR, '#find [data-s-show="rivergate:phone"]')) && !/Hampton|2009|01733 247848/.test(await WR.evaluate(() => { const m = document.body.cloneNode(true); m.querySelector('#live')?.remove(); return m.innerText ?? m.textContent; })), 'websites: Rivergate has its own name and shows nothing borrowed from another shop', (await txt(WR, 'h1')));
  const WH = await open(visitor, '/hampton-barbers/?emulator', PHONE, 'hampton-website');
  ok(/Hampton Barbers/.test(await txt(WH, '.crest')), 'websites: Hampton Barbers has its own site', await txt(WH, '.crest'));
  const QK = await open(visitor, '/queue/kings/?emulator', PHONE, 'kings-queue');
  ok(await waitText(QK, '.u-shopbar', /Kings Barbers Orton/) && await waitText(QK, '.u-shopcard', /12 Test Road/), 'details: the customer page shows the new name and address', await txt(QK, '.u-shopbar'));

  // ---------- the owner opens two shops and makes a shop admin ----------
  const A = await open(own, '/admin/live/?shop=kings&emulator', LAPTOP, 'owner-desk');
  await A.waitForSelector('[data-open]', { visible: true, timeout: 20000 });
  ok((await A.$$eval('[data-tab]', (bs) => bs.filter((b) => !b.hidden).length)) === 3 && await A.$eval('[data-tab="kings"]', (b) => b.getAttribute('aria-pressed') === 'true'), 'owner: the desk shows all three shops and opens on the one asked for');
  await tap(A, '[data-open]');
  await waitText(A, '#qd-status', /Live for everyone/);
  ok(await waitText(S, '[data-shop="kings"] [data-state]', /^(?!Not opened)/) && await waitText(S, '[data-shop="kings"] [data-n="shop"]', /^0$/), 'owner: the panel follows a shop being opened, without a refresh', await txt(S, '[data-shop="kings"] [data-state]'));
  await view(A, 'barbers');
  await A.waitForSelector('[data-new-login]', { visible: true, timeout: 15000 });
  await setValue(A, '[data-new-login] input[name=name]', 'Kay');
  await setValue(A, '[data-new-login] input[name=email]', 'kay@test.local');
  await setValue(A, '[data-new-login] input[name=password]', 'admin-pass-1');
  await setValue(A, '[data-login-for]', 'admin/kings/');
  await submit(A, '[data-new-login]');
  ok(await waitText(A, '[data-login-msg]', /Login created for Kay/), 'owner: makes a shop admin for Kings', await txt(A, '[data-login-msg]'));
  ok(await waitText(A, '[data-login-list]', /Kay.*shop admin, Kings Barbers Orton/), 'owner: the login list says who is a shop admin, and where', (await txt(A, '[data-login-list]')).slice(0, 120));

  // ---------- the shop admin: one shop only ----------
  const kay = await browser.createBrowserContext();
  const K = await open(kay, '/admin/live/?emulator', LAPTOP, 'shop-admin-desk');
  await signIn(K, '#qd-signin', 'kay@test.local', 'admin-pass-1');
  await K.waitForSelector('[data-add]', { visible: true, timeout: 20000 });
  await sleep(800);
  const tabs = await K.$$eval('[data-tab]', (bs) => bs.filter((b) => !b.hidden && b.getBoundingClientRect().width > 0).map((b) => b.dataset.tab));
  ok(tabs.join() === 'kings', 'shop admin: the desk shows their own shop only', tabs.join());
  await setValue(K, '[data-add] input', 'Walker');
  await submit(K, '[data-add]');
  ok(await waitText(K, '[data-queue]', /1 Walker/), 'shop admin: runs their own shop’s queue', (await txt(K, '[data-queue]')).slice(0, 60));
  ok(await waitText(S, '[data-shop="kings"] [data-n="shop"]', /^1$/), 'owner: sees that walk-in on the panel straight away');
  await view(K, 'barbers');
  await K.waitForSelector('[data-new-login]', { visible: true, timeout: 15000 });
  const opts = await K.$$eval('[data-login-for] option', (os) => os.map((o) => o.textContent.trim()));
  ok(opts.length > 0 && opts.every((o) => /Kings Barbers Orton/.test(o)) && !opts.some((o) => /Shop admin/.test(o)), 'shop admin: can add barber and front-desk logins for their own shop, not admins', opts.join(' | ').slice(0, 160));
  const KR = await open(kay, '/admin/reports/?emulator', LAPTOP, 'shop-admin-reports');
  ok(await KR.waitForFunction(() => { const b = document.querySelector('[data-tiles]'); return b && b.getBoundingClientRect().height > 0; }, { timeout: 20000 }).then(() => true, () => false), 'shop admin: can open the takings');
  const sel = await KR.$eval('#rp-shop', (s) => ({ value: s.value, open: [...s.options].filter((o) => !o.disabled).map((o) => o.value).join() }));
  ok(sel.value === 'kings' && sel.open === 'kings', 'shop admin: the takings are for their own shop only', JSON.stringify(sel));
  const KS = await open(kay, '/super/?emulator', LAPTOP, 'shop-admin-super');
  ok(await waitText(KS, '[data-account]', /Only the owner can open this panel/) && !(await shown(KS, '[data-body]')), 'shop admin: cannot open the owner’s panel', await txt(KS, '[data-account]'));
  const KP = await open(kay, '/admin/?emulator', LAPTOP, 'shop-admin-prices');
  ok(await waitText(KP, '#account', /Only the owner can change prices/) && !(await shown(KP, '#editor')), 'shop admin: cannot change the prices', await txt(KP, '#account'));
  for (const pg of [KR, KS, KP]) await pg.close(); // the local emulator allows only a few open connections per browser
  const KB = await open(kay, '/barber/?emulator', PHONE, 'shop-admin-barber');
  await KB.waitForFunction(() => document.querySelectorAll('[data-setup] [data-shop]').length === 1, { timeout: 20000 }).catch(() => {});
  const pick = await KB.$$eval('[data-setup] [data-shop]', (bs) => bs.map((b) => b.dataset.shop));
  ok(pick.join() === 'kings', 'shop admin: the barber panel offers their own shop only', pick.join());

  // ---------- a busy shop points to a quieter branch ----------
  const AH = await open(own, '/admin/live/?shop=hampton-vale&emulator', LAPTOP, 'owner-desk-hampton');
  await AH.waitForSelector('[data-open]', { visible: true, timeout: 20000 });
  await tap(AH, '[data-open]');
  await waitText(AH, '#qd-status', /Live for everyone/);
  for (let i = 0; i < 14; i++) { await submit(AH, '[data-add]'); await sleep(350); }
  await waitText(AH, '[data-stats]', /In the shop 14/);
  const C = await open(await browser.createBrowserContext(), '/queue/hampton-vale/?emulator', PHONE, 'busy-customer');
  ok(await waitText(C, '[data-suggest]', /Busy here right now\. Kings Barbers Orton has .*12 Test Road.*Join there/) && await shown(C, '[data-suggest]'), 'suggestion: a busy shop’s customer page points to the quieter branch', await txt(C, '[data-suggest]'));
  ok((await C.$eval('[data-suggest]', (a) => a.getAttribute('href'))).includes('/queue/kings/'), 'suggestion: and links straight to that branch’s queue');
  ok(await waitText(C, '[data-shop-key="kings"]', /Quicker/) && !/Quicker/.test(await C.$eval('[data-shop-key="rivergate"]', (e) => e.innerText)), 'suggestion: a branch that is not open today is never suggested', await C.$eval('[data-shop-key="rivergate"]', (e) => e.innerText.replace(/\s+/g, ' ')));
  const WB = await open(await browser.createBrowserContext(), '/hampton-barbers/?emulator', LAPTOP, 'busy-website');
  ok(await waitText(WB, '#live [data-suggest]', /Busy here right now\. Kings Barbers Orton/) && await shown(WB, '#live [data-suggest]'), 'suggestion: the busy shop’s website says the same', await txt(WB, '#live [data-suggest]'));
  ok(await waitText(WB, '#live [data-shops-tip]', /Kings Barbers Orton is the quickest right now/), 'suggestion: and names the quickest of the three shops', await txt(WB, '#live [data-shops-tip]'));
  const QQ = await open(await browser.createBrowserContext(), '/queue/kings/?emulator', PHONE, 'quiet-customer');
  await sleep(1500);
  ok(!(await shown(QQ, '[data-suggest]')), 'suggestion: the quiet shop does not send customers away');
  const H = await open(await browser.createBrowserContext(), '/?emulator', PHONE, 'front-page');
  ok(await waitText(H, '[data-shop="kings"]', /Quickest now/) && await shown(H, '[data-shop="kings"] [data-best]') && await waitText(H, '[data-shop="rivergate"]', /not open yet today/), 'front page: lists the three shops, marks the quickest, and says which is not open', (await H.$eval('[data-shop="kings"]', (e) => e.innerText)).replace(/\s+/g, ' ').slice(0, 90));
  const all = [S, W, WR, WH, QK, A, K, KB, C, WB, H];
  let demo = '';
  for (const pg of all) { const t = await pg.evaluate(() => document.body.innerText); const m = t.match(/.{0,30}\bdemo\b.{0,30}/i); if (m) demo += `${pg.url().replace(/^.*chairqueue/, '')}: ${m[0]} | `; }
  ok(!demo, 'no page says "demo" anywhere', demo);
} catch (e) {
  ok(false, 'the test ran to the end', String(e.stack ?? e).slice(0, 500));
}
const failed = report();
await browser.close();
process.exit(failed);

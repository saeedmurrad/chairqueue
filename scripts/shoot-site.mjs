// Screenshots of the public pages while no shop has started today's online queue, plus the
// SNA Tech credit, for checking the wording and the logo by eye.
//   firebase emulators:exec --only auth,firestore --project hampton-barbers "node scripts/shoot-site.mjs"
import { mkdirSync } from 'node:fs';
import { launch, open, sleep, PHONE, LAPTOP } from './harness.mjs';

const OUT = '.check';
mkdirSync(OUT, { recursive: true });
const browser = await launch();
try {
  for (const [vp, tag] of [[LAPTOP, 'laptop'], [PHONE, 'phone']]) {
    const ctx = await browser.createBrowserContext();
    const H = await open(ctx, '/hampton-barbers/?emulator', vp, `site-${tag}`);
    await sleep(2500);
    await (await H.$('.hero')).screenshot({ path: `${OUT}/site-${tag}-1-hero.png` });
    await (await H.$('#live')).screenshot({ path: `${OUT}/site-${tag}-2-live.png` });
    await (await H.$('.madeby')).screenshot({ path: `${OUT}/site-${tag}-3-credit-dark.png` });
    const texts = await H.evaluate(() => ({
      chip: document.querySelector('.lchip')?.innerText.replace(/\s+/g, ' '),
      call: document.querySelector('.hero .btn')?.innerText.replace(/\s+/g, ' '),
      status: document.querySelector('.hero')?.innerText.match(/Open now[^\n]*|Closed[^\n]*|Opens[^\n]*/)?.[0] ?? '',
      live: document.querySelector('#live')?.innerText.replace(/\s+/g, ' ').slice(0, 420),
    }));
    console.log(tag, JSON.stringify(texts));
    const C = await open(ctx, '/?emulator', vp, `home-${tag}`);
    await sleep(2000);
    await C.evaluate(() => document.querySelector('.cq__talk').scrollIntoView({ block: 'center' }));
    await sleep(500);
    await C.screenshot({ path: `${OUT}/site-${tag}-4-home-bottom.png` });
    console.log(tag, 'home cards:', await C.evaluate(() => [...document.querySelectorAll('[data-shop] [data-n="label"]')].map((e) => e.textContent).join(' | ')));
    const Q = await open(ctx, '/queue/hampton-vale/?emulator', vp, `queue-${tag}`);
    await sleep(2500);
    await Q.screenshot({ path: `${OUT}/site-${tag}-5-queue.png` });
    await ctx.close();
  }
} finally {
  await browser.close();
}

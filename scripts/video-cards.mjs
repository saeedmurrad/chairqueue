// Draws the still layers for the ChairQueue sample video at 1920x1080, in ChairQueue's own
// fonts and colours: the title card, the end card, and the two scene frames (a phone and a TV)
// with see-through screens that the recorded footage shows through.
//   node scripts/video-cards.mjs
import puppeteer from 'puppeteer-core';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const OUT = path.join(ROOT, '.check/video/cards');
mkdirSync(OUT, { recursive: true });
const font = (prefix) => `file://${ROOT}/dist/_astro/${readdirSync('dist/_astro').find((f) => f.startsWith(prefix))}`;
const brand = (f) => `file://${ROOT}/public/brand/${f}`;

// Where the footage sits inside each frame (the compositor uses the same numbers).
export const PHONE_HOLE = { x: 1236, y: 100, w: 406, h: 880, r: 46 };
export const TV_HOLE = { x: 240, y: 222, w: 1440, h: 810, r: 16 };

const css = `
@font-face { font-family: 'Display'; src: url(${font('bricolage-grotesque-latin-wght-normal')}) format('woff2'); font-weight: 200 800; }
@font-face { font-family: 'Body'; src: url(${font('inter-latin-wght-normal')}) format('woff2'); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1920px; height: 1080px; overflow: hidden; background: transparent; }
body { font-family: 'Body', sans-serif; color: #f5f3ff; -webkit-font-smoothing: antialiased; }
.bg { position: absolute; inset: 0; background:
  radial-gradient(900px 620px at 12% 18%, rgb(124 58 237 / .42), transparent 70%),
  radial-gradient(800px 600px at 92% 88%, rgb(249 115 22 / .26), transparent 70%),
  radial-gradient(700px 520px at 70% 10%, rgb(190 24 93 / .30), transparent 70%),
  #0c0a12; }
.grain { position: absolute; inset: 0; background-image: radial-gradient(rgb(255 255 255 / .035) 1px, transparent 1px); background-size: 4px 4px; }
.kicker { font: 700 26px/1 'Body'; letter-spacing: .22em; text-transform: uppercase; color: #c4b5fd; }
h1, h2 { font-family: 'Display'; font-weight: 800; letter-spacing: -.045em; line-height: .98; }
.grad { background: linear-gradient(100deg, #a78bfa, #f472b6 55%, #fb923c); -webkit-background-clip: text; background-clip: text; color: transparent; }
.sub { font: 400 30px/1.45 'Body'; color: #c9c3d9; }
`;
// A full-screen background with a rounded see-through window cut out of it.
const holed = (h) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><path fill-rule="evenodd" fill="#000" d="M0 0H1920V1080H0Z M${h.x + h.r} ${h.y}H${h.x + h.w - h.r}A${h.r} ${h.r} 0 0 1 ${h.x + h.w} ${h.y + h.r}V${h.y + h.h - h.r}A${h.r} ${h.r} 0 0 1 ${h.x + h.w - h.r} ${h.y + h.h}H${h.x + h.r}A${h.r} ${h.r} 0 0 1 ${h.x} ${h.y + h.h - h.r}V${h.y + h.r}A${h.r} ${h.r} 0 0 1 ${h.x + h.r} ${h.y}Z"/></svg>`;
  const url = `url('data:image/svg+xml,${encodeURIComponent(svg)}')`;
  return `style="-webkit-mask:${url};mask:${url}"`;
};
const bezel = (h, b, radius, color) => `<div style="position:absolute;left:${h.x - b}px;top:${h.y - b}px;width:${h.w + 2 * b}px;height:${h.h + 2 * b}px;border:${b}px solid ${color};border-radius:${radius}px;box-shadow:0 60px 120px -30px rgb(0 0 0 / .8), 0 0 0 1.5px rgb(255 255 255 / .12), inset 0 0 0 1px rgb(255 255 255 / .06)"></div>`;

const pages = {
  title: `<div class="bg"></div><div class="grain"></div>
    <div style="position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:34px;text-align:center">
      <img src="${brand('chairqueue-icon.svg')}" width="190" height="190" style="border-radius:44px;box-shadow:0 40px 90px -20px rgb(124 58 237 / .7)">
      <h1 style="font-size:150px">ChairQueue</h1>
      <p class="sub" style="font-size:40px;color:#e4defa">The live walk-in queue for <span class="grad" style="font-weight:700">barber shops</span></p>
    </div>`,
  phone: `<div class="bg" ${holed(PHONE_HOLE)}></div><div class="grain" ${holed(PHONE_HOLE)}></div>
    ${bezel(PHONE_HOLE, 14, PHONE_HOLE.r + 14, '#17141f')}
    <div style="position:absolute;left:170px;top:0;bottom:0;width:900px;display:grid;align-content:center;gap:30px">
      <p class="kicker">On the customer’s phone</p>
      <h2 style="font-size:104px">See the wait.<br><span class="grad">Join in one tap.</span></h2>
      <p class="sub" style="max-width:760px">No app to install and no booking. Customers get a number, a time, and their place in the line.</p>
    </div>`,
  tv: `<div class="bg" ${holed(TV_HOLE)}></div><div class="grain" ${holed(TV_HOLE)}></div>
    ${bezel(TV_HOLE, 16, TV_HOLE.r + 16, '#1b1824')}
    <div style="position:absolute;left:0;right:0;top:56px;display:grid;justify-items:center;gap:18px;text-align:center">
      <p class="kicker">In the shop</p>
      <h2 style="font-size:84px">The TV calls the <span class="grad">next number.</span></h2>
    </div>`,
  end: `<div class="bg"></div><div class="grain"></div>
    <div style="position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:30px;text-align:center">
      <div style="display:flex;align-items:center;gap:30px"><img src="${brand('chairqueue-icon.svg')}" width="130" height="130" style="border-radius:30px"><h1 style="font-size:120px">ChairQueue</h1></div>
      <p class="sub" style="font-size:34px">Live queue · Shop TV · Barber panel · Takings</p>
      <div style="margin-top:56px;display:grid;justify-items:center;gap:18px">
        <p class="kicker" style="color:#a8a2b8;letter-spacing:.3em">Built by</p>
        <img src="${brand('sna-tech-light.svg')}" style="height:92px">
        <p class="sub" style="font-size:28px;color:#a8a2b8">snatech.co.uk</p>
      </div>
    </div>`,
};

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
for (const [name, body] of Object.entries(pages)) {
  const file = path.join(OUT, `${name}.html`);
  writeFileSync(file, `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`);
  await page.goto(`file://${file}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: path.join(OUT, `${name}.png`), omitBackground: true });
}
await browser.close();
console.log('cards saved in .check/video/cards/');

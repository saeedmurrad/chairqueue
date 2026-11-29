// Builds every ChairQueue icon file from one drawing, so the web, Android and the app stores
// all use exactly the same mark. The drawing is vector, so every size comes out sharp.
//   node brand/chairqueue/build-icons.mjs
//
// The mark: a "C" that becomes a "Q", whose tail is three people standing in a queue.
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
for (const d of ['svg', 'web', 'android', 'store']) mkdirSync(join(here, d), { recursive: true });

const GRAD = '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset=".55" stop-color="#db2777"/><stop offset="1" stop-color="#f97316"/></linearGradient>';
// The mark on a 512 x 512 canvas. `c` is its color; the two smaller dots fade a little.
const mark = (c = '#fff') => `<path d="M273 344.8A120 120 0 1 1 344.8 273" fill="none" stroke="${c}" stroke-width="54" stroke-linecap="round"/><circle cx="340" cy="340" r="28" fill="${c}"/><circle cx="394" cy="394" r="21" fill="${c}" opacity=".85"/><circle cx="436" cy="436" r="14" fill="${c}" opacity=".7"/>`;
const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="ChairQueue">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`;
// Android cuts adaptive icons to a circle or squircle and may zoom them, so the mark must sit
// inside the middle two thirds of the canvas.
const SAFE = 'translate(256 256) scale(.8) translate(-266 -266)';

const sources = {
  'chairqueue-icon': svg(`<rect width="512" height="512" rx="116" fill="url(#bg)"/>${mark()}`, GRAD),            // rounded: websites
  'chairqueue-icon-square': svg(`<rect width="512" height="512" fill="url(#bg)"/>${mark()}`, GRAD),               // full square: app stores round it themselves
  'chairqueue-icon-maskable': svg(`<rect width="512" height="512" fill="url(#bg)"/><g transform="${SAFE}">${mark()}</g>`, GRAD),
  'chairqueue-mark-white': svg(mark('#fff')),                                                                      // on a dark or colored surface
  'chairqueue-mark-dark': svg(mark('#14161a')),                                                                    // on a light surface, one color
  'android-foreground': svg(`<g transform="${SAFE}">${mark()}</g>`),
  'android-background': svg('<rect width="512" height="512" fill="url(#bg)"/>', GRAD),
  'android-monochrome': svg(`<g transform="${SAFE}">${mark('#000')}</g>`),
};
for (const [name, text] of Object.entries(sources)) writeFileSync(join(here, 'svg', `${name}.svg`), text);

// name of the drawing, size in pixels, where the picture goes, and whether it keeps a see-through background
const jobs = [
  ...[16, 32, 48, 64, 96, 128, 256].map((n) => ['chairqueue-icon', n, `web/favicon-${n}.png`, true]),
  ['chairqueue-icon-square', 180, 'web/apple-touch-icon.png', false],
  ['chairqueue-icon', 192, 'web/icon-192.png', true],
  ['chairqueue-icon', 512, 'web/icon-512.png', true],
  ['chairqueue-icon-maskable', 512, 'web/icon-maskable-512.png', false],
  ['chairqueue-icon', 1024, 'web/chairqueue-icon-1024.png', true],
  ['chairqueue-icon', 2048, 'web/chairqueue-icon-2048.png', true],
  ['chairqueue-mark-white', 1024, 'web/chairqueue-mark-white-1024.png', true],
  ['chairqueue-mark-dark', 1024, 'web/chairqueue-mark-dark-1024.png', true],
  ['chairqueue-icon-square', 512, 'store/google-play-512.png', false],
  ['chairqueue-icon-square', 1024, 'store/app-store-1024.png', false],
  ['android-foreground', 432, 'android/ic_launcher_foreground-432.png', true],
  ['android-background', 432, 'android/ic_launcher_background-432.png', false],
  ['android-monochrome', 432, 'android/ic_launcher_monochrome-432.png', true],
  ...[['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]].map(([d, n]) => ['chairqueue-icon', n, `android/mipmap-${d}-ic_launcher.png`, true]),
];
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage();
for (const [name, size, out, clear] of jobs) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;background:${clear ? 'transparent' : '#fff'}"><img src="data:image/svg+xml;base64,${Buffer.from(sources[name]).toString('base64')}" style="display:block;width:${size}px;height:${size}px">`, { waitUntil: 'load' });
  await page.screenshot({ path: join(here, out), omitBackground: clear, clip: { x: 0, y: 0, width: size, height: size } });
}
await browser.close();

// The copies the website itself serves.
const web = (from, to) => writeFileSync(join(root, 'public', to), sources[from]);
web('chairqueue-icon', 'favicon.svg');
web('chairqueue-icon', 'brand/chairqueue-icon.svg');
web('chairqueue-mark-white', 'brand/chairqueue-mark-white.svg');
console.log(`made ${Object.keys(sources).length} drawings and ${jobs.length} pictures`);

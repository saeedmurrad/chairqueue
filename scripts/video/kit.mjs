// Tools for the ChairQueue demo film: record real screens of the local test copy, speak the
// narration, draw the frames and captions, and put each chapter together with ffmpeg.
// Every chapter script records against the Firebase emulators only, never the real project.
import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

export const ROOT = path.resolve('.');
export const V = path.join(ROOT, '.check/film');
for (const d of ['raw', 'voice', 'cards', 'parts', 'chapters']) mkdirSync(path.join(V, d), { recursive: true });
// The Mac's British natural voice (Siri "Voice 2"), spoken by scripts/video/speak.swift.
export const VOICE = process.env.VOICE || 'com.apple.siri.natural.Arthur';
export const RATE = process.env.RATE || '0.5';
const SPEAK = path.join(ROOT, 'scripts/video/speak.swift');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now() / 1000;
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

// ---------- screens ----------
export const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
export const LAPTOP = { width: 1366, height: 800, deviceScaleFactor: 1.5 };
export const TV = { width: 1920, height: 1080, deviceScaleFactor: 1 };
const even = (n) => 2 * Math.round(n / 2);
const SIZE = (vp) => ({ w: even(vp.width * (vp.deviceScaleFactor ?? 1)), h: even(vp.height * (vp.deviceScaleFactor ?? 1)) });

// Records every frame Chrome paints on a page, with its time, until stop() is called.
export async function rec(page, name, vp) {
  const { w, h } = SIZE(vp);
  const dir = path.join(V, 'raw', `${name}-frames`);
  mkdirSync(dir, { recursive: true });
  const cdp = await page.createCDPSession();
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = path.join(dir, `${String(frames.length).padStart(5, '0')}.jpg`);
    frames.push({ file, t: metadata.timestamp });
    writeFileSync(file, Buffer.from(data, 'base64'));
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: w, maxHeight: h, everyNthFrame: 1 });
  // Nudge a repaint so the first frame arrives straight away.
  await page.evaluate(() => { document.documentElement.style.outline = '0 solid transparent'; requestAnimationFrame(() => { document.documentElement.style.outline = ''; }); }).catch(() => {});
  return {
    name,
    async stop() {
      const end = now();
      await cdp.send('Page.stopScreencast');
      await sleep(300);
      if (!frames.length) throw new Error(`no frames recorded for ${name}`);
      const list = frames.map((f, i) => `file '${path.basename(f.file)}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? end) - f.t).toFixed(3)}`).join('\n');
      writeFileSync(path.join(dir, 'list.txt'), `${list}\nfile '${path.basename(frames.at(-1).file)}'\n`);
      const file = path.join(V, 'raw', `${name}.mp4`);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', `fps=30,scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', file]);
      return { file, t0: frames[0].t, frames: frames.length };
    },
  };
}

// ---------- narration ----------
const voiceFile = (text) => path.join(V, 'voice', `${createHash('sha1').update(`siri2|${VOICE}|${RATE}|${text}`).digest('hex').slice(0, 12)}.wav`);
// Speaks every line not spoken yet, in one go, and checks each really is the Siri voice (48 kHz).
export function speakAll(texts) {
  const todo = [...new Set(texts)].filter((t) => !existsSync(voiceFile(t)));
  if (todo.length) {
    const list = path.join(V, 'voice', 'todo.tsv');
    writeFileSync(list, todo.map((t) => `${voiceFile(t).replace('.wav', '.caf')}\t${t.replace(/[\t\n]/g, ' ')}`).join('\n'));
    execFileSync('swift', [SPEAK, VOICE, RATE, list], { stdio: 'inherit' });
    for (const t of todo) {
      const caf = voiceFile(t).replace('.wav', '.caf');
      const rate = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', caf]).toString().trim();
      if (VOICE.includes('siri') && rate !== '48000') throw new Error(`not the Siri voice (${rate} Hz): ${t}`);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', caf, '-ar', '48000', '-ac', '2', voiceFile(t)]);
    }
  }
}
export function voice(text) {
  const file = voiceFile(text);
  if (!existsSync(file)) speakAll([text]);
  return { file, dur: dur(file), text };
}

// A chapter's clock: each beat is one spoken line with the actions that go with it. The beat
// lasts as long as the longer of the two, plus a short pause, so words and pictures stay together.
export function timeline() {
  const T = { t0: 0, beats: [], start() { T.t0 = now(); }, at: () => now() - T.t0 };
  T.beat = async (text, cap, fn, pause = 0.6) => {
    const a = text ? voice(text) : null;
    const t = T.at();
    T.beats.push({ t, a, cap });
    await Promise.all([sleep(((a?.dur ?? 0) + pause) * 1000), fn ? fn() : null]);
  };
  T.wait = (s) => sleep(s * 1000);
  return T;
}

// ---------- layouts: where each screen sits in the 1920x1080 frame ----------
const PH = 844 / 390, LP = 800 / 1366, TVR = 1080 / 1920;
export const LAYOUTS = {
  phone: { cap: 'side', slots: { phone: { x: 1236, y: 100, w: 406, h: Math.round(406 * PH), r: 46, kind: 'phone' } } },
  laptop: { cap: 'top', slots: { laptop: { x: 250, y: 222, w: 1420, h: Math.round(1420 * LP), r: 14, kind: 'laptop' } } },
  tv: { cap: 'top', slots: { tv: { x: 240, y: 222, w: 1440, h: 810, r: 14, kind: 'tv' } } },
  'laptop+phone': { cap: 'top', slots: { laptop: { x: 90, y: 232, w: 1300, h: Math.round(1300 * LP), r: 14, kind: 'laptop' }, phone: { x: 1462, y: 222, w: 368, h: Math.round(368 * PH), r: 40, kind: 'phone' } } },
  'tv+phone': { cap: 'top', slots: { tv: { x: 90, y: 262, w: 1300, h: Math.round(1300 * TVR), r: 14, kind: 'tv' }, phone: { x: 1462, y: 222, w: 368, h: Math.round(368 * PH), r: 40, kind: 'phone' } } },
  'laptop+tv': { cap: 'top', slots: { laptop: { x: 60, y: 236, w: 1150, h: Math.round(1150 * LP), r: 14, kind: 'laptop' }, tv: { x: 1250, y: 236, w: 610, h: Math.round(610 * TVR), r: 12, kind: 'tv' } } },
  'laptop+tv+phone': { cap: 'top', slots: { laptop: { x: 50, y: 236, w: 1080, h: Math.round(1080 * LP), r: 14, kind: 'laptop' }, tv: { x: 1170, y: 236, w: 380, h: Math.round(380 * TVR), r: 10, kind: 'tv' }, phone: { x: 1580, y: 236, w: 300, h: Math.round(300 * PH), r: 34, kind: 'phone' } } },
};

// ---------- drawing the frames and captions (HTML drawn by Chrome, saved as see-through PNGs) ----------
const font = (prefix) => `file://${ROOT}/dist/_astro/${readdirSync(path.join(ROOT, 'dist/_astro')).find((f) => f.startsWith(prefix))}`;
export const brand = (f) => `file://${ROOT}/public/brand/${f}`;
export const CSS = `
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
.kicker { font: 700 24px/1 'Body'; letter-spacing: .22em; text-transform: uppercase; color: #c4b5fd; }
h1, h2 { font-family: 'Display'; font-weight: 800; letter-spacing: -.04em; line-height: 1; }
.grad { background: linear-gradient(100deg, #a78bfa, #f472b6 55%, #fb923c); -webkit-background-clip: text; background-clip: text; color: transparent; }
.sub { font: 400 28px/1.45 'Body'; color: #c9c3d9; }
.tag { display: inline-block; font: 700 20px/1 'Body'; letter-spacing: .12em; text-transform: uppercase; color: #0c0a12; background: #fbbf24; padding: 10px 16px; border-radius: 999px; }
`;
const roundRect = (h) => `M${h.x + h.r} ${h.y}H${h.x + h.w - h.r}A${h.r} ${h.r} 0 0 1 ${h.x + h.w} ${h.y + h.r}V${h.y + h.h - h.r}A${h.r} ${h.r} 0 0 1 ${h.x + h.w - h.r} ${h.y + h.h}H${h.x + h.r}A${h.r} ${h.r} 0 0 1 ${h.x} ${h.y + h.h - h.r}V${h.y + h.r}A${h.r} ${h.r} 0 0 1 ${h.x + h.r} ${h.y}Z`;
const holes = (slots) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><path fill-rule="evenodd" fill="#000" d="M0 0H1920V1080H0Z ${slots.map(roundRect).join(' ')}"/></svg>`;
  const url = `url('data:image/svg+xml,${encodeURIComponent(svg)}')`;
  return `style="-webkit-mask:${url};mask:${url}"`;
};
const bezel = (h) => {
  const b = h.kind === 'phone' ? 13 : h.kind === 'tv' ? 14 : 12;
  const c = h.kind === 'tv' ? '#1b1824' : '#17141f';
  const stand = h.kind === 'laptop' ? `<div style="position:absolute;left:${h.x - b - 40}px;top:${h.y + h.h + b - 1}px;width:${h.w + 2 * b + 80}px;height:14px;border-radius:0 0 16px 16px;background:linear-gradient(#2a2633,#15121b);box-shadow:0 30px 60px -20px rgb(0 0 0 / .8)"></div>` : '';
  return `<div style="position:absolute;left:${h.x - b}px;top:${h.y - b}px;width:${h.w + 2 * b}px;height:${h.h + 2 * b}px;border:${b}px solid ${c};border-radius:${h.r + b}px;box-shadow:0 60px 120px -30px rgb(0 0 0 / .8), 0 0 0 1.5px rgb(255 255 255 / .12)"></div>${stand}`;
};

let browser;
async function draw(name, body) {
  browser ??= await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  const html = path.join(V, 'cards', `${name}.html`);
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${body}</body></html>`);
  await page.goto(`file://${html}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await sleep(150);
  const png = path.join(V, 'cards', `${name}.png`);
  await page.screenshot({ path: png, omitBackground: true });
  await page.close();
  return png;
}
export const closeDrawing = async () => { await browser?.close(); browser = null; };

export const frameCard = (layout) => {
  const slots = Object.values(LAYOUTS[layout].slots);
  return draw(`frame-${layout}`, `<div class="bg" ${holes(slots)}></div><div class="grain" ${holes(slots)}></div>${slots.map(bezel).join('')}`);
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// A caption: a kicker (the chapter), a headline (a part may be wrapped in *stars* for colour), an
// optional line under it and an optional yellow tag such as "10 minutes later".
export function captionCard(layout, cap, id) {
  const hl = esc(cap.title).replace(/\*(.+?)\*/g, '<span class="grad">$1</span>');
  const tag = cap.tag ? `<p><span class="tag">${esc(cap.tag)}</span></p>` : '';
  if (LAYOUTS[layout].cap === 'side') {
    return draw(`cap-${id}`, `<div style="position:absolute;left:150px;top:0;bottom:0;width:960px;display:grid;align-content:center;gap:28px">
      <p class="kicker">${esc(cap.kicker)}</p><h2 style="font-size:92px">${hl}</h2>${cap.sub ? `<p class="sub" style="max-width:820px">${esc(cap.sub)}</p>` : ''}${tag}</div>`);
  }
  return draw(`cap-${id}`, `<div style="position:absolute;left:0;right:0;top:44px;display:grid;justify-items:center;gap:16px;text-align:center">
    <p class="kicker">${esc(cap.kicker)}</p><h2 style="font-size:${cap.title.length > 46 ? 58 : 70}px;max-width:1760px">${hl}</h2>
    ${cap.tag ? `<div style="position:absolute;right:70px;top:-6px">${tag}</div>` : ''}</div>`);
}

// A full-screen title for the start of a chapter.
export const chapterCard = (n, title, sub, id) => draw(`chapter-${id}`, `<div class="bg"></div><div class="grain"></div>
  <div style="position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:30px;text-align:center">
    <p class="kicker" style="font-size:30px">Chapter ${n}</p><h1 style="font-size:132px;max-width:1600px">${esc(title).replace(/\*(.+?)\*/g, '<span class="grad">$1</span>')}</h1>
    ${sub ? `<p class="sub" style="font-size:36px;max-width:1300px">${esc(sub)}</p>` : ''}
    <img src="${brand('chairqueue-icon.svg')}" width="70" height="70" style="position:absolute;left:80px;bottom:70px;border-radius:16px;opacity:.9">
  </div>`);

// ---------- putting a part together ----------
// part: { id, layout, t0, end (seconds on the timeline), streams: [{ slot, file, t0 }], beats }
export async function composePart(part) {
  const L = LAYOUTS[part.layout];
  const D = part.end;
  const frame = await frameCard(part.layout);
  // Captions: each beat that brings a new caption shows it until the next caption.
  const caps = [];
  part.beats.forEach((b) => { if (b.cap) caps.push({ t: b.t, cap: b.cap }); });
  const capFiles = [];
  for (let i = 0; i < caps.length; i++) capFiles.push({ png: await captionCard(part.layout, caps[i].cap, `${part.id}-${i}`), t: caps[i].t, until: caps[i + 1]?.t ?? D });
  const args = ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x0c0a12:s=1920x1080:r=30:d=${D.toFixed(3)}`];
  const f = [];
  let last = '0:v', idx = 1;
  for (const s of part.streams) {
    const slot = L.slots[s.slot];
    args.push('-i', s.file);
    const skip = Math.max(0, part.t0 - s.t0), lead = Math.max(0, s.t0 - part.t0);
    f.push(`[${idx}:v]trim=start=${skip.toFixed(3)},setpts=PTS-STARTPTS+${lead.toFixed(3)}/TB,scale=${slot.w}:${slot.h}:flags=lanczos,format=yuv420p[s${idx}]`);
    f.push(`[${last}][s${idx}]overlay=${slot.x}:${slot.y}:eof_action=repeat[v${idx}]`);
    last = `v${idx}`; idx++;
  }
  args.push('-loop', '1', '-i', frame);
  f.push(`[${last}][${idx}:v]overlay=0:0:shortest=1[v${idx}]`); last = `v${idx}`; idx++;
  for (const c of capFiles) {
    const len = Math.max(0.5, c.until - c.t);
    args.push('-loop', '1', '-t', len.toFixed(3), '-i', c.png);
    f.push(`[${idx}:v]format=rgba,fade=t=in:st=0:d=0.35:alpha=1,fade=t=out:st=${Math.max(0, len - 0.3).toFixed(3)}:d=0.3:alpha=1,setpts=PTS-STARTPTS+${c.t.toFixed(3)}/TB[c${idx}]`);
    f.push(`[${last}][c${idx}]overlay=0:0:eof_action=pass[v${idx}]`); last = `v${idx}`; idx++;
  }
  const aud = [];
  for (const b of part.beats) {
    if (!b.a) continue;
    args.push('-i', b.a.file);
    const ms = Math.round(b.t * 1000);
    f.push(`[${idx}:a]adelay=${ms}|${ms}[a${idx}]`); aud.push(`[a${idx}]`); idx++;
  }
  if (aud.length) f.push(`${aud.join('')}amix=inputs=${aud.length}:normalize=0,apad,atrim=0:${D.toFixed(3)}[aout]`);
  else { args.push('-f', 'lavfi', '-t', D.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo'); f.push(`[${idx}:a]anull[aout]`); }
  const out = path.join(V, 'parts', `${part.id}.mp4`);
  writeFileSync(path.join(V, 'parts', `${part.id}.json`), JSON.stringify(part, null, 1));
  args.push('-filter_complex', f.join(';'), '-map', `[${last}]`, '-map', '[aout]', '-t', D.toFixed(3), '-r', '30', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', out);
  execFileSync('ffmpeg', args, { maxBuffer: 1 << 26 });
  return out;
}

// A chapter: its title card, then its parts, joined into one file. The card reads its own title
// out loud (or the line given), so no chapter opens in silence.
export async function composeChapter(id, n, title, sub, parts, line) {
  const card = await chapterCard(n, title, sub, id);
  const said = line ?? `Chapter ${n}. ${title.replace(/\*/g, '')}.${sub ? ` ${sub}` : ''}`;
  const a = said ? voice(said) : null;
  const len = Math.max(3, (a?.dur ?? 0) + 1.2);
  const head = path.join(V, 'parts', `${id}-title.mp4`);
  const args = ['-loglevel', 'error', '-y', '-loop', '1', '-t', len.toFixed(2), '-i', card];
  if (a) args.push('-i', a.file); else args.push('-f', 'lavfi', '-t', len.toFixed(2), '-i', 'anullsrc=r=48000:cl=stereo');
  args.push('-filter_complex', `[0:v]scale=3840:-1,zoompan=z='min(1.0+0.0004*on,1.05)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30,fade=t=in:st=0:d=0.4[v];[1:a]${a ? 'adelay=500|500,' : ''}apad,atrim=0:${len.toFixed(2)}[a]`, '-map', '[v]', '-map', '[a]', '-t', len.toFixed(2), '-r', '30', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', head);
  execFileSync('ffmpeg', args);
  return joinFiles([head, ...parts], path.join(V, 'chapters', `${id}.mp4`));
}

export function joinFiles(files, out) {
  const list = path.join(path.dirname(out), `${path.basename(out, '.mp4')}-list.txt`);
  writeFileSync(list, files.map((f) => `file '${f}'`).join('\n'));
  // Re-encoded while joining so every piece lines up exactly, with a short fade between pieces.
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-r', '30', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', out]);
  return out;
}

// ---------- visible actions: the viewer sees a soft ring where each tap lands, and typing letter by letter ----------
export async function point(pg, sel, ms = 650) {
  await pg.waitForSelector(sel, { timeout: 15000 });
  await pg.$eval(sel, (el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  await sleep(450);
  await pg.$eval(sel, (el) => {
    const r = el.getBoundingClientRect();
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;z-index:2147483647;left:${r.left + r.width / 2 - 28}px;top:${r.top + r.height / 2 - 28}px;width:56px;height:56px;border-radius:50%;background:rgb(251 191 36 / .35);border:3px solid #fbbf24;pointer-events:none;transition:transform .45s ease-out,opacity .45s;transform:scale(.5);opacity:1`;
    (el.closest('dialog[open]') ?? document.body).appendChild(d);
    requestAnimationFrame(() => { d.style.transform = 'scale(1)'; });
    setTimeout(() => { d.style.opacity = '0'; d.style.transform = 'scale(1.5)'; }, 650);
    setTimeout(() => d.remove(), 1200);
  });
  await sleep(ms);
}
export async function press(pg, sel) { await point(pg, sel); await pg.$eval(sel, (el) => el.click()); }
export async function typeIn(pg, sel, text, delay = 70) {
  await point(pg, sel, 250);
  await pg.$eval(sel, (el) => { el.focus(); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await pg.keyboard.type(text, { delay });
}
export async function submitForm(pg, sel) { await pg.$eval(sel, (f) => f.requestSubmit()); }
export async function scrollTo(pg, sel, block = 'start') { await pg.$eval(sel, (el, b) => el.scrollIntoView({ block: b, behavior: 'smooth' }), block); await sleep(700); }

// Speaks every line of a chapter script in advance, so no beat waits for the voice.
export function prepareVoices(scriptUrl) {
  const src = readFileSync(new URL(scriptUrl), 'utf8');
  const lines = [...src.matchAll(/(?:T\.beat\(|^\s*\[)'((?:[^'\\]|\\.){12,})'/gm)].map((m) => m[1].replace(/\\'/g, "'"));
  speakAll(lines);
  return lines.length;
}

// A still card with a spoken line (or several, one after another), gently zooming.
export async function stillPart(id, body, lines) {
  const png = await draw(`still-${id}`, `<div class="bg"></div><div class="grain"></div>${body}`);
  const parts = (Array.isArray(lines) ? lines : [lines]).map(voice);
  let t = 0.5; const at = parts.map((a) => { const s = t; t += a.dur + 0.5; return s; });
  const len = t + 0.6;
  const args = ['-loglevel', 'error', '-y', '-loop', '1', '-t', len.toFixed(2), '-i', png];
  parts.forEach((a) => args.push('-i', a.file));
  const f = [`[0:v]scale=3840:-1,zoompan=z='min(1.0+0.00025*on,1.04)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30,fade=t=in:st=0:d=0.4[v]`];
  parts.forEach((a, i) => f.push(`[${i + 1}:a]adelay=${Math.round(at[i] * 1000)}|${Math.round(at[i] * 1000)}[a${i}]`));
  f.push(`${parts.map((_, i) => `[a${i}]`).join('')}amix=inputs=${parts.length}:normalize=0,apad,atrim=0:${len.toFixed(2)}[a]`);
  const out = path.join(V, 'parts', `${id}.mp4`);
  args.push('-filter_complex', f.join(';'), '-map', '[v]', '-map', '[a]', '-t', len.toFixed(2), '-r', '30', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', out);
  execFileSync('ffmpeg', args);
  return out;
}

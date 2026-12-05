// Writes subtitles (WebVTT) for the full film from the spoken lines, and prints where each chapter starts.
//   node scripts/video/subtitles.mjs public/demo/chairqueue-demo.vtt
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { V, voice } from './kit.mjs';
import { TITLES } from './retitle-titles.mjs';

// Still cards have no saved timeline: their lines, as spoken in the chapter scripts.
const STILLS = {
  ch00: ['Welcome to ChairQueue: a live walk-in queue for barber shops, built by S N A Tech.',
    'Customers see the wait before they leave home, and take a number from their phone. The shop runs the whole day from one simple desk, and the TV calls each number to a free chair.',
    'In this video, we walk through every part of the system: what customers see, what barbers see, and what you, the owner, control.'],
  ch04d: ['A few more cases are handled without anyone noticing.',
    'Two phones tapping at the same instant each get their own number. If the internet drops, the screens catch up by themselves. Numbers start again from one every morning. And any wrong tap can be undone.'],
  ch13a: ['Everything you have seen can be changed to suit your shop: the design and the wording, your services and prices, and the rules, such as how long a place is held, the member discount, and the number of free previews.',
    'ChairQueue is a living system. When you need something new, it can be added.'],
  ch13b: ['ChairQueue. Built by S N A Tech. Thank you for watching.'],
};
const len = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }));
const shown = (t) => t.replace('S N A Tech', 'SNA Tech');
const cues = [];
const add = (at, a) => {
  // Long lines become several short cues, timed by their share of the words.
  const bits = shown(a.text).match(/[^.?!:]+[.?!:]+["”’]?\s*|[^.?!:]+$/g).map((s) => s.trim()).filter(Boolean);
  const merged = [];
  for (const b of bits) { const l = merged.at(-1); if (l && (l + ' ' + b).length <= 84) merged[merged.length - 1] = `${l} ${b}`; else merged.push(b); }
  const total = merged.reduce((n, s) => n + s.length, 0);
  let t = at;
  for (const s of merged) { const d = (a.dur * s.length) / total; cues.push([t, t + d, s]); t += d; }
};
const starts = [];
let clock = 0, film = 0;
for (let n = 0; n <= 13; n++) {
  const ch = `ch${String(n).padStart(2, '0')}`;
  // Each chapter starts where the joined film really has it, so small rounding never adds up.
  clock = film;
  starts.push([ch, film]);
  film += len(path.join(V, 'chapters', `${ch}.mp4`));
  const files = readFileSync(path.join(V, 'chapters', `${ch}-list.txt`), 'utf8').split('\n').map((l) => l.replace(/^file '(.*)'$/, '$1')).filter(Boolean);
  for (const f of files) {
    const id = path.basename(f, '.mp4');
    if (id.endsWith('-title')) {
      const [num, title, sub] = TITLES[ch];
      add(clock + 0.5, voice(`Chapter ${num}. ${title.replace(/\*/g, '')}.${sub ? ` ${sub}` : ''}`));
    } else if (STILLS[id]) {
      let t = 0.5;
      for (const line of STILLS[id]) { const a = voice(line); add(clock + t, a); t += a.dur + 0.5; }
    } else {
      const j = path.join(V, 'parts', `${id}.json`);
      if (!existsSync(j)) throw new Error(`no timeline for ${id}`);
      for (const b of JSON.parse(readFileSync(j, 'utf8')).beats) if (b.a) add(clock + b.t, b.a);
    }
    clock += len(f);
  }
}
const ts = (s) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, x = (ms % 60000) / 1000; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${x.toFixed(3).padStart(6, '0')}`; };
const out = process.argv[2] ?? path.join(V, 'ChairQueue-full-demo.vtt');
writeFileSync(out, `WEBVTT\n\n${cues.map(([a, b, s], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\n${s}`).join('\n\n')}\n`);
console.log(`${cues.length} cues, film ${film.toFixed(3)}s -> ${out}`);
for (const [ch, s] of starts) console.log(ch, s.toFixed(3));

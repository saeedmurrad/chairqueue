// Rebuilds chapter title cards (now spoken) and rejoins each chapter from the parts already made.
//   node scripts/video/retitle.mjs ch01 ch02 ...
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { V, composeChapter, closeDrawing } from './kit.mjs';
import { TITLES } from './retitle-titles.mjs';

for (const ch of process.argv.slice(2)) {
  const [n, title, sub] = TITLES[ch];
  const list = readFileSync(path.join(V, 'chapters', `${ch}-list.txt`), 'utf8').split('\n').map((l) => l.replace(/^file '(.*)'$/, '$1')).filter(Boolean);
  const parts = list.filter((f) => !f.endsWith(`${ch}-title.mp4`));
  console.log(await composeChapter(ch, n, title, sub, parts));
}
await closeDrawing();

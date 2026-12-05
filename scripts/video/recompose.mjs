// Rebuilds finished parts and chapters with freshly spoken lines, from the footage already recorded.
//   node scripts/video/recompose.mjs ch02 ch03 ch05
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { V, voice, speakAll, composePart, joinFiles, closeDrawing } from './kit.mjs';

for (const ch of process.argv.slice(2)) {
  const ids = readdirSync(path.join(V, 'parts')).filter((f) => f.startsWith(ch) && f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  for (const id of ids) {
    const part = JSON.parse(readFileSync(path.join(V, 'parts', `${id}.json`), 'utf8'));
    speakAll(part.beats.filter((b) => b.a).map((b) => b.a.text));
    part.beats.forEach((b, i) => {
      if (!b.a) return;
      const old = b.a.dur;
      b.a = voice(b.a.text);
      const room = (part.beats[i + 1]?.t ?? part.end) - b.t;
      if (b.a.dur > room - 0.2) console.log(`WARNING ${id} beat ${i}: line ${b.a.dur.toFixed(2)}s, room ${room.toFixed(2)}s (was ${old.toFixed(2)}s)`);
    });
    console.log(await composePart(part));
  }
  const list = readFileSync(path.join(V, 'chapters', `${ch}-list.txt`), 'utf8').split('\n').map((l) => l.replace(/^file '(.*)'$/, '$1')).filter(Boolean);
  console.log(joinFiles(list, path.join(V, 'chapters', `${ch}.mp4`)));
}
await closeDrawing();

// Records real footage for the ChairQueue sample video, on the local test copy only:
// a customer's phone taking a place in the queue, and the shop TV calling a number to a chair.
//   npm run build && firebase emulators:exec --only auth,firestore --project hampton-barbers "node scripts/video-sample.mjs"
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launch, open, sleep, tap, setValue, submit, waitText, signIn, newAccount, LAPTOP, errs } from './harness.mjs';

const OUT = '.check/video/raw';
mkdirSync(OUT, { recursive: true });
// Records a page at its full sharpness (Puppeteer's own recorder drops to CSS pixels): every
// frame Chrome paints is saved as a JPEG with its time, then joined into an MP4 by ffmpeg.
async function record(page, name, w, h) {
  const dir = `${OUT}/${name}-frames`;
  mkdirSync(dir, { recursive: true });
  const cdp = await page.createCDPSession();
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = `${dir}/${String(frames.length).padStart(5, '0')}.jpg`;
    frames.push({ file, t: metadata.timestamp });
    writeFileSync(file, Buffer.from(data, 'base64'));
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w, maxHeight: h, everyNthFrame: 1 });
  return async () => {
    const end = Date.now() / 1000;
    await cdp.send('Page.stopScreencast');
    const list = frames.map((f, i) => `file '${f.file.split('/').pop()}'\nduration ${(((frames[i + 1]?.t ?? end) - f.t)).toFixed(3)}`).join('\n');
    writeFileSync(`${dir}/list.txt`, `${list}\nfile '${frames.at(-1).file.split('/').pop()}'\n`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', `fps=30,scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '16', `${OUT}/${name}.mp4`]);
    return frames.length;
  };
}
const DOCS = `http://127.0.0.1:${process.env.HB_FS || 8080}/v1/projects/hampton-barbers/databases/(default)/documents`;
const str = (v) => ({ stringValue: v }), int = (v) => ({ integerValue: String(v) });
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const TV = { width: 1920, height: 1080 };

await newAccount('owner@test.local');
const sam = await (await newAccount('sam@test.local')).json();
await fetch(`${DOCS}/customers/${sam.localId}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { name: str('Sam'), email: str('sam@test.local'), mobile: str('07700900123'), at: int(1), seen: int(Date.now()) } }) });

const browser = await launch();
try {
  // The shop opens the day: two walk-ins, one already in a chair.
  const D = await open(await browser.createBrowserContext(), '/admin/live/?emulator', LAPTOP, 'desk');
  await signIn(D, '#qd-signin');
  await waitText(D, '#qd-account', /Signed in as owner@test\.local/);
  await tap(D, '[data-open]');
  await waitText(D, '#qd-status', /Live for everyone/);
  for (const name of ['Tom', 'Ravi', 'Jake']) { await setValue(D, '[data-add] input', name); await submit(D, '[data-add]'); await sleep(500); }
  await tap(D, '[data-call="b1"]'); await sleep(800);

  // Sam is already signed in on his phone (done once, off camera).
  const C = await browser.createBrowserContext();
  const A = await open(C, '/account/?emulator', PHONE, 'account');
  await setValue(A, '[data-si-form] input[name=email]', 'sam@test.local');
  await setValue(A, '[data-si-form] input[name=password]', 'test-pass-1');
  await submit(A, '[data-si-form]');
  await A.waitForSelector('[data-next]:not([hidden])', { timeout: 15000 });

  // Scene 2: the phone. See the wait, tap Join, get a number.
  const P = await open(C, '/queue/hampton-vale/?emulator', PHONE, 'phone');
  await P.waitForSelector('[data-join]:not([disabled])', { timeout: 15000 });
  await sleep(1200);
  const recP = await record(P, 'phone', 780, 1688);
  await sleep(2600);
  await tap(P, '[data-join]');
  await P.waitForSelector('#join-dialog [data-step="join"]:not([hidden])', { timeout: 15000 });
  await sleep(1600);
  await submit(P, '[data-join-form]');
  await sleep(3800);
  console.log('phone frames', await recP());

  // Scene 3: the shop TV. The board as customers see it, then a barber becomes free and the
  // next number is called. The earlier call's full-screen notice (8 s) clears before recording.
  const T = await open(await browser.createBrowserContext(), '/board/hampton-vale/?emulator', TV, 'tv');
  await waitText(T, '[data-conn]', /^Live$/);
  await T.waitForFunction(() => document.querySelector('[data-call-screen], .call')?.hidden !== false, { timeout: 15000 }).catch(() => {});
  await sleep(9000);
  const recT = await record(T, 'tv', 1920, 1080);
  await sleep(3000);
  await tap(D, '[data-call="b2"]');
  await sleep(4500);
  console.log('tv frames', await recT());
} finally {
  await browser.close();
}
console.log(errs.length ? `script errors:\n${errs.join('\n')}` : 'no script errors');

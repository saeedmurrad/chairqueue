// Checks the turn-alert rules on their own (no browser, no Firebase). Run: node scripts/test-alerts.mjs
import * as Q from '../src/lib/board.ts';
import { planAlert } from '../src/lib/alerts.ts';

const res = [];
const ok = (c, label, detail = '') => res.push(`${c ? 'PASS' : 'FAIL'}  ${label}${!c && detail ? ': ' + detail : ''}`);
const M = 60_000;
const t0 = Date.UTC(2026, 10, 28, 11, 0); // 28 Nov 2026, 11am in London
const at = (m) => t0 + m * M;

// Three barbers, twenty-minute cuts. Six walk-ins, three of them in the chairs. Sam joins online.
const setup = () => {
  let b = Q.openToday(null, t0);
  for (const id of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) b = Q.addWalkIn(b, id, t0);
  for (const id of ['b1', 'b2', 'b3']) b = Q.callNext(b, id, t0);
  return Q.join(b, 'sam', t0, 20, 'web');
};
// Runs the rules as the server would: keeps what was sent, returns the alerts in order.
const run = (b, now, sent) => { const p = planAlert(b, 'sam', now, sent.list, 'Hampton Barbers'); sent.list = p.sent; return p.send; };

{
  let b = setup();
  const sent = { list: [] };
  ok(run(b, at(1), sent) === null, 'no alert while the turn is still far off');
  b = Q.arrive(b, 'sam', at(15));
  ok(run(b, at(15), sent) === null, 'arriving early sends nothing yet');
  for (const id of ['b1', 'b2', 'b3']) { b = Q.finish(b, id, at(21)); b = Q.callNext(b, id, at(21)); }
  const a20 = run(b, at(22), sent);
  ok(a20?.stage === 'm20' && /About 20 minutes to go at Hampton Barbers/.test(a20.title), 'about 20 minutes to go', JSON.stringify(a20));
  ok(/Number 7: You’re first in line/.test(a20?.body ?? ''), 'the 20-minute alert gives the number and the place', a20?.body);
  ok(run(b, at(23), sent) === null, 'the same alert is never sent twice');
  const a10 = run(b, at(32), sent);
  ok(a10?.stage === 'm10' && /About 10 minutes/.test(a10.title) && /Please stay close/.test(a10.body), 'about 10 minutes to go (in the shop)', JSON.stringify(a10));
  const nx = run(b, at(37), sent);
  ok(nx?.stage === 'next' && /You’re next at Hampton Barbers/.test(nx.title), 'you’re next, a few minutes before the turn', JSON.stringify(nx));
  b = Q.finish(b, 'b2', at(41));
  b = Q.callNext(b, 'b2', at(41));
  const call = run(b, at(41), sent);
  ok(call?.stage === 'called' && /It’s your turn/.test(call.title) && /chair 2/.test(call.body), 'it’s your turn, with the chair', JSON.stringify(call));
  ok(run(b, at(42), sent) === null, 'nothing more once in the chair');
  b = Q.uncall(b, 'sam', at(42));
  ok(!sent.list.includes('called') || run(b, at(42), sent)?.stage !== 'called', 'an undone call does not send “your turn” again');
  b = Q.callNext(b, 'b2', at(43));
  ok(run(b, at(43), sent)?.stage === 'called', 'called again after an undo: told again');
}

{
  // The wait grows after the 10-minute alert (cuts are running long today): Sam is told the
  // new wait, and the 20 and 10 minute alerts come again as the turn gets nearer.
  let b = setup();
  const sent = { list: [] };
  b = Q.arrive(b, 'sam', at(15));
  for (const id of ['b1', 'b2', 'b3']) { b = Q.finish(b, id, at(21)); b = Q.callNext(b, id, at(21)); }
  run(b, at(22), sent);
  ok(run(b, at(32), sent)?.stage === 'm10', 'the 10-minute alert first');
  b = Q.setOptions(b, { avg: 60 }, at(33));
  const later = run(b, at(33), sent);
  ok(later?.stage === 'later' && /Your wait at Hampton Barbers has changed/.test(later.title) && /now about \d+ minutes, around/.test(later.body), 'a much longer wait is told as a change', JSON.stringify(later));
  ok(!sent.list.includes('m20') && !sent.list.includes('m10'), 'after a change the 20 and 10 minute alerts can come again', sent.list.join());
  ok(run(b, at(34), sent) === null, 'the change is told once');
  let again = null;
  for (let m = 35; m < 80 && !again; m++) again = run(b, at(m), sent);
  ok(again?.stage === 'm20', 'later, about 20 minutes to go comes again', JSON.stringify(again));
}

{
  // On the way and past the time given: one reminder of when the place lapses.
  let b = Q.openToday(null, t0);
  b = Q.addWalkIn(b, 'w1', t0);
  b = Q.callNext(b, 'b1', t0);
  for (const id of ['w2', 'w3', 'w4', 'w5', 'w6']) b = Q.addWalkIn(b, id, t0);
  b = Q.join(b, 'sam', t0, 10, 'web');
  const sent = { list: ['m20', 'm10'] };
  const late = run(b, at(12), sent);
  ok(late?.stage === 'late' && /Are you nearly at Hampton Barbers/.test(late.title) && /held until 11:20 am/.test(late.body), 'late: says when the place lapses', JSON.stringify(late));
  ok(run(b, at(13), sent)?.stage !== 'late', 'the lapse reminder is sent once');
  ok(planAlert(b, 'sam', at(25), sent.list, 'X').send === null, 'a lapsed place gets no alerts');
  ok(planAlert(b, 'nobody', at(5), [], 'X').send === null, 'no ticket, no alert');
  ok(planAlert(b, 'sam', at(5), ['bogus', 3, null], 'X').sent.every((s) => typeof s === 'string' && s !== 'bogus'), 'stored values that are not alerts are ignored');
}

{
  // The customer chooses their own time for the first alert: 45 minutes (they live further away).
  // Six walk-ins ahead with three barbers and 20-minute cuts: Sam's turn is about 40 minutes off.
  const b = Q.arrive(setup(), 'sam', at(1));
  const far = planAlert(b, 'sam', at(1), [], 'Hampton Barbers', 45);
  ok(far.send?.stage === 'm20' && /About 40 minutes to go/.test(far.send.title), 'a 45-minute choice: the first alert comes about 40 minutes out', JSON.stringify(far.send));
  ok(planAlert(b, 'sam', at(1), [], 'Hampton Barbers', 20).send === null, 'the usual 20 minutes: nothing yet at about 40 minutes out');
  ok(planAlert(b, 'sam', at(1), [], 'Hampton Barbers', 90).send?.stage === 'm20', 'any time up to 3 hours can be chosen (90 minutes)');
  ok(planAlert(b, 'sam', at(1), [], 'Hampton Barbers', 999).send === null, 'an impossible choice falls back to 20 minutes');
}

{
  // A 5-minute choice: no 20 or 10 minute alerts, just one about 5 minutes out.
  let b = setup();
  b = Q.arrive(b, 'sam', at(1));
  for (const id of ['b1', 'b2', 'b3']) { b = Q.finish(b, id, at(21)); b = Q.callNext(b, id, at(21)); }
  ok(planAlert(b, 'sam', at(22), [], 'Hampton Barbers', 5).send === null, 'a 5-minute choice: nothing at about 20 minutes out');
  ok(planAlert(b, 'sam', at(32), [], 'Hampton Barbers', 5).send === null, 'a 5-minute choice: nothing at about 10 minutes out');
  const close = planAlert(b, 'sam', at(37), [], 'Hampton Barbers', 5).send;
  ok(close !== null, 'a 5-minute choice: one alert near the turn', JSON.stringify(close));
}

console.log(res.join('\n'));
console.log(`\n${res.filter((r) => r.startsWith('PASS')).length} of ${res.length} passed`);
process.exit(res.some((r) => !r.startsWith('PASS')) ? 1 : 0);

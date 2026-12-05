// Turn alerts: which message, if any, a customer's phone should get about their place in the
// queue right now. Pure logic, shared by the server (which sends the messages) and the tests.
//
// A customer who turns alerts on is told, once each:
//   about 20 minutes to go, about 10 minutes to go, "you're next" (first in the shop, a few
//   minutes away), and "it's your turn" (called to a chair).
// If the wait grows a lot after an alert (a barber goes on break, say), they are told the new
// wait and the 20 and 10 minute alerts can come again. Someone still on their way who is past
// the time they gave is reminded once when their place lapses.
import { clockText, ord, placeOf, GRACE_MIN, type Board } from './board.ts';

export type Stage = 'm20' | 'm10' | 'next' | 'called' | 'later' | 'late';
export type Alert = { stage: Stage; title: string; body: string };
export type Plan = { send: Alert | null; sent: Stage[] };

const MIN = 60_000;
// The alerts that follow one another as a turn comes closer, in order.
const STEPS: Stage[] = ['m20', 'm10', 'next', 'called'];
const LIMIT: Partial<Record<Stage, number>> = { m20: 20, m10: 10 };
// How much longer than an alert promised the wait must become before the customer is told.
const GREW_MIN = 15;
const STAGES: Stage[] = [...STEPS, 'later', 'late'];

export const cleanSent = (raw: unknown): Stage[] => (Array.isArray(raw) ? raw.filter((s): s is Stage => STAGES.includes(s as Stage)) : []);
const about = (mins: number) => Math.max(5, Math.round(mins / 5) * 5);

export function planAlert(b: Board, id: string, now: number, sentRaw: unknown, shopName: string): Plan {
  const sent = cleanSent(sentRaw);
  const k = b.t[id];
  if (!k) return { send: null, sent };
  const shop = shopName || 'the barber';

  if (k.s === 'chair') {
    if (sent.includes('called')) return { send: null, sent };
    const s = b.staff[k.b ?? ''];
    const chair = s ? `chair ${s.chair}${s.name ? ` with ${s.name}` : ''}` : 'a free chair';
    return {
      send: { stage: 'called', title: `It’s your turn at ${shop}`, body: `Number ${k.n}: come to ${chair}. Your barber is ready for you.` },
      sent: [...new Set<Stage>([...sent, 'm20', 'm10', 'next', 'called'])],
    };
  }
  // A call that was undone puts the customer back in the line: they can be called again.
  const back = sent.includes('called') ? sent.filter((s) => s !== 'called' && s !== 'next') : sent;
  const place = placeOf(b, id, now);
  if (!place) return { send: null, sent: back };
  const { ahead, mins, at } = place;
  const onWay = k.s === 'way';

  // On the way and past the time they gave: say when the place lapses, once.
  const due = k.at + k.eta * MIN;
  if (onWay && now > due && !back.includes('late')) {
    return {
      send: { stage: 'late', title: `Are you nearly at ${shop}?`, body: `Number ${k.n}: your place is held until ${clockText(due + GRACE_MIN * MIN)}. Tap “I’m here” when you arrive${k.late ? '' : ', or “Running late” for a little more time'}.` },
      sent: [...back, 'late'],
    };
  }

  const stage: Stage | null = ahead === 0 && !onWay && mins >= 0 && mins <= 5 ? 'next' : mins >= 0 && mins <= 10 ? 'm10' : mins >= 0 && mins <= 20 ? 'm20' : null;
  const lastTop = Math.max(-1, ...back.map((s) => STEPS.indexOf(s)));

  // The wait grew well past what the last alert said: tell them, and let the alerts start over.
  const promised = lastTop >= 0 ? LIMIT[STEPS[lastTop]] : undefined;
  if (promised !== undefined && mins > promised + GREW_MIN && (stage === null || STEPS.indexOf(stage) < lastTop)) {
    return {
      send: { stage: 'later', title: `Your wait at ${shop} has changed`, body: `Number ${k.n}: it’s now about ${about(mins)} minutes, around ${clockText(at)}. We’ll tell you again when it’s nearer.` },
      sent: back.filter((s) => s === 'late'),
    };
  }
  if (!stage || STEPS.indexOf(stage) <= lastTop) return { send: null, sent: back };

  const line = ahead === 0 ? 'You’re first in line' : `You’re ${ord(ahead + 1)} in line`;
  const text: Record<'m20' | 'm10' | 'next', Alert> = {
    m20: { stage: 'm20', title: `About ${about(mins)} minutes to go at ${shop}`, body: `Number ${k.n}: ${line}. ${onWay ? 'Start making your way soon.' : 'We’ll tell you again when it’s nearer.'}` },
    m10: { stage: 'm10', title: mins <= 3 ? `Nearly your turn at ${shop}` : `About ${about(mins)} minutes to go at ${shop}`, body: `Number ${k.n}: ${line}. ${onWay ? 'Time to head to the shop, and tap “I’m here” when you arrive.' : 'Please stay close.'}` },
    next: { stage: 'next', title: `You’re next at ${shop}`, body: `Number ${k.n}: a barber will call you in a moment.` },
  };
  // Reaching a later alert counts the earlier ones as told, so they never arrive out of order.
  const told = STEPS.slice(0, STEPS.indexOf(stage) + 1);
  return { send: text[stage], sent: [...new Set<Stage>([...back, ...told])] };
}

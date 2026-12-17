// The "how it works" guide for staff. Once someone signs in to a staff page (the owner, a shop
// admin, a barber or the front desk), a card offers the walk-through film made for them: the
// whole film for the owner and shop admins, the barbers' sections for barbers and the desk.
// Closing the card shrinks it to a one-line link, so the guide is always one tap away.
// The invite message the owner sends to a new staff login uses the same links.
import * as cloud from './cloud';
import { esc } from './store';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export type Who = 'owner' | 'admin' | 'barber' | 'desk';
const isTeam = (w: Who) => w === 'barber' || w === 'desk';
export const guideUrl = (w: Who, abs = false) => `${abs ? location.origin : ''}${base}/how-it-works/shop/${isTeam(w) ? '?for=barber' : ''}`;
export const signInUrl = (w: Who, abs = false) => `${abs ? location.origin : ''}${base}/${w === 'owner' || w === 'admin' ? 'admin/live/' : 'barber/'}`;

const seenKey = (uid: string) => `cq-guide-closed-v1:${uid}`;

function card(w: Who, uid: string, closed: boolean): string {
  const owner = !isTeam(w);
  if (closed) return `<a class="u-guide u-guide--slim" href="${guideUrl(w)}"><span aria-hidden="true">▶</span> How ChairQueue works<span class="u-guide__more" data-guide-open>Show</span></a>`;
  return `<section class="u-guide" aria-labelledby="u-guide-h">
    <span class="u-guide__play" aria-hidden="true">▶</span>
    <div class="u-guide__txt">
      <h2 id="u-guide-h">${owner ? 'New here? See everything ChairQueue does' : 'New here? See how your day works'}</h2>
      <p>${owner
        ? 'A short film in sections: how customers join and move up the queue, the front desk, barbers’ phones, the TV, takings and reports, and your prices. Watch one section at a time.'
        : 'Short clips: how customers join, how the queue moves, calling the next number when your chair is free, breaks, and the haircut a customer chose.'}
        Prefer reading? <button type="button" class="u-link" data-open-staff-guide="${w === 'barber' ? 'barbers' : w === 'desk' ? 'desk' : w === 'admin' ? 'owners' : 'super'}">Open the staff guide</button>.</p>
    </div>
    <div class="u-guide__acts">
      <a class="u-btn u-btn--primary" href="${guideUrl(w)}">Watch how it works</a>
      <button type="button" class="u-btn" data-guide-close aria-label="Close this card">Not now</button>
    </div>
  </section>`;
}

// Puts the card after the page's status line, for staff accounts only. Customers never see it.
export function mountGuide(): void {
  const status = document.querySelector<HTMLElement>('.u-status');
  if (!status) return;
  const box = document.createElement('div');
  box.className = 'u-guide-box';
  status.after(box);
  let uid = '', who: Who | null = null;
  const draw = () => {
    if (!who) { box.innerHTML = ''; return; }
    let closed = false;
    try { closed = localStorage.getItem(seenKey(uid)) === '1'; } catch { /* private mode */ }
    box.innerHTML = notice + card(who, esc(uid), closed);
  };
  // The partner agreement: a shop admin is asked to sign it; the owner is told when one is
  // waiting for their countersignature.
  let notice = '';
  const checkAgreement = async (w: Who, shop: string) => {
    notice = '';
    if (w !== 'owner' && w !== 'admin') return;
    try {
      const list = (await cloud.listAgreements(w === 'admin' ? shop : undefined)).filter((x) => x.status !== 'withdrawn');
      const href = `${base}/agreement/`;
      if (w === 'admin') {
        const waiting = list.find((x) => x.status === 'sent');
        const done = list.find((x) => x.status === 'signed' || x.status === 'active');
        notice = waiting ? `<a class="u-guide u-guide--slim u-guide--sign" href="${href}"><span aria-hidden="true">✍</span> Your partner agreement is ready to sign<span class="u-guide__more">Read and sign</span></a>`
          : done ? `<a class="u-guide u-guide--slim" href="${href}"><span aria-hidden="true">✓</span> Your partner agreement, signed ${esc(new Date(done.signed?.at ?? 0).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' }))}<span class="u-guide__more">View</span></a>` : '';
      } else {
        const n = list.filter((x) => x.status === 'signed').length;
        notice = n ? `<a class="u-guide u-guide--slim u-guide--sign" href="${href}"><span aria-hidden="true">✍</span> ${n} partner ${n === 1 ? 'agreement is' : 'agreements are'} signed and waiting for your countersignature<span class="u-guide__more">Open</span></a>` : '';
      }
    } catch { /* no agreements to show */ }
  };
  box.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const flip = (v: boolean) => { try { if (v) localStorage.setItem(seenKey(uid), '1'); else localStorage.removeItem(seenKey(uid)); } catch { /* private mode */ } draw(); };
    if (t.closest('[data-guide-close]')) flip(true);
    else if (t.closest('[data-guide-open]')) { e.preventDefault(); flip(false); }
  });
  cloud.onAccount(async (a) => {
    if (!a) { uid = ''; who = null; notice = ''; draw(); return; }
    const me = await cloud.whoAmI().catch(() => null);
    if (a.uid !== cloud.currentUid()) return; // signed out or switched while we asked
    uid = a.uid;
    who = me?.role === 'owner' ? 'owner' : me?.role === 'staff' && me.staff ? me.staff.role : null;
    draw();
    if (who) { await checkAgreement(who, me?.staff?.shop ?? ''); if (a.uid === uid) draw(); }
  });
}

// The message the owner sends to someone they have just given a login.
export function inviteText(o: { name: string; email: string; who: Who; shop: string; setLink: boolean }): string {
  const what = o.who === 'admin' ? `a shop owner login for ${o.shop}` : o.who === 'barber' ? `a barber login at ${o.shop}` : `a front desk login at ${o.shop}`;
  return [
    `Hi ${o.name},`,
    '',
    `You now have ${what} on ChairQueue, our walk-in queue.`,
    '',
    `1. Sign in here: ${signInUrl(o.who, true)}`,
    `   Your email: ${o.email}`,
    o.setLink
      ? '   Your password: we have emailed you a link to choose your own. If you cannot find it, tap “Forgot password” on the sign-in page.'
      : '   Your password: the one I gave you. To choose your own, tap “Forgot password” on the sign-in page.',
    '',
    `2. See how it works, in short sections: ${guideUrl(o.who, true)}`,
    ...(o.who === 'admin' ? ['', `3. Read and sign your ChairQueue partner agreement: ${location.origin}${base}/agreement/`] : []),
    '',
    'Any questions, just ask.',
  ].join('\n');
}

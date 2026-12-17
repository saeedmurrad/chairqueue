// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';
import { writeFile } from 'node:fs/promises';

// The shops the super admin has added from the Super admin screen live in the database
// (/shops), not in src/data/site.ts. Read them now, so each gets its pages in this build.
// Shop details are public (every page reads them), so no login is needed. Without a connection
// or a project the build carries on with the shops in site.ts alone.
const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');
async function addedShops() {
  const project = process.env.PUBLIC_FB_PROJECT_ID ?? env.PUBLIC_FB_PROJECT_ID;
  if (!project || process.env.CQ_NO_SHOP_FETCH) return [];
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/shops?pageSize=300`, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    /** @type {(f: any, k: string, max: number) => string} */
    const str = (f, k, max) => String(f?.[k]?.stringValue ?? '').slice(0, max);
    return ((await r.json()).documents ?? []).map((/** @type {any} */ d) => {
      const f = d.fields ?? {};
      return { id: d.name.split('/').pop(), name: str(f, 'name', 40), area: str(f, 'area', 40), place: str(f, 'place', 160), phone: str(f, 'phone', 24), hours: str(f, 'hours', 200), directionsUrl: str(f, 'directionsUrl', 300), website: str(f, 'website', 200), status: str(f, 'status', 10) || 'live' };
    }).filter((/** @type {{ id: string, name: string }} */ s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id) && s.name);
  } catch (e) {
    console.warn(`[shops] Could not read the added shops (${e instanceof Error ? e.message : e}); building with the shops in site.ts only.`);
    return [];
  }
}
const added = await addedShops();
if (added.length) console.log(`[shops] ${added.length} shop record(s) read from the database.`);
// Notes which shops (and their status) this build was made with, as /cq-shops.txt, so the
// "Publish new shops" job (.github/workflows) only publishes again when that list changes.
/** @type {import('astro').AstroIntegration} */
const shopList = {
  name: 'cq-shop-list',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      if (!added.length) return;
      const lines = [...added].sort((x, y) => (x.id < y.id ? -1 : 1)).map((s) => `${s.id} ${s.status}\n`).join('');
      await writeFile(new URL('cq-shops.txt', dir), lines);
    },
  },
};

// ChairQueue on GitHub Pages, at its own address: https://chairqueue.com/
// (public/CNAME tells GitHub Pages the address; chairqueue.co.uk and the old
// chairqueue.snatech.co.uk forward there.)
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://chairqueue.com',
  base: process.env.BASE_PATH ?? '/',
  trailingSlash: 'always',
  vite: { define: { __CQ_ADDED_SHOPS__: JSON.stringify(added) } },
  // Staff screens (queue desk, barber panel, shop TV, door poster) stay out of the sitemap.
  // /hampton-barbers/ only forwards to the shop's own site, hamptonbarbers.uk.
  integrations: [shopList, sitemap({ filter: (page) => !/\/(admin|barber|board|poster|hampton-barbers)\//.test(page) })],
});

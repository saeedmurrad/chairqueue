// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// ChairQueue on GitHub Pages, at its own address: https://chairqueue.com/
// (public/CNAME tells GitHub Pages the address; chairqueue.co.uk and the old
// chairqueue.snatech.co.uk forward there.)
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://chairqueue.com',
  base: process.env.BASE_PATH ?? '/',
  trailingSlash: 'always',
  // Staff screens (queue desk, barber panel, shop TV, door poster) stay out of the sitemap.
  // /hampton-barbers/ only forwards to the shop's own site, hamptonbarbers.uk.
  integrations: [sitemap({ filter: (page) => !/\/(admin|barber|board|poster|hampton-barbers)\//.test(page) })],
});

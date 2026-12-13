// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// ChairQueue on GitHub Pages, at its own address: https://chairqueue.snatech.co.uk/
// (public/CNAME tells GitHub Pages the address; the old saeedmurrad.github.io/chairqueue/
// links, such as printed posters, are sent on to it by GitHub.)
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://chairqueue.snatech.co.uk',
  base: process.env.BASE_PATH ?? '/',
  trailingSlash: 'always',
  // Staff screens (queue desk, barber panel, shop TV, door poster) stay out of the sitemap.
  // /hampton-barbers/ only forwards to the shop's own site, hamptonbarbers.uk.
  integrations: [sitemap({ filter: (page) => !/\/(admin|barber|board|poster|hampton-barbers)\//.test(page) })],
});

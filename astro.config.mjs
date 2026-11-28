// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// ChairQueue on GitHub Pages: https://saeedmurrad.github.io/chairqueue/
// On its own domain later: SITE_URL=https://example.com BASE_PATH=/ npm run build
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://saeedmurrad.github.io',
  base: process.env.BASE_PATH ?? '/chairqueue',
  trailingSlash: 'always',
  // Staff screens (queue desk, barber panel, shop TV, door poster) stay out of the sitemap.
  integrations: [sitemap({ filter: (page) => !/\/(admin|barber|board|poster)\//.test(page) })],
});

import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  // Production origin; drives canonical, OG and sitemap URLs.
  site: 'https://cursgen.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap({
    filter: (page) => !page.includes('/404'),
    lastmod: new Date(),
  })],
});

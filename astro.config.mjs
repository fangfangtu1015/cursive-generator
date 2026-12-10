import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/data/site.mjs';

// https://astro.build/config
export default defineConfig({
  // Production origin; drives canonical, OG and sitemap URLs.
  site: 'https://cursgen.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap({
  filter: (page) => !page.includes('/404'),
  serialize: (item) => {
    const path = new URL(item.url).pathname;
    const fresh = {
      '/blog/': '2026-12-10',
      '/blog/why-cursive-text-looks-different-on-iphone-and-android/': '2026-12-10',
    };
    return { ...item, lastmod: fresh[path] ?? SITE.updated };
  },
})],
});

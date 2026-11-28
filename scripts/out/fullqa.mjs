import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = process.env.QA_BASE ?? 'http://localhost:4321';
const routes = fs.readdirSync('dist', { recursive: true })
  .filter((f) => typeof f === 'string' && f.endsWith('index.html'))
  .map((f) => '/' + f.split(path.sep).join('/').replace(/index\.html$/, ''))
  .sort();

const browser = await chromium.launch({ executablePath: EXE });
const issues = [];
const seenTitles = new Map();
const seenDescs = new Map();
let checkedLinks = 0;

for (const route of routes) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const consoleErrs = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => consoleErrs.push('PAGEERROR ' + e.message.slice(0, 160)));
  const res = await page.goto(BASE + route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    const imgs = [...document.images];
    imgs.forEach((img) => { img.loading = 'eager'; });
    await Promise.all(imgs.map((img) => new Promise((ok) => {
      if (img.complete && img.naturalWidth) return ok();
      img.addEventListener('load', ok, { once: true });
      img.addEventListener('error', ok, { once: true });
      setTimeout(ok, 4000);
    })));
  });
  const data = await page.evaluate(() => {
    const txt = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const h1 = [...document.querySelectorAll('h1')].map(txt);
    const h2 = [...document.querySelectorAll('h2')].map(txt);
    const lds = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
    const faqLd = lds.find((x) => x['@type'] === 'FAQPage');
    const postLd = lds.find((x) => x['@type'] === 'BlogPosting');
    const crumbLd = lds.find((x) => x['@type'] === 'BreadcrumbList');
    return {
      title: document.title,
      desc: document.querySelector('meta[name="description"]')?.content ?? '',
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? '',
      ogImage: document.querySelector('meta[property="og:image"]')?.content ?? '',
      twImage: document.querySelector('meta[name="twitter:image"]')?.content ?? '',
      ogType: document.querySelector('meta[property="og:type"]')?.content ?? '',
      h1, h2,
      faqVisible: [...document.querySelectorAll('.faq-item')].map((el) => ({
        q: txt(el.querySelector('.faq-q')),
        a: txt(el.querySelector('.faq-answer')),
      })),
      faqLd: faqLd ? faqLd.mainEntity.map((q) => ({ q: q.name, a: q.acceptedAnswer.text.replace(/\s+/g, ' ').trim() })) : null,
      postLd: postLd ? { headline: postLd.headline, published: postLd.datePublished, modified: postLd.dateModified, image: postLd.image } : null,
      crumbLd: crumbLd ? crumbLd.itemListElement.map((c) => c.name) : null,
      crumbVisible: [...document.querySelectorAll('.crumbs li')].map(txt),
      links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
      imgs: [...document.querySelectorAll('img')].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })),
      overflow: document.documentElement.scrollWidth > innerWidth + 2,
    };
  });

  if (res.status() !== 200) issues.push(`${route} HTTP ${res.status()}`);
  if (consoleErrs.length) issues.push(`${route} console: ${consoleErrs.join(' | ')}`);
  if (data.h1.length !== 1) issues.push(`${route} h1=${data.h1.length}`);
  if (data.h1.length === 1 && data.h2.includes(data.h1[0])) issues.push(`${route} H1 repeats as H2: ${data.h1[0]}`);
  if (data.overflow) issues.push(`${route} overflow at 1440`);
  if (!data.desc) issues.push(`${route} missing description`);
  if (!data.canonical) issues.push(`${route} missing canonical`);
  if (data.canonical.includes('undefined')) issues.push(`${route} canonical undefined`);
  if (!data.ogImage || !data.twImage) issues.push(`${route} missing og/twitter image`);
  if (seenTitles.has(data.title)) issues.push(`${route} duplicate title with ${seenTitles.get(data.title)}`);
  seenTitles.set(data.title, route);
  if (seenDescs.has(data.desc)) issues.push(`${route} duplicate description with ${seenDescs.get(data.desc)}`);
  seenDescs.set(data.desc, route);

  if (data.faqLd) {
    if (data.faqLd.length !== data.faqVisible.length) issues.push(`${route} FAQ schema ${data.faqLd.length} vs visible ${data.faqVisible.length}`);
    for (let i = 0; i < Math.min(data.faqLd.length, data.faqVisible.length); i++) {
      if (data.faqLd[i].q !== data.faqVisible[i].q) issues.push(`${route} FAQ q${i} mismatch: "${data.faqLd[i].q}" vs "${data.faqVisible[i].q}"`);
      if (data.faqLd[i].a.replace(/\s+/g, '') !== data.faqVisible[i].a.replace(/\s+/g, '')) issues.push(`${route} FAQ a${i} mismatch`);
    }
  } else if (data.faqVisible.length) issues.push(`${route} visible FAQ without schema`);

  if (data.postLd) {
    if (data.postLd.headline !== data.h1[0]) issues.push(`${route} BlogPosting headline "${data.postLd.headline}" != H1 "${data.h1[0]}"`);
    if (data.ogType !== 'article') issues.push(`${route} og:type ${data.ogType}`);
  } else if (data.ogType === 'article') issues.push(`${route} article og:type without BlogPosting`);
  if (data.crumbLd && data.crumbLd.length !== data.crumbVisible.length) issues.push(`${route} breadcrumb schema ${data.crumbLd.length} vs visible ${data.crumbVisible.length}`);
  if (data.imgs.some((i) => !i.ok)) issues.push(`${route} broken image`);

  for (const href of data.links) {
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('http')) continue;
    const u = new URL(href, BASE + route);
    if (u.origin !== BASE) continue;
    const p = decodeURIComponent(u.pathname);
    let file;
    if (p.endsWith('/')) file = path.join('dist', p, 'index.html');
    else file = path.join('dist', p);
    checkedLinks++;
    if (!fs.existsSync(file)) issues.push(`${route} broken link ${href} -> ${file}`);
    if (!p.endsWith('/') && !path.extname(p)) issues.push(`${route} link without trailing slash ${href}`);
  }
  await page.close();
}

const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
for (const route of routes) {
  await page.goto(BASE + route, { waitUntil: 'networkidle' });
  const o = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth + 2, w: document.documentElement.scrollWidth }));
  if (o.overflow) issues.push(`${route} overflow at 390 (${o.w})`);
}
await page.close();
await browser.close();

console.log(`routes=${routes.length} internalLinks=${checkedLinks} issues=${issues.length}`);
for (const i of issues) console.log(' - ' + i);

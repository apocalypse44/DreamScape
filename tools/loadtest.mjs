// Re-measure hosted load times: cd to a folder with 'npm i playwright && npx playwright install firefox webkit', then node <path>/tools/loadtest.mjs
// Headed on purpose: headless browsers render WebGL in software and inflate the warmup phase.
// Cold (fresh profile) vs warm (reload, HTTP cache) load timings of the hosted game per browser.
import { chromium, firefox, webkit } from 'playwright';
import fs from 'node:fs';

const URL = 'https://dreamscape-v1.hro24.workers.dev/';
const WARM = 2;
const browsers = [
  ['Chrome', chromium, { channel: 'chrome' }],
  ['Edge', chromium, { channel: 'msedge' }],
  ['Firefox (PW build)', firefox, {}],
  ['WebKit/Safari engine', webkit, {}],
];

const init = () => {
  window.__phases = {};
  const t0 = performance.now();
  new MutationObserver(() => {
    const p = document.getElementById('intro')?.dataset.loadPhase;
    if (p && !(p in window.__phases)) window.__phases[p] = Math.round(performance.now());
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-load-phase'] });
};

async function measure(page, label) {
  let reqs = 0, codes = {};
  const onResp = r => { reqs++; codes[r.status()] = (codes[r.status()] || 0) + 1; };
  page.on('response', onResp);
  const start = Date.now();
  if (label === 'cold') await page.goto(URL, { waitUntil: 'load', timeout: 180000 });
  else await page.reload({ waitUntil: 'load', timeout: 180000 });
  let ready = true;
  await page.waitForFunction(() => window.__phases?.ready, null, { timeout: 240000, polling: 100 }).catch(() => (ready = false));
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const res = performance.getEntriesByType('resource');
    const big = res.map(r => [r.name.replace(location.origin, ''), r.transferSize, r.encodedBodySize, Math.round(r.duration)])
      .sort((a, b) => b[2] - a[2]).slice(0, 15);
    return {
      dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd),
      fcp: fcp ? Math.round(fcp.startTime) : null, phases: window.__phases,
      transferMB: +(res.reduce((s, r) => s + r.transferSize, 0) / 1e6).toFixed(1),
      bodyMB: +(res.reduce((s, r) => s + r.encodedBodySize, 0) / 1e6).toFixed(1),
      resources: res.length, big,
    };
  });
  page.off('response', onResp);
  return { label, wall: Date.now() - start, ready, reqs, codes, ...m };
}

const out = [];
for (const [name, type, opts] of browsers) {
  let b;
  try { b = await type.launch({ headless: false, ...opts }); } catch (e) { console.log(name, 'launch failed', e.message.split('\n')[0]); continue; }
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  for (const label of ['cold', ...Array(WARM).fill('warm')]) {
    try {
      const r = await measure(page, label);
      out.push({ browser: name, ...r, errs: errs.splice(0) });
      console.log(name, label, JSON.stringify({ wall: r.wall, fcp: r.fcp, dcl: r.dcl, load: r.load, phases: r.phases, ready: r.ready, MB: r.transferMB, body: r.bodyMB, reqs: r.reqs, codes: r.codes }));
    } catch (e) { console.log(name, label, 'FAILED', e.message.split('\n')[0]); }
  }
  await b.close();
}
fs.writeFileSync('loadtest-results.json', JSON.stringify(out, null, 1));

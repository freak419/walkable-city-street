// Shared by the checks: Playwright (set WC_NODE_PATH to a folder that has it), one software-rendered Chromium, a result line printer.
import { createRequire } from 'module';
const require = createRequire(process.env.WC_NODE_PATH || import.meta.url);
export const { chromium } = require('playwright');
export const GL = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, DESK = { viewport: { width: 1280, height: 800 } };
let fails = 0;
export const check = (ok, name, detail = '') => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); return ok; };
export const done = async b => { if (b) await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0); };
export const ready = (p, t = 300000) => p.waitForFunction(() => window.__town, null, { timeout: t });
/* links in the samples go to example.com: answer every request that is not the page under test here, so no test leaves this machine */
export const fence = (ctx, base = '') => ctx.route(u => !(u.href.startsWith('http://127.0.0.1') || (base && u.href.startsWith(new URL(base).origin))), r => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>stand-in</title>' }));
/* walk to a building in fixed steps without drawing, and say where the visitor ended up */
export const walk = (p, slug) => p.evaluate(async slug => { const t = window.__town, s = t.sites.find(x => x.slug === slug); t.walkTo(slug); let n = 0; while (t.walking && n < 900) { t.frameStep(.05); n++; if (n % 40 === 0) await new Promise(r => setTimeout(r, 0)); } for (let i = 0; i < 4; i++) t.frameStep(.05);
  const o = document.querySelector('#open'); return { frames: n, dist: +Math.hypot(s.doorW.x - t.player.pos.x, s.doorW.z - t.player.pos.z).toFixed(2), near: t.near && t.near.slug, cardName: document.querySelector('#card .name')?.textContent || '', href: o ? o.getAttribute('href') : '', facing: +Math.cos(t.player.yaw - s.yaw).toFixed(2) }; }, slug);

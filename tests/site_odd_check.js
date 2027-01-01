// Addresses nobody should type, and what a failed download leaves on the page. NODE_PATH=$(npm root -g) node tests/site_odd_check.js [url]
const { chromium } = require('playwright'); const U = process.argv[2] || 'https://yasumorishima.github.io/mlb-bat-tracking-dashboard/';
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('NG', m); } };
(async () => {
  const b = await chromium.launch(), page = async () => { const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ja-JP' })).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); return p; };
  const text = p => p.evaluate(s => document.querySelector(s).innerText.trim(), '#page'), odd = async h => { const p = await page(); await p.goto(U + h); await p.waitForTimeout(1500); const t = await text(p); ok(!p.errs.length && t.length > 30 && !/undefined|NaN|\[object|native code|読み込/.test(t), `${h} ${p.errs} ${t.slice(0, 60)}`); await p.context().close(); };
  for (const h of ['#constructor', '#rank?t=constructor', '#team?v=build&tm=constructor', '#wbc?w=constructor', '#compare?b=abc', '#compare?constructor=1']) await odd(h);
  const p = await page(); await p.goto(`${U}#compare?b=660271.660271.592450`); await p.waitForSelector('.pill'); ok(await p.locator('.picked .pill:not(.avg)').count() === 2, 'the same player twice is shown once');
  // six batters on a phone (two rows): drawing while the picture has no height (page being changed) asked for a height of -3
  { const q = await (await b.newContext({ viewport: { width: 360, height: 740 }, locale: 'ja-JP' })).newPage(), gl = []; q.on('console', m => { if (/GL_INVALID/.test(m.text())) gl.push(m.text()); }); await q.goto(`${U}#compare`); await q.waitForFunction(async () => { const s = (await import('./stage.js')).stage(); return s.rows > 1 && s.host && s.host.clientHeight > 0; });
    const drew = await q.evaluate(async () => { const s = (await import('./stage.js')).stage(), h = s.host; h.style.display = 'none'; s.draw(0); s.r.getContext().finish(); h.style.display = ''; let n = 0; const old = s.r.render; s.r.render = function (...a) { n++; return old.apply(this, a); }; s.draw(0); s.r.render = old; return n; }); await q.waitForTimeout(800);
    ok(!gl.length && drew > 1, `picture without height: ${gl[0] || ''} ${drew}`); }
  await b.close(); console.log(bad ? `${bad} of ${n} NG` : `${n} ok`); process.exit(bad ? 1 : 0);
})();

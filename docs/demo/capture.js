// Captures demo frames of the static site (Playwright, Chromium).
// Usage: NODE_PATH=$(npm root -g) node docs/demo/capture.js [url]   (writes f_1..6.png into the current directory)
// Default url = the GitHub Pages site. Then: python docs/demo/make_gif.py <dir with f_*.png>
const { chromium } = require('playwright');
const URL = process.argv[2] || 'https://yasumorishima.github.io/mlb-bat-tracking-dashboard/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, locale: 'ja-JP' });
  const shot = async n => { await p.waitForTimeout(800); await p.screenshot({ path: `f_${n}.png` }); console.log('shot', n); };
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForSelector('.js-plotly-plot', { timeout: 60000 });
  await p.click('.lang button[data-lang=ja]');
  await shot(1);
  await p.locator('#controls select').nth(0).selectOption('2025');
  await p.waitForSelector('.js-plotly-plot');
  await shot(2);
  await p.locator('#tab select').first().selectOption('attack_angle');
  await shot(3);
  await p.locator('#tabs button').nth(1).click();
  const inp = p.locator('#tab .msbox input').first();
  for (const q of ['Ohtani', 'Judge', 'Soto']) {
    await inp.click(); await inp.fill(q); await p.waitForTimeout(200);
    await p.locator('#tab .mslist .it').first().dispatchEvent('mousedown'); await p.waitForTimeout(300);
  }
  await inp.evaluate(e => e.blur());
  await p.evaluate(() => window.scrollTo(0, 300));
  await shot(4);
  await p.locator('#tabs button').nth(2).click();
  await p.evaluate(() => window.scrollTo(0, 260));
  await shot(5);
  await p.locator('#tabs button').nth(3).click();
  await p.evaluate(() => window.scrollTo(0, 330));
  await shot(6);
  await b.close();
})();

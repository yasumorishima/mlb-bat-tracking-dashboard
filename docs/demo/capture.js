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
  await p.waitForSelector('.lp-row');
  await shot(1);
  await p.fill('.find input', '大谷'); await p.keyboard.press('Enter');
  await p.locator('.lp-row.on').waitFor();
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 400); });
  await shot(2);
  await p.evaluate(() => scrollTo(0, 0));
  await p.click('.chips button >> nth=1');
  await shot(3);
  await p.click('#tabs a >> nth=1'); await p.waitForSelector('circle.mk');
  await shot(4);
  await p.click('#tabs a >> nth=2'); await p.waitForSelector('.lp-row'); await p.click('.chips button >> nth=0');
  await shot(5);
  await p.click('#tabs a >> nth=3'); await p.waitForSelector('.nation');
  await shot(6);
  await b.close();
})();

// Films the static site (Playwright, Chromium): the swings frame by frame, then the ranking.
// Usage: NODE_PATH=$(npm root -g) node docs/demo/capture.js <dir> [url]   (default url = the GitHub Pages site)
// Then: python docs/demo/make_gif.py <dir>
const { chromium } = require('playwright');
const DIR = process.argv[2], URL = process.argv[3] || 'https://yasumorishima.github.io/mlb-bat-tracking-dashboard/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 720 }, locale: 'ja-JP', colorScheme: 'dark' });
  const film = async (n, hash, zs) => {
    await p.goto(URL + hash); await p.reload(); await p.waitForFunction(() => window.show3d && show3d(), null, { timeout: 60000 });
    for (let i = 0; i < zs.length; i++) { await p.evaluate(z => show3d().seek(z), zs[i]); await p.screenshot({ path: `${DIR}/f_${n}_${String(i).padStart(2, '0')}.png` }); }
  };
  const run = (k, end = 1) => Array.from({ length: k }, (_, i) => i / (k - 1) * end);
  await film(1, '#compare', run(16));
  await film(2, '#compare?v3=angle', run(8));
  await film(3, '#compare?v3=tilt', run(8));
  await film(4, '#compare?v3=place', run(8));
  await p.goto(URL + '#rank'); await p.waitForSelector('.lp-row'); await p.screenshot({ path: `${DIR}/f_5_00.png` });
  await p.setViewportSize({ width: 390, height: 844 }); await film('phone', '#compare', [0.62]);
  await b.close();
})();

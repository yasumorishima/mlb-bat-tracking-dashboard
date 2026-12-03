// Captures demo frames of the live app (Playwright, Chromium). Usage: NODE_PATH=$(npm root -g) node docs/demo/capture.js  (writes f_1..7.png into the current directory)
// Then: python docs/demo/make_gif.py <dir with f_*.png>
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport:{width:1280,height:800}, deviceScaleFactor:1});
  const shot = async n => { await p.screenshot({path:`f_${n}.png`}); console.log('shot',n); };
  await p.goto('https://yasumorishima-mlb-bat-tracking.streamlit.app/~/+/', {timeout:90000});
  await p.waitForTimeout(20000);
  await p.locator('[data-testid="stExpandSidebarButton"], [data-testid="stSidebarCollapsedControl"] button').first().click();
  await p.waitForTimeout(1500);
  await p.getByText('🇯🇵 日本語').click(); await p.waitForTimeout(6000);
  await shot(1);
  const sb = p.locator('[data-testid="stSidebar"]');
  await sb.locator('[data-testid="stSelectbox"]').first().click(); await p.waitForTimeout(1000); await shot(2);
  await p.locator('[role="option"]').filter({hasText:'2025'}).first().click(); await p.waitForTimeout(800);
  await sb.locator('button[kind="primary"]').first().hover(); await shot(3);
  await sb.locator('button[kind="primary"]').first().click();
  for (let i=0;i<20;i++){ await p.waitForTimeout(3000); if (await p.locator('[data-testid="stStatusWidget"]').count()==0) break; }
  await p.waitForTimeout(3000); await shot(4);
  const main = p.locator('[data-testid="stMain"], section.main').first();
  await main.locator('[data-testid="stSelectbox"]').first().click(); await p.waitForTimeout(1000);
  const opts = await p.locator('[role="option"]').allInnerTexts(); console.log('opts',opts);
  await shot(5);
  await p.locator('[role="option"]').nth(1).click();
  await p.waitForTimeout(6000); await shot(6);
  await p.mouse.move(700,500); await p.mouse.wheel(0,400); await p.waitForTimeout(2000); await shot(7);
  await b.close();
})();

// Drives every control of the site in Chromium (not run by CI).
// NODE_PATH=$(npm root -g) node tests/site_browser_check.js [url]   default: http://localhost:8791/ (see CLAUDE.md, How to run)
const {chromium}=require('playwright');const U=process.argv[2]||'http://localhost:8791/';let bad=0,n=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('NG',m)}};
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1280,height:800},locale:'ja-JP'});const p=await c.newPage();
p.on('console',m=>{if(m.type()==='error'){bad++;console.log('console',m.text())}});p.on('pageerror',e=>{bad++;console.log('ERR',e.message)});
const T=s=>p.locator(s).first().innerText();
await p.goto(U);await p.waitForSelector('.lp-row');
// search in Japanese, Latin w/o accents, IME-safe Enter
await p.fill('.find input','大谷');await p.keyboard.press('Enter');await p.waitForSelector('.lp-row.on');ok((await T('.lp-row.on')).includes('大谷翔平'),'find ja');ok(p.url().includes('f=660271'),'hash f');
await p.fill('.find input','rodriguez jul');ok((await T('.list button')).includes('Julio Rodríguez'),'fold');await p.keyboard.press('Escape');
await p.fill('.find input','zzzz');ok((await T('.list')).includes('見つかりません'),'none');await p.keyboard.press('Escape');
// metric, order
for(const m of await p.locator('.chips button').allInnerTexts()){await p.click(`.chips button:has-text("${m}")`);ok((await p.locator('.lp button.lp-row').count())>=20,m);
 for(const i of [1,0]){await p.locator('.seg').nth(2).locator('button').nth(i).click();const v=(await p.locator('.lp button.lp-row:not(.on) .lp-val').allInnerTexts()).map(parseFloat);const s=[...v].sort((a,b)=>i?a-b:b-a);ok(v.join()===s.join(),m+' order'+i);
  const h=await T('.head h1');ok(h.startsWith((await p.locator('.lp-name').first().evaluate(e=>e.firstChild.textContent))),m+' headline '+h);}}
// stem geometry: length proportional to difference from the average
await p.click('.chips button >> nth=0');const geo=await p.evaluate(()=>{const a=parseFloat(document.querySelector('.lp-avg-t').textContent.match(/[\d.]+/)[0]);return [...document.querySelectorAll('.lp button.lp-row')].map(r=>[parseFloat(r.querySelector('.lp-val').textContent)-a,parseFloat(r.querySelector('.lp-stem').style.width)])});
const k=geo.map(g=>g[1]/g[0]);ok(Math.max(...k)/Math.min(...k)<1.05,'stem ratio '+Math.min(...k)+' '+Math.max(...k));
// filters
await p.click('summary:has-text("絞り込み")');await p.selectOption('.filters select >> nth=0','LAD');ok(await p.locator('details[data-k=filters]').evaluate(e=>e.open),'stays open');ok((await T('.head p')).includes('ドジャース'),'scope');
await p.selectOption('.filters select >> nth=1','L');await p.selectOption('.filters select >> nth=2',{label:'🇰🇷 韓国'});ok((await p.locator('#page').innerText()).includes('Hyeseong Kim'),'kor lad');
await p.selectOption('.filters select >> nth=1','R');ok((await p.locator('.alert').count())===1,'nobody');await p.click('text=絞り込みを外す');ok((await p.locator('.alert').count())===0,'reset');
// row -> compare, back
await p.locator('.lp button.lp-row').nth(4).click();ok((await p.locator('.pill').count())===4,'to compare');await p.goBack();await p.waitForSelector('.lp-row');ok((await p.locator('.tabs a.on').innerText())==='ランキング','back');
await p.goForward();await p.waitForSelector('.pill');for(const q of ['Soto','Trout']){await p.fill('.find input',q);await p.keyboard.press('Enter');await p.waitForTimeout(80)}ok((await p.locator('.pill').count())===6&&(await p.locator('.find').count())===0,'six max');
for(let i=0;i<6;i++)await p.locator('.pill button').first().click();ok((await T('.alert')).includes('選手を加え'),'empty');
// tooltips, resize
await p.goto(U+'#compare');await p.waitForSelector('circle.mk');await p.hover('circle.mk >> nth=0',{force:true});ok(await p.locator('#tip').isVisible(),'tip');
await p.setViewportSize({width:600,height:800});await p.waitForTimeout(300);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.chart')].every(c=>c.firstChild.getBoundingClientRect().width<=c.clientWidth+1)),'resize');await p.setViewportSize({width:1280,height:800});
for(const y of ['2025年','2024年']){await p.click(`button:has-text("${y}")`);await p.waitForSelector('circle.mk');ok(!(await p.locator('.alert').count()),y)}
// Muncy: two different people
await p.goto(U+'#compare?b=571970.691777');await p.reload();await p.waitForSelector('circle.mk');ok(new Set(await p.locator('.st-rows').first().locator('b').allInnerTexts()).size===2,'muncy');
// teams
await p.goto(U+'#team');await p.waitForSelector('table');await p.click('th button:has-text("防御率")');const e=(await p.locator('tbody tr td:nth-child(9)').allInnerTexts()).map(Number);ok(e.join()===[...e].sort((a,b)=>a-b).join()&&e.length===30,'era sort');
await p.locator('.lp button.lp-row').first().click();await p.waitForSelector('td select');await p.selectOption('td select >> nth=0',{index:1});await p.selectOption('td select >> nth=1',{index:1});ok((await T('.alert')).includes('2か所'),'dup');ok(p.url().includes('ls='),'ls');await p.reload();await p.waitForSelector('td select');ok((await p.locator('.alert').count())===1,'ls kept');await p.click('text=はじめの打線に戻す');ok((await p.locator('.alert').count())===0,'ls back');
for(const o of await p.locator('.fld select option').evaluateAll(x=>x.map(q=>q.value))){await p.selectOption('.fld select',o);const v=await p.locator('td select').evaluateAll(x=>x.map(q=>q.value));if(new Set(v).size!==9)ok(false,'dup default '+o);}
// wbc
await p.goto(U+'#wbc');await p.waitForSelector('.nation');const before=await p.locator('.nation:has-text("日本") summary b').first().innerText();await p.click('.nation:has-text("日本") summary');await p.locator('.nation:has-text("日本") input').first().check();ok(await p.locator('.nation:has-text("日本")').first().evaluate(x=>x.open),'open');const after=await p.locator('.nation:has-text("日本") summary b').first().innerText();ok(before!==after,'recalc '+before+after);await p.click('text=全員に戻す');ok(await p.locator('.nation:has-text("日本") summary b').first().innerText()===before,'reset');
// language, bad address, keyboard, failed load
await p.click('button[data-lang=en]');ok((await T('.head p')).startsWith('On 2026'),'en');ok(!/[ぁ-んァ-ヶ]/.test(await p.locator('main').innerText()),'jp left in en');
for(const h of ['#rank?m=xx&n=3&t=ZZ&minb=1&y=1999&hand=Q&c=foo','#compare?b=1.2.3','#team?v=build&tm=XX&ls=1.2','#wbc?w=foo~1','#zzz']){await p.goto(U+h);await p.reload();await p.waitForTimeout(250);ok((await p.locator('#page h1').count())===1,h);}
await p.goto(U+'#rank?k=pit');await p.reload();await p.waitForSelector('.lp-row');for(const m of await p.locator('.chips button').allInnerTexts()){await p.click(`.chips button:text-is("${m}")`);ok((await p.locator('.lp button.lp-row').count())===20,m)}
ok(!/NaN|undefined|null/.test(await p.locator('body').innerText()),'nan');
const q=await c.newPage();await q.route('**/2026.json',r=>r.fulfill({status:500,body:''}));await q.goto(U);await q.waitForSelector('.alert');ok(await q.locator('button.plain').count()===1,'fail');
console.log(n,'checks,',bad,'bad');await b.close()})().catch(e=>{console.log('STOP',e.message.slice(0,400));process.exit(1)})

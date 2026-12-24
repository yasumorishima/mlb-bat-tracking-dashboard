// Drives every control of the site in Chromium (not run by CI).
// NODE_PATH=$(npm root -g) node tests/site_browser_check.js [url] [3d|rest]   default: http://localhost:8791/, both parts (they can run side by side)
const {chromium}=require('playwright');const U=process.argv[2]||'http://localhost:8791/',PART=process.argv[3]||'';let bad=0,n=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('NG',m)}};
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1280,height:800},locale:'ja-JP'});const p=await c.newPage();
p.on('console',m=>{if(m.type()==='error'){bad++;console.log('console',m.text())}});p.on('pageerror',e=>{bad++;console.log('ERR',e.message)});
const T=s=>p.locator(s).first().innerText();
await p.goto(U);await p.waitForSelector('main h1');
const D3=()=>p.waitForFunction(()=>window.show3d&&show3d(),null,{timeout:30000});const tags=()=>p.locator('.tags3 span').allInnerTexts();
if(PART!=='rest'){ // 3D: every view and every ready-made group; names, numbers, who is first
await D3();ok((await tags()).length===3&&(await tags())[0].includes('大谷翔平'),'3d first page');ok(/^大谷翔平のバットは、平均より時速[\d.]+\skm速い。$/.test(await T('h1')),'3d sentence '+JSON.stringify(await T('h1')));
{const r=await p.evaluate(async()=>{const d=await (await fetch('data/2026.json')).json(),i=d.batters.cols.indexOf('id'),v=d.batters.cols.indexOf('avg_bat_speed');return d.batters.rows.find(q=>q[i]===660271)[v]});ok((await tags())[0].includes('時速'+(r*1.609344).toFixed(1)+' km')||(await tags())[0].replace(/\s/g,' ').includes('時速'+(r*1.609344).toFixed(1)+' km'),'km/h of the source '+r);}
const seen=new Set();for(const g of [null,...await p.locator('.groups button').allInnerTexts()]){if(g)await p.click(`.groups button:text-is("${g}")`);for(const v of await p.locator('.views button').allInnerTexts()){await p.click(`.views button:text-is("${v}")`);await D3();const m=g+' '+v;const t=await tags();
 for(const z of [0,.5,1])await p.evaluate(z=>show3d().seek(z),z);const q=await p.evaluate(()=>{const {St}=show3d();return {hit:St.lanes.map(l=>l.ball.position.z<900&&Number.isFinite(l.K.position.x)),T1:St.lanes.map(l=>l.o.T1),v:St.lanes.map(l=>l.o.v),px:(()=>{const c=document.createElement('canvas');c.width=c.height=40;St.draw(0);const x=c.getContext('2d');x.drawImage(St.el,0,0,40,40);return new Set(x.getImageData(0,0,40,40).data).size})()}});
 ok(t.length===q.v.length&&t.every(x=>/\d/.test(x)&&!/NaN|undefined/.test(x)),m+' tags '+t);ok(q.hit.every(Boolean)&&q.px>60,m+' drawn '+q.px);
 if(v==='速さ'){const n=t.map(x=>parseFloat(x.match(/時速([\d.]+)/)[1]));ok(n[q.T1.indexOf(Math.min(...q.T1))]===Math.max(...n),m+' fastest first '+n)}
 const over=await p.evaluate(()=>{const w=document.querySelector('.view').getBoundingClientRect(),r=[...document.querySelectorAll('.tags3 span')].map(e=>e.getBoundingClientRect());return r.some((a,i)=>a.left<w.left||a.right>w.right+1||a.top<w.top||r.some((b,j)=>j>i&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))});ok(!over,m+' names overlap');seen.add(await T('h1'));}}
ok(seen.size>=12,'sentences '+seen.size);ok(await p.locator('.tens .balls').count()===0,'dots only for the angle');
await p.goto(U+'#compare?v3=angle');await p.waitForSelector('.tens');{const k=Number((await T('h1')).match(/約(\d+)回/)[1]);ok(await p.locator('.tens .balls').first().locator('.in').count()===k,'dots');}
await p.goto(U+'#compare');await p.reload();await D3();await p.click('.ctl3 button:has-text("本当の速さ")');await p.waitForTimeout(900);ok(await p.locator('.ctl3 button.on').count()===1,'real speed');await p.click('.ctl3 button >> nth=0');const t0=await p.evaluate(()=>show3d().P.t);await p.waitForTimeout(300);ok(t0===await p.evaluate(()=>show3d().P.t),'pause');
await p.uncheck('[data-f=avg]');await D3();ok((await tags()).length===2,'no average');await p.click('.pill:has-text("大谷") button');await D3();ok((await T('h1')).includes('ジャッジ'),'other first');
{const pk=()=>p.locator('.pk3').innerText();await p.goto(U+'#compare?b=592450');await p.reload();await D3();ok((await pk()).includes('ヤンキー'),'home of the first batter '+await pk());await p.goto(U+'#compare?b=660271');await p.reload();await D3();ok((await pk()).includes('ドジャー'),'home changes '+await pk()); // the ballpark of the first batter's club; without the files the usual stage
const nf=await b.newContext({viewport:{width:1280,height:800}});const f=await nf.newPage();await f.route('**/parks/*.json',r=>r.abort());await f.goto(U);await f.waitForFunction(()=>window.show3d&&show3d(),null,{timeout:30000});ok(await f.locator('.pk3').count()===0&&await f.locator('.tags3 span').count()===3,'usual stage without the files');await nf.close();}
{const n3=await b.newContext({viewport:{width:390,height:800}});const f=await n3.newPage();for(const [v,min] of [['speed',120],['angle',100],['tilt',110]])for(const ids of ['','&b=660271.592450.673548.665742.807799.624413']){await f.goto(U+'#compare?v3='+v+ids);await f.reload();await f.waitForFunction(()=>window.show3d&&show3d(),null,{timeout:30000});const g=await f.evaluate(()=>{const {St,seek}=show3d();seek(.6);const W=St.host.clientWidth;return St.lanes.map((l,i)=>{const o=l.o,h=St.spot(i,[o.body[0],o.body[1],6.2]),t=St.spot(i,[o.body[0],o.body[1],0]);return [t[1]-h[1],h[0]>8&&h[0]<W-8&&h[1]>h[2]]})});ok(g.length===(ids?7:3)&&g.every(z=>z[0]>=(ids?min*.62:min)&&z[1]),'phone size '+v+ids+' '+g.map(z=>Math.round(z[0])))}await n3.close()}
{const n2=await b.newContext({viewport:{width:390,height:800}});const f=await n2.newPage();await f.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=(g=>function(k,...a){return /webgl/.test(k)?null:g.call(this,k,...a)})(HTMLCanvasElement.prototype.getContext)});await f.goto(U);await f.waitForSelector('.view.no');ok((await f.locator('.view').innerText()).includes('3Dを表示できません')&&(await f.locator('circle.mk').count())>5,'no webgl');ok(await f.locator('circle.mk').first().isVisible()&&!/ゆっくり動かして|この絵の/.test(await f.locator('main').innerText()),'no webgl: charts in sight, no words about the picture');await n2.close();}
}
if(PART!=='3d'){
await p.goto(U+'#rank');await p.waitForSelector('.lp-row');ok(await p.locator('.b3').count()===1,'to 3d');
// search in Japanese, Latin w/o accents, IME-safe Enter
await p.fill('.find input','大谷');await p.keyboard.press('Enter');await p.waitForSelector('.lp-row.on');ok((await T('.lp-row.on')).includes('大谷翔平'),'find ja');ok(p.url().includes('f=660271'),'hash f');
await p.fill('.find input','rodriguez jul');ok((await T('.list button')).includes('フリオ・ロドリゲス'),'fold');await p.keyboard.press('Escape');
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
await p.locator('.lp button.lp-row').nth(4).click();ok((await p.locator('.pill:not(.avg)').count())===3,'to compare');await p.goBack();await p.waitForSelector('.lp-row');ok((await p.locator('.tabs a.on').innerText())==='ランキング','back');
await p.goForward();await p.waitForSelector('.pill');for(const q of ['Soto','Trout','Betts']){await p.fill('.find input',q);await p.keyboard.press('Enter');await p.waitForTimeout(80)}ok((await p.locator('.pill:not(.avg)').count())===6&&(await p.locator('.find').count())===0,'six max');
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
await p.click('button[data-lang=en]');ok((await T('.head p')).startsWith('On 2026'),'en');ok(!/mph.*mph.*km/.test(await T('main')),'units');ok(!/[ぁ-んァ-ヶ]/.test(await p.locator('main').innerText()),'jp left in en');
for(const h of ['#rank?m=xx&n=3&t=ZZ&minb=1&y=1999&hand=Q&c=foo','#compare?b=1.2.3','#team?v=build&tm=XX&ls=1.2','#wbc?w=foo~1','#zzz']){await p.goto(U+h);await p.reload();await p.waitForTimeout(250);ok((await p.locator('#page h1').count())===1,h);}
for(const v of ['speed','angle','tilt','place']){await p.goto(U+'#compare?v3='+v);await p.reload();await D3();ok(!/[ぁ-んァ-ヶ一-龠]/.test(await p.locator('main').innerText()),'jp left in en '+v)}
await p.goto(U+'#rank?k=pit');await p.reload();await p.waitForSelector('.lp-row');for(const m of await p.locator('.chips button').allInnerTexts()){await p.click(`.chips button:text-is("${m}")`);ok((await p.locator('.lp button.lp-row').count())===20,m)}
ok(!/NaN|undefined|null/.test(await p.locator('body').innerText()),'nan');
const q=await c.newPage();await q.route('**/2026.json',r=>r.fulfill({status:500,body:''}));await q.goto(U);await q.waitForSelector('.alert');ok(await q.locator('button.plain').count()===1,'fail');
}
console.log(PART||'all',n,'checks,',bad,'bad');await b.close()})().catch(e=>{console.log('STOP',e.message.slice(0,400));process.exit(1)})

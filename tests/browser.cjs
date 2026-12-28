// Optional offline integration check. Run with playwright-core and an installed Chrome.
'use strict';
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

async function testLanguages(browser,url){
  // The first visit is English even on a Lithuanian system.
  const context=await browser.newContext({offline:true,locale:'lt-LT'});
  const page=await context.newPage();
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const button=name=>page.getByRole('button',{name,exact:true});
  const language=async code=>{
    await page.locator('#language [lang='+code+']').click();
    assert.equal(await page.locator('html').getAttribute('lang'),code);
    assert.equal(await page.locator('#language [aria-pressed=true]').getAttribute('lang'),code);
  };
  await page.goto(url);
  assert.equal(await page.locator('#title').innerText(),'New pain entry');
  await language('lt');
  await button('Pridėti pagal pavadinimą').click();
  await page.selectOption('#pickArea','knee');
  await page.selectOption('#pickSide','Left');
  await button('Pridėti vietą').click();
  await button('6 iš 10').click();
  await button('Maudimas').click();
  await button('Ėjau').click();
  await page.selectOption('#duration','Ongoing');
  await page.locator('#more summary').click();
  await page.fill('#notes','Kairė · Walking');
  await language('en');
  assert.equal(await page.inputValue('#duration'),'Ongoing');
  assert.equal(await button('Aching').getAttribute('aria-pressed'),'true');
  assert.equal(await button('Walking').getAttribute('aria-pressed'),'true');
  assert.equal(await page.inputValue('#notes'),'Kairė · Walking');
  assert.equal(await page.locator('#map .pin').count(),1);
  await language('lt');
  await button('Išsaugoti įrašą').click();
  const raw=()=>page.evaluate(()=>localStorage.getItem('pain-atlas-v1'));
  const saved=await raw();
  const [entry]=JSON.parse(saved).entries;
  assert.deepEqual(entry.activities,['Walking']);
  assert.deepEqual(entry.spots[0].qualities,['Aching']);
  assert.equal(entry.spots[0].side,'Left');
  assert.equal(entry.notes,'Kairė · Walking');
  await page.reload();
  await button('Kada kreiptis pagalbos').click();
  assert.match(await page.innerText('#dialog'),/Nedelsdami kreipkitės skubios pagalbos/);
  await button('Uždaryti').click();
  await page.locator('[data-page=history]').click();
  await page.selectOption('#area','knee');
  await page.selectOption('#laterality','Left');
  await language('en');
  assert.equal(await page.inputValue('#area'),'knee');
  assert.equal(await page.inputValue('#laterality'),'Left');
  assert.match(await page.innerText('.story'),/Left · Knee/);
  await language('lt');
  await button('Vizito suvestinė').click();
  const report=await page.innerText('#preview');
  assert.match(report,/Kairė · Kelis \(iš priekio\) · 6\/10 · Maudimas/);
  assert.ok(!report.includes(entry.notes));
  assert.equal(await page.textContent('#print'),await page.textContent('#preview'));
  const download=page.waitForEvent('download');
  await button('Išsaugoti tekstą').click();
  const text=await require('node:fs/promises').readFile(await (await download).path(),'utf8');
  assert.match(text,/Tebesitęsia · Ėjau/);
  assert.ok(!text.includes(entry.notes));
  await button('Uždaryti').click();
  await button('Anatomija').click();
  await page.fill('#search','knee');
  assert.equal(await page.innerText('#article h2'),'Kelis');
  await page.fill('#search','ciurna');
  assert.equal(await page.innerText('#article h2'),'Čiurna');
  for(const width of [320,375,580,891,1041,1366]){
    await page.setViewportSize({width,height:820});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await language('en');
  assert.equal(await page.innerText('#article h2'),'Ankle');
  assert.equal(await raw(),saved);
  assert.deepEqual(errors,[]);
  await context.close();
}

async function testRepeat(browser,url){
  const context=await browser.newContext({offline:true,timezoneId:'Europe/Vilnius'});
  const page=await context.newPage();
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const button=name=>page.getByRole('button',{name,exact:true});
  const entries=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pain-atlas-v1')).entries);
  const views=()=>page.locator('#map svg.body').evaluateAll(s=>s.map(el=>el.dataset.view));
  const language=code=>page.locator('#language [lang='+code+']').click();
  await page.clock.setFixedTime(new Date('2025-02-01T22:15:00Z'));
  await page.goto(url);
  await button('Add by name').click();
  await page.selectOption('#pickView','right');
  await page.selectOption('#pickArea','shoulder');
  await page.fill('#detail','synthetic <detail>');
  await button('Add spot').click();
  await button('0 out of 10').click();
  await button('Examples').click();
  assert.equal(await page.locator('.examples dd').count(),await page.locator('#qualities button').count());
  await button('Close').click();
  await button('Tension').hover();
  assert.match(await page.getByRole('tooltip').innerText(),/clenched/);
  await button('Tension').click();
  await button('Pressure').focus();
  assert.match(await page.getByRole('tooltip').innerText(),/pressing/);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('tooltip').count(),0);
  await button('Throbbing').focus();
  await page.setViewportSize({width:320,height:820});
  await page.getByRole('tooltip').waitFor({state:'hidden'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1366,height:840});
  await button('Turning head left').click();
  await page.check('#triggerOnly');
  await page.fill('#date','2025-01-03');
  await page.selectOption('#duration','1–2 weeks');
  await page.locator('#more summary').click();
  for(const id of ['impact','relief','notes'])await page.fill('#'+id,'synthetic '+id);
  await button('Save entry').click();
  const [original]=await entries();
  assert.deepEqual(original.activities,['Turning head left']);
  assert.equal(original.triggerOnly,true);
  assert.deepEqual(original.spots[0].qualities,['Tension']);
  assert.equal(original.spots[0].side,'Right');
  await button('Visit report').click();
  assert.match(await page.innerText('#preview'),/1–2 weeks · Turning head left · Pain occurs only then/);
  assert.ok(!(await page.innerText('#preview')).includes('synthetic'));
  await button('Close').click();

  await button('Log again').click();
  assert.deepEqual(await views(),['right']);
  assert.equal(await page.locator('#map .pin').count(),1);
  assert.equal(await page.locator('#map .hit, #spots [data-remove]').count(),0);
  assert.match(await page.innerText('#spots'),/synthetic <detail>/);
  assert.match(await page.innerText('#spots'),/Tension/);
  assert.match(await page.innerText('#repeatContext'),/Turning head left/);
  assert.equal(await button('0 out of 10').getAttribute('aria-pressed'),'true');
  assert.equal(await page.inputValue('#date'),'2025-02-02');
  assert.equal(await page.inputValue('#time'),'00:15');
  assert.equal(await page.inputValue('#duration'),'1–2 weeks');
  await page.selectOption('#duration','3–12 months');
  await button('4 out of 10').click();
  await language('lt');
  for(const width of [320,375,580,891,1366]){
    await page.setViewportSize({width,height:820});
    for(const id of ['mapMode','anglebar','byName','qualities','activities','more']){
      assert.ok(await page.locator('#'+id).isHidden());
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.match(await page.innerText('#spots'),/Įtampa/);
  assert.match(await page.innerText('#repeatContext'),/Sukau galvą į kairę · Skauda tik tada/);
  assert.equal(await page.inputValue('#duration'),'3–12 months');
  await button('Išsaugoti įrašą').click();
  const [copy,unchanged]=await entries();
  assert.deepEqual(unchanged,original);
  assert.notEqual(copy.id,original.id);
  assert.deepEqual(copy,{...original,id:copy.id,when:'2025-02-02T00:15',duration:'3–12 months',
    spots:[{...original.spots[0],score:4}]});

  await page.reload();
  await language('en');
  await page.locator('[data-page=history]').click();
  await page.locator('[data-op=repeat]').first().click();
  await button('6 out of 10').click();
  await page.fill('#date','2025-01-20');
  await page.selectOption('#duration','2–4 weeks');
  await button('Edit').click();
  assert.deepEqual(await views(),['right']);
  assert.equal(await button('6 out of 10').getAttribute('aria-pressed'),'true');
  for(const name of ['Tension','Turning head left'])assert.equal(await button(name).getAttribute('aria-pressed'),'true');
  assert.equal(await page.inputValue('#date'),'2025-01-20');
  assert.equal(await page.inputValue('#duration'),'2–4 weeks');
  for(const id of ['impact','relief','notes'])assert.equal(await page.inputValue('#'+id),original[id]);
  await button('Turning head left').click();
  assert.ok(!await page.isChecked('#triggerOnly'));
  await button('More options').click();
  await button('Climbing stairs').click();
  await button('Show fewer').click();
  assert.ok(await button('Climbing stairs').isVisible());
  await button('Pressure').click();
  await button('Save entry').click();
  const [edited,...previous]=await entries();
  assert.deepEqual(previous,[copy,original]);
  assert.equal(edited.spots[0].score,6);
  assert.deepEqual(edited.spots[0].qualities,['Tension','Pressure']);
  assert.deepEqual(edited.activities,['Climbing stairs']);
  assert.ok(!edited.triggerOnly);
  assert.deepEqual(errors,[]);
  await context.close();
}

async function test(){
  const browser = await chromium.launch(process.env.BROWSER_PATH ?
    {executablePath:process.env.BROWSER_PATH} : {channel:'chrome'});
  try {
    const context = await browser.newContext({offline:true,viewport:{width:1366,height:840}});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror',e=>errors.push(String(e)));
    page.setDefaultTimeout(5000);
    const button = name=>page.getByRole('button',{name,exact:true});
    const tap = async(view,x,y)=>{
      const svg = page.locator('#map svg[data-view='+view+']');
      const coords = await svg.evaluate((el,[x,y])=>{
        el.scrollIntoView({block:'center'});
        const point = new DOMPoint(x,y).matrixTransform(el.getScreenCTM());
        return [point.x,point.y];
      },[x,y]);
      await page.mouse.click(...coords);
    };
    const state = ()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pain-atlas-v1')));
    const journal = process.argv[2] || path.join(__dirname,'../pain-atlas/index.html');
    await page.goto(pathToFileURL(path.resolve(journal)).href);
    const chapters=await page.locator('#data').evaluate(el=>JSON.parse(el.textContent).chapters);
    await button('About & sources').click();
    assert.deepEqual(await page.locator('.reviews dt').allTextContents(),Object.values(chapters).map(c=>c.title));
    assert.deepEqual(await page.locator('.reviews time').allTextContents(),Object.values(chapters).map(c=>c.reviewed));
    await page.setViewportSize({width:320,height:820});
    assert.ok(await page.locator('.reviews').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await button('Close').click();
    await page.setViewportSize({width:1366,height:840});
    await button('When to get help').click();
    assert.equal(await page.locator('#dialog time').textContent(),chapters.safety.reviewed);
    await button('Close').click();
    await button('Anatomy').click();
    await page.locator('#compare summary').click();
    await page.locator('#regionOne').selectOption('hip');
    await page.locator('#regionTwo').selectOption('foot');
    assert.equal(await page.locator('#comparison .itemlink').count(),0);
    await page.locator('#regionOne').selectOption('lumbar');
    await page.locator('#comparison [data-node="l5"]').click();
    assert.equal(await page.locator('#article time').textContent(),chapters.roots.reviewed);
    assert.ok((await page.locator('#article .sources').innerText()).includes(chapters.roots.title));
    assert.ok(await page.locator('#article .sources a').count());
    const original = {
      id:'test-0001',when:'2024-02-29T13:02',duration:'5–30 min',activities:['Walking'],
      impact:'',relief:'',notes:'private synthetic text',
      spots:[{region:'knee',view:'front',side:'Left',score:4,qualities:[],detail:'',x:44,y:563}]
    };
    await page.evaluate(entry=>localStorage.setItem('pain-atlas-v1',
      JSON.stringify({format:'pain-atlas/1',entries:[entry]})),original);
    await page.reload();
    await page.locator('[data-page=history]').click();
    assert.equal(await page.locator('.trend circle').count(),1);
    assert.ok((await page.locator('.trend title').textContent()).endsWith('4/10'));
    await button('Edit').click();
    assert.equal(await page.inputValue('#duration'),original.duration);
    await button('Same spot').click();
    await tap('back',42,565);
    assert.equal(await page.locator('#map .pin').count(),1);
    await tap('back',-42,564);
    await button('Left side').click();
    await tap('left',-15,561);
    await button('Right side').click();
    await tap('right',13,559);
    await tap('right',13,566);
    await button('All 4').click();
    assert.equal(await page.locator('#map .pin').count(),4);
    assert.equal(await page.locator('#spots .pinrow').count(),1);
    await button('Save changes').click();
    const data=await state();
    assert.equal(data.format,'pain-atlas/2');
    const spot=data.entries[0].spots[0];
    assert.equal(spot.side,'Left');
    assert.equal(spot.score,4);
    assert.equal(spot.marks.length,4);
    assert.ok(Math.abs(spot.marks[3].y-566)<3);
    await button('Visit report').click();
    assert.equal(await page.locator('#preview .spotline').count(),1);
    assert.equal(await page.locator('#preview .pin').count(),4);
    assert.equal(await page.locator('#print .pin').count(),4);
    assert.ok(!(await page.locator('#preview').innerText()).includes(original.notes));
    assert.ok((await page.pdf({format:'A4'})).length>1000);
    await button('Close').click();
    await page.reload();
    await page.locator('[data-page=history]').click();
    await button('Edit').click();
    await button('All 4').click();
    await button('Same spot').click();
    for(const width of [320,375,720,891,1024,1366]){
      await page.setViewportSize({width,height:820});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await button('Remove Back mark from spot 1').click();
    assert.equal(await page.locator('#map .pin').count(),3);
    await button('Add view by name').click();
    await button('Set mark').click();
    await button('New spot').click();
    await button('Right side').click();
    await tap('right',9,567);
    await button('7 out of 10').click();
    await button('Save changes').click();
    const spots=(await state()).entries[0].spots;
    assert.equal(spots.length,2);
    assert.equal(spots[0].marks.length,4);
    assert.equal(spots[1].side,'Right');
    assert.equal(spots[1].marks.length,1);
    await button('Log again').click();
    assert.equal(await page.inputValue('#duration'),original.duration);
    assert.equal(await page.locator('#map .pin').count(),5);
    await page.locator('#spots [data-pin="1"]').click();
    assert.equal(await button('7 out of 10').getAttribute('aria-pressed'),'true');
    await button('0 out of 10').click();
    await button('Save entry').click();
    const [repeat,source]=(await state()).entries;
    assert.deepEqual(repeat.spots,[spots[0],{...spots[1],score:0}]);
    assert.deepEqual(source.spots,spots);
    assert.equal(repeat.duration,original.duration);
    await page.locator('[data-page=entry]').click();
    assert.equal(await page.locator('#duration option[value="5–30 min"]').count(),0);
    assert.deepEqual(errors,[]);
    await testLanguages(browser,page.url());
    await testRepeat(browser,page.url());
    console.log('Passed review dates, shared references, migration, trends, maps, repeats, movements, tooltips, durations, editing, reports, mobile layout and EN/LT switching.');
  } finally {await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1});

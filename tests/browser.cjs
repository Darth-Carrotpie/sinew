// Optional offline integration check. Run with playwright-core and an installed Chrome.
'use strict';
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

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
      id:'test-0001',when:'2024-02-29T13:02',duration:'Ongoing',activities:['Walking'],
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
    assert.deepEqual(errors,[]);
    console.log('Passed review dates, shared references, migration, trends, four views, patient side, editing, report and mobile layout.');
  } finally {await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1});

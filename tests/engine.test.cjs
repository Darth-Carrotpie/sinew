'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../skills/sinew/assets/engine.js');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname,'../pain-atlas/index.html'),'utf8');
const {nodes,lt} = JSON.parse(html.split('<script id="data" type="application/json">')[1].split('</script>')[0]);
const entries = Object.values(nodes).filter(n=>n.type==='Region');

function point(region,side,view,score) {
  return {...E.single(E.place(nodes[region],view,side)),score,detail:'',qualities:['Aching']};
}
function example() {
  return {
    id:'test-0001', when:'2024-02-29T13:02', duration:'Ongoing', activities:['Walking'],
    impact:'', relief:'', notes:'Synthetic example',
    spots:[point('knee','Left','front',0),point('heel','Right','back',8)]
  };
}

test('every named region, available side and view round trips through map selection',()=>{
  for(const n of entries) for(const v of E.views) if(E.landmark(n,v)) {
    for(const side of E.profile(v)?[v==='left'?'Left':'Right']:E.sideOptions(n.id,v)) {
      const pin=E.place(n,v,side);
      assert.deepEqual(E.locate(nodes,v,pin.x,pin.y),pin);
      E.validate({...example(),spots:[point(n.id,side,v,10)]},nodes);
    }
  }
});

test('patient left is mirrored between the two views and a tap keeps its position',()=>{
  assert.equal(E.locate(nodes,'front',45,564).side,'Left');
  assert.equal(E.locate(nodes,'back',45,564).side,'Right');
  const pin=E.locate(nodes,'back',-41.8,566.1);
  assert.equal(pin.side,'Left');
  assert.equal(pin.x,-42);
  assert.equal(pin.y,566);
  assert.equal(E.locate(nodes,'back',0,287).side,'Centre');
});

test('backup preserves episode details, spot order, multiple scores and zero',()=>{
  const r=example();
  r.spots[0].detail='outer edge';
  r.notes='one\ntwo <tag>';
  assert.deepEqual(E.decode(E.encode([r]),nodes),[r]);
  assert.equal(E.peak(r),8);
  assert.equal(E.timeOK('2025-02-29T12:30'),false);
  assert.equal(E.timeOK('2025-02-28T24:15'),false);
});

test('duration choices cover weeks to years and preserve old intervals without offering them on new entries',()=>{
  const old=['1–5 min','5–30 min','30–60 min','1–4 hours','4–12 hours','12–24 hours','Over a day'];
  for(const unit of ['min','hours','days','weeks','months','years']){
    assert.ok(E.durations.some(v=>v.includes(unit)));
  }
  for(const duration of old)assert.ok(!E.durations.includes(duration));
  for(const duration of [...E.durations,...old]){
    const r={...example(),duration};
    assert.ok(lt[duration]);
    assert.deepEqual(E.decode(E.encode([r]),nodes),[r]);
  }
  assert.throws(()=>E.validate({...example(),duration:'unknown interval'},nodes));
});

test('sensations, examples and triggers are bilingual and retain canonical values in backups',()=>{
  for(const q of E.qualities){
    assert.ok(lt[q] && lt[E.qualityExamples[q]]);
  }
  for(const movement of E.activities)assert.ok(lt[movement]);
  const r={...example(),activities:[...E.activities],triggerOnly:true};
  r.spots[0].qualities=[...E.qualities];
  assert.deepEqual(E.decode(E.encode([r]),nodes),[r]);
  assert.throws(()=>E.validate({...r,triggerOnly:'yes'},nodes));
  assert.throws(()=>E.validate({...r,activities:['Unexpected']},nodes));
  assert.ok(!E.validate({...r,activities:[]},nodes).triggerOnly);
});

test('invalid data rejects the whole import',()=>{
  const base=example();
  for(const patch of [{score:11},{score:-1},{score:0.5},{score:null},{side:'Right'},
    {region:'__proto__'},{marks:[{view:'side',x:10,y:15}]},{qualities:['Unexpected']},{marks:[{view:'front',x:999,y:15}]},{detail:'x'.repeat(131)}]) {
    const row=example();
    row.id='test-0002';
    Object.assign(row.spots[0],patch);
    assert.throws(()=>E.decode(E.encode([base,row]),nodes),/Invalid location/);
  }
  assert.throws(()=>E.decode(E.encode([base,base]),nodes),/Duplicate/);
  assert.throws(()=>E.decode('{"format":"other","entries":[]}',nodes));
  assert.throws(()=>E.validate({...base,spots:[]},nodes));
  assert.throws(()=>E.validate({...base,when:'2025-02-29T19:00'},nodes));
});

test('restoring adds only new IDs and leaves changed entries intact',()=>{
  const a=example(), b={...example(),id:'test-0002'};
  const c={...example(),id:'test-0003'};
  const result=E.merge([a,b],[example(),{...b,notes:'conflict'},c]);
  assert.deepEqual(result,{same:1,conflicts:1,add:[c]});
  assert.equal(b.notes,'Synthetic example');
});

test('filters select matching spots, keep zero, count once and leave originals untouched',()=>{
  const a=example(), b={...example(),id:'test-0002',when:'2024-03-01T10:01'};
  b.spots.push(point('knee','Left','front',4));
  const rows=E.select([a,b],{from:'2024-02-29',to:'2024-03-01',region:'knee',side:'Left'});
  assert.deepEqual(rows.map(E.peak),[4,0]);
  assert.deepEqual(E.counts(rows,r=>r.spots.map(p=>p.region)),[['knee',2]]);
  assert.equal(a.spots.length,2);
  assert.equal(E.select([a,b],{to:'2024-02-29'}).length,1);
  assert.equal(E.select([a,b],{region:'knee',side:'Right'}).length,0);
});

test('shared reference lookup requires distinct regions and a link from each',()=>{
  assert.deepEqual(E.common(nodes,['neck','neck']),[]);
  for(const [a,b,id] of [['neck','fingers','c6'],['lumbar','foot','l5'],['hip','knee','hipknee']]){
    const common=E.common(nodes,[a,b]);
    assert.ok(common.includes(id));
    for(const k of common) assert.ok(nodes[a].links.includes(k)&&nodes[b].links.includes(k));
  }
});

test('view updates retain one site, score and markers regardless of viewing angle',()=>{
  const entry=example();
  let spot=entry.spots[0];
  for(const [view,x] of [['back',-50],['left',-15],['right',15],['right',18]]){
    spot=E.setMark(spot,{view,x,y:560});
  }
  assert.equal(spot.side,'Left');
  assert.equal(spot.score,0);
  assert.deepEqual(spot.marks.map(m=>m.view),E.views);
  assert.equal(spot.marks[3].x,18);
  const updated={...entry,spots:[spot]};
  assert.deepEqual(E.decode(E.encode([updated]),nodes),[updated]);
  assert.throws(()=>E.setMark(spot,{view:'front',x:-40,y:560}));
  const singleView=E.removeMark(E.removeMark(E.removeMark(spot,'front'),'back'),'left');
  assert.deepEqual(singleView.marks,[{view:'right',x:18,y:560}]);
  assert.throws(()=>E.removeMark(singleView,'right'));
  for(const marks of [[],[spot.marks[0],spot.marks[0]],[{view:'front',x:-30,y:0}]]){
    assert.throws(()=>E.validate({...entry,spots:[{...spot,marks}]},nodes));
  }
});

test('older backups load without inventing additional angles or changing patient side',()=>{
  const entry=example();
  const old={...entry,spots:entry.spots.map(({marks,...rest})=>({...rest,...marks[0]}))};
  const migrated=E.decode(JSON.stringify({format:'pain-atlas/1',entries:[old]}),nodes);
  assert.deepEqual(migrated,[entry]);
  assert.equal(JSON.parse(E.encode(migrated)).format,'pain-atlas/2');
  assert.equal(E.merge(migrated,[entry]).same,1);
  assert.throws(()=>E.decode(JSON.stringify({format:'pain-atlas/1',entries:[entry]}),nodes));
});

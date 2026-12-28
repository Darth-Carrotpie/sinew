/* Domain and interchange rules. No browser APIs or network requests. */
const AtlasEngine = (() => {
  const qualityExamples = {
    Aching:'A dull, lingering hurt, like tired legs after a long walk.',
    Tension:'A held, clenched feeling, like shoulders that won’t relax.',
    Pressure:'Like a firm hand pressing steadily on the area.',
    Heaviness:'Like a weight resting on the area or dragging it down.',
    Soreness:'Tender or bruised, like muscles the day after a workout.',
    Stiffness:'Hard to get moving, like a rusty hinge.',
    Pulling:'Like a cord tugging on one spot as you move.',
    Cramping:'A sudden tightening, like a muscle knotting up.',
    Sharp:'A distinct jab, like the point of a needle.',
    Shooting:'A quick jolt that travels, like an electric shock.',
    Burning:'Hot or stinging, like a sunburn.',
    Throbbing:'A beating sensation, like a pulse in the sore spot.',
    Tingling:'Little prickles, like pins and needles in a foot waking up.',
    Numbness:'Less feeling than usual, like touching through a thick glove.',
    Swelling:'Puffy or full, like a finger when a ring feels too tight.',
    Weakness:'Less strength than usual, like a grip that gives way.'
  };
  const qualities = Object.keys(qualityExamples);
  const extraActivities = ['Sitting','Standing','Standing up','Squatting','Climbing stairs','Rolling over','Exercise',
    'Waking up','During sleep','After injury','Other'];
  const activities = ['Turning head left','Turning head right','Looking up','Looking down',
    'Bending forward','Leaning back','Twisting left','Twisting right','Reaching','Lifting','Walking','At rest',...extraActivities];
  const durations = ['Unknown','Under 1 min','1–10 min','10–60 min','1–6 hours','6–24 hours',
    '1–3 days','3–7 days','1–2 weeks','2–4 weeks','1–3 months','3–12 months','1–5 years','Over 5 years','Ongoing'];
  // An old interval can span several new ones. Never guess which interval to use.
  const legacyDurations = ['1–5 min','5–30 min','30–60 min','1–4 hours','4–12 hours','12–24 hours','Over a day'];
  const format = 'pain-atlas/2';
  const sides = ['Left','Right','Centre'];
  const central = new Set(['head','face','jaw','neck','chest','thorax','abdomen','lumbar','sacrumarea','pelvis','saddle']);
  const sideOptions = (id,view) => central.has(id) && !(id==='abdomen' && view==='back') ? sides : sides.slice(0,2);
  const views = ['front','back','left','right'];
  const profile = view=>view==='left'||view==='right';
  const landmark = (region,view)=>region[profile(view)?'profile':view];
  const camera = view=>({front:'Front',back:'Back',left:'Left side',right:'Right side'})[view];
  function markOK(m,side) {
    if(!m || !views.includes(m.view) || !Number.isInteger(m.x) || !Number.isInteger(m.y) ||
        Math.abs(m.x)>185 || m.y<0 || m.y>780) return false;
    // A profile's horizontal axis is front-to-back, never patient laterality.
    if(profile(m.view)) return true;
    if(side==='Centre') return Math.abs(m.x)<=11;
    return m.x!==0 && (m.x>0)===((m.view==='front')===(side==='Left'));
  }
  function mark({view,x,y}) {return {view,x,y}}
  function single({region,side,...point}) {return {region,side,marks:[mark(point)]}}
  function setMark(spot,point) {
    if(!markOK(point,spot.side)) throw Error('Mark the patient’s '+spot.side.toLowerCase()+' on this view. To record a different site, select New spot.');
    const m=mark(point),marks=spot.marks.slice();
    const i=marks.findIndex(p=>p.view===m.view);
    if(i===-1) marks.push(m); else marks[i]=m;
    return {...spot,marks};
  }
  function removeMark(spot,view) {
    const marks=spot.marks.filter(m=>m.view!==view);
    if(!marks.length) throw Error('Each spot needs at least one mark.');
    return {...spot,marks};
  }
  const limited = (value, n) => typeof value === 'string' && value.length <= n;
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  function timeOK(v) {
    if (typeof v !== 'string' || !/^(?:19|20)\d\d-\d\d-\d\dT\d\d:\d\d$/.test(v)) return false;
    const d = new Date(v + ':00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0,16) === v;
  }
  function validate(record, nodes) {
    if (!record || typeof record.id !== 'string' || !/^[a-zA-Z0-9-]{8,70}$/.test(record.id) ||
        !timeOK(record.when) || !(durations.includes(record.duration) || legacyDurations.includes(record.duration)) ||
        !Array.isArray(record.activities) || !record.activities.every(a=>activities.includes(a)) ||
        (record.triggerOnly!==undefined && typeof record.triggerOnly!=='boolean') ||
        record.activities.length > activities.length || !limited(record.notes,2000) ||
        !limited(record.impact,300) || !limited(record.relief,300) ||
        !Array.isArray(record.spots) || !record.spots.length || record.spots.length > 40)
      throw Error('Invalid entry. Check the date, time and required fields.');
    const {id,when,duration,notes,impact,relief} = record;
    const spots = record.spots.map(p=>{
      if (!p || typeof p.region !== 'string' || !has(nodes,p.region) || nodes[p.region].type !== 'Region' ||
          !sideOptions(p.region).includes(p.side) ||
          !Array.isArray(p.marks) || !p.marks.length || p.marks.length>views.length ||
          !p.marks.every(m=>markOK(m,p.side)) || new Set(p.marks.map(m=>m.view)).size!==p.marks.length ||
          !Number.isInteger(p.score) || p.score < 0 || p.score > 10 || !limited(p.detail,130) ||
          !Array.isArray(p.qualities) || p.qualities.length>qualities.length || !p.qualities.every(v=>qualities.includes(v)))
        throw Error('Invalid location or pain rating. Use whole numbers from 0 to 10.');
      const {region,side,marks,score,detail} = p;
      return {region,side,marks:marks.map(mark),score,detail,qualities:[...new Set(p.qualities)]};
    });
    return {id,when,duration,activities:[...new Set(record.activities)],
      ...(record.triggerOnly && record.activities.length ? {triggerOnly:true} : {}),impact,relief,notes,spots};
  }
  function decode(raw,nodes) {
    const data = JSON.parse(raw);
    if (!data || ![format,'pain-atlas/1'].includes(data.format) || !Array.isArray(data.entries) || data.entries.length > 20000)
      throw Error('Choose a Pain Atlas version 1 or 2 backup with up to 20,000 entries.');
    const rows = data.entries.map(r=>{
      if(data.format===format) return validate(r,nodes);
      // The first edition stored a single view directly on each spot.
      if(!Array.isArray(r?.spots)) throw Error('Invalid entry.');
      const spots=r.spots.map(p=>{
        if(!p||!['front','back'].includes(p.view)||p.marks!==undefined||!nodes[p.region]?.[p.view])
          throw Error('Invalid original mark.');
        return {...p,marks:[mark(p)]};
      });
      return validate({...r,spots},nodes);
    });
    if (new Set(rows.map(r=>r.id)).size !== rows.length) throw Error('Duplicate entry IDs in file.');
    return rows;
  }
  const encode = entries => JSON.stringify({format,entries});
  // An earlier handoff may have omitted free text. Allow filling blanks only
  // when every structured value and every existing nonblank field agrees.
  function migrate(rows,incoming) {
    const known=new Map(rows.map(r=>[r.id,r]));
    let added=0,enriched=0,same=0,conflicts=0;
    for(const r of incoming){
      const current=known.get(r.id);
      if(!current){known.set(r.id,r);added++;continue}
      const filled={...current,notes:current.notes||r.notes,impact:current.impact||r.impact,
        relief:current.relief||r.relief,spots:current.spots.map((p,i)=>({...p,detail:p.detail||r.spots[i]?.detail}))};
      if(JSON.stringify(filled)!==JSON.stringify(r)){conflicts++;continue}
      if(JSON.stringify(current)===JSON.stringify(r)){same++;continue}
      known.set(r.id,r);enriched++;
    }
    return {rows:[...known.values()],added,enriched,same,conflicts};
  }
  function merge(old, incoming) {
    const map = new Map(old.map(r=>[r.id,r]));
    let conflicts = 0, same = 0;
    const add = incoming.filter(r=>{
      if (!map.has(r.id)) return true;
      if (JSON.stringify(r) === JSON.stringify(map.get(r.id))) same++;
      else conflicts++;
      return false;
    });
    return {add,conflicts,same};
  }
  function place(region,view,side) {
    const [x,y] = landmark(region,view);
    if(profile(view)) return {x:view==='left'?x:-x,y,side,view,region:region.id};
    return {x:side==='Centre'?0:(side==='Right' ? 1 : -1)*(view==='back'?1:-1)*x,
      y,side,view,region:region.id};
  }
  function locate(nodes,view,x,y) {
    if(profile(view)){
      const candidates=Object.values(nodes).filter(n=>n.type==='Region' && n.profile);
      const anterior=view==='left'?x:-x;
      const distance=({profile:[cx,cy]})=>{
        if(y>216 && y<418 && (anterior<-65)!==(cx<-65)) return Infinity;
        return (anterior-cx)**2+(y-cy)**2;
      };
      const region=candidates.reduce((a,b)=>distance(a)<distance(b)?a:b);
      return {view,x:Math.round(x),y:Math.round(y),side:view==='left'?'Left':'Right',region:region.id};
    }
    const ax = Math.abs(x);
    const candidates = Object.values(nodes).filter(n=>n.type==='Region' && n[view]);
    // Keep an arm separate from the adjacent trunk at the same height.
    const distance = n=>{
      const [cx,cy] = n[view];
      if (y>168 && y<425 && (ax>82)!==(cx>82)) return Infinity;
      if (y>=423 && y<551 && n.id!=='thigh' && ax<82) return Infinity;
      if (y>=750 && view==='front' && !['foot','toes'].includes(n.id)) return Infinity;
      return (ax-cx)**2 + (y-cy)**2;
    };
    const region = candidates.reduce((a,b)=>distance(a)<distance(b)?a:b);
    const midline = Math.min(11,region[view][0]);
    const side = ax<midline && sideOptions(region.id,view).includes('Centre') ? 'Centre' : ((x>0)===(view==='back')?'Right':'Left');
    const roundedX = Math.round(x) || (side==='Centre'?0:x>0?1:-1);
    return {x:roundedX,y:Math.round(y),side,view,region:region.id};
  }
  function select(rows,{from='',to='',region='',side=''}={}) {
    return rows.filter(r=>(!from || r.when.slice(0,10)>=from) && (!to || r.when.slice(0,10)<=to))
      .map(r=>({...r,spots:r.spots.filter(s=>(!region||s.region===region)&&(!side||s.side===side))}))
      .filter(r=>r.spots.length).sort((a,b)=>b.when.localeCompare(a.when));
  }
  const peak = row => Math.max(...row.spots.map(p=>p.score));
  // select() returns newest first. Show the most recent observations in time order.
  const peakSeries = rows => rows.slice(0,20).reverse().map(r=>({when:r.when,peak:peak(r)}));
  function counts(rows,items) {
    const tally = new Map();
    for (const row of rows) for (const item of new Set(items(row))) tally.set(item,(tally.get(item)||0)+1);
    return [...tally].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  }
  // Restrict connections to explicitly curated links shared by two different regions.
  function common(nodes,ids) {
    const keys = [...new Set(ids)];
    if (keys.length<2) return [];
    return nodes[keys[0]].links.filter(k=>keys.slice(1).every(id=>nodes[id].links.includes(k)));
  }
  return {qualities,qualityExamples,activities,extraActivities,durations,sides,sideOptions,views,profile,camera,landmark,markOK,single,setMark,removeMark,timeOK,validate,encode,decode,migrate,merge,place,locate,select,peak,peakSeries,counts,common};
})();
if (typeof module !== 'undefined') module.exports = AtlasEngine;

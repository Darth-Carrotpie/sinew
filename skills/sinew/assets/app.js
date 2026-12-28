'use strict';
const $ = id=>document.getElementById(id);
const E = AtlasEngine;
const data = JSON.parse($('data').textContent);
const {nodes,body,sources} = data;
const regions = Object.values(nodes).filter(n=>n.type==='Region');
const paths = {
  crosshair:'M9 3A9 9 0 1 0 15 3A9 9 0 0 0 9 3M12 1V6M12 18V23M1 12H6M18 12H23M12 10V14M10 12H14',
  history:'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
  book:'M12 6Q8 3 2 5V20Q8 18 12 21Q16 18 22 20V5Q16 3 12 6V21',
  file:'M14 2H5V22H19V7L14 2V7H19M8 11H16M8 15H16M8 18H13',
  data:'M4 5a8 3 0 1 0 16 0a8 3 0 1 0-16 0v7a8 3 0 1 0 16 0V5M4 12V19a8 3 0 1 0 16 0V12',
  help:'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2M12 7V13M12 17v.1',
  clock:'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2M12 6V12L16 14',
  plus:'M5 12H19M12 5V19',check:'M4 12L9 17L20 6',
  close:'M5 5L19 19M19 5L5 19',note:'M5 3H19V16L14 21H5ZM14 21V16H19M8.5 8H15M8.5 12H13',
  chevron:'M6 9L12 15L18 9',lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  search:'M10 3A7 7 0 1 1 10 17A7 7 0 1 1 10 3M15 15L21 21',
  edit:'M3 21L4 15L16 3L21 8L9 20ZM13 6L18 11',
  back:'M20 12H4M10 6L4 12L10 18',print:'M6 9V3H18V9M6 17H2V9H22V17H18M6 14H18V21H6ZM18 11H19',
  download:'M4 16V21H20V16M12 3V16M7 11L12 16L17 11'
};
const icon = name=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const esc = value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap = s=>s[0].toUpperCase()+s.slice(1);
const options = rows=>rows.map(v=>'<option>'+esc(v)+'</option>').join('');
const regionOptions = view=>regions.filter(n=>!view||E.landmark(n,view)).map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join('');
const citations = list=>list.map(key=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(sources[key].url)+'">'+esc(sources[key].title)+'</a>').join(' · ');
const refs = list=>[...new Set(list)].map(key=>'<button type="button" data-node="'+key+'">'+esc(nodes[key].name)+'</button>').join('');
const localNow = ()=>{const t=new Date();return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const pretty = s=>new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(s.slice(0,10)+'T00:00Z'))+' · '+s.slice(11);
const uniqueId = ()=>[...crypto.getRandomValues(new Uint32Array(4))].map(x=>x.toString(16).padStart(8,'0')).join('');
const label = p=>p.side+' · '+nodes[p.region].name;
const locationText = p=>label(p)+' ('+p.marks.map(m=>E.camera(m.view).toLowerCase()).join(', ')+')';
let timer;
function notify(msg) {
  clearTimeout(timer);
  $('toast').textContent=msg;
  $('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,4200);
}
function modal(title,html,wide=false) {
  const d=$('dialog');
  d.classList.toggle('wide',wide);
  $('dialogBody').innerHTML='<div class="row dhead"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="square" id="close" aria-label="Close">'+icon('close')+'</button></div><div class="dialogcontent">'+html+'</div>';
  $('close').onclick=()=>d.close();
  if (!d.open) d.showModal();
  d.scrollTop=0;
}
const dismiss=()=>$('dialog').close();
$('dialog').addEventListener('close',()=>{$('print').replaceChildren();$('dialogBody').replaceChildren()});
const key='pain-atlas-v1';
let records=[],lastRaw=null,storage='local',dirty=false,editing=null;
function warn(msg) {
  $('storageWarning').hidden=false;
  $('storageWarning').textContent=msg;
}
function boot() {
  try {
    lastRaw=localStorage.getItem(key);
    if (lastRaw) records=E.decode(lastRaw,nodes);
    localStorage.setItem(key+'-probe','1');
    localStorage.removeItem(key+'-probe');
  } catch {
    storage='memory';
    warn('Browser storage is unavailable or unreadable. Existing data will not be overwritten. New entries last only until you close this page. Export a backup from My data before leaving.');
    $('localHint').textContent='Temporary only · export a backup before leaving';
  }
  $('count').hidden=!records.length;
  $('count').textContent=records.length;
}
let memoryDirty=false;
function persist(rows) {
  const raw=E.encode(rows);
  if (rows.length>20000) throw Error('This journal is full. Back it up before changing entries.');
  if (storage==='local') {
    if (localStorage.getItem(key)!==lastRaw)
      throw Error('Another tab changed this journal. Reload to see its changes before saving.');
    try {localStorage.setItem(key,raw)}
    catch {throw Error('Storage is full or unavailable. Nothing was saved. Export a backup before freeing space.')}
    lastRaw=raw;
  } else memoryDirty=true;
  records=rows;
  $('count').textContent=records.length;
  $('count').hidden=!records.length;
}
window.addEventListener('beforeunload',event=>{
  if (dirty || memoryDirty) {event.preventDefault();event.returnValue=''}
});
function download(filename,text,mime) {
  const url=URL.createObjectURL(new Blob([text],{type:mime}));
  const a=document.createElement('a');
  a.href=url;
  a.download=filename;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const pageInfo={
  entry:['New pain entry','Mark where you feel it, then record what happened.'],
  history:['Pain history','Look for patterns across the entries you recorded.'],
  atlas:['Anatomy','Explore body regions, related structures and clinical assessments.']
};
let page='entry';
function changePage(to) {
  page=to;
  for (const id of Object.keys(pageInfo)) $(id).hidden=id!==page;
  for (const btn of document.querySelectorAll('[data-page]')) {
    if (btn.dataset.page===page) btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  }
  $('title').textContent=page==='entry' && editing?'Edit pain entry':pageInfo[to][0];
  $('subtitle').textContent=pageInfo[page][1];
  if (page==='history') showHistory();
  if (page==='atlas') {renderAtlas();compareRegions()}
  $('title').focus({preventScroll:true});
  window.scrollTo(0,0);
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>changePage(b.dataset.page));
$('help').onclick=()=>modal('When to get help','<p class="warning">Do not delay care to complete a log. This is a general safety guide for adults and cannot rule out an emergency.</p>'+data.safety.map(g=>'<h3>'+esc(g.title)+'</h3><ul>'+g.items.map(it=>'<li>'+esc(it.text)+' <div class="sources">'+citations(it.sources)+'</div></li>').join('')+'</ul>').join(''));
$('about').onclick=()=>modal('About Pain Atlas','<p>This journal records observations for a medical visit. A skin location alone cannot identify a nerve or joint. Region names are approximate. Use Same spot to add a front, back or profile mark to one site. Side views show viewing direction. Multiple angles do not measure depth. Check each label and report any new loss of function.</p><p>The atlas is a targeted review of adult anatomy and clinical guidance, reviewed '+data.reviewed+'. It does not cover every structure or possible cause. This tool is not a validated diagnostic instrument.</p><h3>Measures and privacy</h3><p>Rate the pain felt at the time entered, from no pain to worst possible. Only saved entries appear in trends. Missing dates have no score. Records stay in this browser unless you export or print them. External references open only when selected.</p><h3>Sources</h3><ul class="sources">'+Object.keys(sources).sort((a,b)=>sources[a].title.localeCompare(sources[b].title)).map(k=>'<li>'+citations([k])+'</li>').join('')+'</ul>');
const palette=['#117f72','#188471','#348968','#61883e','#977a19','#a96813','#b4591d','#b34c2c','#bb4132','#ae3540','#962841'];
let svgId=0;
// Coordinates are in the original illustration's units with (0,0) at the crown.
function figure(view,points,active=-1,small=false) {
  const id='atlas'+(++svgId);
  const front=view==='front',profile=E.profile(view);
  const title=E.camera(view);
  const outline=profile?body.profileOutline:body.outline;
  const transform=view==='right'?'scale(-1 1)':'scale(1 1)';
  const base=front?'#bddfd8':'#b0d7d2';
  const dir=profile?(view==='left'?['Front','Back']:['Back','Front']):front?['R','L']:['L','R'];
  const r=small?36:17;
  const placed=[];
  const markers=points.map((spot,i)=>{
    const mark=spot.marks.find(m=>m.view===view);
    if (!mark) return '';
    let {x,y}=mark;
    const color=palette[spot.score]||'#05786d';
    const near=()=>placed.some(p=>Math.hypot(x-p.x,y-p.y)<2*r+4);
    // Keep a leader to the exact tap when two numbers would otherwise obscure each other.
    for(let n=1;n<=64 && near();n++){
      const step=Math.ceil(n/8)*(2*r+5);
      const angle=(n-1)*Math.PI/4;
      x=Math.round(mark.x+step*Math.cos(angle));
      y=Math.round(mark.y+step*Math.sin(angle));
      if(Math.abs(x)>212-r||y<r-22||y>802-r){x=mark.x;y=mark.y}
    }
    placed.push({x,y});
    const lead=x===mark.x&&y===mark.y?'':'<g pointer-events="none" fill="'+color+'" stroke="'+color+'"><path stroke-width="3" d="M'+mark.x+' '+mark.y+'L'+x+' '+y+'"/><circle cx="'+mark.x+'" cy="'+mark.y+'" r="5"/></g>';
    const through=!small && (linking || (profile && spot.side.toLowerCase()!==view));
    return lead+'<g '+(small?'':'data-pin="'+i+'" ')+'class="pin'+(through?' through':'')+'" transform="translate('+x+' '+y+')">'+
      '<circle r="'+(r+(i===active?11:6))+'" fill="'+color+'" opacity=".22"/><circle r="'+r+'" fill="'+color+'" stroke="#fff" stroke-width="'+(small?5:3)+'"/>'+
      '<text font-size="'+(r*1.14)+'" font-weight="650" fill="white" text-anchor="middle" y="'+(r*.4)+'">'+(i+1)+'</text></g>';
  }).join('');
  const shading=front?
    'M 2 142 Q 50 129 68 148 Q 53 131 26 132 Z M 5 188 Q 33 202 63 182 Q 43 219 5 188 M 24 281 Q 40 315 70 336 Q 54 277 72 220 Q 49 259 24 281 M 38 411 Q 10 478 29 540 Q 12 443 46 401 M 26 591 Q 42 633 31 678 Q 17 624 26 591':
    'M 3 114 Q 70 118 68 169 Q 38 219 28 185 Q 41 163 3 114 M 3 212 Q 7 284 11 293 Q 34 245 59 221 Q 24 248 3 212 M 8 396 Q 33 421 68 394 Q 63 428 8 396 M 17 585 Q 40 604 35 676 Q 9 616 17 585';
  const accent=front?
    'M 12 135 Q 35 123 67 124 M 75 153 Q 78 191 94 204 M 18 105 L 9 124 M 26 393 Q 17 462 26 488 M 31 598 Q 43 617 37 662 M 58 128 Q 74 119 85 151 M 5 199 Q 28 210 58 195 M 111 275 Q 125 312 143 338 M 55 407 Q 54 460 38 534':
    'M 25 142 Q 53 128 72 137 M 26 85 Q 6 121 8 188 M 8 228 Q 20 279 17 317 M 12 333 Q 36 306 62 337 M 16 423 Q 42 473 29 525 M 22 588 Q 45 615 35 667 M 105 273 Q 111 291 139 335';
  const mid=front?'M -21 71 Q 0 83 21 71 M -1 153 Q 1 173 0 196 M-3 282 Q0 286 3 282':'M -23 77 Q 0 82 23 77 M0 282 L0 303';
  const drawing=profile?
    '<path d="'+body.profileShade+'" fill="#447f75" opacity=".10"/><path d="'+body.profileLines+'" fill="none" stroke="#75a398" stroke-linecap="round" stroke-width="2"/>' :
    [1,-1].map(s=>'<g transform="scale('+s+',1)"><path fill="#447f75" opacity=".085" d="'+shading+'"/><path stroke="#74a297" opacity=".46" stroke-width="1.7" fill="none" stroke-linecap="round" d="'+accent+'"/></g>').join('')+
    '<path d="'+body[view]+' '+mid+'" fill="none" stroke="#75a398" stroke-linecap="round" stroke-width="2" opacity=".85"/>';
  const anchor=!small && linking && points[active]?.marks[0];
  const guide=anchor?'<path class="guide" pointer-events="none" d="M-199 '+anchor.y+'h398" stroke="#197769" stroke-width="2" stroke-dasharray="7 7"/>':'';
  return '<div class="figure'+(profile?' profile':'')+'">'+(small?'':'<span class="direction left">'+dir[0]+'</span><span class="direction right">'+dir[1]+'</span>')+
    '<figcaption>'+title+'</figcaption><svg class="body" viewBox="-216 -25 432 830" data-view="'+view+'" aria-label="'+title+' of the body" role="img">'+
    '<defs><linearGradient id="'+id+'"><stop stop-color="#b5d8d0"/><stop offset=".27" stop-color="'+base+'"/><stop offset=".52" stop-color="#e0f0eb"/><stop offset=".78" stop-color="'+base+'"/><stop offset="1" stop-color="#b4d5cf"/></linearGradient></defs>'+
    '<g pointer-events="none" transform="'+transform+'"><path fill="url(#'+id+')" stroke="#62998f" stroke-linejoin="round" stroke-width="2.3" d="'+outline+'"/>'+drawing+'</g>'+
    (small?'':'<path class="hit" transform="'+transform+'" fill="transparent" stroke="transparent" stroke-width="10" d="'+outline+'"/>')+guide+markers+'</svg></div>';
}
let spots=[],pending={score:null,qualities:[],detail:''},active=-1,mode='both',activities=[];
const selected=()=>spots[active]||pending;
let linking=false;
const viewsShown=()=>mode==='all'?E.views:mode==='both'?['front','back']:[mode];
function mapMode(value) {
  mode=value;
  $('map').classList.toggle('single',E.views.includes(mode));
  $('map').classList.toggle('allangles',mode==='all');
  for(const btn of $('mapMode').children) btn.setAttribute('aria-pressed',String(btn.dataset.view===value));
  renderMap();
}
function renderAngles(){
  const p=spots[active];
  $('anglebar').hidden=!p;
  if(!p)linking=false;
  $('byNameText').textContent=linking?'Add view by name':'Add by name';
  $('hint').textContent=linking?'Tap to set the mark for #'+(active+1):spots.length?spots.length+(spots.length===1?' spot':' spots')+' · Tap to add another':'Tap the body to add a spot';
  if(!p)return;
  $('currentLocation').textContent='#'+(active+1)+' · '+label(p);
  $('samePoint').setAttribute('aria-pressed',String(linking));
  $('newPoint').setAttribute('aria-pressed',String(!linking));
  $('anglebar').classList.toggle('linking',linking);
  $('angleHint').textContent=linking?'Tap any view to add or move this mark. The line shows the height of the first mark.':'Choose Same spot to mark #'+(active+1)+' from another angle.';
  $('markedViews').innerHTML=E.views.map(v=>{
    const checked=p.marks.some(m=>m.view===v);
    if(!linking && !checked) return '';
    return '<span class="'+(checked?'mapped':'')+'"><button type="button" data-focus-view="'+v+'" aria-label="'+(checked?'View ':'Mark ')+E.camera(v)+' for spot '+(active+1)+'">'+icon(checked?'check':'plus')+E.camera(v)+'</button>'+
      (checked&&p.marks.length>1?'<button type="button" data-drop-view="'+v+'" aria-label="Remove '+E.camera(v)+' mark from spot '+(active+1)+'">'+icon('close')+'</button>':'')+'</span>';
  }).join('');
}
$('newPoint').onclick=()=>{linking=false;renderMap()};
$('samePoint').onclick=()=>{
  linking=true;
  const p=spots[active];
  const next=E.views.find(v=>!p.marks.some(m=>m.view===v));
  if(next && viewsShown().every(v=>p.marks.some(m=>m.view===v))) mapMode(next);
  else renderMap();
};
$('markedViews').onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  if(btn.dataset.dropView){
    spots[active]=E.removeMark(spots[active],btn.dataset.dropView);
    changed();refresh();
  } else {
    linking=true;mapMode(btn.dataset.focusView);
  }
};
function renderMap() {
  renderAngles();
  $('map').innerHTML=viewsShown().map(v=>figure(v,spots,active)).join('');
  $('spots').innerHTML=spots.map((p,i)=>'<div class="pinrow '+(i===active?'chosen':'')+'">'+
    '<button type="button" class="selection" data-pin="'+i+'" aria-pressed="'+(i===active)+'"><span class="badge">'+(i+1)+'</span><span>'+esc(locationText(p))+(p.detail?'<br><small>'+esc(p.detail)+'</small>':'')+'</span><span class="num">'+(p.score===null?'Rate':p.score+'/10')+'</span></button>'+
    '<button type="button" class="square" title="Change location or add detail" aria-label="Change spot '+(i+1)+'" data-spot-edit="'+i+'">'+icon('edit')+'</button>'+
    '<button type="button" class="square danger" aria-label="Remove spot '+(i+1)+'" data-remove="'+i+'">'+icon('close')+'</button></div>').join('');
  $('connections').innerHTML=related(spots);
  const cautions=[];
  if (spots.some(p=>p.region==='saddle')) cautions.push('New saddle numbness or bladder changes with back or leg symptoms need emergency care.');
  if (spots.some(p=>p.region==='chest')) cautions.push('Call emergency services for chest pressure, spreading chest pain or breathlessness.');
  if (spots.some(p=>p.qualities.includes('Weakness'))) cautions.push('Sudden or rapidly worsening weakness needs emergency help. Seek urgent assessment for new weakness.');
  if (spots.some(p=>p.qualities.includes('Swelling'))) cautions.push('A hot swollen joint or one painful swollen leg needs urgent care today.');
  $('caution').hidden=!cautions.length;
  $('caution').innerHTML=cautions.join(' ')+' <button type="button" id="readSafety">See warning signs</button>';
  $('readSafety').onclick=()=>$('help').click();
}
function related(points) {
  if(!points.length) return '';
  const ids=[...new Set(points.map(p=>p.region))];
  const shared=E.common(nodes,ids);
  return '<section class="card related"><h3>Explore your locations</h3><div class="chips">'+refs(ids)+'</div>'+
    (ids.length>1?'<p class="small subtle">'+(shared.length?'Shared references across these areas. A connection does not establish a common cause.':'There is no direct reference common to all these areas. A connection is still possible.')+'</p><div class="chips">'+refs(shared)+'</div>':'')+'</section>';
}
function choose(i) {
  active=i;
  if (spots[i] && !spots[i].marks.some(m=>viewsShown().includes(m.view))) mapMode(spots[i].marks[0].view);
  refresh();
}
function addPoint(spot) {
  if(spots.length>=40) return notify('This entry already has 40 spots.');
  linking=false;
  spots.push({...E.single(spot),score:pending.score,qualities:pending.qualities,detail:spot.detail||''});
  pending={score:null,qualities:[],detail:''};
  changed();
  choose(spots.length-1);
}
$('mapMode').onclick=ev=>{
  const btn=ev.target.closest('button');
  if (btn) mapMode(btn.dataset.view);
};
$('map').onclick=ev=>{
  if(ev.target.closest('[data-pin]')||!ev.target.classList.contains('hit')) return;
  const svg=ev.target.closest('svg');
  const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const view=svg.dataset.view, x=Math.max(-185,Math.min(p.x,185)),y=Math.min(780,Math.max(0,p.y));
  if(linking) {
    try {
      spots[active]=E.setMark(spots[active],{view,x:Math.round(x),y:Math.round(y)});
      changed();refresh();
    } catch (error) { notify(error.message) }
  } else addPoint(E.locate(nodes,view,x,y));
};
function spotDialog(index) {
  const current=spots[index];
  const view=current?.marks[0].view||viewsShown()[0];
  const addingView=linking && !current;
  if(addingView){
    const p=spots[active];
    modal('Add another angle for #'+(active+1),
      '<p>'+esc(label(p))+' · Place an approximate mark from the first point. Tap the map to adjust it.</p>'+
      '<label>View<select id="namedView">'+E.views.map(v=>'<option value="'+v+'">'+E.camera(v)+'</option>').join('')+'</select></label>'+
      '<div class="actions"><button id="place" class="primary">Set mark</button></div>');
    $('namedView').value=viewsShown().find(v=>!p.marks.some(m=>m.view===v))||E.views.find(v=>!p.marks.some(m=>m.view===v))||view;
    $('place').onclick=()=>{
      const v=$('namedView').value;
      const n=nodes[p.region];
      const alternate=E.landmark(n,v)?v:(v==='front'?'back':'front');
      const loc=E.place(n,alternate,p.side);
      const old=p.marks.find(m=>m.view===v);
      const x=v===alternate?loc.x:-loc.x;
      spots[active]=E.setMark(p,old||{view:v,x,y:p.marks[0].y});
      changed();mapMode(v);refresh();dismiss();
    };
    return;
  }
  modal(current?'Change marked spot':'Add a spot by name',
    '<p class="subtle">Use your own left and right. A named spot is placed at an approximate landmark.</p>'+
    '<div class="fields"><label>View<select id="pickView" '+(current?'disabled':'')+'>'+E.views.map(v=>'<option value="'+v+'">'+E.camera(v)+'</option>').join('')+'</select></label>'+
    '<label>Body region<select id="pickArea">'+regionOptions(current?null:view)+'</select></label>'+
    '<label>Side<select id="pickSide">'+options(E.sides)+'</select></label>'+
    '<label>Precise location, optional<input id="detail" maxlength="130" placeholder="For example, tip of little finger"></label>'+
    (current?'<label><input id="keepPin" type="checkbox" checked style="width:auto;min-height:auto;accent-color:var(--green)"> Keep exact marks when changing only the label</label>':'')+
    '<button class="primary" id="place">'+(current?'Apply changes':'Add spot')+'</button></div>');
  $('pickView').value=view;
  if(current) {
    $('pickArea').value=current.region;
    $('pickSide').value=current.side;
    $('detail').value=current.detail;
  }
  function updateSides(){
    const side=$('pickSide').value;
    const allowed=E.sideOptions($('pickArea').value,current?null:$('pickView').value);
    $('pickSide').innerHTML=options(allowed);
    $('pickSide').value=allowed.includes(side)?side:allowed[0];
  }
  updateSides();
  if(!current && E.profile(view)) $('pickSide').value=cap(view);
  $('pickArea').onchange=updateSides;
  $('pickView').onchange=()=>{
    const old=$('pickArea').value,v=$('pickView').value;
    $('pickArea').innerHTML=regionOptions(v);
    if(E.landmark(nodes[old],v)) $('pickArea').value=old;
    updateSides();
    if(E.profile(v)) $('pickSide').value=cap(v);
  };
  $('place').onclick=()=>{
    const region=nodes[$('pickArea').value],v=$('pickView').value,side=$('pickSide').value;
    const detail=$('detail').value.trim();
    if (current) {
      // Preserve precise marks. Correcting laterality mirrors frontal axes and profiles.
      const marks=current.marks.map(m=>{
        const fallback=E.landmark(region,m.view)?m.view:(m.view==='front'?'back':'front');
        const loc=E.place(region,fallback,side);
        const defaultX=fallback===m.view?loc.x:-loc.x;
        const mirror=current.side!==side && side!=='Centre' && current.side!=='Centre';
        const view=mirror && E.profile(m.view)?(m.view==='left'?'right':'left'):m.view;
        if(!$('keepPin').checked) return {view,x:E.profile(view)&&mirror?-defaultX:defaultX,y:loc.y};
        return {view,x:mirror?-m.x:current.side!==side&&!E.profile(view)?defaultX:m.x,y:m.y};
      });
      Object.assign(current,{region:region.id,side,marks,detail});
      changed();choose(index);
    } else addPoint({...E.place(region,v,side),detail});
    dismiss();
  };
}
$('byName').onclick=()=>spotDialog(-1);
$('form').addEventListener('click',ev=>{
  const target=ev.target.closest('[data-pin],[data-remove],[data-spot-edit]');
  if (!target) return;
  if(target.hasAttribute('data-pin')) choose(+target.dataset.pin);
  else if(target.hasAttribute('data-remove')){
    const i=+target.dataset.remove;
    linking=false;spots.splice(i,1);changed();choose(Math.min(i,spots.length-1));
  } else spotDialog(+target.dataset.spotEdit);
});
function changed(){
  dirty=true;
  $('error').hidden=true;
}
function toggleItem(items,val) {
  const idx=items.indexOf(val);
  if(idx<0) items.push(val);
  else items.splice(idx,1);
}
function refresh(){
  renderMap();
  $('activeSpot').textContent=spots.length?'#'+(active+1)+' · '+label(selected()):'Per spot';
  Array.from($('scores').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(selected().score===i)));
  Array.from($('qualities').children).forEach(b=>b.setAttribute('aria-pressed',String(selected().qualities.includes(b.textContent))));
  Array.from($('activities').children).forEach(b=>b.setAttribute('aria-pressed',String(activities.includes(b.textContent))));
}
function makeChoices(id,items,apply) {
  items.forEach((v,i)=>{
    const b=document.createElement('button');
    b.type='button';
    b.textContent=v;
    if(id==='scores'){
      b.setAttribute('aria-label',v+' out of 10');
      b.style.setProperty('--tone',palette[i]);
      b.style.setProperty('--tint',palette[i]+'21');
    }
    b.onclick=()=>{apply(v);changed();refresh()};
    $(id).append(b);
  });
}
makeChoices('scores',palette.map((_,i)=>i),v=>selected().score=v);
makeChoices('qualities',E.qualities,v=>toggleItem(selected().qualities,v));
makeChoices('activities',E.activities,v=>toggleItem(activities,v));
$('duration').innerHTML=options(E.durations);
function setTime(v=localNow()){
  const [day,hm]=v.split('T');
  $('date').value=day;
  $('date').max=localNow().slice(0,10);
  $('time').value=hm;
}
$('now').onclick=()=>{setTime();changed()};
$('form').addEventListener('input',changed);
function loadEntry(r=null,again=false){
  editing=again?null:r?.id||null;
  spots=r?structuredClone(r.spots):[];
  if (again) spots.forEach(p=>{p.score=null;p.qualities=[]});
  pending={score:null,qualities:[],detail:''};
  activities=again?[]:[...(r?.activities||[])];
  setTime(!again?r?.when:undefined);
  $('duration').value=editing?r.duration:E.durations[0];
  for (const id of ['impact','relief','notes']) $(id).value=editing?r[id]:'';
  $('more').open=Boolean(editing&&(r.notes||r.impact||r.relief));
  $('save').querySelector('span').textContent=editing?'Save changes':'Save entry';
  $('reset').textContent=editing?'Cancel':'Clear';
  $('error').hidden=true;
  linking=false;
  active=spots.length?0:-1;
  mode='both';
  mapMode('both');refresh();
  dirty=again;
}
function confirmAction(title,text,label,fn) {
  modal(title,'<p>'+esc(text)+'</p><div class="actions"><button id="no" class="outline">Cancel</button><button id="yes" class="primary">'+esc(label)+'</button></div><div class="warning" id="confirmError" hidden></div>');
  $('no').onclick=dismiss;
  $('yes').onclick=()=>{
    try {fn();dismiss()}
    catch(e){$('confirmError').textContent=e.message;$('confirmError').hidden=false}
  };
}
function afterDiscard(fn){
  if(!dirty) return fn();
  confirmAction('Discard unsaved changes?','The current draft will be cleared. Saved records are unchanged.','Discard draft',fn);
}
$('reset').onclick=()=>afterDiscard(()=>{
  const to=editing?'history':'entry';
  loadEntry();changePage(to);
});
function entryError(msg,id){
  $('error').textContent=msg;
  $('error').hidden=false;
  $(id)?.focus({preventScroll:true});
  $('error').scrollIntoView({block:'nearest'});
}
$('form').onsubmit=ev=>{
  ev.preventDefault();
  const when=$('date').value+'T'+$('time').value;
  if(!E.timeOK(when)||when>localNow())return entryError('Choose a valid local date and time up to now.','date');
  if(!spots.length) return entryError('Mark a location on the body or use Add by name.','byName');
  const unrated=spots.findIndex(p=>p.score===null);
  if (unrated!==-1) {
    choose(unrated);
    return entryError('Choose a pain intensity for spot '+(unrated+1)+' ('+label(spots[unrated])+').','scores');
  }
  try{
    const r=E.validate({id:editing||uniqueId(),when,spots,duration:$('duration').value,activities,
      notes:$('notes').value.trim(),impact:$('impact').value.trim(),relief:$('relief').value.trim()},nodes);
    const wasEdit=Boolean(editing);
    if(wasEdit&&!records.some(row=>row.id===editing))throw Error('The original entry no longer exists.');
    persist([r,...records.filter(row=>row.id!==r.id)]);
    loadEntry();clearFilters();changePage('history');
    notify(storage==='memory'?'Saved in memory only. Export before closing.':wasEdit?'Changes saved':'Entry saved on this device');
  }catch(e){entryError(e.message,'save')}
};
function mini(points) {
  const views=E.views.filter(v=>points.some(p=>p.marks.some(m=>m.view===v)));
  return '<div class="minimap">'+views.map(v=>figure(v,points,-1,true)).join('')+'</div>';
}
const filters=()=>({from:$('from').value,to:$('to').value,region:$('area').value,side:$('laterality').value});
function clearFilters(){for(const id of ['from','to','area','laterality']) $(id).value=''}
$('area').innerHTML='<option value="">All locations</option>'+regionOptions();
$('laterality').innerHTML='<option value="">All sides</option>'+options(E.sides);
for (const id of ['from','to','area','laterality']) $(id).onchange=showHistory;
$('clearFilters').onclick=()=>{clearFilters();showHistory()};
function rowHTML(r,showNotes=true,showLinks=false) {
  const detail=r.spots.map((p,i)=>'<div class="spotline"><span class="badge" style="background:'+palette[p.score]+'">'+(i+1)+'</span><div><strong>'+esc(locationText(p))+' · '+p.score+'/10</strong>'+
    (p.qualities.length?' · '+esc(p.qualities.join(', ')):'')+(p.detail&&showNotes?'<div>'+esc(p.detail)+'</div>':'')+'</div></div>').join('');
  const context=[r.duration==='Unknown'?'Duration unknown':r.duration,...r.activities].join(' · ');
  const notes=[['impact','Impact'],['relief','Relief'],['notes','Notes']].filter(([key])=>showNotes && r[key])
    .map(([k,title])=>'<p class="prose"><strong>'+title+'</strong>  '+esc(r[k])+'</p>').join('');
  return '<div class="'+(showLinks?'storymap':'reportrow')+'">'+mini(r.spots)+'<div>'+
    '<h3>'+pretty(r.when)+'</h3><div class="subtle small">'+esc(context)+'</div>'+detail+notes+'</div></div>';
}
function graph(rows){
  const rs=rows.slice(0,20).reverse();
  const xpos=i=>rs.length===1?242:31+424*i/(rs.length-1);
  const pts=rs.map((r,i)=>[xpos(i),128-E.peak(r)*11.5]);
  return '<svg class="trend" viewBox="0 0 480 161" role="img" aria-label="Peak pain ratings in chronological order '+rs.map(E.peak).join(', ')+'">'+
    [0,5,10].map(i=>'<path stroke="#d7e4df" d="M27 '+(128-i*11.5)+'h434"/><text x="0" y="'+(132-i*11.5)+'" font-size="12" fill="#627472">'+i+'</text>').join('')+
    '<polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" stroke="#2b8a78" stroke-width="2.5" stroke-dasharray="4 4" fill="none"/>'+
    pts.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="5.5" fill="'+palette[E.peak(rs[i])]+'" stroke="white" stroke-width="1.5"><title>'+pretty(rs[i].when)+' · '+E.peak(rs[i])+'/10</title></circle>').join('')+
    '<g fill="#4a625f" font-size="12"><text x="18" y="152">'+pretty(rs[0].when)+'</text>'+(rs.length>1?'<text x="459" text-anchor="end" y="152">'+pretty(rs.at(-1).when)+'</text>':'')+'</g></svg>';
}
function showHistory() {
  const f=filters();
  const rows=E.select(records,f);
  const root=$('historyBody');
  if(f.from && f.to && f.from>f.to) {root.innerHTML='<div class="warning">Choose the start date before the end date.</div>';return}
  if(!rows.length){
    root.innerHTML='<div class="card empty">'+icon('history')+'<h2>'+(records.length?'No entries match':'No entries yet')+'</h2><p class="subtle">'+(records.length?'Try removing a filter.':'Saved entries, locations and changes in intensity will appear here.')+'</p><button class="primary" id="start">'+(records.length?'Show all entries':'Log pain')+'</button></div>';
    $('start').onclick=()=>{if(records.length){clearFilters();showHistory()}else changePage('entry')};
    return;
  }
  const tally=E.counts(rows,r=>r.spots.map(label));
  const activities=E.counts(rows,r=>r.activities);
  const days=new Set(rows.map(r=>r.when.slice(0,10))).size;
  const co=E.counts(rows,r=>{
    const names=[...new Set(r.spots.map(label))].sort();
    return names.flatMap((name,i)=>names.slice(i+1).map(next=>name+' + '+next));
  }).filter(([,n])=>n>1);
  const repeated=co.length?'<h3>Recorded together</h3>'+co.slice(0,4).map(([v,n])=>'<p class="small">'+esc(v)+' · '+n+' entries</p>').join('')+'<p class="small subtle">Same episode only. Co-occurrence does not tell us the cause.</p>':'';
  root.innerHTML='<div class="historygrid"><div class="card"><div class="row"><h2>Peak pain per entry</h2><span class="pill">'+rows.length+' '+(rows.length===1?'entry':'entries')+'</span></div>'+
    '<div class="sparkstats small"><span>'+days+' recorded '+(days===1?'day':'days')+'</span><span>Latest peak <b>'+E.peak(rows[0])+'/10</b></span></div>'+graph(rows)+
    '<p class="small subtle">Highest matching spot rating per entry, up to 20 recent entries in order. Unlogged days are unknown.</p></div>'+
    '<div class="card"><h2>Locations by entry</h2>'+tally.slice(0,5).map(([v,n])=>'<div class="bar"><div class="row"><span>'+esc(v)+'</span><b>'+n+'</b></div><div><b style="width:'+100*n/rows.length+'%"></b></div></div>').join('')+
    (activities.length?'<p class="small subtle">Activities recorded · '+activities.slice(0,4).map(([v,n])=>esc(v)+' ('+n+')').join(', ')+'</p>':'')+repeated+'</div></div>'+
    (f.region||f.side?'<p class="warning">Only matching spots are shown. Notes, actions and edits apply to the full entry.</p>':'')+
    rows.map(r=>'<article class="card story" data-id="'+r.id+'">'+rowHTML(r,true,true)+
      '<div class="chips">'+refs(r.spots.map(p=>p.region))+'</div>'+
      (E.common(nodes,r.spots.map(p=>p.region)).length?'<div class="small subtle">Shared references, no cause inferred</div><div class="chips">'+refs(E.common(nodes,r.spots.map(p=>p.region)))+'</div>':'')+
      '<div class="actions"><button data-op="delete" class="danger">Delete</button><button data-op="edit" class="quiet">'+icon('edit')+'Edit</button><button data-op="repeat" class="outline">Log again</button></div></article>').join('');
}
$('historyBody').onclick=ev=>{
  const op=ev.target.closest('[data-op]')?.dataset.op;
  if(!op) return;
  const row=records.find(r=>r.id===ev.target.closest('[data-id]').dataset.id);
  if(op==='delete') {
    confirmAction('Delete the entire entry?',pretty(row.when)+' · All '+row.spots.length+' spots and notes will be deleted from this browser.','Delete entry',()=>{
      persist(records.filter(r=>r.id!==row.id));
      if(editing===row.id)loadEntry();
      showHistory();
    });
  } else afterDiscard(()=>{loadEntry(row,op==='repeat');changePage('entry')});
};
const names=Object.values(nodes);
for(const id of ['regionOne','regionTwo']){
  $(id).innerHTML='<option value="">Choose a region</option>'+regionOptions();
  $(id).onchange=compareRegions;
}
function compareRegions(){
  const ids=[$('regionOne').value,$('regionTwo').value],root=$('comparison');
  if(!ids.every(Boolean)){root.replaceChildren();return}
  if(ids[0]===ids[1]){root.textContent='Choose two different regions.';return}
  const matches=(r,id)=>r.spots.some(p=>p.region===id);
  const both=records.filter(r=>ids.every(id=>matches(r,id))).length;
  const shared=E.common(nodes,ids);
  root.innerHTML='<p class="small subtle">All saved entries, either side · '+
    ids.map(id=>esc(nodes[id].name)+' '+records.filter(r=>matches(r,id)).length).join(' · ')+' · Together '+both+'</p>'+
    (shared.length ? shared.map(id=>'<button class="itemlink" data-node="'+id+'">'+esc(nodes[id].name)+' <small>'+esc(nodes[id].type)+'</small></button><div class="small">'+esc(nodes[id].summary)+'</div>').join('') :
      '<p>No shared reference in this edition. This cannot exclude a connection.</p>')+
    '<div class="chips">'+refs(ids)+'</div>';
}
$('category').innerHTML='<option value="">All categories</option>'+options([...new Set(names.map(n=>n.type))]);
let current='mapmethod', trail=[];
const normalized=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
function matches() {
  const cat=$('category').value, q=$('search').value.toLowerCase().trim().split(/\s+/).map(normalized);
  const hits=names.filter(n=>(!cat||cat===n.type)&&q.every(w=>normalized([n.name,n.id,n.summary,...(n.aliases||[])].join(' ')).includes(w)));
  const rank=n=>q.every(w=>normalized(n.name+' '+n.id).includes(w))?0:1;
  hits.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
  return hits;
}
function renderAtlas(query=false) {
  const hits=matches();
  $('resultCount').textContent=hits.length+' of '+names.length+' entries';
  if(query && hits.length){trail=[];current=hits[0].id}
  $('matches').innerHTML=hits.map(n=>'<button data-node="'+n.id+'" '+(n.id===current?'aria-current="true"':'')+'>'+esc(n.name)+'<small>'+esc(n.type)+'</small></button>').join('') || '<p class="subtle">No match. Try a body area, structure or term.</p>';
  if(!hits.length) {
    $('article').innerHTML='<h2>No results</h2><p>Clear the category or use a shorter search.</p><button id="clearSearch" class="outline">Show all entries</button>';
    $('clearSearch').onclick=()=>{$('search').value='';$('category').value='';renderAtlas();$('search').focus()};
    return;
  }
  const n=nodes[current];
  const related=[...new Set([...n.links,...n.incoming])];
  const groups=[...new Set(related.map(k=>nodes[k].type))];
  $('article').innerHTML='<div class="row"><span class="pill">'+esc(n.type)+'</span>'+(trail.length?'<button class="link" id="prev">'+icon('back')+'Previous</button>':'')+'</div>'+
    '<h2>'+esc(n.name)+'</h2>'+(n.aliases?'<p class="subtle small">'+esc(n.aliases.join(' · '))+'</p>':'')+
    '<p class="articletext">'+esc(n.summary)+'</p>'+
    (n.id==='mapmethod'?'<h3>How the structures fit together</h3><div class="chips">'+refs(['bone','capsule','movementterms','nervebuild','rootpath','reflex','nociception'])+'</div>':'')+
    (n.type==='Region'?'<p class="small subtle">References for discussion. This location cannot tell which structure is responsible.</p>':'')+
    groups.map(type=>'<h3>'+esc(type)+' references</h3><div class="chips">'+refs(related.filter(id=>nodes[id].type===type))+'</div>').join('')+
    '<div class="sources"><h3>Sources</h3>'+citations(n.sources)+'</div>';
  if ($('prev')) $('prev').onclick=()=>{current=trail.pop();renderAtlas();$('article').scrollIntoView({block:'nearest'})};
}
$('search').oninput=$('category').onchange=()=>{renderAtlas(true);$('matches').scrollTop=0};
document.addEventListener('click',ev=>{
  const id=ev.target.closest('[data-node]')?.dataset.node;
  if(!id)return;
  if(page!=='atlas'){
    trail=[];$('search').value='';$('category').value='';
    current=id;changePage('atlas');
  } else {
    if(current!==id) trail.push(current);
    if(!matches().some(n=>n.id===id)) {$('search').value='';$('category').value=''}
    current=id;renderAtlas();
  }
  $('article').scrollIntoView({block:'nearest'});
});

$('backup').onclick=()=>{
  modal('My data','<p><b>'+records.length+' saved '+(records.length===1?'entry':'entries')+'</b> · '+(storage==='memory'?'Temporary memory':'This browser only')+'</p>'+
    '<p>This journal has no account or automatic sync. Moving the HTML file, another browser, private mode or clearing site data can hide or erase entries. Keep a backup before changing devices.</p>'+
    '<p>Entries and exported files are unencrypted. Use a private device and keep backups separate from the shareable tool. A backup includes all notes. For a visit use the report instead.</p>'+
    '<div class="buttonstack"><button id="export" class="primary">'+icon('download')+'Download JSON backup</button>'+
    '<label>Restore from a backup<input type="file" id="import" accept=".json,application/json"></label></div>'+
    '<div id="importResult" role="status"></div><button id="erase" class="danger">Delete all saved entries</button>');
  $('erase').disabled=!records.length;
  $('export').disabled=!records.length;
  $('export').onclick=()=>{
    download('pain-atlas-'+localNow().slice(0,10)+'.json',E.encode(records),'application/json');
    memoryDirty=false;
  };
  $('import').onchange=async()=>{
    const file=$('import').files[0],root=$('importResult');
    root.replaceChildren();
    if(!file)return;
    try{
      if(file.size>24*1024*1024)throw Error('Use a backup no larger than 24 MB.');
      const incoming=E.decode(await file.text(),nodes);
      if(!root.isConnected||$('import').files[0]!==file)return;
      const {add,conflicts,same}=E.merge(records,incoming);
      root.innerHTML='<p>'+add.length+' new · '+same+' identical · '+conflicts+' edited versions with matching IDs. Existing entries are kept. Conflicts are skipped.</p>'+
        (add.length?'<button class="outline" id="merge">Import '+add.length+' new entries</button>':'');
      if(add.length)$('merge').onclick=()=>{
        try{persist([...records,...add]);dismiss();clearFilters();changePage('history');notify('Imported '+add.length+' entries')}
        catch(err){root.textContent=err.message}
      };
    } catch {root.textContent='Cannot read this backup. Check that it is an unmodified Pain Atlas JSON file under 24 MB. Nothing was imported.'}
  };
  $('erase').onclick=()=>confirmAction('Delete all saved entries?','This removes '+records.length+' saved entries from this browser. Download a backup first if you need them.','Delete saved entries',()=>{
    persist([]);if(editing)loadEntry();clearFilters();if(page==='history')showHistory();notify('Local entries deleted');
  });
};
function reportContent(rows,f,include){
  const tally=E.counts(rows,r=>r.spots.map(label));
  return '<h2>Pain journal · Visit summary</h2><div class="reportmeta"><p>Patient-reported observations · '+rows.length+' '+(rows.length===1?'entry':'entries')+' · '+esc(f.from||rows.at(-1).when.slice(0,10))+' to '+esc(f.to||rows[0].when.slice(0,10))+'</p>'+
    '<p class="small">'+esc([f.side,f.region&&nodes[f.region].name].filter(Boolean).join(' · ')||'All locations')+' · '+(include?'Includes free text for whole episodes':'Free text omitted')+'</p>'+
    '<p class="small">Local times as entered. Left and right are the patient’s. Repeated numbers in different views show one reported spot. Side labels refer to the patient and view labels to the viewing angle. Scores range from 0 (no pain) to 10 (worst possible). Unrecorded times are unknown.</p>'+
    '<p><b>Entries by location</b> · '+tally.map(([loc,n])=>esc(loc)+' ('+n+')').join(', ')+'</p></div>'+
    rows.map(r=>rowHTML(r,include)).join('');
}
$('report').onclick=()=>{
  const f=page==='history'?filters():{};
  const rows=E.select(records,f);
  if(!rows.length) return modal('Visit report','<p>'+(records.length?'No entries match the History filters. Change the filters to prepare a report.':'Save a pain entry to prepare a visit report.')+'</p>');
  modal('Review visit report','<p>Use History filters to limit dates, locations or sides. Only saved observations are included. Review notes for private details before sharing.</p>'+
    '<label><input id="include" type="checkbox" style="width:auto;min-height:auto;accent-color:var(--green)"> Include notes, exact location details, impact and relief</label>'+
    '<div class="actions"><button id="text" class="outline">'+icon('download')+'Save text</button><button id="paper" class="primary">'+icon('print')+'Print / Save PDF</button></div><div class="divider"></div><div id="preview"></div>',true);
  function update(){
    $('preview').innerHTML=reportContent(rows,f,$('include').checked);
    $('print').innerHTML=reportContent(rows,f,$('include').checked);
  }
  update();
  $('include').onchange=update;
  $('paper').onclick=()=>window.print();
  $('text').onclick=()=>{
    const include=$('include').checked;
    const lines=['Pain journal · Visit summary',$('preview').querySelector('.reportmeta').innerText
      .replace('Repeated numbers in different views show one reported spot. Side labels refer to the patient and view labels to the viewing angle. ',''),''];
    for (const r of rows){
      lines.push(pretty(r.when),[r.duration==='Unknown'?'Duration unknown':r.duration,...r.activities].join(' · '));
      r.spots.forEach((p,i)=>lines.push('  '+(i+1)+'. '+[locationText(p),p.score+'/10',...p.qualities,include?p.detail:''].filter(Boolean).join(' · ')));
      for (const k of ['impact','relief','notes']) if(include && r[k]) lines.push(cap(k)+' · '+r[k]);
      lines.push('');
    }
    download('visit-report-'+localNow().slice(0,10)+'.txt',lines.join('\n'),'text/plain;charset=utf-8');
  };
};
boot();
loadEntry();

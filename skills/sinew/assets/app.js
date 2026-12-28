'use strict';
const $ = id=>document.getElementById(id);
const E = AtlasEngine;
const data = JSON.parse($('data').textContent);
const {nodes,body,sources,chapters} = data;
const regions = Object.values(nodes).filter(n=>n.type==='Region');
const languageKey='pain-atlas-language';
let lang='en';
try {if(localStorage.getItem(languageKey)==='lt')lang='lt'} catch {/* Memory-only session. */}
const locale=()=>lang==='lt'?'lt-LT':'en-GB';
const term=text=>lang==='lt' && Object.hasOwn(data.atlasLt,text)?data.atlasLt[text]:text;
function t(text,...args){
  const message=lang==='lt' && Object.hasOwn(data.lt,text)?data.lt[text]:text;
  return args.length?message.replace(/\{(\d+)\}/g,(_,i)=>args[i]):message;
}
const camera=view=>t(E.camera(view));
function countText(n,unit){
  const forms={
    entry:['entry','entries','įrašas','įrašai','įrašų'],
    spot:['spot','spots','vieta','vietos','vietų'],
    day:['recorded day','recorded days','diena su įrašu','dienos su įrašais','dienų su įrašais']
  }[unit];
  const plural=new Intl.PluralRules(locale()).select(n);
  const index=lang==='lt'?({one:2,few:3,other:4})[plural]:Number(plural!=='one');
  return n+' '+forms[index];
}
const paths = {
  crosshair:'M9 3A9 9 0 1 0 15 3A9 9 0 0 0 9 3M12 1V6M12 18V23M1 12H6M18 12H23M12 10V14M10 12H14',
  history:'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
  chain:'M10 13a5 5 0 0 0 7.5.5l4-4a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-4 4a5 5 0 0 0 7 7L12 19',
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
// Bind only the original template, before any journal text or dynamic elements exist.
const template=[];
for(const el of document.querySelectorAll('title, header *, main *')){
  for(const node of el.childNodes){
    if(node.nodeType!==Node.TEXT_NODE || !node.data.trim())continue;
    const original=node.data, text=original.trim();
    if(Object.hasOwn(data.lt,text))template.push(()=>{node.data=original.replace(text,()=>t(text))});
  }
  for(const attr of ['title','placeholder','aria-label']){
    const original=el.getAttribute(attr);
    if(original)template.push(()=>el.setAttribute(attr,t(original)));
  }
}
const esc = value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap = s=>s[0].toUpperCase()+s.slice(1);
const options = rows=>rows.map(v=>'<option value="'+esc(v)+'">'+esc(t(v))+'</option>').join('');
const regionOptions = view=>regions.filter(n=>!view||E.landmark(n,view)).map(n=>'<option value="'+n.id+'">'+esc(term(n.name))+'</option>').join('');
const citations = list=>list.map(key=>'<a lang="en" target="_blank" rel="noopener noreferrer" href="'+esc(sources[key].url)+'">'+esc(sources[key].title)+'</a>').join(' · ');
const refs = list=>[...new Set(list)].map(key=>'<button type="button" data-node="'+key+'">'+esc(term(nodes[key].name))+'</button>').join('');
const localNow = ()=>{const t=new Date();return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const pretty = s=>new Intl.DateTimeFormat(locale(),{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(s.slice(0,10)+'T00:00Z'))+' · '+s.slice(11);
const uniqueId = ()=>[...crypto.getRandomValues(new Uint32Array(4))].map(x=>x.toString(16).padStart(8,'0')).join('');
const label = p=>t(p.side)+' · '+term(nodes[p.region].name);
const locationText = p=>label(p)+' ('+p.marks.map(m=>camera(m.view).toLowerCase()).join(', ')+')';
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
  $('dialogBody').innerHTML='<div class="row dhead"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="square" id="close" aria-label="'+t('Close')+'">'+icon('close')+'</button></div><div class="dialogcontent">'+html+'</div>';
  $('close').onclick=()=>d.close();
  if (!d.open) d.showModal();
  d.scrollTop=0;
}
const dismiss=()=>$('dialog').close();
$('dialog').addEventListener('close',()=>{$('print').replaceChildren();$('dialogBody').replaceChildren()});
const key='pain-atlas-v1';
let records=[],lastRaw=null,storage='local',dirty=false,editing=null,repeatWhen=null;
const compact=()=>$('form').classList.contains('compact');
function boot() {
  if(JournalSession){storage='repository';return}
  try {
    lastRaw=localStorage.getItem(key);
    if (lastRaw) records=E.decode(lastRaw,nodes);
    localStorage.setItem(key+'-probe','1');
    localStorage.removeItem(key+'-probe');
  } catch {
    storage='memory';
  }
  $('count').hidden=!records.length;
  $('count').textContent=records.length;
}
let memoryDirty=false;
async function persist(rows) {
  const raw=E.encode(rows);
  if (rows.length>20000) throw Error('This journal is full. Back it up before changing entries.');
  if (JournalSession) {
    await JournalSession.write(raw);
  } else if (storage==='local') {
    if (localStorage.getItem(key)!==lastRaw)
      throw Error('Another tab changed this journal. Reload to see its changes before saving.');
    try {localStorage.setItem(key,raw)}
    catch {throw Error('Storage is full or unavailable. Nothing was saved. Export a backup before freeing space.')}
    lastRaw=raw;
  } else memoryDirty=true;
  replaceRecords(rows);
}
function replaceRecords(rows){
  records=rows;
  $('count').textContent=records.length;
  $('count').hidden=!records.length;
  JournalSession?.render();
}
window.addEventListener('beforeunload',event=>{
  if (dirty || memoryDirty || JournalSession?.saving()) {event.preventDefault();event.returnValue=''}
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
  renderHeading();
  if (page==='history') showHistory();
  if (page==='atlas') {renderAtlas();compareRegions()}
  $('title').focus({preventScroll:true});
  window.scrollTo(0,0);
}
function renderHeading(){
  if(page==='entry' && repeatWhen){
    $('title').textContent=t('Log again');
    $('subtitle').textContent=t('New entry based on {0}. The original stays in History.',pretty(repeatWhen));
    return;
  }
  $('title').textContent=t(page==='entry' && editing?'Edit pain entry':pageInfo[page][0]);
  $('subtitle').textContent=t(pageInfo[page][1]);
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>changePage(b.dataset.page));
const reviewDate = chapter=>'<time datetime="'+esc(chapter.reviewed)+'">'+esc(chapter.reviewed)+'</time>';
$('help').onclick=()=>modal(t('When to get help'),
  '<p class="warning">'+t('Do not delay care to complete a log. This is a general safety guide for adults and cannot rule out an emergency.')+'</p>'+
  '<p class="small subtle">'+t('Chapter reviewed')+' '+reviewDate(chapters.safety)+'</p>'+
  data.safety.map(g=>'<h3>'+esc(term(g.title))+'</h3><ul>'+g.items.map(it=>'<li>'+esc(term(it.text))+' <div class="sources">'+citations(it.sources)+'</div></li>').join('')+'</ul>').join(''));
$('about').onclick=()=>modal(t('About Pain Atlas'),
  '<p>'+t('This journal records observations for a medical visit. A skin location alone cannot identify a nerve or joint. Region names are approximate. Use Same spot to add a front, back or profile mark to one site. Side views show viewing direction. Multiple angles do not measure depth. Check each label and report any new loss of function.')+'</p>'+
  '<p>'+t('The atlas is a targeted review of adult anatomy and clinical guidance. It does not cover every structure or possible cause. This tool is not a validated diagnostic instrument.')+'</p>'+
  '<h3>'+t('Measures and privacy')+'</h3><p>'+t('Rate the pain felt at the time entered, from no pain to worst possible. Only saved entries appear in trends. Missing dates have no score.')+' '+(JournalSession?t('The complete journal is stored in this project, including notes.'):t('Records stay in this browser unless you export or print them.'))+'</p>'+
  '<h3>'+t('Chapter review dates')+'</h3><dl class="reviews small">'+Object.values(chapters).map(c=>'<dt>'+esc(term(c.title))+'</dt><dd>'+reviewDate(c)+'</dd>').join('')+'</dl>'+
  '<h3>'+t('Sources')+'</h3><ul class="sources">'+Object.keys(sources).sort((a,b)=>sources[a].title.localeCompare(sources[b].title)).map(k=>'<li>'+citations([k])+'</li>').join('')+'</ul>');
const palette=['#117f72','#188471','#348968','#61883e','#977a19','#a96813','#b4591d','#b34c2c','#bb4132','#ae3540','#962841'];
let svgId=0;
// Coordinates are in the original illustration's units with (0,0) at the crown.
function figure(view,points,active=-1,small=false) {
  const id='atlas'+(++svgId);
  const front=view==='front',profile=E.profile(view);
  const title=camera(view);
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
    return lead+'<g '+(active<0?'':'data-pin="'+i+'" ')+'class="pin'+(through?' through':'')+'" transform="translate('+x+' '+y+')">'+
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
  return '<div class="figure'+(profile?' profile':'')+'">'+(small?'':'<span class="direction left">'+t(dir[0])+'</span><span class="direction right">'+t(dir[1])+'</span>')+
    '<figcaption>'+title+'</figcaption><svg class="body" viewBox="-216 -25 432 830" data-view="'+view+'" aria-label="'+t('{0} of the body',title)+'" role="img">'+
    '<defs><linearGradient id="'+id+'"><stop stop-color="#b5d8d0"/><stop offset=".27" stop-color="'+base+'"/><stop offset=".52" stop-color="#e0f0eb"/><stop offset=".78" stop-color="'+base+'"/><stop offset="1" stop-color="#b4d5cf"/></linearGradient></defs>'+
    '<g pointer-events="none" transform="'+transform+'"><path fill="url(#'+id+')" stroke="#62998f" stroke-linejoin="round" stroke-width="2.3" d="'+outline+'"/>'+drawing+'</g>'+
    (small?'':'<path class="hit" transform="'+transform+'" fill="transparent" stroke="transparent" stroke-width="10" d="'+outline+'"/>')+guide+markers+'</svg></div>';
}
let spots=[],pending={score:null,qualities:[],detail:''},active=-1,mode='both',activities=[];
const selected=()=>spots[active]||pending;
let linking=false;
const markedAngles=points=>E.views.filter(v=>points.some(p=>p.marks.some(m=>m.view===v)));
const viewsShown=()=>compact()?markedAngles(spots):mode==='all'?E.views:mode==='both'?['front','back']:[mode];
function mapMode(value) {
  mode=value;
  renderMap();
}
function renderAngles(){
  const p=spots[active];
  $('anglebar').hidden=!p;
  if(!p)linking=false;
  $('byNameText').textContent=linking?t('Add view by name'):t('Add by name');
  $('hint').textContent=linking?t('Tap to set the mark for #{0}',active+1):spots.length?countText(spots.length,'spot')+' · '+t('Tap to add another'):t('Tap the body to add a spot');
  if(!p)return;
  $('currentLocation').textContent='#'+(active+1)+' · '+label(p);
  $('samePoint').setAttribute('aria-pressed',String(linking));
  $('newPoint').setAttribute('aria-pressed',String(!linking));
  $('anglebar').classList.toggle('linking',linking);
  $('angleHint').textContent=linking?t('Tap any view to add or move this mark. The line shows the height of the first mark.'):t('Choose Same spot to mark #{0} from another angle.',active+1);
  $('markedViews').innerHTML=E.views.map(v=>{
    const checked=p.marks.some(m=>m.view===v);
    if(!linking && !checked) return '';
    return '<span class="'+(checked?'mapped':'')+'"><button type="button" data-focus-view="'+v+'" aria-label="'+t(checked?'View {0} for spot {1}':'Mark {0} for spot {1}',camera(v),active+1)+'">'+icon(checked?'check':'plus')+camera(v)+'</button>'+
      (checked&&p.marks.length>1?'<button type="button" data-drop-view="'+v+'" aria-label="'+t('Remove {0} mark from spot {1}',camera(v),active+1)+'">'+icon('close')+'</button>':'')+'</span>';
  }).join('');
}
$('newPoint').onclick=()=>{linking=false;renderMap()};
$('samePoint').onclick=()=>{
  linking=true;
  const p=spots[active];
  const next=E.views.find(v=>!p.marks.some(m=>m.view===v));
  if(next && viewsShown().every(v=>p.marks.some(m=>m.view===v))){
    // Keep the first pin visible when adding the opposite frontal view.
    mapMode(!E.profile(next) && !E.profile(mode)?'both':next);
  }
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
  const quick=compact(),views=viewsShown();
  $('mapTitle').textContent=t(quick?'Copied details':'Body map');
  $('map').setAttribute('aria-label',t(quick?'Marked spots':'Select a location on the body or use Add by name'));
  $('map').classList.toggle('single',views.length===1);
  $('map').classList.toggle('allangles',views.length>2);
  for(const btn of $('mapMode').children) btn.setAttribute('aria-pressed',String(btn.dataset.view===mode));
  if(!quick)renderAngles();
  $('map').innerHTML=views.map(v=>figure(v,spots,active,quick)).join('');
  $('spots').innerHTML=spots.map((p,i)=>'<div class="pinrow '+(i===active?'chosen':'')+'">'+
    '<button type="button" class="selection" data-pin="'+i+'" aria-pressed="'+(i===active)+'"><span class="badge" style="background:'+(palette[p.score]||'var(--green)')+'">'+(i+1)+'</span><span>'+
    esc(quick?label(p):locationText(p))+(p.detail?'<br><small>'+esc(p.detail)+'</small>':'')+
    (quick&&p.qualities.length?'<br><small>'+esc(p.qualities.map(q=>t(q)).join(', '))+'</small>':'')+
    '</span><span class="num">'+(p.score===null?t('Rate'):p.score+'/10')+'</span></button>'+
    (quick?'':'<button type="button" class="square" title="'+t('Change location or add detail')+'" aria-label="'+t('Change spot {0}',i+1)+'" data-spot-edit="'+i+'">'+icon('edit')+'</button>'+
      '<button type="button" class="square danger" aria-label="'+t('Remove spot {0}',i+1)+'" data-remove="'+i+'">'+icon('close')+'</button>')+'</div>').join('');
  $('connections').innerHTML=quick?'':related(spots);
  if(quick){
    const copied=['notes','impact','relief'].filter(id=>$(id).value).map(id=>t(cap(id)));
    $('repeatContext').innerHTML=esc(triggerText(activities,$('triggerOnly').checked))+
      (copied.length?'<div class="subtle">'+icon('note')+esc(copied.join(' · '))+'</div>':'');
  }
  const cautions=[];
  if (spots.some(p=>p.region==='saddle')) cautions.push(t('New saddle numbness or bladder changes with back or leg symptoms need emergency care.'));
  if (spots.some(p=>p.region==='chest')) cautions.push(t('Call emergency services for chest pressure, spreading chest pain or breathlessness.'));
  if (spots.some(p=>p.qualities.includes('Weakness'))) cautions.push(t('Sudden or rapidly worsening weakness needs emergency help. Seek urgent assessment for new weakness.'));
  if (spots.some(p=>p.qualities.includes('Swelling'))) cautions.push(t('A hot swollen joint or one painful swollen leg needs urgent care today.'));
  $('caution').hidden=!cautions.length;
  $('caution').innerHTML=cautions.join(' ')+' <button type="button" id="readSafety">'+t('See warning signs')+'</button>';
  $('readSafety').onclick=()=>$('help').click();
}
function related(points) {
  if(!points.length) return '';
  const ids=[...new Set(points.map(p=>p.region))];
  const shared=E.common(nodes,ids);
  return '<section class="card related"><h3>'+t('Explore your locations')+'</h3><div class="chips">'+refs(ids)+'</div>'+
    (ids.length>1?'<p class="small subtle">'+(shared.length?t('Shared references across these areas. A connection does not establish a common cause.'):t('There is no direct reference common to all these areas. A connection is still possible.'))+'</p><div class="chips">'+refs(shared)+'</div>':'')+'</section>';
}
function choose(i) {
  active=i;
  if (spots[i] && !spots[i].marks.some(m=>viewsShown().includes(m.view))) mode=spots[i].marks[0].view;
  refresh();
}
function addPoint(spot) {
  if(spots.length>=40) return notify(t('This entry already has 40 spots.'));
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
    } catch (error) { notify(t(error.message)) }
  } else addPoint(E.locate(nodes,view,x,y));
};
function spotDialog(index) {
  const current=spots[index];
  const view=current?.marks[0].view||viewsShown()[0];
  const addingView=linking && !current;
  if(addingView){
    const p=spots[active];
    modal(t('Add another angle for #{0}',active+1),
      '<p>'+esc(label(p))+' · '+t('Place an approximate mark from the first point. Tap the map to adjust it.')+'</p>'+
      '<label>'+t('View')+'<select id="namedView">'+E.views.map(v=>'<option value="'+v+'">'+camera(v)+'</option>').join('')+'</select></label>'+
      '<div class="actions"><button id="place" class="primary">'+t('Set mark')+'</button></div>');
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
  modal(current?t('Change marked spot'):t('Add a spot by name'),
    '<p class="subtle">'+t('Use your own left and right. A named spot is placed at an approximate landmark.')+'</p>'+
    '<div class="fields"><label>'+t('View')+'<select id="pickView" '+(current?'disabled':'')+'>'+E.views.map(v=>'<option value="'+v+'">'+camera(v)+'</option>').join('')+'</select></label>'+
    '<label>'+t('Body region')+'<select id="pickArea">'+regionOptions(current?null:view)+'</select></label>'+
    '<label>'+t('Side')+'<select id="pickSide">'+options(E.sides)+'</select></label>'+
    '<label>'+t('Precise location, optional')+'<input id="detail" maxlength="130" placeholder="'+t('For example, tip of little finger')+'"></label>'+
    (current?'<label><input id="keepPin" type="checkbox" checked style="width:auto;min-height:auto;accent-color:var(--green)"> '+t('Keep exact marks when changing only the label')+'</label>':'')+
    '<button class="primary" id="place">'+(current?t('Apply changes'):t('Add spot'))+'</button></div>');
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
  if(target.hasAttribute('data-pin')){
    choose(+target.dataset.pin);
    if(compact()){
      $('spots').querySelector('.chosen').scrollIntoView({block:'nearest'});
      $('scores').children[selected().score].focus();
    }
  } else if(target.hasAttribute('data-remove')){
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
  $('activeSpot').textContent=spots.length?'#'+(active+1)+' · '+label(selected()):t('Per spot');
  Array.from($('scores').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(selected().score===i)));
  Array.from($('qualities').children).forEach(b=>b.setAttribute('aria-pressed',String(selected().qualities.includes(b.value))));
  renderActivities();
}
function renderActivities(){
  const more=$('moreActivities'),expanded=more.getAttribute('aria-expanded')==='true';
  more.textContent=t(expanded?'Show fewer':'More options');
  for(const b of $('activities').children){
    const pressed=activities.includes(b.value);
    b.setAttribute('aria-pressed',String(pressed));
    b.hidden=!expanded && !pressed && E.extraActivities.includes(b.value);
  }
  $('triggerCondition').hidden=!activities.length;
  if(!activities.length)$('triggerOnly').checked=false;
}
$('moreActivities').onclick=()=>{
  const more=$('moreActivities');
  more.setAttribute('aria-expanded',String(more.getAttribute('aria-expanded')!=='true'));
  renderActivities();
};
$('examples').onclick=()=>modal(t('How did it feel?'),'<dl class="examples">'+
  E.qualities.map(q=>'<dt>'+esc(t(q))+'</dt><dd>'+esc(t(E.qualityExamples[q]))+'</dd>').join('')+'</dl>');
function hideQualityTip(){
  const tip=$('qualities').querySelector('[role=tooltip]:not([hidden])');
  if(tip)tip.hidden=true;
}
window.addEventListener('resize',hideQualityTip);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideQualityTip()});
function addQualityTip(button,index){
  const tip=document.createElement('span');
  tip.id='qualityTip'+index;
  tip.setAttribute('role','tooltip');
  tip.textContent=t(E.qualityExamples[button.value]);
  tip.hidden=true;
  button.setAttribute('aria-label',button.textContent);
  button.setAttribute('aria-describedby',tip.id);
  button.append(tip);
  function show(){
    const group=$('qualities');
    hideQualityTip();
    tip.hidden=false;
    const x=button.offsetLeft+(button.offsetWidth-tip.offsetWidth)/2;
    tip.style.left=Math.max(0,Math.min(x,group.clientWidth-tip.offsetWidth))+'px';
    const above=button.getBoundingClientRect().top>tip.offsetHeight+8;
    tip.style.top=button.offsetTop+(above?-tip.offsetHeight-8:button.offsetHeight+8)+'px';
  }
  button.onfocus=show;
  button.onpointerenter=e=>{if(e.pointerType!=='touch')show()};
  button.onpointerleave=e=>{if(e.pointerType!=='touch')tip.hidden=true};
  button.onblur=()=>tip.hidden=true;
}
function makeChoices(id,items,apply) {
  $(id).replaceChildren();
  items.forEach((v,i)=>{
    const b=document.createElement('button');
    b.type='button';
    b.value=v;
    b.textContent=id==='scores'?v:t(v);
    if(id==='scores'){
      b.setAttribute('aria-label',t('{0} out of 10',v));
      b.style.setProperty('--tone',palette[i]);
      b.style.setProperty('--tint',palette[i]+'21');
    }else if(id==='qualities')addQualityTip(b,i);
    b.onclick=()=>{apply(v);changed();refresh()};
    $(id).append(b);
  });
}
function renderEntryActions(){
  $('save').querySelector('span').textContent=t(editing?'Save changes':'Save entry');
  $('reset').textContent=t(editing||repeatWhen?'Cancel':'Clear');
}

function setTime(v=localNow()){
  const [day,hm]=v.split('T');
  $('date').value=day;
  $('date').max=localNow().slice(0,10);
  $('time').value=hm;
}
function setDuration(value){
  const choices=E.durations.includes(value)?E.durations:[...E.durations,value];
  $('duration').innerHTML=options(choices);
  $('duration').value=value;
}
$('now').onclick=()=>{setTime();changed()};
$('form').addEventListener('input',changed);
function loadEntry(r=null,again=false){
  hideQualityTip();
  editing=again?null:r?.id||null;
  repeatWhen=again?r.when:null;
  $('form').classList.toggle('compact',again);
  spots=r?structuredClone(r.spots):[];
  pending={score:null,qualities:[],detail:''};
  activities=[...(r?.activities||[])];
  $('triggerOnly').checked=Boolean(r?.triggerOnly);
  $('moreActivities').setAttribute('aria-expanded','false');
  setTime(again?undefined:r?.when);
  setDuration(r?.duration||E.durations[0]);
  for (const id of ['impact','relief','notes']) $(id).value=r?.[id]||'';
  $('more').open=Boolean(r&&(r.notes||r.impact||r.relief));
  renderEntryActions();
  $('error').hidden=true;
  linking=false;
  active=spots.length?0:-1;
  const views=markedAngles(spots);
  mode=views.length===1?views[0]:views.some(E.profile)?'all':'both';
  refresh();
  dirty=false;
}
$('editRepeat').onclick=()=>{
  $('form').classList.remove('compact');
  refresh();
  $('mapMode').querySelector('[aria-pressed=true]').focus({preventScroll:true});
};
function confirmAction(title,text,label,fn) {
  modal(title,'<p>'+esc(text)+'</p><div class="actions"><button id="no" class="outline">'+t('Cancel')+'</button><button id="yes" class="primary">'+esc(label)+'</button></div><div class="warning" id="confirmError" hidden></div>');
  $('no').onclick=dismiss;
  $('yes').onclick=async()=>{
    try {await fn();dismiss()}
    catch(e){$('confirmError').textContent=t(e.message);$('confirmError').hidden=false}
  };
}
function afterDiscard(fn){
  if(!dirty) return fn();
  confirmAction(t('Discard unsaved changes?'),t('The current draft will be cleared. Saved records are unchanged.'),t('Discard draft'),fn);
}
$('reset').onclick=()=>afterDiscard(()=>{
  const to=editing||repeatWhen?'history':'entry';
  loadEntry();changePage(to);
});
let entryErrorText;
function entryError(message,id){
  entryErrorText=typeof message==='function'?message:()=>t(message);
  $('error').textContent=entryErrorText();
  $('error').hidden=false;
  $(id)?.focus({preventScroll:true});
  $('error').scrollIntoView({block:'nearest'});
}
$('form').onsubmit=async ev=>{
  ev.preventDefault();
  const when=$('date').value+'T'+$('time').value;
  if(!E.timeOK(when)||when>localNow())return entryError('Choose a valid local date and time up to now.','date');
  if(!spots.length) return entryError('Mark a location on the body or use Add by name.','byName');
  const unrated=spots.findIndex(p=>p.score===null);
  if (unrated!==-1) {
    choose(unrated);
    return entryError(()=>t('Choose a pain intensity for spot {0} ({1}).',unrated+1,label(spots[unrated])),'scores');
  }
  try{
    const r=E.validate({id:editing||uniqueId(),when,spots,duration:$('duration').value,activities,triggerOnly:$('triggerOnly').checked,
      notes:$('notes').value.trim(),impact:$('impact').value.trim(),relief:$('relief').value.trim()},nodes);
    const wasEdit=Boolean(editing);
    if(wasEdit&&!records.some(row=>row.id===editing))throw Error('The original entry no longer exists.');
    await persist([r,...records.filter(row=>row.id!==r.id)]);
    loadEntry();clearFilters();changePage('history');
    notify(JournalSession?t('Saved to the repository'):storage==='memory'?t('Saved in memory only. Export before closing.'):wasEdit?t('Changes saved'):t('Entry saved on this device'));
  }catch(e){entryError(e.message,'save')}
};
function mini(points) {
  return '<div class="minimap">'+markedAngles(points).map(v=>figure(v,points,-1,true)).join('')+'</div>';
}
const filters=()=>({from:$('from').value,to:$('to').value,region:$('area').value,side:$('laterality').value});
function clearFilters(){for(const id of ['from','to','area','laterality']) $(id).value=''}

for (const id of ['from','to','area','laterality']) $(id).onchange=showHistory;
$('clearFilters').onclick=()=>{clearFilters();showHistory()};
function triggerText(items,only){
  return items.map(v=>t(v)).concat(only?[t('Pain occurs only then')]:[]).join(' · ');
}
function entryContext(r){
  return [t(r.duration==='Unknown'?'Duration unknown':r.duration),triggerText(r.activities,r.triggerOnly)].filter(Boolean).join(' · ');
}
function rowHTML(r,showNotes=true,showLinks=false) {
  const detail=r.spots.map((p,i)=>'<div class="spotline"><span class="badge" style="background:'+palette[p.score]+'">'+(i+1)+'</span><div><strong>'+esc(locationText(p))+' · '+p.score+'/10</strong>'+
    (p.qualities.length?' · '+esc(p.qualities.map(q=>t(q)).join(', ')):'')+(p.detail&&showNotes?'<div>'+esc(p.detail)+'</div>':'')+'</div></div>').join('');
  const context=entryContext(r);
  const notes=[['impact','Impact'],['relief','Relief'],['notes','Notes']].filter(([key])=>showNotes && r[key])
    .map(([k,title])=>'<p class="prose"><strong>'+t(title)+'</strong>  '+esc(r[k])+'</p>').join('');
  return '<div class="'+(showLinks?'storymap':'reportrow')+'">'+mini(r.spots)+'<div>'+
    '<h3>'+pretty(r.when)+'</h3><div class="subtle small">'+esc(context)+'</div>'+detail+notes+'</div></div>';
}
function graph(rows){
  const rs=E.peakSeries(rows);
  const xpos=i=>rs.length===1?242:31+424*i/(rs.length-1);
  const pts=rs.map((r,i)=>[xpos(i),128-r.peak*11.5]);
  return '<svg class="trend" viewBox="0 0 480 161" role="img" aria-label="'+t('Peak pain ratings in chronological order')+' '+rs.map(r=>r.peak).join(', ')+'">'+
    [0,5,10].map(i=>'<path stroke="#d7e4df" d="M27 '+(128-i*11.5)+'h434"/><text x="0" y="'+(132-i*11.5)+'" font-size="12" fill="#627472">'+i+'</text>').join('')+
    '<polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" stroke="#2b8a78" stroke-width="2.5" stroke-dasharray="4 4" fill="none"/>'+
    pts.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="5.5" fill="'+palette[rs[i].peak]+'" stroke="white" stroke-width="1.5"><title>'+pretty(rs[i].when)+' · '+rs[i].peak+'/10</title></circle>').join('')+
    '<g fill="#4a625f" font-size="12"><text x="18" y="152">'+pretty(rs[0].when)+'</text>'+(rs.length>1?'<text x="459" text-anchor="end" y="152">'+pretty(rs.at(-1).when)+'</text>':'')+'</g></svg>';
}
function showHistory() {
  const f=filters();
  const rows=E.select(records,f);
  const root=$('historyBody');
  if(JournalSession&&!JournalSession.ready()){
    root.innerHTML='<div class="card empty"><h2>'+t('Connect journal')+'</h2><p>'+t('Connect the repository to see your full history.')+'</p></div>';
    return;
  }
  if(f.from && f.to && f.from>f.to) {root.innerHTML='<div class="warning">'+t('Choose the start date before the end date.')+'</div>';return}
  if(!rows.length){
    root.innerHTML='<div class="card empty">'+icon('history')+'<h2>'+(records.length?t('No entries match'):t('No entries yet'))+'</h2><p class="subtle">'+(records.length?t('Try removing a filter.'):t('Saved entries, locations and changes in intensity will appear here.'))+'</p><button class="primary" id="start">'+(records.length?t('Show all entries'):t('Log pain'))+'</button></div>';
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
  const repeated=co.length?'<h3>'+t('Recorded together')+'</h3>'+co.slice(0,4).map(([v,n])=>'<p class="small">'+esc(v)+' · '+countText(n,'entry')+'</p>').join('')+'<p class="small subtle">'+t('Same episode only. Co-occurrence does not tell us the cause.')+'</p>':'';
  root.innerHTML='<div class="historygrid"><div class="card"><div class="row"><h2>'+t('Peak pain per entry')+'</h2><span class="pill">'+countText(rows.length,'entry')+'</span></div>'+
    '<div class="sparkstats small"><span>'+countText(days,'day')+'</span><span>'+t('Latest peak')+' <b>'+E.peak(rows[0])+'/10</b></span></div>'+graph(rows)+
    '<p class="small subtle">'+t('Highest matching spot rating per entry, up to 20 recent entries in order. Unlogged days are unknown.')+'</p></div>'+
    '<div class="card"><h2>'+t('Locations by entry')+'</h2>'+tally.slice(0,5).map(([v,n])=>'<div class="bar"><div class="row"><span>'+esc(v)+'</span><b>'+n+'</b></div><div><b style="width:'+100*n/rows.length+'%"></b></div></div>').join('')+
    (activities.length?'<p class="small subtle">'+t('Movements and activities')+' · '+activities.slice(0,4).map(([v,n])=>esc(t(v))+' ('+n+')').join(', ')+'</p>':'')+repeated+'</div></div>'+
    (f.region||f.side?'<p class="warning">'+t('Only matching spots are shown. Notes, actions and edits apply to the full entry.')+'</p>':'')+
    rows.map(r=>'<article class="card story" data-id="'+r.id+'">'+rowHTML(r,true,true)+
      '<div class="chips">'+refs(r.spots.map(p=>p.region))+'</div>'+
      (E.common(nodes,r.spots.map(p=>p.region)).length?'<div class="small subtle">'+t('Shared references, no cause inferred')+'</div><div class="chips">'+refs(E.common(nodes,r.spots.map(p=>p.region)))+'</div>':'')+
      '<div class="actions"><button data-op="delete" class="danger">'+t('Delete')+'</button><button data-op="edit" class="quiet">'+icon('edit')+t('Edit')+'</button><button data-op="repeat" class="outline">'+t('Log again')+'</button></div></article>').join('');
}
$('historyBody').onclick=ev=>{
  const op=ev.target.closest('[data-op]')?.dataset.op;
  if(!op) return;
  const row=records.find(r=>r.id===ev.target.closest('[data-id]').dataset.id);
  if(op==='delete') {
    confirmAction(t('Delete the entire entry?'),pretty(row.when)+' · '+t(JournalSession?'Remove all {0} spots and notes from the repository journal? Earlier Git versions may retain them.':'All {0} spots and notes will be deleted from this browser.',row.spots.length),t('Delete entry'),async()=>{
      await persist(records.filter(r=>r.id!==row.id));
      if(editing===row.id)loadEntry();
      showHistory();
    });
  } else afterDiscard(()=>{loadEntry(row,op==='repeat');changePage('entry')});
};
const names=Object.values(nodes);
for(const id of ['regionOne','regionTwo']){
  $(id).onchange=compareRegions;
}
function compareRegions(){
  const ids=[$('regionOne').value,$('regionTwo').value],root=$('comparison');
  if(!ids.every(Boolean)){root.replaceChildren();return}
  if(ids[0]===ids[1]){root.textContent=t('Choose two different regions.');return}
  const matches=(r,id)=>r.spots.some(p=>p.region===id);
  const both=records.filter(r=>ids.every(id=>matches(r,id))).length;
  const shared=E.common(nodes,ids);
  root.innerHTML='<p class="small subtle">'+t('All saved entries, either side')+' · '+
    ids.map(id=>esc(term(nodes[id].name))+' '+records.filter(r=>matches(r,id)).length).join(' · ')+' · '+t('Together')+' '+both+'</p>'+
    (shared.length ? shared.map(id=>'<button class="itemlink" data-node="'+id+'">'+esc(term(nodes[id].name))+' <small>'+esc(t(nodes[id].type))+'</small></button><div class="small">'+esc(term(nodes[id].summary))+'</div>').join('') :
      '<p>'+t('No shared reference in this edition. This cannot exclude a connection.')+'</p>')+
    '<div class="chips">'+refs(ids)+'</div>';
}

let current='mapmethod', trail=[];
const normalized=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
// Search either language, including after switching with an active query.
const searchIndex=names.map(node=>{
  const terms=[node.summary,...(node.aliases||[])];
  const titles=[node.id,node.name,data.atlasLt[node.name]].filter(Boolean).map(normalized);
  const text=[...titles,...terms,...terms.map(s=>data.atlasLt[s])].filter(Boolean).map(normalized).join(' ');
  return {node,titles,text};
});
function matches() {
  const cat=$('category').value, q=$('search').value.trim().split(/\s+/).map(normalized);
  const exact=q.join('');
  const hits=searchIndex.filter(({node,text})=>(!cat||cat===node.type)&&q.every(w=>text.includes(w)));
  const rank=({titles})=>titles.includes(exact)?0:titles.some(s=>q.every(w=>s.includes(w)))?1:2;
  const collator=new Intl.Collator(locale());
  hits.sort((a,b)=>rank(a)-rank(b)||collator.compare(term(a.node.name),term(b.node.name)));
  return hits.map(hit=>hit.node);
}
function renderAtlas(query=false) {
  const hits=matches();
  $('resultCount').textContent=t('{0} of {1} entries',hits.length,names.length);
  if(query && hits.length){trail=[];current=hits[0].id}
  $('matches').innerHTML=hits.map(n=>'<button data-node="'+n.id+'" '+(n.id===current?'aria-current="true"':'')+'>'+esc(term(n.name))+'<small>'+esc(t(n.type))+'</small></button>').join('') || '<p class="subtle">'+t('No match. Try a body area, structure or term.')+'</p>';
  if(!hits.length) {
    $('article').innerHTML='<h2>'+t('No results')+'</h2><p>'+t('Clear the category or use a shorter search.')+'</p><button id="clearSearch" class="outline">'+t('Show all entries')+'</button>';
    $('clearSearch').onclick=()=>{$('search').value='';$('category').value='';renderAtlas();$('search').focus()};
    return;
  }
  const n=nodes[current];
  const related=[...new Set([...n.links,...n.incoming])];
  const groups=[...new Set(related.map(k=>nodes[k].type))];
  $('article').innerHTML='<div class="row"><span class="pill">'+esc(t(n.type))+'</span>'+(trail.length?'<button class="link" id="prev">'+icon('back')+t('Previous')+'</button>':'')+'</div>'+
    '<h2>'+esc(term(n.name))+'</h2>'+(n.aliases?'<p class="subtle small">'+esc(n.aliases.map(term).join(' · '))+'</p>':'')+
    '<p class="articletext">'+esc(term(n.summary))+'</p>'+
    (n.id==='mapmethod'?'<h3>'+t('How the structures fit together')+'</h3><div class="chips">'+refs(['bone','capsule','movementterms','nervebuild','rootpath','reflex','nociception'])+'</div>':'')+
    (n.type==='Region'?'<p class="small subtle">'+t('References for discussion. This location cannot tell which structure is responsible.')+'</p>':'')+
    groups.map(type=>'<h3>'+esc(t('{0} references',t(type)))+'</h3><div class="chips">'+refs(related.filter(id=>nodes[id].type===type))+'</div>').join('')+
    '<div class="sources"><h3>'+t('Sources')+'</h3><p>'+esc(term(chapters[n.chapter].title))+' · '+t('Reviewed')+' '+reviewDate(chapters[n.chapter])+'</p>'+citations(n.sources)+'</div>';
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
  if(JournalSession && !JournalSession.ready())return JournalSession.open();
  modal(t('My data'),'<p><b>'+countText(records.length,'entry')+'</b> · '+(JournalSession?t('Repository journal'):storage==='memory'?t('Temporary memory'):t('This browser only'))+'</p>'+
    '<p>'+t(JournalSession?'The complete journal is stored in this project, including notes.':'This journal has no account or automatic sync. Moving the HTML file, another browser, private mode or clearing site data can hide or erase entries. Keep a backup before changing devices.')+'</p>'+
    '<p>'+t('Entries and exported files are unencrypted. Use a private device and keep backups separate from the shareable tool. A backup includes all notes. For a visit use the report instead.')+'</p>'+
    '<div class="buttonstack"><button id="export" class="primary">'+icon('download')+t('Download JSON backup')+'</button>'+
    '<label>'+t('Restore from a backup')+'<input type="file" id="import" accept=".json,application/json"></label></div>'+
    '<div id="importResult" role="status"></div><button id="erase" class="danger">'+t('Delete all saved entries')+'</button>');
  $('erase').disabled=!records.length;
  $('erase').hidden=!!JournalSession;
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
      root.innerHTML='<p>'+t('{0} new · {1} identical · {2} edited versions with matching IDs. Existing entries are kept. Conflicts are skipped.',add.length,same,conflicts)+'</p>'+
        (add.length?'<button class="outline" id="merge">'+t('Import {0} new entries',add.length)+'</button>':'');
      if(add.length)$('merge').onclick=async()=>{
        try{await persist([...records,...add]);dismiss();clearFilters();changePage('history');notify(t('Imported {0} entries',add.length))}
        catch(err){root.textContent=t(err.message)}
      };
    } catch {root.textContent=t('Cannot read this backup. Check that it is an unmodified Pain Atlas JSON file under 24 MB. Nothing was imported.')}
  };
  if(!JournalSession)$('erase').onclick=()=>confirmAction(t('Delete all saved entries?'),t('This removes {0} saved entries from this browser. Download a backup first if you need them.',records.length),t('Delete saved entries'),async()=>{
    await persist([]);if(editing)loadEntry();clearFilters();if(page==='history')showHistory();notify(t('Local entries deleted'));
  });
};
const viewExplanation=()=>t('Repeated numbers in different views show one reported spot. Side labels refer to the patient and view labels to the viewing angle.');
function reportContent(rows,f,include){
  const tally=E.counts(rows,r=>r.spots.map(label));
  return '<h2>'+t('Pain journal · Visit summary')+'</h2><div class="reportmeta"><p>'+t('Patient-reported observations')+' · '+countText(rows.length,'entry')+' · '+esc(f.from||rows.at(-1).when.slice(0,10))+' '+t('to')+' '+esc(f.to||rows[0].when.slice(0,10))+'</p>'+
    '<p class="small">'+esc([f.side&&t(f.side),f.region&&term(nodes[f.region].name)].filter(Boolean).join(' · ')||t('All locations'))+' · '+(include?t('Includes free text for whole episodes'):t('Free text omitted'))+'</p>'+
    '<p class="small">'+t('Local times as entered. Left and right are the patient’s.')+' '+viewExplanation()+' '+t('Scores range from 0 (no pain) to 10 (worst possible). Unrecorded times are unknown.')+'</p>'+
    '<p><b>'+t('Entries by location')+'</b> · '+tally.map(([loc,n])=>esc(loc)+' ('+n+')').join(', ')+'</p></div>'+
    rows.map(r=>rowHTML(r,include)).join('');
}
$('report').onclick=()=>{
  const f=page==='history'?filters():{};
  const rows=E.select(records,f);
  if(!rows.length) return modal(t('Visit report'),'<p>'+(records.length?t('No entries match the History filters. Change the filters to prepare a report.'):t('Save a pain entry to prepare a visit report.'))+'</p>');
  modal(t('Review visit report'),'<p>'+t('Use History filters to limit dates, locations or sides. Only saved observations are included. Review notes for private details before sharing.')+'</p>'+
    '<label><input id="include" type="checkbox" style="width:auto;min-height:auto;accent-color:var(--green)"> '+t('Include notes, exact location details, impact and relief')+'</label>'+
    '<div class="actions"><button id="text" class="outline">'+icon('download')+t('Save text')+'</button><button id="paper" class="primary">'+icon('print')+t('Print / Save PDF')+'</button></div><div class="divider"></div><div id="preview"></div>',true);
  function update(){
    $('preview').innerHTML=reportContent(rows,f,$('include').checked);
    $('print').innerHTML=reportContent(rows,f,$('include').checked);
  }
  update();
  $('include').onchange=update;
  $('paper').onclick=()=>window.print();
  $('text').onclick=()=>{
    const include=$('include').checked;
    const lines=[t('Pain journal · Visit summary'),$('preview').querySelector('.reportmeta').innerText
      .replace(viewExplanation()+' ',''),''];
    for (const r of rows){
      lines.push(pretty(r.when),entryContext(r));
      r.spots.forEach((p,i)=>lines.push('  '+(i+1)+'. '+[locationText(p),p.score+'/10',...p.qualities.map(q=>t(q)),include?p.detail:''].filter(Boolean).join(' · ')));
      for (const k of ['impact','relief','notes']) if(include && r[k]) lines.push(t(cap(k))+' · '+r[k]);
      lines.push('');
    }
    download('visit-report-'+localNow().slice(0,10)+'.txt',lines.join('\n'),'text/plain;charset=utf-8');
  };
};
function renderLanguage(){
  document.documentElement.lang=lang;
  for(const translate of template)translate();
  for(const b of $('language').children)b.setAttribute('aria-pressed',String(b.lang===lang));
  if(storage==='memory'){
    $('storageWarning').hidden=false;
    $('storageWarning').textContent=t('Browser storage is unavailable or unreadable. Existing data will not be overwritten. New entries last only until you close this page. Export a backup from My data before leaving.');
    $('localHint').textContent=t('Temporary only · export a backup before leaving');
  }
  // Keep the canonical option values, draft and active filters when labels change.
  function fill(id,html){
    const select=$(id),value=select.value;
    select.innerHTML=html;
    if(value)select.value=value;
  }
  const first=label=>'<option value="">'+t(label)+'</option>';
  setDuration($('duration').value||E.durations[0]);
  fill('area',first('All locations')+regionOptions());
  fill('laterality',first('All sides')+options(E.sides));
  for(const id of ['regionOne','regionTwo'])fill(id,first('Choose a region')+regionOptions());
  fill('category',first('All categories')+options([...new Set(names.map(n=>n.type))]));
  makeChoices('scores',palette.map((_,i)=>i),v=>selected().score=v);
  makeChoices('qualities',E.qualities,v=>toggleItem(selected().qualities,v));
  makeChoices('activities',E.activities,v=>toggleItem(activities,v));
  $('toast').hidden=true;
  JournalSession?.render();
  if(!$('error').hidden)$('error').textContent=entryErrorText();
  renderHeading();
  renderEntryActions();
  refresh();
  if(page==='history')showHistory();
  if(page==='atlas'){renderAtlas();compareRegions()}
}
$('language').onclick=event=>{
  const button=event.target.closest('button');
  if(!button||button.lang===lang)return;
  lang=button.lang;
  try {localStorage.setItem(languageKey,lang)} catch {/* Keep the choice for this page. */}
  renderLanguage();
};
boot();
renderLanguage();
loadEntry();
JournalSession?.init();

'use strict';
// Only included when the target project opts into repository storage.
// The sole legacy localStorage access is the one-time browser migration.
const JournalSession=(()=>{
  const base='http://127.0.0.1:48676/';
  const localFile=location.protocol==='file:';
  let endpoint='',tag='',busy=false,reading=false,error='',legacy=null,legacyError=false;
  const ready=()=>!!tag;
  const unavailable='Cannot reach the repository. Open the link from Start-session.cmd or enter the current connection code.';
  const conflict='The journal changed on disk. Check the latest version before saving. Your draft is still here.';
  const failed='Could not confirm the save. Check the repository journal before retrying.';
  function request(headers,body){
    return fetch(endpoint,{method:body===undefined?'GET':'PUT',body,
      headers:{'X-Pain-Atlas':'journal',...headers},credentials:'omit',cache:'no-store',
      redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
  }
  function render(){
    $('session').hidden=false;
    const label=busy?t('Saving…'):error?t('Check connection'):ready()?t('Repository journal'):t('Connect journal');
    $('sessionLabel').textContent=label;
    $('session').classList.toggle('linked',ready()&&!error);
    $('session').classList.toggle('paused',!!error);
    $('save').disabled=!ready()||busy;
    $('localHint').textContent=ready()?t('Saves to records/pain-atlas.json'):t('Connect the repository to save entries.');
    $('sessionWarning').hidden=ready()&&!error;
    $('sessionWarning').textContent=t(error||'Open the journal link from your agent or run Start-session.cmd. Connect here to import earlier browser entries.');
    const panel=$('migration');
    panel.hidden=!(ready() && (legacy?.length||legacyError));
    if(panel.hidden)return;
    if(legacyError){
      panel.textContent=t('The earlier browser journal could not be read. Its contents were left unchanged.');
      return;
    }
    const plan=E.migrate(records,legacy);
    const complete=plan.same===legacy.length;
    panel.innerHTML='<div><strong>'+t('Earlier browser journal')+' · '+countText(legacy.length,'entry')+'</strong>'+
      '<p class="small subtle">'+t('{0} new · {1} with extra notes · {2} identical · {3} conflicts',plan.added,plan.enriched,plan.same,plan.conflicts)+'</p></div>'+
      '<button class="outline" id="reviewMove">'+t(complete?'Review browser copy':'Import browser history')+'</button>';
    $('reviewMove').onclick=()=>reviewMove(plan,complete);
  }
  function readLegacy(){
    if(!localFile)return;
    try{
      const raw=localStorage.getItem(key);
      legacy=raw?E.decode(raw,nodes):[];
      legacyError=false;
    }catch{legacyError=true;legacy=null}
  }
  function reviewMove(plan,complete){
    const summary=t('{0} new · {1} with extra notes · {2} identical · {3} conflicts',plan.added,plan.enriched,plan.same,plan.conflicts);
    const info=complete?t('Every browser entry matches the project file. You can now remove the old copy from this browser. The repository journal will stay intact.'):
      t('Copy all new entries, including notes, impact, relief and exact locations, into the private repository. Fill missing text only when all other fields agree. Conflicts stay in the browser for review.');
    modal(t('Earlier browser journal'),'<p class="sessionScope">'+summary+'</p><p>'+info+'</p>'+
      '<div class="actions"><button id="leaveBrowser" class="quiet">'+t('Cancel')+'</button>'+
      '<button id="moveBrowser" class="primary">'+t(complete?'Remove browser copy':'Import to repository')+'</button></div>'+
      '<p class="warning" id="moveError" role="alert" hidden></p>');
    $('leaveBrowser').onclick=dismiss;
    $('moveBrowser').disabled=!complete && !plan.added && !plan.enriched;
    $('moveBrowser').onclick=async()=>{
      const button=$('moveBrowser'),notice=$('moveError');
      button.disabled=true;
      try{
        const current=()=>E.decode(localStorage.getItem(key),nodes);
        if(E.encode(current())!==E.encode(legacy))throw Error(conflict);
        if(complete){
          // Recheck both sources immediately before an explicitly requested removal.
          const reply=await request({});
          if(!reply.ok || reply.headers.get('etag')!==tag)throw Error(conflict);
          const fresh=E.decode(await reply.text(),nodes);
          const old=current();
          if(E.encode(old)!==E.encode(legacy) || E.migrate(fresh,old).same!==old.length)throw Error(conflict);
          localStorage.removeItem(key);
          legacy=[];
        }else{
          await persist(plan.rows);
          readLegacy();
        }
        dismiss();
        render();
        if(!dirty)changePage('history');
        notify(t(complete?'Browser copy removed':'Saved to the repository'));
      }catch(e){
        notice.hidden=false;
        notice.textContent=t(e.message===conflict?conflict:failed);
        button.disabled=false;
      }
    };
  }
  async function refresh(){
    if(!endpoint||busy||reading)return;
    reading=true;
    const source=endpoint,version=tag;
    try{
      const reply=await request(tag?{'If-None-Match':tag}:{});
      if(busy||version!==tag||source!==endpoint)return;
      if(reply.status===304){if(error){error='';render()}return}
      const nextTag=reply.headers.get('etag');
      if(!reply.ok||!nextTag)throw Error();
      const rows=E.decode(await reply.text(),nodes);
      if(busy||version!==tag||source!==endpoint)return;
      if(tag && (editing || $('dialog').open)){
        error=conflict;render();return;
      }
      tag=nextTag;
      error='';
      readLegacy();
      replaceRecords(rows);
      if(page==='history')showHistory();
      if(page==='atlas')renderAtlas();
    }catch{
      if(!busy && source===endpoint && tag===version){error=unavailable;render()}
    }finally{reading=false}
  }
  async function write(raw){
    if(!tag||busy)throw Error(unavailable);
    busy=true;
    $('main').inert=true;
    $('dialog').inert=true;
    render();
    let message=failed;
    try{
      const reply=await request({'Content-Type':'application/json','If-Match':tag},raw);
      if(reply.status===412)message=conflict;
      if(reply.status!==204||!reply.headers.get('etag'))throw Error();
      tag=reply.headers.get('etag');
      error='';
    }catch{
      error=message;
      throw Error(message);
    }finally{
      busy=false;
      $('main').inert=false;
      $('dialog').inert=false;
      render();
    }
  }
  function open(){
    const pair=localFile&&(!tag||error===unavailable);
    modal(t('Repository journal'),'<p class="sessionScope"><strong>records/pain-atlas.json</strong>'+
      (tag?' · '+countText(records.length,'entry'):'')+'</p>'+
      '<p>'+t('This session uses your entire journal. Saves update the project file directly. Your records stay there when the session ends.')+'</p>'+
      (error?'<p class="warning">'+t(error)+'</p>':'')+
      (pair?'<form id="pairSession"><label>'+t('Connection code')+'<input autocomplete="off" spellcheck="false" id="sessionCode" required></label>'+
        '<div class="actions"><button class="primary">'+t('Connect journal')+'</button></div></form>':
        '<div class="actions"><button class="outline" id="refreshJournal">'+t('Refresh journal')+'</button></div>'));
    if(pair){
      $('sessionCode').focus();
      $('pairSession').onsubmit=event=>{
        event.preventDefault();
        const code=$('sessionCode').value.trim().toLowerCase();
        if(!/^[a-f0-9]{32}$/.test(code)){
          $('sessionCode').setCustomValidity(t('Enter the 32-character connection code.'));
          $('sessionCode').reportValidity();
          return;
        }
        dismiss();
        endpoint=base+code+'/journal';
        refresh();
      };
      $('sessionCode').oninput=()=>$('sessionCode').setCustomValidity('');
    }else $('refreshJournal').onclick=()=>{
      dismiss();
      if(editing && error===conflict)afterDiscard(()=>{loadEntry();refresh()});
      else refresh();
    };
  }
  function init(){
    $('session').onclick=open;
    window.addEventListener('hashchange',connect);
    connect();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
    setInterval(()=>{if(!document.hidden)refresh()},20000);
  }
  function connect(){
    const match=localFile?location.hash.match(/^#session=([a-f0-9]{32})$/):
      location.href.match(/^http:\/\/127\.0\.0\.1:48676\/([a-f0-9]{32})\/$/);
    if(match){
      endpoint=base+match[1]+'/journal';
      if(localFile)history.replaceState(null,'',location.href.split('#')[0]);
      refresh();
    }
  }
  return {init,ready,open,render,write,saving:()=>busy};
})();

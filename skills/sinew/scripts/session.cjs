// atlas.py bundles this with the same validator and region IDs as the journal UI.
// A repository owns its journal. The helper has no path or data discovery API.
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {randomBytes,createHash}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const limit=24*1024*1024;
const port=48676;
const digest=raw=>'"'+createHash('sha256').update(raw).digest('hex')+'"';

function createSession(root=path.resolve(__dirname,'..'),idleMs=4*60*60*1000){
  root=fs.realpathSync(root);
  const file=path.join(root,'records','pain-atlas.json');
  const html=fs.readFileSync(path.join(root,'pain-atlas','index.html'));
  const code=randomBytes(16).toString('hex');
  const route='/'+code+'/';
  function read(){
    const stat=fs.lstatSync(file);
    if(!stat.isFile() || stat.size>limit || fs.realpathSync(file)!==file)throw Error('Invalid journal file.');
    const raw=fs.readFileSync(file,'utf8');
    AtlasEngine.decode(raw,sessionRegions);
    return {raw,etag:digest(raw)};
  }
  read(); // A missing or unreadable database must never appear as an empty journal.
  function write(raw,expected){
    const value=JSON.parse(raw);
    if(value.format!=='pain-atlas/2')throw Error();
    const rows=AtlasEngine.decode(raw,sessionRegions);
    const next=JSON.stringify(JSON.parse(AtlasEngine.encode(rows)),null,2)+'\n';
    if(Buffer.byteLength(next)>limit)throw Error();
    const current=read();
    if(current.etag!==expected)return current.raw===next?current.etag:null;
    const tmp=file+'.'+randomBytes(8).toString('hex')+'.tmp';
    const lock=file+'.lock';
    const fd=fs.openSync(lock,'wx',0o600);
    try {
      fs.writeFileSync(tmp,next,{flag:'wx',mode:0o600});
      if(read().etag!==expected)return null;
      fs.renameSync(tmp,file);
      return digest(next);
    } finally {
      fs.closeSync(fd);
      if(fs.existsSync(tmp))fs.unlinkSync(tmp);
      fs.unlinkSync(lock);
    }
  }
  const server=http.createServer(async(req,res)=>{
    const h=req.headers;
    const host='127.0.0.1:'+req.socket.localPort;
    const origin='http://'+host;
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    function send(code,body='',type='text/plain'){
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8'});
      res.end(body);
    }
    if(h.host!==host || !req.url.startsWith(route))return send(404);
    if(h.origin && h.origin!==origin && h.origin!=='null')return send(403);
    if(req.url===route && req.method==='GET'){
      idle.refresh();
      return send(200,html,'text/html');
    }
    if(req.url!==route+'journal')return send(404);
    // Only the local file page needs CORS. Its session key is in the private route.
    if(h.origin==='null'){
      res.setHeader('Access-Control-Allow-Origin','null');
      res.setHeader('Access-Control-Expose-Headers','ETag');
      if(req.method==='OPTIONS'){
        res.setHeader('Access-Control-Allow-Methods','GET, PUT');
        res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Pain-Atlas, If-Match, If-None-Match');
        return send(204);
      }
    }
    if(h['x-pain-atlas']!=='journal')return send(403);
    try{
      if(req.method==='GET'){
        const {etag,raw}=read();
        res.setHeader('ETag',etag);
        if(h['if-none-match']===etag)return send(304);
        idle.refresh();
        return send(200,raw,'application/json');
      }
      if(req.method!=='PUT')return send(405);
      if(!h.origin || h['content-type']!=='application/json')return send(403);
      if(!h['if-match'])return send(428);
      let bytes=0;
      const chunks=[];
      for await(const chunk of req){
        bytes+=chunk.length;
        if(bytes>limit)return send(413);
        chunks.push(chunk);
      }
      const etag=write(Buffer.concat(chunks).toString('utf8'),h['if-match']);
      if(!etag)return send(412);
      res.setHeader('ETag',etag);
      idle.refresh();
      return send(204);
    } catch {return send(409)}
  });
  const idle=setTimeout(stop,idleMs);
  idle.unref();
  server.on('close',()=>clearTimeout(idle));
  function stop(){
    clearTimeout(idle);
    server.close();
    server.closeIdleConnections?.();
  }
  return {server,code,file,route,stop};
}

if(require.main===module){
  try{
    const {server,code,route,stop}=createSession();
    process.once('SIGINT',stop);
    process.once('SIGTERM',stop);
    server.on('error',error=>{
      stop();
      console.error(error.code==='EADDRINUSE'?'A journal is already open. Use its private link or stop the other helper.':'Could not start Pain Atlas.');
      process.exitCode=1;
    });
    server.listen(port,'127.0.0.1',()=>{
      const url=pathToFileURL(path.join(__dirname,'index.html'));
      url.hash='session='+code;
      const journal='http://127.0.0.1:'+port+route;
      console.log('Open journal  '+journal);
      console.log('Import earlier browser entries  '+url.href);
      console.log('Connection code  '+code);
      console.log('Database  records/pain-atlas.json');
      console.log('Ctrl+C stops the helper. Your records stay in the repository.');
      if(process.platform==='win32' && process.argv.includes('--open')){
        const browser=require('node:child_process').spawn('explorer.exe',[journal],{windowsHide:true,stdio:'ignore'});
        browser.on('error',()=>console.error('Open the journal link above in your browser.'));
        browser.unref();
      }
    });
  }catch{
    console.error('Cannot open this project. Check records/pain-atlas.json and pain-atlas/index.html. Nothing was changed.');
    process.exitCode=1;
  }
}
module.exports={createSession,port};

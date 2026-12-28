'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {once}=require('node:events');
const {fixture,sample,extra,E}=require('./session-project.cjs');
const project=fixture();
test.after(()=>project.remove());

test('migration can add notes to an identical episode without overwriting other values',()=>{
  const rich={...sample,notes:'test',spots:[{...sample.spots[0],detail:'test detail'}]};
  const result=E.migrate([sample],[rich,extra]);
  assert.equal(result.added,1);
  assert.equal(result.enriched,1);
  assert.deepEqual(result.rows,[rich,extra]);
  assert.equal(E.migrate(result.rows,[rich,extra]).same,2);
  assert.equal(E.migrate([rich],[{...rich,notes:'other'}]).conflicts,1);
  assert.equal(E.migrate([rich],[sample]).conflicts,1);
  const mismatch=E.migrate([sample],[{...rich,spots:[{...rich.spots[0],score:4}]}]);
  assert.equal(mismatch.conflicts,1);
  assert.deepEqual(mismatch.rows,[sample]);
});

async function helper(t,timeout){
  const session=project.createSession(project.dir,timeout);
  const {server,route}=session;
  t.after(session.stop);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const url=origin+route;
  const request=(method='GET',body,etag,from=origin)=>fetch(url+'journal',{
    method,body,headers:{Origin:from,'Content-Type':'application/json','X-Pain-Atlas':'journal',...(etag?{'If-Match':etag}:{})}
  });
  return {...session,url,origin,request};
}

test('reads the whole repository, validates writes, and rejects stale versions',async t=>{
  const {request,url,origin}=await helper(t);
  assert.equal((await fetch(origin+'/journal')).status,404);
  assert.equal((await fetch(url+'journal')).status,403);
  assert.equal((await request('GET',undefined,undefined,'https://example.org')).status,403);
  assert.equal((await fetch(url+'records/pain-atlas.json')).status,404);
  const resp=await request();
  const etag=resp.headers.get('etag');
  assert.deepEqual((await resp.json()).entries,[sample]);
  assert.equal((await request('PUT','{}',etag)).status,409);
  assert.equal((await request('PUT',E.encode([{...sample,spots:[]}]),etag)).status,409);
  assert.equal((await request('PUT',E.encode([sample,extra]))).status,428);
  assert.equal((await request('PUT',E.encode([sample,extra]),etag)).status,204);
  assert.equal((await request('PUT',E.encode([sample,extra]),etag)).status,204);
  assert.equal((await request('PUT',E.encode([sample]),etag)).status,412);
  assert.deepEqual(project.read(),[sample,extra]);
  const fresh=(await request()).headers.get('etag');
  fs.writeFileSync(project.file,E.encode([extra]));
  assert.equal((await request('PUT',E.encode([]),fresh)).status,412);
  assert.deepEqual(project.read(),[extra]);
});

test('idle timeout preserves the full journal and builds never include observations',async t=>{
  const {server}=await helper(t,200);
  const ended=once(server,'close');
  await ended;
  assert.deepEqual(project.read(),[extra]);
  for(const name of ['index.html','session-host.cjs']){
    assert.doesNotMatch(fs.readFileSync(require('node:path').join(project.app,name),'utf8'),/fixture-0|test note/);
  }
});
test('a damaged or absent file cannot become an empty journal',()=>{
  fs.writeFileSync(project.file,'broken');
  assert.throws(()=>project.createSession());
  assert.equal(fs.readFileSync(project.file,'utf8'),'broken');
  fs.unlinkSync(project.file);
  assert.throws(()=>project.createSession());
  assert.ok(!fs.existsSync(project.file));
});

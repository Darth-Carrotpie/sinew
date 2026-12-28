'use strict';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const E=require('../skills/sinew/assets/engine.js');
const sample={id:'fixture-01',when:'2024-01-02T09:00',duration:'5–30 min',activities:['Exercise'],
  notes:'',relief:'',impact:'',spots:[{region:'knee',side:'Left',score:0,qualities:['Aching'],detail:'',
    marks:[{view:'front',x:32,y:564},{view:'back',x:-32,y:564}]}]};
const extra={...sample,id:'fixture-02',when:'2024-01-03T13:00',notes:'test note'};
function fixture(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sinew-repository-'));
  const app=path.join(dir,'pain-atlas');
  const file=path.join(dir,'records','pain-atlas.json');
  fs.mkdirSync(app);
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(path.join(app,'storage.json'),JSON.stringify({journal:'records/pain-atlas.json'}));
  fs.writeFileSync(file,E.encode([sample]));
  const before=fs.readFileSync(file,'utf8');
  const run=(...args)=>execFileSync('python',['-B','-X','utf8','skills/sinew/scripts/atlas.py',...args],{cwd:root,encoding:'utf8'});
  run('seed',dir);
  run('--project',dir,'build');
  run('--project',dir,'check');
  require('node:assert/strict').equal(fs.readFileSync(file,'utf8'),before);
  const api=require(path.join(app,'session-host.cjs'));
  return {dir,app,file,run,...api,read:()=>JSON.parse(fs.readFileSync(file,'utf8')).entries,
    remove:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
module.exports={fixture,sample,extra,E};

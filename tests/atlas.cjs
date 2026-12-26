'use strict';
const assert=require('node:assert/strict');
require('./play.cjs');
require('../rain/atlas.js');
const ui={querySelectorAll:()=>[]},input={keyName:()=>'Tab'};
for(const [index,l] of RainLevels.entries()){
  const events=[],s=RainSim.create(index,{},(type,d)=>events.push([type,d]));
  const profile={album:[],run:{ids:[]}};
  function draw(){
    RainAtlas.draw(ui,s,profile,index,input);
    assert.doesNotMatch(ui.innerHTML,/NaN|undefined/);
    return ui.innerHTML;
  }
  const fresh=draw();
  assert.match(fresh,/BONUS  \+1/);
  profile.run.ids.push('rain-'+index+'-flair');
  assert.match(draw(),/BONUS EARNED/);
  profile.run.ids.pop();
  assert.equal((fresh.match(/data-mark="boss"/g)||[]).length,(index<7?3:index<14?5:8)+(l.bossKind?2:0));
  assert.equal((fresh.match(/data-mark="passage"/g)||[]).length,1); // Legend only
  assert.equal((fresh.match(/data-mark="memory"/g)||[]).length,1);
  if(l.niche==null)continue;
  const b=s.rides[l.niche];
  s.gate=null; // Position fixture just above the edge, away from the token.
  Object.assign(s.p,{x:b.x+21,y:b.y-.01,ground:false,vy:10,surface:null});
  for(let j=0;j<3;j++)RainSim.update(s,{},.008);
  const entries=events.filter(([type])=>type==='passage');
  assert.equal(entries.length,1);
  assert.equal(s.level.pickups[l.nicheToken].taken,false);
  profile.run.ids=[entries[0][1].id];
  profile.album=[l.id+'-relic'];
  const marked=draw();
  for(const kind of l.pickups.some(p=>p.kind==='relic')?['memory','passage']:['passage'])
    assert.equal(marked.split('data-mark="'+kind+'"').length-1,4); // Pin, details, legend, profile
  profile.run.ids=[l.pickups[l.nicheToken].id];
  assert.equal(draw(),marked);
}
// Memories, duplicates and ordinary tokens never punch a bonus seal.
for(const offset of [0,7,14])for(let mask=0;mask<128;mask++){
  const ids=RainLevels.slice(offset,offset+7).filter((_,i)=>mask&(1<<i)).map(l=>l.id+'-flair');
  const ticket=RainAtlas.ticket([...ids,...ids,'rain-0-relic','rain-1-enemy-1'],offset);
  assert.equal((ticket.match(/class="punched"/g)||[]).length,ids.length);
  assert.ok(ticket.includes('aria-label="'+ids.length+' of 7 street tricks"'));
}
console.log('Verified 21 maps, 13 arenas and 384 ticket combinations.');
// The single-file edition must also resolve the seven southern shore
// portraits from its embedded art table, without a sibling rain/ folder.
const drawings=RainLevels.map((_,i)=>i<14?'map'+i+'.jpg':'mortal-'+i+'.webp');
for (const [i,file] of drawings.entries()) assert.equal(RainAtlas.info(i).photo,'rain/art/'+file);
const saved=global.RainTextures;
try{
  global.RainTextures=Object.fromEntries(drawings.map(name=>[name,'inline/'+name]));
  delete require.cache[require.resolve('../rain/atlas.js')];require('../rain/atlas.js');
  for(const [i,file] of drawings.entries()){
    assert.equal(RainAtlas.info(i).photo,'inline/'+file);
    const s=RainSim.create(i,{},()=>{});
    RainAtlas.draw(ui,s,{album:[],run:{ids:[]}},i,input);
    assert.ok(ui.innerHTML.includes('href="inline/'+file+'"'));
  }
}finally{
  global.RainTextures=saved;
  delete require.cache[require.resolve('../rain/atlas.js')];require('../rain/atlas.js');
}

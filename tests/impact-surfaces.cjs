'use strict';
// Verify analytic contacts against the live collider profiles. Expose only
// the emitter from an isolated copy so production keeps its tiny API.
const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;
for(const name of ['levels','sim','parkour'])require('../rain/'+name+'.js');
const src=fs.readFileSync(require.resolve('../rain/impact.js'),'utf8');
const start=src.indexOf('const grade='),end=src.indexOf('function debris(');
assert(start>0&&end>start);
const land=new Function('window',`const {sqrt,min,max}=Math,gravity=1470,reduced=false,rand=()=>.5;
  ${src.slice(start,end)}
  return contact`)(global);
let profiles=0,arcs=0,worst=0;
for(let i=0;i<21;i++){
  for(const b of RainSim.create(i).surfaces){
    if(!b.slope&&!b.dome)continue;
    profiles++;
    for(const portion of [.08,.25,.5,.77,.93]){
      const x=b.x+b.w*portion,y=RainParkour.deckY(b,x);
      for(const vx of [-200,-50,0,50,200]){
        const q={x:x-vx*.4,y:y-117.6,vx,vy:0,life:1};
        land(q,[b]);
        assert.equal(q.platform,b);
        assert(Number.isFinite(q.floor));
        const dy=Math.abs(q.fy-(q.y+735*q.floor**2));
        worst=Math.max(worst,dy);
        assert(dy<.18,'air gap '+dy+' at '+i);
        assert(Math.abs(q.fy-RainParkour.deckY(b,q.fx))<.001);
        arcs++;
      }
    }
  }
}
for(const v of [{},{vx:200,vy:85},{vx:-300,vy:-98}]){
  const b={x:10,w:390,y:340,ride:true,...v},q={x:160,y:250,vx:90,vy:-100,life:1};
  land(q,[b]);
  assert(q.floor>0&&q.floor<1);
  assert(Math.abs(q.fx-b.x-(b.vx||0)*q.floor-q.local)<.0001);
  assert(Math.abs(q.fy-b.y-(b.vy||0)*q.floor)<.0001);
}
const q={x:20,y:90,vx:90,vy:90,life:1};
land(q,[{x:0,y:180,w:80,goneUntil:30},{x:0,y:140,w:26},{x:0,y:320,w:300}]);
assert.equal(q.fy,320);
assert(profiles>=30&&arcs>=750);
console.log('Profiles',profiles,'trajectories',arcs,'worst error (px)',worst.toFixed(4));

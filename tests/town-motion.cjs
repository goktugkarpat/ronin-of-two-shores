'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
require(path.join(root,'tests/play.cjs'));
global.Path2D=class {constructor(v){assert(!/NaN|undefined|Infinity/.test(v))}};
require(path.join(root,'rain/folk.js'));
let depth=0,calls=0,shoes=0,life=0,passengers=0;
const style={addColorStop(){}};
const ctx=new Proxy({globalAlpha:1},{get(o,k){return k in o?o[k]:(...args)=>{
 calls++;
 if(k==='save')depth++;if(k==='restore')assert(--depth>=0);
 if(k==='fill'&&args[0]==='shoe')shoes++;
 for(const a of args)if(typeof a==='number')assert(Number.isFinite(a),k);
 if(k==='ellipse')assert(args[2]>=0&&args[3]>=0);
 if(k==='arc')assert(args[2]>=0);
 return style;
}}});
const src=fs.readFileSync(path.join(root,'rain/city.js'),'utf8');
function fn(name){const a=src.indexOf('  function '+name+'(');assert(a>=0);return src.slice(a,src.indexOf('\n  }',a)+4)}
const code=['ease','windowWalker','platformStep','commuters','houseLife'].map(fn).join('\n');
const assets=`const pantLeg='pant',shin='shin',shoe='shoe',blank=()=>null,shoeShadow=blank,farSleeve=blank,commuter=blank,valise=blank,coatSleeve=blank,teaSigns=blank;`;
const init=src.match(/const random=i=>[^\n]*/)[0]+'\n'+src.match(/const wrap=\(x,m\)=>[^\n]*/)[0]+'\n'+src.slice(src.indexOf('  const passengerLane='),src.indexOf('  function switchyard('));
const city=new Function('bg',init+'\n'+assets+'\n'+code+'\nreturn {commuters,houseLife}')(ctx);
for(let i=0;i<RainLevels.length;i++){
 const s=RainSim.create(i);
 for(let j=0;j<=120;j++){
  s.time=j/24;
  const t=s.time;
  s.signal={done:true,won:0,x:620,y:480,w:120,litX:570};
  RainFolk.home(ctx,s,0,t,false);passengers++;
  if(i===6||i===13){
   s.cleared=true;s.clearedAt=0;s.passengers=Array.from({length:7},(_,j)=>j+i-6);
   RainFolk.depart(ctx,s,s.level.exit.x-640,t,false);
  }
  if(i<7){
   city.commuters(240*j,t,!!(j%2));
   city.houseLife(250,104,448,t,i);life++;
  }
  assert.equal(depth,0);
 }
}
console.log({calls,shoes,life,passengers});

'use strict';
// node tests/turn-motion.cjs [optional renderer file] [--baseline]
// Extract actual joint transforms from put(). No browser / native dependency.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const base='..';
require(path.resolve(__dirname,base,'tests/rota.cjs'));
const root=path.resolve(__dirname,base,'rain');
const enforce=!process.argv.includes('--baseline');
const source=fs.readFileSync(path.resolve(process.argv.slice(2).find(v=>!v.startsWith('--'))||root+'/newfoes.js'),'utf8');
const pass=()=>{},gradient={addColorStop:pass};let stack=[],count=0,parts={},draws=0,m=[1,0,0,1,0,0];
function finite(...args){for(const v of args)if(typeof v==='number'&&!Number.isFinite(v))throw Error('Nonfinite transform')}
function xy(x,y){return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]}
function transform(a,b,c,d,e,f){finite(a,b,c,d,e,f);const [i,j,k,l]=m;m=[i*a+k*b,j*a+l*b,i*c+k*d,j*c+l*d,...xy(e,f)]}
const ctx=new Proxy({globalAlpha:1,save(){stack.push(m)},restore(){m=stack.pop();assert.ok(m)},scale(x,y){transform(x,0,0,y,0,0)},translate(x,y){transform(1,0,0,1,x,y)},rotate(x){const s=Math.sin(x),c=Math.cos(x);transform(c,s,-s,c,0,0)},transform,drawImage(im,...args){finite(...args);draws++},moveTo:finite,lineTo:finite,arc:finite,bezierCurveTo:finite,quadraticCurveTo:finite,createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(a,k)=>a[k]??pass});
const world={console,URL,RainSim,RainNewFoes:{...RainNewFoes},Path2D:class{},Image:class{width=1024;height=1024;naturalWidth=1024;naturalHeight=1024;set src(url){this.onload()}},document:{currentScript:{src:'https://local.invalid/rain/foes.js'},createElement:()=>({getContext:()=>ctx})},
 sample(p,q){
 if(p===q.spatha){parts.tip=xy(116,0);parts.grip=xy(0,0)}
 if(p===q.saint||p===q.mawTop)assert.ok(Math.abs(m[0]*m[3]-m[1]*m[2])>.96,'squashed');
 if(p===q.mawTop&&!parts.throat){parts.throat=xy(42,0);parts.hinge=xy(0,0)}
 }};
world.window=world;
const drawing=source.slice(source.indexOf('/* Drawing.'));
vm.runInNewContext(drawing.replace('c.drawImage(p.image,p.x,p.y,p.w,p.h);c.restore();','window.sample(p,parts);$&'),world);
const api={};world.RainNewFoes.join(api);
function actor(kind){return {...RainSim.create(7).enemies.find(e=>e.kind===kind),mode:'',face:1,pool:null,action:'idle',out:1,whole:1,progress:0,hidden:false,seed:1.3,x:0,y:0,vx:0,vy:0,move:kind==='chainmaw'?'lunge':'slash',hp:10}}
function render(e,t){
 m=[1,0,0,1,0,0];parts={};draws=0;const before=stack.length;api.draw(ctx,e,t,t);assert.equal(stack.length,before);count++;return parts
}
function gap(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
async function check(){
 await api.ready;
 const peaks={};
 for(const hz of [30,60,120,240])for(const kind of ['tessera','chainmaw'])for(const dir of [1,-1])for(const state of ['idle','run','recover','reverse','windup','late']){
 const e=actor(kind),saint=kind==='tessera',key=saint?'tip':'throat',other=saint?'grip':'hinge';
 const warn=state==='late'||state==='windup',duration=saint?.70:.52;
 if(warn)e.move=saint?'shot':'lunge';
 e.action=warn?'windup':state==='reverse'?'idle':state;
 if(state==='run')e.vx=100;
 let prev,best=Infinity,peak=0;
 for(let f=-Math.ceil(.2*hz);f<=Math.ceil(.29*hz);f++){
 const t=f/hz;
 e.face=f<0||state==='reverse'&&t>.07?dir:-dir;
 if(warn){
 e.progress=Math.max(0,(state==='late'?(saint?.795:.495):.3)+t/duration);
 if(e.progress>=1){e.progress-=1;e.action='attack';if(!saint)break}
 }
 const q=render(e,1+t);
 assert.ok(q[key]);assert.ok(Math.abs(gap(q[key],q[other])-(saint?116:42))<.01);
 if(prev)peak=Math.max(peak,gap(q[key],prev[key]));
 if(f>=0)best=Math.min(best,Math.abs(q[key][0]));
 prev=q;
 }
 const label=kind+'/'+hz+'/'+state;peaks[label]=+Math.max(peaks[label]||0,peak).toFixed(2);
 if(enforce&&state!=='reverse'&&state!=='late')assert.ok(best<(saint?22:16),label+' missed centre '+best)
 }
 for(const kind of ['tessera','chainmaw'])for(const dir of [-1,1]){
 const e=actor(kind),saint=kind==='tessera';
 for(let i=0;i<40;i++){
 e.face=i%2?dir:-dir;e.action=i<36?'recover':'dead';e.progress=i/40;
 if(saint){
 e.mode=i===0?'wall':i<15?'rise':'tiles';e.whole=e.progress;e.drift={x0:120,x1:-150};
 }else{e.out=i===0?0:e.progress;e.mode='under'}
 const p=render(e,2+i/60);
 if(!i)assert.equal(draws,0);else if(saint){assert.ok(draws>300);assert.ok(!p.tip)}
 }
 if(!saint){
 const water=actor(kind);water.pool={x0:-100,x1:100,y:700};water.move='erupt';
 for(let f=-12;f<=60;f++){
 Object.assign(water,{face:f<0?-dir:dir,mode:f<0?'pool':'leap',action:f<0?'windup':'attack',progress:f<0?1+f/12:f/180,y:f<0?700:700-800*f/60+750*(f/60)**2,vy:f<0?0:-800+1500*f/60});
 const q=render(water,3+f/60);assert.ok(q.throat);
 }
 }
 for(const move of saint?['shot','slash']:['erupt','lunge']){
 const a=actor(kind),b=actor(kind);
 for(let i=-30;i<60;i++){
 for(const q of [a,b])Object.assign(q,{action:i<0?'windup':'attack',move,progress:i<0?(i+30)/30:i/60,face:q===a&&i<-17?-dir:dir});
 const x=render(a,4+i/60),y=render(b,4+i/60);
 if(i>=0)assert.deepEqual(x,y,kind+' '+move+' contact');
 }
 }
 }
 console.log({count,peaks});
 if(enforce)for(const [label,n] of Object.entries(peaks)){
 const [kind,hz,state]=label.split('/');
 assert.ok(n<(kind==='tessera'?3100:2050)/hz+1,label+' '+n);
 }
}
check().catch(e=>{console.error(e);process.exitCode=1})

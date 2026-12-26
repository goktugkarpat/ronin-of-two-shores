'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
require(path.join(root,'tests/play.cjs'));
global.RainTextures={'hero-head.webp':'head','hero-cloth.webp':'cloth'};
global.Image=class {naturalWidth=32;naturalHeight=32;set src(value){this.id=value;this.onload()}};
global.Path2D=class {};
function load(file=path.join(root,'rain/hero.js')){
 const code=fs.readFileSync(file,'utf8').replace('observe({face,spin,','observe({b,s,blade,face,spin,');
 new Function('window','Image','Path2D',code)(global,Image,Path2D);
 return Ronin;
}
const noop=()=>{},c={globalAlpha:1};
for(const k of ['save','restore','scale','translate','rotate','drawImage','arc','beginPath','bezierCurveTo','clip','closePath','fill','lineTo','moveTo','quadraticCurveTo','rect','stroke'])c[k]=noop;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function game(i,face){
 const s=RainSim.create(i),p=s.p,roof=s.level.platforms.filter(r=>r.x>=0&&!r.thin&&!r.slope&&!r.move&&!r.angle&&!r.belt&&!r.travel).sort((a,b)=>b.w-a.w)[0];
 Object.assign(s,{enemies:[],boss:null,gate:null,targetsLeft:0,nextTarget:null});
 const x=roof.x+roof.w*.5;
 Object.assign(p,{x,y:roof.y,surface:roof,safe:{surface:roof,x,y:roof.y},face,ground:true});
 return s;
}
const stack=[];
let m=[1,0,0,1,0,0],paints;
Object.assign(c,{
 save(){stack.push(m.slice())},restore(){m=stack.pop()},
 translate(x,y){m[4]+=m[0]*x+m[2]*y;m[5]+=m[1]*x+m[3]*y},
 scale(x,y){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y},
 rotate(rad){const z=Math.sin(rad),w=Math.cos(rad),[a,b,e,f]=m;m[0]=a*w+e*z;m[1]=b*w+f*z;m[2]=e*w-a*z;m[3]=f*w-b*z},
 drawImage(img,x,y){
  if(img.id==='head')paints.head={x:m[4],y:m[5]};
  if(img.id!=='cloth')return;
  if(x===1127&&y===428)paints.palm={x:m[4],y:m[5]};
  if(y===366&&x===548)paints.feet.push(m[5]+m[3]*7.7-m[1]*6.1);
  if(y===366&&x===690)paints.feet.push(m[5]+m[3]*3.5+m[1]*6.6);
 }
});
function metrics(hero,s,hz,keys,pre){
 const p=s.p,n=Math.ceil(120/hz);
 for(let j=0;j<n;j++)RainSim.update(s,keys,1/(hz*n));
 pre?.();paints={feet:[]};let q;hero.draw(c,p,s.time,null,z=>q=z);
 const {b,face}=q,project=pt=>({x:pt.x*face,y:pt.y});
 assert.equal(stack.length,0);return {paints,q,near:project(q.near.palm),far:project(q.far.palm),head:project(q.head),a:p.action,f:face,u:p.progress,ground:p.ground};
}
// Instrument hero poses without exposing private drawing anchors to players.
module.exports={load,d,game,metrics};

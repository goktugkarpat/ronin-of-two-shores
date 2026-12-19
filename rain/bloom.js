/* Tulip cut. Three deliberately different kinds of contact open the blade.
   No key chord, no random drop, and a traversal dash cannot waste it. */
(()=>{
 'use strict';
 const {max,min,abs,sin,cos,PI}=Math,TAU=PI*2;
 const tones=['#ff9973','#7ee9fa','#ffdf89','#c8a9ff','#72fce0'];
 const labels=['Blade','Bow','Parry','Sky','Rush'];
 const clamp=t=>min(max(t,0),1);
 const life=6.5;
 function create(s){
   return s.bloom={chain:[],until:0,recent:-5,full:false,charged:-6,strike:null,delay:0,fx:[],uses:0,opened:0}
 }
 function technique(type,d){
   if(type==='parry')return 2;
   if(type!=='hit')return -1;
   if(d.source==='blade')return d.passCut?4:d.plunge||d.air?3:0;
   if(d.source==='bow')return 1;
   return -1
 }
 function event(s,type,d){
   const a=s?.bloom;
   if(!a||s.done||s.p.hp<=0||a.strike||s.machine?.active||s.journey?.active)return;
   const p=s.p,t=s.time;
   if(type==='dash'&&a.full&&!p.crosswind){
     a.strike={t,face:p.face,x:p.x,y:p.y-82,lastX:p.x,victims:[],closed:false};return
   }
   if(a.full||a.delay>t)return;
   if(type==='hurt'){a.chain.length=0;return}
   const n=technique(type,d);
   if(n<0)return;
   if(t>a.until)a.chain.length=0;
   if(a.chain.includes(n))return;
   a.chain.push(n);a.until=t+life;a.recent=t;
   if(a.chain.length===3){
      a.full=true;a.opened++;a.charged=t;p.dashCd=0;
      // The charge is held until an actual moving blade crosses a living enemy.
      s.emit('bloomReady',{x:p.x,y:p.y-90,face:p.face})
   }
 }
 function step(s){
   const a=s.bloom;if(!a)return;
   const t=s.time,p=s.p,r=a.strike;
   if(!a.full&&t>a.until)a.chain.length=0;
   if(a.fx.length&&t-a.fx[0].t>.68)a.fx.shift();
   if(!r)return;
   const k=t-r.t;
   if(k>.19||s.done||p.hp<=0||s.machine?.active||p.action!=='dash'&&k>.04){
      a.strike=null;return
   }
   for(const e of s.enemies){
      if(e.hp<=0||e.boss&&!e.awake||e.shiftTo!=null||r.victims.includes(e))continue;
      const d=(e.x-p.x)*r.face;
      if(d>e.stats.r+56||d<-e.stats.r-16||p.y-35<e.y-e.stats.height||p.y-126>e.y)continue;
      if(!r.victims.length){
         a.full=false;a.uses++;a.chain.length=0;a.delay=t+.27;
         p.energy=min(p.maxEnergy,p.energy+28);p.regenWait=0;
         s.emit('bloom',{x:p.x,y:p.y-85,face:r.face})
      }
      r.victims.push(e);
      a.fx.push({t,x:e.x,y:e.y-e.stats.height*.53,dir:r.face,seed:(a.uses*13+r.victims.length)*.3});
      RainSim.wound(s,e,e.boss?7:5,r.face,255,'parry')
   }
 }
 const ink='#0b111f',cream='#ffeac2',ruby='#ed1d49',aqua='#79edfb';
 const paths=new Map();
 function shape(c,d,col,edge=ink,w=1.7){
   let a=paths.get(d);
   if(!a){
     a=new Path2D(d);
     if(paths.size<30&&!d.includes('.'))paths.set(d,a)
   }
   if(col){c.fillStyle=col;c.fill(a)}
   if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke(a)}
 }
 function glow(c,x,y,r,col){
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,col+'a6');g.addColorStop(.46,col+'48');g.addColorStop(1,col+'00');
   c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function tulip(c,colors,n){
   for(let j of [0,2,1]){
     c.save();c.translate(0,11);
     c.scale(j===0?-1:1,1);
     const lit=!!(n&(1<<j)),color=lit?colors[j]:'#131b2b';
     shape(c,j===1?'M0 2C-9 -6 -7 -15 0 -26C7 -15 9 -6 0 2Z':
       'M0 2C2 -9 11 -10 16 -20C17 -3 9 -1 0 2Z',color,lit?cream:'#9f8778',1);
     if(lit)shape(c,j===1?'M0 -3Q-5 -10 0 -20L1 -12Z':'M5 -2L13 -13L11 -6Z',cream,null);
     c.restore()
   }
 }
 function burst(c,u,t,calm,side){
   c.save();c.scale(side,1);c.globalAlpha=clamp((1-u)*3);
   const g=1-(1-u)**5;
   if(!calm){
      c.save();
      c.rotate(-.49);c.scale(.57+g,.32+sin(PI*u));
      glow(c,10,-9,88,'#ff005b');
      c.globalAlpha*=clamp(1.4-2*u);
      shape(c,'M-140 28Q-18 -70 142 -23Q-16 -49 -140 28Z','#ff3d57',null);
      shape(c,'M-140 29Q-30 -64 105 -30Q-14 -45 -140 29Z','#ffbd79',null);
      shape(c,'M-105 35Q3 -20 166 -11Q-11 2 -105 35Z','#bc1c42',null);
      shape(c,'M-110 17Q-9 -27 141 -17Q-5 -18 -110 17Z','#fc255e',null);
      shape(c,'M-98 13Q-8 -16 141 -17Q-3 -21 -98 13Z','#fff6c2',null);
      c.restore()
   }
   for(let i=0;i<(calm?6:22);i++){
      const phi=i*2.39996+t;
      const k=(.53+.46*sin(i*77)**2)*g*(calm?78:160);
      c.save();c.translate(k*cos(phi),k*.81*sin(phi)-u*75+u*u*104);
      c.rotate(phi+u*2);c.scale((1-.6*u)*(.72+i%4*.22),1.25-.5*u);
      shape(c,'M-9 0Q-3 -9 8 -3V3Q-3 5 -9 0Z',i%4?i%2?'#de273d':'#ff4869':cream,ink,.93);
      shape(c,'M-7 0L7 -2L2 0Z',i%3?'#ffc783':aqua,null);
      c.restore()
   }
   c.restore()
 }
 function draw(c,s,calm){
   const a=s.bloom;if(!a||s.p.hp<=0)return;
   const p=s.p,t=s.time,r=a.strike;
   c.save();
   if(a.full&&!s.journey?.active&&!p.machineMounted&&p.action!=='dash'){
      c.save();c.translate(p.x,p.y-81);c.scale(p.face,1);
      const k=clamp((t-a.charged)*4);
      c.globalAlpha=.93*k;
      if(!calm)glow(c,-50,-38,48,'#ff1b45');
      for(let i=0;i<(calm?1:5);i++){
        const x=(i*.233+.74*t)%1;
        c.save();c.translate(-29-42*x,-11-72*x+sin(x*8+i)*9);
        c.rotate(-.55-x*1.6);c.globalAlpha=(calm?1:sin(x*PI))*.85*k;
        shape(c,'M0 4Q-8 -3 2 -10Q6 0 0 4Z',i%2?ruby:'#ff9962',cream,.55);c.restore()
      }
      c.restore()
   }
   if(r){
     const x=p.x-r.x,y=p.y-82-r.y;
     c.save();c.translate(r.x,r.y);c.scale(r.face,1);
     const d=abs(x)+46;
     c.rotate(-.075);c.globalAlpha=calm?.57:.94;
     shape(c,'M-17 1Q'+d*.52+' 8 '+d+' -2Q'+d*.64+' 23 -17 1Z',ruby,null);
     shape(c,'M0 3L'+d+' -5L'+(d-25)+' 5Z',cream,null);
     c.restore()
   }
   for(let i=0;i<a.fx.length;i++){
     const f=a.fx[i],lite=calm||i>0&&f.t-a.fx[i-1].t<.17;
     c.save();c.translate(f.x,f.y);burst(c,clamp((t-f.t)/.68),f.seed,lite,f.dir);c.restore()
   }
   c.restore()
 }
 function hud(c,s,fps){
   const a=s.bloom;if(!a||!a.chain.length||s.p.hp<=0||s.journey?.active||s.machine?.active)return;
   const last=a.chain.at(-1),n=a.chain.length,t=s.time;
   const x=38,y=126+(s.journey?.gift?33:0)+(fps?29:0);
   c.save();c.translate(x,y);
   const r=clamp((a.until-t)/life);
   c.globalAlpha=a.full?1:clamp(.75*r*9);
   if(s.p.y<y+170&&s.p.x-s.p.surface?.x<176)c.globalAlpha*=.48;
   const text=a.full?'Bloom   ·   '+RainInput.label('dash'):labels[last]+'   '+n+'/3';
   c.font='bold 14px system-ui';
   const span=c.measureText(text).width+55;
   shape(c,'M-6 -16H'+span+'l-6 32H-6Z','#040f21eb',a.full?'#dc783d':'#604d42',1);
   if(a.full)glow(c,15,2,28,'#cf1448');
   c.save();c.translate(15,1);tulip(c,a.full?[ruby,'#ffc988',ruby]:a.chain.map(k=>tones[k]),(1<<n)-1);c.restore();
   c.textAlign='left';c.textBaseline='middle';c.fillStyle=a.full?cream:tones[last];c.fillText(text,39,0);
   if(!a.full){c.fillStyle=tones[last];c.fillRect(39,11,(span-48)*r,1.5)}
   c.restore()
 }
 window.RainBloom={create,event,step,draw,hud};
})();

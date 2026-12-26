/* Gifts carried from a covered crossing to the next street. */
(() => {
 'use strict';
 const {min,max,abs,sin,cos,PI}=Math;
 const gifts={
   cinder:['Ember','Third cut fires a blade'],
   echo:['Echo','Aerial hits renew dash'],
   volley:['Quiver','Shoot a fan of arrows'],
   spark:['Live wire','Counter cuts fire a blade'],
   tide:['Tide','Three parries heal a heart'],
   reed:['Reed','Every kill fills energy'],
   dawn:['Dawn','Start with one extra heart'],
   pearl:['Pearl','First hit costs no heart']
 };
 const offerings=[['cinder','tide'],['echo','reed'],['spark','pearl'],['volley','dawn'],['echo','tide'],['cinder','pearl'],null,
  ['volley','tide'],['spark','reed'],['echo','pearl'],['volley','dawn'],['cinder','reed'],['spark','tide'],null,
  ['echo','dawn'],['volley','tide'],['spark','pearl'],['cinder','reed'],['echo','tide'],['volley','pearl'],null];
 const warm='#ff9e64',cold='#72f4e5',paper='#fff1d0',ink='#071520';
 function restore(s,run){
   const gift=Object.hasOwn(gifts,run.gift)?run.gift:null;
   s.journey={gift,choice:null,parries:0,ready:0,active:0,burst:0,previous:0,fx:[],rescued:run.ids.filter(id=>id.endsWith('-rescue')).length};
   if(gift==='dawn') {s.p.hp++;s.p.maxHp++;}
 }
 function advance(s,input){
   const j=s.journey,l=s.level.link;
   if(!j||s.done)return;
   const x=l&&s.p.x-l.start;
   const dt=max(0,min(.05,s.time-(j.previousTime??s.time)));
   j.previousTime=s.time;
   if(l&&s.cleared&&x>30&&x<4850){
     if(input.dash&&input.move>=0&&!s.p.dashCd)j.riding=true;
     if(input.move<0)j.riding=false;
     j.speed=min(1,(j.speed||0)+dt*2.8);
   }else {j.riding=false;j.speed=0}
   const push=j.riding&&input.move>.1&&!s.p.hook&&!input.bow&&!input.attack?min(1,(4850-x)/560):0;
   s.p.crosswind=(s.p.crosswind||0)+(push*.92-(s.p.crosswind||0))*(1-Math.exp(-dt*6.4));
   if(s.p.crosswind<.002)s.p.crosswind=0;
   j.active=l&&s.cleared&&x>=1160&&x<4920?min(1,(x-1160)/200,(4920-x)/180):0;
   const d=input.up?1:input.down?-1:0;
   if(j.active>.5&&d&&d!==j.previous&&!input.attack&&!input.bow&&!input.jump&&!input.grapple){
     const choice=d===1?'ember':'tide';
     if(j.choice!==choice){j.choice=choice;j.burst=s.time;s.emit('selectGift',{choice})}
   }
   j.previous=d;
 }
 function depart(s,run){
   const j=s.journey;
   s.p.crosswind=0;
   run.gift=j?.choice?offerings[s.index][j.choice==='ember'?0:1]:null;
   if(j?.gift==='dawn'){s.p.maxHp--;s.p.hp=min(s.p.hp,s.p.maxHp)}
 }
 function pulse(s,fire,icon){
   const fx=s.journey.fx;
   fx.push({t:s.time,x:s.p.x,y:s.p.y-88,fire,icon});
   if(fx.length>5)fx.shift();
 }
 function event(s,type,d){
   const j=s?.journey,p=s?.p;
   if(!j?.gift||s.machine?.active)return;
   if(type==='hurt'&&j.gift==='pearl'&&!j.used){
      j.used=true;p.hp=min(p.hp+1,p.maxHp);p.flash=0;p.hitAt=-2;
      pulse(s,false,'BLOCK');s.emit('guard',{x:p.x,y:p.y-85,face:p.face});return true
   }
   if(type==='parry'&&j.gift==='tide'){
      j.parries=min(3,j.parries+1);
      if(j.parries===3&&p.hp<p.maxHp){
        j.parries=0;p.hp++;pulse(s,false,'+1');
        s.emit('heal',{x:p.x,y:p.y-105})
      }
   }
   if(type==='hurt'&&j.gift==='tide'&&j.parries===3){
      j.parries=0;p.hp=min(p.hp+1,p.maxHp);pulse(s,false,'TIDE');s.emit('heal',{x:p.x,y:p.y-88,amount:1});return true
   }
   if(type==='break'&&j.gift==='reed'){
     if(p.energy<p.maxEnergy)pulse(s,false,'REED');
     p.energy=p.maxEnergy;p.regenWait=0
   }
   if(type==='bow'&&j.gift==='volley'){
     const q=s.shots.at(-1);
     if(q?.kind!=='arrow'||q.source||q.trail!==0||q.wing)return;
     for (const delta of [-.166,.166]){
       const a=q.a+delta;
       s.shots.push({kind:'arrow',wing:true,trail:0,friendly:true,source:null,
         x:p.x+cos(a)*63,y:p.y-114+sin(a)*63,a,vx:1050*cos(a),vy:1050*sin(a),life:.89,r:7,damage:1})
     }
   }
   if(type!=='hit'||d.source!=='blade'||p.swingId===j.last)return;
   if(j.gift==='echo'&&d.air){
     j.last=p.swingId;
     p.airDash=true;p.dashCd=0;p.extraDashUsed=false;pulse(s,true,'DASH')
   }
   if(j.gift==='cinder'&&d.combo===3||j.gift==='spark'&&d.riposte){
      j.last=p.swingId;
      const dir=d.face||p.face;
      s.shots.push({x:d.x+dir*25,y:d.y,vx:dir*1050,vy:-16,life:.65,r:22,kind:'ember',friendly:true,damage:j.gift==='spark'?3:2,source:null});
      pulse(s,true,'');
   }
 }
 function tailwind(c,s,reduced){
   const j=s.journey;
   if(!j?.speed||reduced||s.machine?.active)return;
   const t=s.time,p=s.p,f=j.choice==='ember',col=f?'#ff652e':'#45e8ff',pigment=f?'#ac1e1f':'#11739a';
   const rush=p.crosswind||0;
   c.save();c.translate(p.x,p.y);
   if(rush>.02){
     c.globalAlpha=rush*.8;c.lineCap='round';
     for(let i=0;i<18;i++){
       const u=(t*1.9+i*.61803)%1,y=-165+sin(i*3.75)*95,x=156-u*675;
       c.globalAlpha=rush*.5*sin(PI*u);c.beginPath();
       c.moveTo(x,y);c.quadraticCurveTo(x-60,y+5,x-160+cos(i)*65,y+7);
       c.strokeStyle=i%4?col:paper;c.lineWidth=i%3+1;c.stroke()
     }
   }
   if(!j.choice){c.restore();return}
   const born=min(1,(t-j.burst)*2.2);
   for(let i=0;i<3;i++){
     const b=t*6.5+i*1.91,flap=29*sin(b)+6;
     const x=-87-i*84-34*sin(.41*b)-78*rush,y=-188+i*22+42*sin(.57*b)-98*(1-born);
     c.save();c.translate(x,y);c.scale(.93-i*.145,.93-i*.145);c.rotate(.13*sin(.47*b));
     c.globalAlpha=j.speed*born*(1-i*.166);
     function fold(pts,color){
       c.beginPath();c.moveTo(pts[0],pts[1]);for(let k=2;k<pts.length;k+=2)c.lineTo(pts[k],pts[k+1]);c.closePath();
       c.lineWidth=1.25;c.strokeStyle=ink;c.fillStyle=color;c.fill();c.stroke()
     }
     fold([-19,5,-26,-flap-11,6,1],pigment);
     fold([-41,-5,-12,-2,11,7,-13,9],col);
     fold([2,8,21,-19,34,-13,22,-12,14,8],paper);
     fold([-28,-1,12,7,-13,13],paper);
     fold([4,6,-12,-flap,-43,-flap*1.37,-13,12],f?'#ffae73':'#adfffa');
     fold([4,6,-43,-flap*1.37,-12,-flap],col);
     c.fillStyle='#99223d';c.fillRect(21,-18,4,3);
     c.restore()
   }
   c.restore()
 }
 function world(c,s){
   const j=s.journey;
   if(!j?.gift)return;
   const t=s.time;
   for(const q of s.shots){
     if(q.kind!=='ember')continue;
     c.save();c.translate(q.x,q.y);c.scale(Math.sign(q.vx),1);c.rotate(-.17);
     c.globalAlpha=min(1,q.life*8);
     c.fillStyle='#ff3300ab';c.beginPath();c.moveTo(-84,-57);c.quadraticCurveTo(120,-5,-66,58);c.quadraticCurveTo(34,0,-84,-57);c.fill();
     c.fillStyle='#ffbc69';c.beginPath();c.moveTo(-39,-46);c.quadraticCurveTo(74,1,-47,47);c.quadraticCurveTo(50,1,-39,-46);c.fill();
     c.strokeStyle='#fff4cb';c.lineWidth=3;c.beginPath();c.moveTo(-22,-36);c.quadraticCurveTo(59,1,-24,38);c.stroke();
     for(let i=0;i<13;i++){
       const a=i*73.27+t*23,b=sin(a)*53;
       c.fillStyle=i%2?'#ff7841':'#ffd475';c.fillRect(-28-.8*abs(b)-i*6,b,6+cos(a)*4,2)
     }
     c.restore()
   }
   for (const f of j.fx){
     const k=(t-f.t)/.55;
     if(k<0||k>=1)continue;
     c.save();c.translate(f.x,f.y);
     c.globalAlpha=min(1,(1-k)*2);
     c.fillStyle=f.fire?warm:cold;
     for(let i=0;i<14;i++){
       const a=i*PI/7+.4*k, r=24+63*k;
       c.save();c.translate(r*cos(a),r*sin(a)-32*k);c.rotate(a);
       c.fillRect(0,-1,13*(1-k),2);c.restore()
     }
     if(f.icon){c.font='bold 18px system-ui';c.textAlign='center';c.strokeStyle=ink;c.lineWidth=4;
       c.strokeText(f.icon,0,-94-48*k);c.fillText(f.icon,0,-94-48*k)}
     c.restore()
   }
 }
 function glyph(c,x,y,color,fire,r=1){
   c.save();c.translate(x,y);c.scale(r,r);c.lineWidth=1.65;
   c.strokeStyle=color;c.fillStyle=ink;
   c.beginPath();c.moveTo(0,-21);c.lineTo(19,0);c.lineTo(0,21);c.lineTo(-19,0);c.closePath();c.fill();c.stroke();
   c.fillStyle=color;c.beginPath();
   if(fire){c.moveTo(-5,9);c.bezierCurveTo(-15,0,-2,-2,-1,-13);c.quadraticCurveTo(6,-7,4,-2);c.lineTo(8,-6);c.quadraticCurveTo(11,6,4,9);c.quadraticCurveTo(7,4,0,-1);c.quadraticCurveTo(-6,7,-5,9)}
   else {c.moveTo(-12,2);c.bezierCurveTo(0,4,-2,-14,9,-6);c.quadraticCurveTo(0,-6,5,2);c.quadraticCurveTo(9,5,13,1);c.bezierCurveTo(7,14,-6,5,-12,2)}
   c.fill();c.restore();
 }
 const band=col=>{
   const a=document.createElement('canvas');a.width=332;a.height=84;const g=a.getContext('2d');
   let r=g.createLinearGradient(0,0,332,0);r.addColorStop(0,col+'00');r.addColorStop(.1,col+'d8');r.addColorStop(.62,col+'b4');r.addColorStop(1,col+'00');
   g.fillStyle=r;g.fillRect(0,0,332,84);g.globalCompositeOperation='destination-in';
   r=g.createLinearGradient(0,0,0,84);r.addColorStop(0,'#0000');r.addColorStop(.3,'#000');r.addColorStop(.7,'#000');r.addColorStop(1,'#0000');g.fillStyle=r;g.fillRect(0,0,332,84);
   return a;
 };
 const drawn=typeof document!=='undefined'&&!!document.createElement?.('canvas')?.getContext;
 const bandNight=drawn&&band('#030e1f'),bandEmber=drawn&&band('#6a1f1c'),bandTide=drawn&&band('#0c4650');
 function hud(c,s){
   const j=s.journey;if(!j)return;
   c.save();c.textAlign='left';c.textBaseline='middle';
   const type=j.gift;
   if(type&&(!s.level.link||s.p.x<s.level.link.start)&&!j.used){
     const fire=['cinder','spark','volley','echo'].includes(type),a=fire?warm:cold;
     // The gift is a small lit emblem; the tide counts its three parries in drops.
     glyph(c,40,100,a,fire,.8);
     if(type==='tide')for(let k=0;k<3;k++){c.globalAlpha=k<j.parries?1:.3;c.fillStyle=a;c.beginPath();c.arc(60+k*9,101,2.6,0,2*PI);c.fill()}
     c.globalAlpha=1;
   }
   if(j.active){
     c.globalAlpha=j.active;
     c.translate(914,656);
     offerings[s.index].forEach((gift,i)=>{
       const color=i?cold:warm, on=j.choice===(i?'tide':'ember');
       const key=RainInput.device==='pad'?RainInput.padName(i?'down':'up'):RainInput.keyName(i?'down':'up');
       c.save();c.translate(i?8:-312,on?-4:0);
       // Painted light instead of a box: a soft band, brighter under the choice.
       c.drawImage(on?(i?bandTide:bandEmber):bandNight,-14,-42,332,84);
       if(on){c.fillStyle=color;c.fillRect(20,34,270,1.6)}
       glyph(c,40,0,color,!i,on?1.14:1);
       c.textAlign='left';c.fillStyle=color;c.font='bold 21px Georgia';c.fillText(gifts[gift][0],72,-12);
       c.fillStyle=paper;c.font='500 15px system-ui';c.fillText(gifts[gift][1],72,12);
       c.textAlign='center';c.fillStyle=on?color:paper;c.font='bold 15px monospace';c.fillText(on?'✓':key,266,-12);c.restore();
     });
   }
   c.restore()
 }
 window.RainJourney={restore,advance,depart,hud,event,world,tailwind};
})();


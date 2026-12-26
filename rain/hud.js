/* Everything written over the street: life, purse, chain, boss, place cards
   and prompts. Small, quiet and gone as soon as it has nothing to say.
   All coordinates are on the 1280 x 720 stage. */
(() => {
  'use strict';
  if(typeof document==='undefined')return;
  const {sin,PI,min,max,abs,round,ceil,exp}=Math;
  const gold='#ffd58b',ice='#7fe9ef',paper='#fff1d9',red='#ff4a46',ink='#040c18',dim='#8ea2b2';
  const serif="Georgia,'Times New Roman',serif",sans='system-ui',mono="'SFMono-Regular',Consolas,monospace";
  const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=u=>{u=clamp(u);return 1-(1-u)**3},smooth=u=>{u=clamp(u);return u*u*(3-2*u)};
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let c,big=1;
  const sheet=(w,h,paint)=>{
    const a=document.createElement('canvas');a.width=w;a.height=h;paint(a.getContext('2d',window.RainPaintOptions));return a;
  };
  const heart=new Path2D('M0 10 C-2 7 -12 1 -12 -5 C-12 -12 -4 -14 0 -8 C4 -14 12 -12 12 -5 C12 1 2 7 0 10Z');
  const tulip=new Path2D('M0 10 Q-11 8 -10 -7 L-4 -2 L0 -12 L4 -2 L10 -7 Q11 8 0 10 M0 9 L0 15');
  // Small enamel hearts: dark lip, ruby body and a single reflected window.
  const enamel=sheet(120,112,g=>{
    g.scale(4,4);g.translate(15,14);
    const ruby=g.createRadialGradient(-5,-6,1,1,0,13);
    ['#ffafa0','#ff5456','#e52b43','#8a122b'].forEach((col,i)=>ruby.addColorStop(i/3,col));
    g.strokeStyle='#1c0a16';g.lineWidth=3.6;g.stroke(heart);g.strokeStyle='#e8996b';g.lineWidth=1.3;g.stroke(heart);
    g.fillStyle=ruby;g.fill(heart);g.fillStyle='#fff4da';g.beginPath();g.ellipse(-5.8,-6.5,2.5,1.19,-.42,0,PI*2);g.fill();
    g.beginPath();g.moveTo(1,8);g.quadraticCurveTo(9,1,9,-3);g.strokeStyle='#ff8c62';g.lineWidth=.9;g.stroke();
  });
  const hollow=sheet(120,112,g=>{
    g.scale(4,4);g.translate(15,14);g.fillStyle='#0a1625c4';g.fill(heart);g.strokeStyle='#7f93a5a8';g.lineWidth=1.5;g.stroke(heart);
  });
  const coin=sheet(80,80,g=>{
    g.translate(40,40);const metal=g.createLinearGradient(-20,-35,20,35);
    for(const [t,col] of [[0,'#fff7cc'],[.36,'#ffcd70'],[.6,'#d37a29'],[1,'#ffdb82']])metal.addColorStop(t,col);
    g.fillStyle=metal;g.strokeStyle='#2a1312';g.lineWidth=4;g.beginPath();g.arc(0,0,37,0,2*PI);g.fill();g.stroke();
    g.lineWidth=2;g.beginPath();g.arc(0,0,29,0,2*PI);g.stroke();
    g.scale(1.75,1.75);g.translate(0,-1);g.fillStyle='#662b22';g.fill(tulip);g.stroke(tulip);
  });
  // Baked shadows let light text stand on any street without a box.
  const pool=sheet(256,128,g=>{
    g.scale(1,.5);const r=g.createRadialGradient(128,128,0,128,128,128);
    r.addColorStop(0,'#020814e0');r.addColorStop(.45,'#0208149c');r.addColorStop(1,'#02081400');g.fillStyle=r;g.fillRect(0,0,256,256);
  });
  const strip=sheet(512,1,g=>{
    const r=g.createLinearGradient(0,0,512,0);
    for(const [t,a] of [[0,'00'],[.16,'c8'],[.5,'ea'],[.84,'c8'],[1,'00']])r.addColorStop(t,'#030b17'+a);
    g.fillStyle=r;g.fillRect(0,0,512,1);
  });
  // The same band with soft upper and lower edges, for the large cards.
  const veil=sheet(256,64,g=>{
    g.drawImage(strip,0,0,256,64);g.globalCompositeOperation='destination-in';
    const r=g.createLinearGradient(0,0,0,64);r.addColorStop(0,'#0000');r.addColorStop(.4,'#000');r.addColorStop(.6,'#000');r.addColorStop(1,'#0000');
    g.fillStyle=r;g.fillRect(0,0,256,64);
  });
  const hair=col=>sheet(256,1,g=>{
    const r=g.createLinearGradient(0,0,256,0);r.addColorStop(0,col+'00');r.addColorStop(.5,col);r.addColorStop(1,col+'00');
    g.fillStyle=r;g.fillRect(0,0,256,1);
  });
  const ember=sheet(46,240,g=>{
    const r=g.createLinearGradient(0,0,46,0);r.addColorStop(0,'#ff4a46a8');r.addColorStop(.12,'#ff4a4654');r.addColorStop(1,'#ff4a4600');
    g.fillStyle=r;g.fillRect(0,0,46,240);g.globalCompositeOperation='destination-in';
    const v=g.createLinearGradient(0,0,0,240);v.addColorStop(0,'#0000');v.addColorStop(.5,'#000');v.addColorStop(1,'#0000');g.fillStyle=v;g.fillRect(0,0,46,240);
  });
  const goldHair=hair('#ffcc85'),redHair=hair('#ff4a46');
  const vignette=sheet(320,180,g=>{
    g.scale(1,.5625);const r=g.createRadialGradient(160,160,96,160,160,206);
    r.addColorStop(0,'#c3151d00');r.addColorStop(.55,'#c3151d47');r.addColorStop(1,'#a50d18d6');g.fillStyle=r;g.fillRect(0,0,320,320);
  });
  const spaced=track=>{if('letterSpacing' in c)c.letterSpacing=track+'px'};
  function write(str,x,y,size,col=paper,align='left',weight=650,face=sans,track=0){
    c.font=weight+' '+size+'px '+face;c.textAlign=align;c.textBaseline='alphabetic';spaced(track);
    // The trailing gap of tracked text would push a centred line off axis.
    if(track&&align==='center')x+=track/2;
    c.lineJoin='round';c.lineWidth=max(2.4,size*.17);c.strokeStyle='#030a15b8';c.strokeText(str,x,y);
    c.fillStyle=col;c.fillText(str,x,y);spaced(0);
  }
  function wide(str,size,weight,face,track=0){
    c.font=weight+' '+size+'px '+face;spaced(track);
    const w=c.measureText(str).width;spaced(0);return w;
  }
  function rhomb(x,y,r,fill,stroke,w=1.4){
    c.beginPath();c.moveTo(x-r,y);c.lineTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.closePath();
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
    if(fill){c.fillStyle=fill;c.fill()}
  }
  function slant(x,y,w,h,col){
    if(w<=0)return;
    const k=min(h*.7,w);c.fillStyle=col;
    c.beginPath();c.moveTo(x+k,y);c.lineTo(x+w+k,y);c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();c.fill();
  }

  // ---- presentation state; the simulation never reads any of it
  let clock=0,notice=null,award=null,card=null,hurtAt=-9,hurtDir=1,purse=null,purseAt=-9;
  const lurk=[0,0];
  let bossRef=null,bossAt=0,phaseAt=-9;
  let save=null,store=null,current=null,fighting=false;
  const chain={hits:0,style:0,rank:0,rankAt:-9,hitAt:-9,span:3.2,recent:[],best:0,top:0,shown:0,last:0};
  const ranks=[['',0,dim],['Drizzle',7,'#b9d9e6'],['Rain',16,ice],['Squall',30,'#ffe0a2'],['Storm',48,'#ffab55'],['Tempest',72,'#ff5a4c']];
  function clear(){
    notice=award=card=bossRef=current=purse=null;hurtAt=purseAt=phaseAt=-9;lurk[0]=lurk[1]=0;
    Object.assign(chain,{hits:0,style:0,rank:0,rankAt:-9,hitAt:-9,recent:[],best:0,top:0,shown:0,last:0});
  }
  function toast(title,sub='',sec=2.7,color=gold){notice={title,sub,sec,full:sec,color}}
  function place(number,name,quarter,kind='street'){card={number,name,quarter:quarter||'',kind,age:0,span:kind==='boss'?2.7:3.5}}
  const bosses={collector:['The Collector','Every crossing has a price'],ferryman:['The Iron Ferryman','Keeper of the last watch'],
    janissary:['The Ivory Janissary','Guard of an empty palace'],cranequeen:['The Crimson Crane','She cuts every line'],
    basilisk:['The Basilisk','What sleeps beneath the city'],emperor:['The Immortal Emperor','Seven towers, one voice']};
  function bossName(kind){
    const own=window.RainBoss?.[kind],known=bosses[kind]||bosses.ferryman;
    return [own?.title||known[0],own?.epithet||known[1]];
  }
  const technique={chain:'THREE LIGHTS',canopy:'SILK DIVE',slide:'LONG SLIDE',seal:'RETURN TO SENDER',glass:'SHATTER',skycut:'SKY CUT',echo:'BREAKWATER',
    ram:'TWO WALLS',unpick:'LOOSE ENDS',salvo:'MISFIRE',live:'LIVE ON AIR',record:'DOUBLE EXPOSURE',pipes:'CALL AND REPLY',spare:'NO BODY LOST'};

  // ---- what the player already knows. A prompt retires after two uses.
  // The counts are kept with the settings, not with the campaign.
  function bind(profile,commit){
    save=profile;store=commit;
    if(!save.learned||typeof save.learned!=='object'||Array.isArray(save.learned))save.learned={};
  }
  function learn(key){
    const known=save?.learned;
    if(!known||(known[key]|0)>=4)return;
    known[key]=(known[key]|0)+1;store?.();
  }
  const deeds={jump:d=>d.second?['jump','double']:['jump'],dash:()=>['dash'],parry:()=>['parry'],hook:()=>['grapple'],tether:()=>['grapple'],bow:()=>['bow','knot'],
    swing:()=>['attack'],hit:d=>d.source!=='blade'?[]:d.plunge?['dive','down']:d.passCut?['pass']:[],departure:()=>['attack']};
  function practised(type,d){
    const done=deeds[type]?.(d);
    if(!done?.length)return;
    // Ordinary cuts teach nothing: "strike" only counts while it is asked for.
    if(type!=='swing')done.forEach(learn);
    else if(current?.action==='attack'&&clock-current.at<.7)learn('attack');
    if(current&&clock-current.at<.7&&done.includes(current.action)){learn(current.key);current=null}
  }
  // ---- style. Variety climbs quickly; the same cut over and over does not.
  function score(points,kind){
    const seen=chain.recent.filter(k=>k===kind).length;
    chain.recent.push(kind);if(chain.recent.length>5)chain.recent.shift();
    chain.style=min(90,chain.style+points*[1.7,1,.6,.4,.3,.3][seen]);
    let r=0;while(r<5&&chain.style>=ranks[r+1][1])r++;
    if(r>chain.rank){chain.rank=r;chain.rankAt=clock;chain.top=max(chain.top,r)}
  }
  function cutName(d){
    if(d.move)return d.move;
    if(d.source!=='blade')return d.source||'hit';
    return d.plunge?'dive':d.passCut?'pass':d.riposte?'riposte':d.air?'air':'cut'+(d.combo||1);
  }
  function event(type,d={}){
    practised(type,d);
    if(type==='lanternOpen')learn('lamp'+d.variant);
    if(type==='hit'){
      chain.hits++;chain.last=chain.hits;chain.hitAt=clock;chain.best=max(chain.best,chain.hits);
      score(1.5+(d.lethal?1.5:0)+min(8,d.amount||1)*.25,cutName(d));
    }
    if(type==='parry'){chain.hitAt=clock;score(3.4,'parry')}
    if(type==='bloom')score(5,'bloom');
    if(type==='hurt'){hurtAt=clock;hurtDir=d.face||1;chain.hits=0;chain.style*=.35;chain.rank=max(0,chain.rank-2)}
    if(type==='phase')phaseAt=clock;
    if(type==='boss'){const [name,line]=bossName(d.kind);place('',name,line,'boss')}
    if(type==='coin'&&d.flair)award={name:technique[d.flair]||'TECHNIQUE',age:0};
  }
  function advance(dt){
    clock+=dt;
    // Anything worth reading waits until the fight is over.
    if(notice&&!fighting&&(notice.sec-=dt)<0)notice=null;
    if(award&&(award.age+=dt)>2.15)award=null;
    if(card&&(card.age+=dt)>card.span)card=null;
    if(clock-chain.hitAt>chain.span){chain.hits=0;chain.recent.length=0;chain.style=max(0,chain.style-dt*26)}
    else chain.style=max(0,chain.style-dt*1.4);
    while(chain.rank&&chain.style<ranks[chain.rank][1]*.72)chain.rank--;
    const show=chain.hits>=3?1:0;
    chain.shown+=(show-chain.shown)*(1-exp(-dt*(show?16:5)));
  }

  function keycap(label,x,y,h,hot,muted){
    const w=max(h,ceil(wide(label,h*.56,750,mono))+h*.62);
    c.fillStyle='#02070fcc';c.beginPath();c.roundRect(x,y-h/2+2,w,h,h*.22);c.fill();
    c.fillStyle=hot?gold:muted?'#33455a':'#f3e6cd';c.beginPath();c.roundRect(x,y-h/2,w,h-2,h*.22);c.fill();
    c.fillStyle=hot?'#fff3cf':muted?'#4a6076':'#fffaf0';c.fillRect(x+h*.2,y-h/2+1,w-h*.4,1.2);
    c.font='750 '+h*.56+'px '+mono;c.textAlign='center';c.textBaseline='middle';c.fillStyle=muted?'#cfdfef':ink;
    c.fillText(label,x+w/2,y-.5);c.textBaseline='alphabetic';
    return w;
  }
  // One quiet line near the lower edge, or beside the thing it names.
  function prompt(action,label,timing,at=null){
    const name=RainInput.label(action);
    if(!name)return;
    const id=action+'|'+label;
    if(current?.key!==id)current={key:id,action,born:clock};
    current.at=clock;
    // A short guard window must not end before the hint has faded in.
    const timed=typeof timing==='boolean';
    const open=timed?1:ease((clock-current.born)/.3),h=22*big,size=14*big;
    const kw=max(h,ceil(wide(name,h*.56,750,mono))+h*.62),w=kw+9+wide(label,size,600,sans);
    const x=(at?clamp(at.x,w/2+30,1250-w/2):640)-w/2,base=692-(big-1)*14;
    const bar=card?.kind==='street'?smooth(card.age/.5)*smooth((card.span-card.age)/.55):0;
    const y=at?clamp(at.y,120,690):base+(699-base)*bar;
    c.save();c.translate(0,calm?0:6*(1-open));
    c.globalAlpha=open*.5;c.drawImage(pool,x-34,y-h*1.3,w+68,h*2.6);c.globalAlpha=open*.94;
    keycap(name,x,y,h,timing===true,timing===false);
    if(timing===true){
      // Solid pointer as well as brass. Readable with colour/flash disabled.
      const a=x-13*big;
      c.fillStyle=gold;c.strokeStyle=ink;c.lineWidth=1.6;
      c.beginPath();c.moveTo(a,y-h*.34);c.lineTo(x-3*big,y);c.lineTo(a,y+h*.34);
      c.closePath();c.fill();c.stroke();
    }
    write(label,x+kw+9,y+size*.35,size,paper,'left',600);
    c.restore();
  }

  function life(s,fade){
    const p=s.p,x=40,y=40,step=25,alone=p.hp===1&&p.maxHp>1;
    c.globalAlpha=fade*.8;c.drawImage(pool,-46,-34,230+p.maxHp*step,140);
    for(let i=0;i<p.maxHp;i++){
      const lost=i===p.hp?clamp(1-(s.time-p.hitAt)/.42):0,full=i<p.hp;
      const k=full&&alone&&!calm?1+.09*max(0,sin(s.time*5)):1;
      c.globalAlpha=fade;c.drawImage(full?enamel:hollow,x+i*step-12.5*k,y-11.7*k,25*k,23.4*k);
      if(lost){const g=1+.6*(1-lost);c.globalAlpha=fade*lost;c.drawImage(enamel,x+i*step-12.5*g,y-11.7*g,25*g,23.4*g)}
    }
    // Energy: a silk thread with a notch for every arrow it still buys.
    const w=(p.maxHp-1)*step+22+(p.maxEnergy-100)*.6,u=clamp(p.energy/p.maxEnergy),low=p.energy<21;
    c.globalAlpha=fade;slant(x-12,60,w,6,'#0a1828d9');
    slant(x-12,60,w*u,6,low?'#c98a4b':'#38b9cb');slant(x-10.6,60,max(0,w*u-1.6),2,low?'#ffd9a0':'#d6fffa');
    c.fillStyle='#04101dd0';
    for(let e=21;e<p.maxEnergy;e+=21)c.fillRect(x-10+w*e/p.maxEnergy,60,1.2,6);
    if(s.signal?.claimed)window.RainSignal?.ward(c,x+p.maxHp*step+16,44,calm?0:s.time);
  }
  function wallet(s,fade,cash){
    if(purse!==cash){if(purse!=null)purseAt=clock;purse=cash}
    const fresh=max(clamp(4.6-(clock-purseAt)),clamp(6-s.time)),a=fade*(.5+.5*fresh);
    const r=10*(1+.3*clamp(1-(clock-purseAt)/.3));
    c.globalAlpha=a*.8;c.drawImage(pool,1070,-34,300,130);
    c.globalAlpha=a;c.drawImage(coin,1226-r,40-r,2*r,2*r);
    write(String(cash),1208,46,17,gold,'right',720,sans);
    if(!award)return;
    const u=clamp(min(award.age/.1,(2.15-award.age)/.4)),y=calm?0:-6*(1-u);
    c.globalAlpha=fade*u;c.drawImage(strip,1232-wide(award.name,13,750,mono)-44,82+y,wide(award.name,13,750,mono)+90,26);
    write(award.name,1206,100+y,13,paper,'right',750,mono);write('+1',1236,100+y,14,gold,'right',750,mono);
  }
  function combo(){
    const a=chain.shown;
    if(a<.03)return;
    const pulse=clamp(1-(clock-chain.hitAt)/.16),[name,,col]=ranks[chain.rank];
    c.globalAlpha=a*.7;c.drawImage(pool,1048,150,260,170);
    c.save();c.globalAlpha=a;c.translate(1238,228);
    const k=1+.17*pulse;c.save();c.scale(k,k);
    write(String(max(3,chain.hits||chain.last)),0,0,46*big,pulse>.3?'#fffdf4':paper,'right','italic 700',serif);c.restore();
    const drain=clamp(1-(clock-chain.hitAt)/chain.span);
    c.fillStyle='#0a1828c0';c.fillRect(-92,10,92,2);c.fillStyle=col;c.fillRect(-92*drain,10,92*drain,2);
    if(chain.rank){
      const born=clock-chain.rankAt,u=ease(born/.24),y=34*big;
      c.globalAlpha=a*u;write(name,calm?0:18*(1-u),y,19*big,col,'right','italic 700',serif);
      // The rank reads without colour too: one drop of rain per step.
      for(let i=0;i<5;i++){
        const x=-6-i*11,d=y+17,on=5-i<=chain.rank;
        c.beginPath();c.moveTo(x,d-6);c.quadraticCurveTo(x+5,d+2,x,d+4);c.quadraticCurveTo(x-5,d+2,x,d-6);
        c.fillStyle=on?col:'#0a1828b0';c.fill();
        if(!on){c.lineWidth=1;c.strokeStyle='#8ea2b270';c.stroke()}
      }
      if(born<.5&&!calm){c.globalAlpha=a*(1-born/.5);c.drawImage(goldHair,-170,y+4,190,1.8)}
    }
    c.restore();
  }
  function boss(s,fade){
    const e=s.boss;
    if(!e){bossRef=null;return}
    if(bossRef!==e){bossRef=e;bossAt=clock}
    const rise=ease((clock-bossAt-.35)/.9);
    if(rise<=0)return;
    const w=430,x=640-w/2,y=52,health=clamp(e.hp/e.maxHp);
    c.save();c.globalAlpha=fade*rise*.9;c.drawImage(veil,x-70,4,w+140,76);
    // Keep health legible during a title, then introduce the small name below the letterbox.
    c.globalAlpha=fade*rise*(card?smooth(1-(card.span-card.age)/.22):1);
    write(bossName(e.kind)[0].toUpperCase(),640,41,15*min(big,1.15),paper,'center',600,serif,4);
    c.globalAlpha=fade*rise;
    slant(x-3,y-2,w+4,10,'#02070fd0');slant(x,y,w,6,'#3a1a26');
    // The white-hot piece is what the last blow took.
    const lag=clamp(1-(s.time-e.hitAt-.1)/.45),before=clamp((e.hpBefore||0)/e.maxHp);
    if(lag>0&&before>health)slant(x+w*health,y,w*(before-health)*lag,6,lag>.84?'#fff1c1':'#f0a05e');
    slant(x,y,w*health*rise,6,'#d8283a');slant(x+1.2,y,max(0,w*health*rise-1),1.7,'#ff9a83');
    for(const u of window.RainBoss?.[e.kind]?.phases||[.67,.333]){
      const spent=health<=u+.001,near=!spent&&health-u<.06;
      rhomb(x+w*u+1.5,y+2.5,near?5.4:4.4,spent?'#1a2434':gold,spent?'#6d7f90':'#02070f',spent?2:3);
    }
    const flash=clamp(1-(clock-phaseAt)/.8);
    if(flash>0){c.globalAlpha=fade*flash;for(const v of [-6,9])c.drawImage(goldHair,x-60*flash,y+v,w+120*flash,2)}
    c.restore();
  }
  // Street and arena cards: two thin bars close in, the name is inked, all leaves.
  function title(){
    if(!card)return;
    const t=card.age,out=smooth((card.span-t)/.55),a=smooth(t/.35)*out,arena=card.kind==='boss';
    const bars=smooth(t/.5)*out*(arena?34:44);
    c.globalAlpha=1;c.fillStyle='#02060d';c.fillRect(0,0,1280,bars);c.fillRect(0,720-bars,1280,bars);
    const y=arena?208:196,size=arena?50:60;
    c.globalAlpha=a*.9;c.drawImage(veil,150,y-size-58,980,size+150);
    c.globalAlpha=a;
    if(card.number)write(card.number,640,y-size-6,14,gold,'center',700,sans,7);
    write(card.name,640,y,size,arena?'#ffe6d6':paper,'center',700,serif,calm?1:1+5*ease(t/card.span));
    const rule=ease((t-.18)/.7);c.drawImage(arena?redHair:goldHair,640-230*rule,y+16,460*rule,2);
    c.globalAlpha=a*smooth((t-.4)/.5);
    if(card.quarter)write(arena?card.quarter:card.quarter.toLocaleUpperCase('tr-TR'),640,y+45,arena?19:16,arena?'#ffc9a8':ice,'center',
      arena?'italic 500':700,arena?serif:sans,arena?.5:7);
    c.globalAlpha=1;
  }
  function notes(s,px,headY){
    if(!notice||card||fighting)return;
    const n=notice,top=s.boss?78:26,fs=15*big,w=max(wide(n.title,fs,720,sans,1),n.sub?wide(n.sub,14.5*big,500,sans):0),h=(n.sub?56:32)*big;
    const u=clamp(min(n.sec,n.full-n.sec)*5),near=abs(px-640)<w/2+57;
    c.save();c.globalAlpha=u*(near?clamp((headY-top-h+22)/56,.26,1):1);c.translate(0,calm?0:-8*(1-u));
    c.drawImage(veil,640-w/2-90,top-h*.42,w+180,h*1.84);c.drawImage(goldHair,640-w*.32,top,w*.64,1.4);
    write(n.title,640,top+22*big,fs,n.color,'center',720,sans,1);
    if(n.sub)write(n.sub,640,top+44*big,14.5*big,paper,'center',500);
    c.restore();
  }
  // Any street may set s.countdown={label,until,span}; a brass ring empties.
  function timer(s){
    const q=s.countdown;
    if(!q||!(q.until>s.time))return;
    const remain=q.until-s.time,late=remain<3,x=640,y=s.boss?112:54;
    c.save();c.globalAlpha=clamp((s.time-q.until+q.span)*5);c.drawImage(pool,x-90,y-48,180,96);
    c.lineWidth=5;c.strokeStyle='#0a1828e0';c.beginPath();c.arc(x,y,21,0,2*PI);c.stroke();
    c.lineWidth=3;c.strokeStyle=late?red:gold;c.beginPath();c.arc(x,y,21,-PI/2,-PI/2+2*PI*clamp(remain/q.span));c.stroke();
    write(String(ceil(remain)),x,y+7,19+(late&&!calm?3*(remain%1):0),late?'#ffd2c4':paper,'center',700,serif);
    if(q.label)write(q.label,x,y+42,13,paper,'center',650,sans,1.5);
    c.restore();
  }
  // The last two foes of a fight, when they stand outside the picture, warm
  // that edge of it. No arrow, no line, no distance.
  function lurking(s,cam,z){
    const a=s.arena;
    let l=0,r=0;
    if(a&&!s.boss){
      const rest=s.enemies.filter(e=>e.hp>0&&e.x>a.x0-60&&e.x<a.x1+60);
      if(rest.length&&rest.length<=2)for(const e of rest){const d=(e.x-cam-640)*z;if(d<-656)l=1;if(d>656)r=1}
    }
    lurk[0]+=(l-lurk[0])*.08;lurk[1]+=(r-lurk[1])*.08;
    const beat=calm?.8:.8+.2*sin(clock*2.6);
    if(lurk[0]>.02){c.globalAlpha=lurk[0]*beat;c.drawImage(ember,0,120,46,480)}
    if(lurk[1]>.02){c.globalAlpha=lurk[1]*beat;c.save();c.translate(1280,0);c.scale(-1,1);c.drawImage(ember,0,120,46,480);c.restore()}
    c.globalAlpha=1;
  }
  // The opening approaches run underneath the street card. Its bottom
  // letterbox leaves room for one line. The boss card stays clear.
  function advice(s,cam,z,shift,px){
    const p=s.p,q=s.trick;
    if(p.hp<=0||save?.hints==='off'||card?.kind==='boss')return;
    if(s.index>=14&&s.boss?.hp>0&&q&&!card)return prompt(q.action,q.text,q.ready);
    if(s.arena||s.boss||p.action==='grapple'||p.hook)return;
    const full=save?.hints==='always',h=s.nearHook;
    // In Quiet, learn the precise instruction, not just a familiar button.
    // A dash at the wall does not teach the star in Levent's glass.
    if(s.index>=14&&q&&s.level.approaches?.includes(q)&&
       (full||!save?.learned?.[q.action+'|'+q.text]))return prompt(q.action,q.text,q.ready);
    if(card)return;
    if(h&&(full||s.index===0&&!(save?.learned?.grapple>0)))
      return prompt('grapple','Light tether',undefined,{x:640+(h.x-cam-640)*z,y:(h.y+72+shift)*z});
    if(!full)return;
    const hint=s.level.hints.find(h=>abs(p.x-h.x)<222&&abs(p.y-h.y)<135);
    if(hint)prompt(hint.action,hint.text);
  }
  // Each silk stitch represents a wave. The lower line only appears when a
  // new kind of lamp is in range, or when the player asked for full prompts.
  function watch(s,cam,z,shift,px,headY){
    const a=s.arena,last=s.lastArena,t=s.time;
    if(card||s.boss||s.countdown?.until>t||s.signal?.visible||s.p.hp<=0)return;
    if(!a){
      if(!last||last.wonAt<0||notice||t-last.wonAt>1.36)return;
      const u=t-last.wonAt;
      c.save();c.globalAlpha=clamp(u*9)*clamp((1.36-u)*3.5);
      c.drawImage(strip,462,26,356,35);write('WAY CLEAR',640,49,14*big,ice,'center',750,sans,2.4);
      c.restore();return
    }
    const q=a.lantern,n=a.plan.length,step=20,half=(n-1)*step/2;
    const k=clamp((t-a.at)*5)*(abs(px-640)<185?clamp((headY+4)/118,.2,1):1);
    let left=0,nearest=null,dist=Infinity;
    for(const e of s.enemies){
      if(e.fight!==a.n||e.hp<=0||e.removed)continue;
      left++;
      if(e.hidden||e.entry)continue;
      const d=abs(e.x-s.p.x);if(d<dist){nearest=e;dist=d}
    }
    if(!k)return;
    c.save();c.globalAlpha=k;
    c.drawImage(veil,411,-7,458,112);
    const l='WAVE '+(a.wave+1)+' / '+n,r=left?left+' LEFT':'CLEAR';
    write(l,640-half-21,48,13*big,paper,'right',750,sans,1.6);
    write(r,640+half+21,48,13*big,left?gold:ice,'left',750,sans,1.6);
    for(let j=0;j<n;j++){
      const x=640-half+j*step,hot=a.wave===j;
      if(j)c.fillStyle='#b08960',c.fillRect(x-15,42,10,1);
      rhomb(x,42.5,hot?7:4.6,j<a.wave?ice:hot?'#ec4735':ink,hot?paper:j<a.wave?'#2d5668':dim,1.4);
      if(hot)rhomb(x,42.5,2,'#fff9ce')
    }
    if(q?.ready){
      const col=[ice,'#ff9e83',gold][q.kind],spell=RainLanterns.names[q.kind];
      const show=!q.spent&&save?.hints!=='off'&&RainLanterns.aim(s)&&
        (save?.hints==='always'||!save?.learned?.['lamp'+q.kind]&&t-q.born<4.8);
      let desc='';
      if(show)desc=RainInput.label('knot')+'  ·  '+RainLanterns.prize[q.kind];
      else if(q.shield>t)desc='Sun guard   '+ceil(q.shield-t)+'s';
      else if(q.spent&&t-q.burst<1.32)desc=q.saved?'Guarded':spell;
      else if(q.saved&&t-q.saved<.9)desc='Guarded';
      if(desc){
        const w=wide(desc,14*big,650,sans)+104;
        c.drawImage(strip,640-w/2,58,w,27*big);
        write(desc,640,58+18*big,14*big,col,'center',650,sans)
      }
    }
    // One remaining guard can be well above the player on a second deck.
    if(left<=2&&nearest){
      const ex=640+(nearest.x-cam-640)*z,ey=(nearest.y-nearest.stats.height*.6+shift)*z;
      if(ex<-12||ex>1292||ey<-15||ey>735){
        const x=clamp(ex,29,1251),y=clamp(ey,105,670),angle=Math.atan2(ey-y,ex-x);
        c.translate(x,y);c.rotate(angle);c.globalAlpha=calm?.85:.84+.14*sin(6*t);
        c.beginPath();c.moveTo(11,0);c.lineTo(-7,-10);c.lineTo(-3,0);c.lineTo(-7,10);c.closePath();
        c.strokeStyle=ink;c.lineWidth=5;c.stroke();c.fillStyle='#ff805e';c.fill();c.lineWidth=1.4;c.strokeStyle='#ffe8b9';c.stroke()
      }
    }
    c.restore()
  }
  function draw(ctx,s,cam,profile,fps){
    c=ctx;big=profile.textSize||1;
    const p=s.p,z=p.frameScale||1,shift=p.frameLift||0,px=640+(p.x-cam-640)*z,headY=(p.y+shift-164)*z;
    const amount=profile.redFlash==='off'?0:profile.redFlash==='soft'?.4:1,hit=clamp(1-(clock-hurtAt)/.42),last=p.hp===1&&p.maxHp>1;
    // The hurt cue stays at the rim, heavier on the side the blow came from.
    if(amount&&(hit||last)){
      c.globalAlpha=amount*max(last?.2+(calm?0:.05*sin(s.time*2.6)):0,.8*hit*hit);
      c.drawImage(vignette,-90-hurtDir*70*hit,-50,1460,820);c.globalAlpha=1;
    }
    // The bars of a street card take the corners for a moment.
    const calmly=card?1-smooth(card.age/.25)*smooth((card.span-card.age)/.4):1,near=clamp((headY-30)/62,.25,1)*calmly;
    life(s,px<230+p.maxHp*10?near:calmly);wallet(s,px>1030?near:calmly,profile.cash);
    boss(s,px>380&&px<900?clamp((headY-30)/62,.25,1):1);
    combo();fighting=!!s.arena;lurking(s,cam,z);timer(s);title();
    if(!(s.cleared&&s.level.link&&p.x>=s.level.link.start))notes(s,px,headY);
    if(fps)write(fps+' FPS',34,706,13,ice,'left',700,mono);
    watch(s,cam,z,shift,px,headY);
    advice(s,cam,z,shift,px);
    c.globalAlpha=1;
  }
  window.RainHud={draw,advance,event,toast,place,clear,bind,learn,chain,ranks,bossName,words:()=>save?.hints==='always'&&!fighting,get card(){return card}};
})();

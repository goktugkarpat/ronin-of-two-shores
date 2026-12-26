'use strict';
// Isolated numerical render. No page navigation, audio file, or live device.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
// node tests/mortal-audio.cjs [sampleRate], e.g. 48000 to check resampling.
const root=path.join(__dirname,'../rain');
const sources=['mortal-foley','audio'].map(k=>fs.readFileSync(path.join(root,k+'.js'),'utf8'));
let chromium;
try{({chromium}=require('playwright'))}
catch{
  const deps=path.join(process.env.USERPROFILE||process.env.HOME,
    '.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules');
  ({chromium}=require(path.join(deps,'playwright')));
}
const executable=process.env.CHROME_PATH;
const browser=executable?{executablePath:executable}:{channel:'chrome'};
const street='ram beetle spool needle riveter scrapper ticket projector facade echo soundhound burrower lamplighter halfprint'.split(' ');
const moves='rush hook stitch shot shot magnet slash screen glass repeat lunge root light slash'.split(' ');
const warnings=street.map((kind,i)=>['windup',{kind,move:moves[i]}]);
for(const [kind,list] of Object.entries({siege:'sight lock piston',nermin:'stitch vault',rauf:'ports heel salvo engine',
  leyla:'onair broadcast',kenji:'record split shoulder',suna:'listen lower water',sinan:'focus shadow shoulder'}))
 for(const move of list.split(' '))warnings.push(['windup',{kind,move}]);
for(const phase of ['load','lock','impact'])warnings.push(['wallGun',{phase}]);
const rate=+process.argv[2]||44100;
(async()=>{
 const b=await chromium.launch({...browser,headless:true,args:['--mute-audio','--disable-audio-output']});
 try{
  const p=await b.newPage();
  await p.context().setOffline(true);
  await p.evaluate(({sources,rate})=>{
    window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Live device forbidden')}};
    const install=sources.map(source=>new Function('window',source));
    let atlas;
    window.verify=async({index=14,seconds=8,mode='play',fx=0,rain=1,events=[],silent=false,noCodec=false,
      live=true,supervisor='',gap=.84,foot=false,high=false,stress=false})=>{
      if(events.length)seconds=events.length*gap+1.3;
      let now=0,tick,run=false,starts=0;
      const ctx=new OfflineAudioContext(2,Math.ceil(rate*seconds),rate),promises=[],sources=[],positions=[];
      const proxy=new Proxy(ctx,{get(o,k){
        if(k==='currentTime')return now;
        if(k==='state')return run?'running':'suspended';
        if(k==='resume')return()=>Promise.resolve();
        if(k==='decodeAudioData')return noCodec?undefined:(bytes,done)=>{
          const task=(atlas?Promise.resolve(atlas):ctx.decodeAudioData(bytes)).then(buf=>{atlas=buf;done(buf)});
          promises.push(task);return task;
        };
        const fn=o[k];if(typeof fn!=='function')return fn;
        if(k==='createOscillator'||k==='createBufferSource')return (...args)=>{
          const node=fn.apply(o,args),start=node.start,stop=node.stop,span={at:1e9,end:1e9};
          sources.push(span);
          node.start=function(t=0,off=0,dur){
            span.at=t;
            if(node.buffer&&node.buffer===atlas&&!node.loop)positions.push([t,off,dur]);
            if(node.buffer&&!node.loop)span.end=t+(dur??(node.buffer.duration-off))/node.playbackRate.value;
            return start.apply(node,arguments);
          };
          node.stop=function(t=0){span.end=Math.min(span.end,t);return stop.call(node,t)};
          return node;
        };
        return fn.bind(o);
      }});
      const env={AudioContext:class{constructor(){starts++;return proxy}},
        document:{hidden:false,addEventListener(){}},location:{search:silent?'?sessiz':''},
        setInterval(fn){tick=fn;return 1},clearInterval(){tick=null}};
      install.forEach(f=>f(env));const a=env.Sound;
      a.setScene(index,mode);a.setVolume(1);a.setMix('music',0);a.setMix('effects',fx);a.setMix('rain',rain);
      a.start();await Promise.all(promises);if(!starts)return 'silent';run=true;
      const base={x:0,w:2210,y:high?267:495,kind:['tile','market','steel','tram','glass','cistern','dock'][index-14]};
      const p={x:495,y:base.y,surface:base,ground:true,vx:0,vy:0,hp:5};
      const s={p,enemies:[],time:0,surfaces:[base]};
      if(index===17)s.enemies.push({kind:'ticket',face:-1,x:839,y:base.y,hp:4});
      if(supervisor)s.boss={kind:supervisor,x:970,y:base.y,hp:80,
        move:supervisor==='suna'?'listen':'onair',cars:[{x:330,id:0},{x:1100,id:1}],real:0};
      let n=0;const marks=[];
      for(let j=0;j*.016<seconds;j++){
        now=s.time=j*.016;
        if(supervisor==='sinan'){
          s.boss.lost=now<3?0:now<6?2:now<9?5:6;
          s.boss.bare=now>=9;
        }
        if(stress){p.x=721+Math.sin(now*2)*128;p.vx=Math.cos(now*2)*256}
        if(live)a.hear(s,0,.016);
        if(n<events.length&&now>=.32+n*gap){
          const [name,data]=events[n++];marks.push(now);
          a.play(name,{x:778,y:382,face:-1,...data});
        }
        if(j%2===0)tick?.();
      }
      const b=await ctx.startRendering(),L=b.getChannelData(0),R=b.getChannelData(1);
      const db=(n)=>Math.round(100*Math.log10(1e-12+n))/10;
      function energy(from,to){
        let hi=0,sum=0,side=0,diff=0,count=0;
        for(let i=Math.floor(from*rate);i<Math.min(L.length,Math.floor(to*rate));i++){
          const l=L[i],r=R[i];
          if(!Number.isFinite(l+r))throw Error('Invalid PCM');
          hi=Math.max(hi,Math.abs(l),Math.abs(r));sum+=l*l+r*r;count+=2;
          side+=(l-r)*(l-r);diff+=(l-(L[i-1]||0))**2;
        }
        return [db(sum/count),db(hi*hi),db(side/count),db(diff/count)];
      }
      let actual=0,max=0;
      for(const [,v] of sources.flatMap(q=>[[q.at,1],[q.end,-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]))
        max=Math.max(max,actual+=v);
      const result={profile:energy(.2,seconds),max,
        floor:marks.map(t=>energy(t,t+Math.min(.4,gap))[0])};
      if(supervisor==='sinan')result.layers=[0,3,6,9,12].map(t=>energy(t+.7,t+3));
      if(foot)result.foot=positions;
      return result;
    };
  },{sources,rate});
  const check=async options=>p.evaluate(o=>window.verify(o),options);
  assert.equal(await check({silent:true}),'silent');
  // At full master gain, individual ambience beds should stay between
  // -44 and -23 dBFS RMS, leaving peak headroom for impacts. Side energy
  // catches a silence or accidental mono mix on one street.
  const unique=new Set(),rms=[];
  for(let i=14;i<=20;i++){
    const q=await check({index:i,seconds:12});
    unique.add(String(q.profile));rms.push(q.profile[0]);
    console.log('street',i,'RMS/peak/side/brightness',q.profile,'voices',q.max);
    assert(q.max<=22&&q.profile[0]>-44&&q.profile[0]<-23&&q.profile[1]<-8&&q.profile[2]>-52);
    const silent=await check({index:i,fx:1,rain:0,seconds:6});
    assert(silent.profile[1]<-113,'muted rainy ambience leaked '+i);
  }
  assert.equal(unique.size,7);
  assert(Math.max(...rms)-Math.min(...rms)<11,'Scene change too loud');
  const dry=await check({index:19,noCodec:true,seconds:5});
  assert(dry.profile[0]>-48,'Forest lost all air with no codec');
  for(const [index,supervisor] of [[17,'leyla'],[19,'suna'],[20,'sinan']]){
    const q=await check({index,supervisor,mode:'boss',seconds:15.1});
    console.log(supervisor,q.profile,'voices',q.max,q.layers||'');
    assert(q.profile[0]>-65&&q.profile[1]<-1&&q.max<23);
    if(index===19)assert(q.profile[0]<rms[5]-10,'Suna listening does not quiet the forest');
    if(index===20)assert(q.layers[0][0]-q.layers[4][0]>3,'The final duel did not clear the deck');
  }
  for(const noCodec of [false,true]){
    const r=await check({index:18,live:false,events:warnings,rain:0,fx:1,noCodec});
    console.log('warnings',warnings.length,noCodec?'fallback':'bank','max voices',r.max,'peak',r.profile[1],'weakest RMS',Math.min(...r.floor));
    assert(r.max<=16&&r.profile[1]<-1);
    r.floor.forEach((v,i)=>assert(v>-52,warnings[i][1].kind+' quiet '+v));
  }
  const steps=await check({index:18,fx:1,rain:0,foot:true,events:[
    ['step',{speed:421,surface:'glass'}],['windup',{kind:'echo',move:'repeat'}]]});
  assert.equal(steps.foot[0][1],steps.foot.find(q=>q[0]>1)[1],'echo lost the boot material');
  const busy=await check({index:17,fx:1,stress:true,gap:.11,events:Array.from({length:100},(_,j)=>warnings[j%warnings.length])});
  console.log('crowd',busy.profile,'voices',busy.max);
  assert(busy.max<=48&&busy.profile[1]<-1);
  console.log('PASS: 7 distinct beds, 37 warnings with/without codec, muted buses, final duel and crowd at '+rate+' Hz');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

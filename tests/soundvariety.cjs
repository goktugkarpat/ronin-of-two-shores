// Exercise the actual Web Audio graph with a deterministic audio clock.
// No AudioContext is created. No sound is sent to an audio device.
// node tests/soundvariety.cjs [--full] [--baseline] [--rate=48000]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const full=process.argv.includes('--full'),baseline=process.argv.includes('--baseline');
const rate=Number(process.argv.find(v=>v.startsWith('--rate='))?.slice(7)||44100);
const files=['instruments','themes','score','audio'].map(name=>fs.readFileSync(path.join(__dirname,'../rain',name+'.js'),'utf8'));
const app=fs.readFileSync(path.join(__dirname,'../rain/main.js'),'utf8');
const zones=app.match(/const zones=\[([\d, ]+)\]/)?.[1].split(',').map(Number);
assert.equal(new Set(zones).size,21,'Expected 21 street score IDs');
let pkg;
try{pkg=require('playwright')}catch{
  pkg=require(path.join(process.env.USERPROFILE||process.env.HOME,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright'));
}
const installed=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await pkg.chromium.launch({headless:true,
    ...(fs.existsSync(installed)?{executablePath:installed}:{}),
    args:['--mute-audio','--disable-audio-output']});
  try{
    let page,takes=0;
    const bench=({files,rate,zones})=>{
      // Within this isolated page no game script may use a live context.
      window.AudioContext=window.webkitAudioContext=class {constructor(){throw Error('Live audio disallowed')}};
      const decoded=new Map();
      const install=files.map(source=>new Function('window',source));
      const rides=['swing','prism','reflect'];
      const foes={3:'collector',6:'ferryman',8:'janissary',9:'cranequeen',10:'basilisk',13:'emperor',14:'siege',15:'nermin',16:'rauf',17:'leyla',18:'kenji',19:'suna',20:'sinan'};
      const notes=['drowned','palace','silk','bronze','peacock','railhunter','immortal'];
      window.renderScore=async({i=0,mode='play',scene='travel',duration=8,gain=1,fx=0,music=1,rain=0,missing=false})=>{
        const length=Math.ceil(rate*duration);
        const ctx=new OfflineAudioContext(2,length,rate);
        const ready=[],spansBySource=[];
        function account(node){
          const life={start:Infinity,end:Infinity},start=node.start,stop=node.stop;
          spansBySource.push(life);
          node.start=function(at=0,offset=0,duration){
            life.start=at;
            if(node.buffer&&!node.loop)life.end=at+(duration??(node.buffer.duration-offset))/node.playbackRate.value;
            return start.apply(this,arguments);
          };
          node.stop=function(t=0){life.end=Math.min(life.end,t);return stop.call(this,t)};
          return node;
        }
        let elapsed=0,tick,running=false,nodes=0,starts=0;
        const facade=new Proxy(ctx,{get(target,key){
          if(key==='currentTime')return elapsed;
          if(key==='state')return running?'running':'suspended';
          if(key==='resume')return ()=>Promise.resolve();
          if(key==='decodeAudioData')return missing?undefined:(bytes,receive)=>{
            const id=bytes.byteLength;
            if(!decoded.has(id))decoded.set(id,ctx.decodeAudioData(bytes));
            const p=decoded.get(id).then(receive);
            ready.push(p);return p;
          };
          const value=target[key];
          if(typeof value!=='function')return value;
          if(String(key).startsWith('create'))return (...args)=>{
            nodes++;
            const n=value.apply(target,args);
            return key==='createOscillator'||key==='createBufferSource'?account(n):n;
          };
          return value.bind(target);
        }});
        const env={AudioContext:class {constructor(){starts++;return facade}},document:{hidden:false,addEventListener(){}},
          setInterval(cb){tick=cb;return 1},clearInterval(){tick=null},
          location:{search:scene==='silent'?'?sessiz':''}};
        // The orchestra is tuned once and shared by every take.
        if(window.kitchen)env.RainInstruments=window.kitchen;
        else{install[0](env);window.kitchen=env.RainInstruments;window.kitchen.sync=true}
        for(const f of install.slice(1))f(env);
        const a=env.Sound;
        a.setScene(zones[i],mode);
        a.setVolume(gain);
        for(const [stem,v] of Object.entries({music,effects:fx,rain}))a.setMix(stem,v);
        if(scene==='muted')a.mute(true);
        if(scene==='paused')a.pause(true);
        a.start();await Promise.all(ready);
        if(starts&&!missing&&ready.length<1)throw Error('Missing one or more audio banks');
        if(scene==='silent'&&!starts)return {silent:true};
        running=true;
        const cues={
          transition:['parry','hit','slash','hit'],
          crowd:['slash','hit','guard','hit','coin','hit','kill','coin','parry','hit','guard','coin','hit','kill'],
          machine:['bell','bell','bell','bell','guard','bell','arrival','machine'],
          battle:['slash','hit','sheathe','parry','slash','hit','hurt','windup','phase','guard','hit','fire','hit','kill'],
          interaction:['tether','bell','bell','guard','arrival','machine','nameSaved','journey','phase'],
          solo:['machine','nameSaved','journey','phase'],focus:['parry','hit','slash','hit'],
          clash:['slash','hit','hit','sheathe','guard','parry','slash','hit','kill','bosskill','phase','hurt','slam']
        };
        let n=0,due=.31;
        const events=cues[scene];
        for(let block=0;block*0.032<duration;block++){
          elapsed=block*.032;
          if(scene==='landmark')a.landmark(i,1,.032);
          if(events&&elapsed>=due){
            const k=n%events.length;
            const kind=events[k];
            const foe=foes[i]||'emperor';
            const ride=rides[i%3];
            const id=kind==='machine'?ride:
              ['phase','windup','bosskill'].includes(kind)?foe:notes[(i+k)%7];
            const info={kind:id,face:n%2?-1:1,material:['armor','human','machine'][n%3],combo:1+n%3,source:'blade',
              move:n%2?'slam':'volley',choice:'tide',phase:n>17?3:2,riposte:n%3===0,perfect:n%2===0,ride:scene==='interaction'||scene==='machine'?ride:null};
            a.play(kind,info);
            if(scene==='transition'&&n===3)due=duration;
            else if(scene==='crowd')due+=n%14===13?.51:.049;
            else if(scene==='machine')due+=.34;
            else due+=scene==='solo'||scene==='focus'?.94:scene==='interaction'?.52:scene==='clash'?.075:.196;
            n++;
          }
          tick?.();
        }
        const b=await ctx.startRendering();
        const l=b.getChannelData(0),r=b.getChannelData(1);
        let pk=0,sq=0,lo=0,sub=0,high=0,diff=0,prev=0,vor=0,cur=0,fingerprint=0,hf=0;
        const pole=1-Math.exp(-2*Math.PI*109/rate),spans=[],presence=[];
        let voices=0,busy=0;
        const edges=spansBySource.flatMap(v=>[[v.start,1],[v.end,-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
        for(const [at,n] of edges)if(at<duration)voices=Math.max(voices,busy+=n);
        for(let j=0;j<length;j++){
          const x=l[j],y=r[j],m=(x+y)/2;
          pk=Math.max(pk,Math.abs(x),Math.abs(y));
          sq+=(x*x+y*y)/2;diff+=(x-y)**2;
          lo+=pole*(m-lo);sub+=lo*lo;
          const delta=(m-prev)**2;high+=delta;hf+=delta;prev=m;
          if(!(j%761))fingerprint=Math.imul((fingerprint^(m*1e6|0)),16777619)>>>0;
          vor+=m*m;cur++;
          if(cur===Math.floor(rate*.25)){
            spans.push(Math.sqrt(vor/cur));presence.push(Math.sqrt(hf/cur));vor=0;cur=0;hf=0;
          }
        }
        const db=x=>Math.round(10*Math.log10(Math.max(1e-12,x))*10)/10;
        return {i,mode,scene,peak:+pk.toFixed(4),rms:db(sq/length),sub:db(sub/length),detail:db(high/length),
          side:db(diff/length),cost:Math.round(nodes/duration),voices,fingerprint,spans,presence};
      };
    };
    // A fresh page every few takes: long renders hold a lot of memory.
    const fresh=async()=>{await page?.close();page=await browser.newPage();await page.evaluate(bench,{files,rate,zones})};
    const all=[];
    async function render(args){
      if(takes++%14===0)await fresh();
      const q=await page.evaluate(opts=>window.renderScore(opts),args);
      if(q.silent)return q;
      const {spans,presence,...row}=q;
      if(!Number.isFinite(q.peak)||!Number.isFinite(q.rms)||q.peak>=1)throw Error('Invalid render '+JSON.stringify(row));
      all.push(row);
      return q;
    }
    const lanes=full?zones.map((_,i)=>i):[0,1,7,10,13,14,15,16,17,18,19,20];
    const signatures=new Set();
    for(const i of lanes){
      const travel=await render({i,duration:full?16:6});
      signatures.add(travel.fingerprint);
      assert(travel.rms>-40&&travel.sub>-44);
      const fight=await render({i,duration:full?16:6,scene:'battle'});
      if(!baseline)assert(fight.spans.some((v,n)=>Math.abs(travel.spans[n]-v)>.008),'non-boss transition '+i);
      if([3,6,8,9,10,13,14,15,16,17,18,19,20].includes(i))await render({i,mode:'boss',duration:8,fx:1,rain:1,scene:'battle'});
    }
    assert.equal(signatures.size,lanes.length);
    await render({i:0,duration:6,mode:'title'});
    if(full&&!baseline){
      const machines=new Set();
      for(let i=0;i<3;i++){
        const q=await render({i,scene:'machine',duration:3.5,fx:1,music:0});
        assert(q.spans[1]>.001&&q.spans[4]>.001&&q.spans[11]>.001);
        machines.add(q.fingerprint);
      }
      assert.equal(machines.size,3);
      for(const i of [7,9,10,12,13]){
        const q=await render({i,scene:'crowd',duration:7,fx:1,rain:1});
        assert(q.voices<=60,'Crowd exceeds budget '+q.voices);
      }
      // Play through the breakdown, octave response and bridge with a
      // single short encounter early on. The score should settle again.
      for(const i of [0,10]){
        const duration=i===10?77:60;
        const a=await render({i,duration});
        const b=await render({i,duration,scene:'transition'});
        const diffs=a.spans.map((v,n)=>Math.abs(v-b.spans[n]));
        assert(Math.max(...diffs.slice(0,36))>.008);
        // The bass oscillators never stop, so their beating depends on history.
        // Loudness over a long phrase does not: the same bars, played as softly.
        const calm=v=>10*Math.log10(v.slice(-48).reduce((n,x)=>n+x*x,0)/48);
        assert(Math.abs(calm(a.spans)-calm(b.spans))<.6,'No recovery '+i+' '+calm(a.spans)+' '+calm(b.spans));
      }
    }
    await render({i:6,duration:full?22:8,scene:'landmark'});
    await render({i:7,duration:6,scene:'interaction',fx:1,music:0});
    await render({i:9,duration:5,scene:'clash',fx:1,mode:'boss'});
    const dry=await render({i:12,scene:'clash',fx:1,missing:true,duration:3});
    assert(dry.rms>-42);
    const quiet=await render({i:0,duration:full?16:6,music:.25});
    assert(quiet.rms<all[0].rms-7);
    const music=await render({i:10,scene:'focus',duration:4,mode:'boss'});
    const mixed=await render({i:10,scene:'focus',duration:4,mode:'boss',fx:1});
    const contrast=[1,5,8,12].map(n=>+(20*Math.log10(mixed.presence[n]/music.presence[n])).toFixed(1));
    console.log('250 ms transient lift dB (parry, impact, draw, impact)',contrast);
    if(!baseline){
      assert(contrast[0]>4&&contrast[1]>2,'Check combat foreground '+contrast);
      assert(all.every(r=>r.voices<=60),'Unbounded voice bursts '+Math.max(...all.map(r=>r.voices)));
    }
    for(const scene of ['muted','paused','travel']){
      const q=await render({scene,duration:1,music:scene==='travel'?0:1,fx:scene==='travel'?0:1});
      assert.equal(q.peak,0);
    }
    if(!baseline){
      const q=await render({i:11,scene:'solo',duration:4,fx:1,music:0});
      for(const n of [1,5,9,12])assert(q.spans[n]>.0001,'Missing cue '+n);
      assert((await render({scene:'silent',duration:1})).silent);
    }
    console.table(all);
    console.log(rate+' Hz: '+all.length+' offline stereo renders passed.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

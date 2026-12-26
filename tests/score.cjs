// Render the score through the real audio graph, faster than real time and
// without a sound device, then measure it. Nothing is ever played aloud.
//   node tests/score.cjs                      loudness, peaks, voices, cost of every piece
//   node tests/score.cjs 0                    one quarter of the same, 0 to 3
//   node tests/score.cjs --journey            streets, fights, a duel and relief in one take
//   node tests/score.cjs --only=rain,crane --wav=folder   keep the files
//   --seconds=60  --level=0|1|2 (walk, watch, fight; a duel uses phase level+1)
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const arg=k=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=').slice(1).join('=');
const has=k=>process.argv.includes('--'+k);
const read=n=>fs.readFileSync(path.join(__dirname,'../rain',n+'.js'),'utf8');
const files=['instruments','themes','score','audio'].map(read);
let pkg;
try{pkg=require('playwright')}catch{
  pkg=require(path.join(process.env.USERPROFILE||process.env.HOME,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright'));
}
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const bench=files=>{
  window.AudioContext=window.webkitAudioContext=class{constructor(){throw Error('Live audio disallowed')}};
  const install=files.map(src=>new Function('window',src)),decoded=new Map();
  let kitchen;
  window.take=async({plan,seconds,rate=44100,wav,fx=0,rain=0,music=+(globalThis.MUSIC??1)})=>{
    const ctx=new OfflineAudioContext(2,Math.ceil(rate*seconds),rate),ready=[],life=[];
    let now=0,tick,on=false,nodes=0;
    const watch=n=>{const l={a:Infinity,b:Infinity},start=n.start,stop=n.stop;life.push(l);
      n.start=function(at=0,o=0,d){l.a=at;if(n.buffer&&!n.loop)l.b=at+(d??(n.buffer.duration-o))/n.playbackRate.value;return start.apply(this,arguments)};
      n.stop=function(t=0){l.b=Math.min(l.b,t);return stop.call(this,t)};return n};
    const ac=new Proxy(ctx,{get(t,k){
      if(k==='currentTime')return now;if(k==='state')return on?'running':'suspended';if(k==='resume')return()=>Promise.resolve();
      if(k==='decodeAudioData')return(bytes,receive)=>{const id=bytes.byteLength;if(!decoded.has(id))decoded.set(id,ctx.decodeAudioData(bytes));const p=decoded.get(id).then(receive);ready.push(p);return p};
      const v=t[k];if(typeof v!=='function')return v;
      if(String(k).startsWith('create'))return(...a)=>{nodes++;const n=v.apply(t,a);return k==='createOscillator'||k==='createBufferSource'?watch(n):n};
      return v.bind(t);
    }});
    const env={AudioContext:class{constructor(){return ac}},document:{hidden:false,addEventListener(){}},setInterval(f){tick=f;return 1},clearInterval(){tick=null},location:{search:''}};
    if(kitchen){env.RainInstruments=kitchen;install.slice(1).forEach(f=>f(env))}
    else{install[0](env);kitchen=env.RainInstruments;kitchen.sync=true;install.slice(1).forEach(f=>f(env))}
    const notes=[];env.ShoreScore.trace=n=>notes.push(n);
    const S=env.Sound;S.setVolume(1);S.setMix('music',music);S.setMix('effects',fx);S.setMix('rain',rain);
    const first=plan.find(e=>e[1]==='scene');if(first)S.setScene(first[2],first[3]);
    S.start();await Promise.all(ready);on=true;
    let level=null,phase=1,at=0,drum=null,final=null;const off=[];const log=[],cost=[];let last='';
    // The graph is fed while it renders, exactly as in play. Finished voices
    // leave it, so the time below is what the audio thread really pays.
    const beat=()=>{
      while(at<plan.length&&plan[at][0]<=now){const e=plan[at++];
        if(e[1]==='immortal')final=e[2];else if(e[1]==='scene'){if(e!==first)S.setScene(e[2],e[3])}else if(e[1]==='level')level=e[2];else if(e[1]==='beat')drum={t0:now+.17,T:e[2]};else if(e[1]==='phase'){phase=e[2];S.play('phase',{phase,kind:'emperor'})}else S.play(e[1],e[2]||{})}
      if(final)S.follow({index:final.index,p:{x:0,y:0},time:now,enemies:[],boss:{hp:1,...final}});
      else if(level!==null)S.follow({p:{x:0,y:0},time:now,enemies:level?[{x:200,y:0,hp:1,awake:true,action:level===2?'windup':'idle'}]:[],boss:{phase,hp:1},b1:drum?{beat:drum}:undefined});
      if(drum)off.push([+now.toFixed(1),+(S.score.drift/.3||0).toFixed(3),Math.round(S.score.bpm)]);
      const t0=performance.now();tick?.();cost.push(performance.now()-t0);
      const q=S.score;if(q){const l=[q.song,q.prelude>0?'opening':q.section,'L'+q.level,'P'+q.phase,...final?['Cut'+q.linksCut,'Bed'+q.damping]:[]].join(' ');if(l!==last){log.push([+now.toFixed(2),l,Math.round(q.bpm)]);last=l}}
    };
    beat();
    for(let i=1;i*.032<seconds;i++){const t=i*.032;ctx.suspend(t).then(()=>{now=ctx.currentTime;beat();ctx.resume()})}
    const t0=performance.now(),b=await ctx.startRendering(),ms=performance.now()-t0-cost.reduce((a,b)=>a+b,0);
    const L=b.getChannelData(0),R=b.getChannelData(1);
    // BS.1770 loudness: shelf, high pass, 400 ms blocks, two gates.
    const k=x=>{const o=new Float32Array(x.length),w=2*Math.PI/rate;
      const run=(c,i,out)=>{let x1=0,x2=0,y1=0,y2=0;for(let j=0;j<i.length;j++){const v=i[j],y=c[0]*v+c[1]*x1+c[2]*x2-c[3]*y1-c[4]*y2;x2=x1;x1=v;y2=y1;y1=y;out[j]=y}};
      const A=10**(3.99984/40),W=1681.97445*w,al=Math.sin(W)/(2*.7071752),c=Math.cos(W),q=2*Math.sqrt(A)*al,a0=(A+1)-(A-1)*c+q;
      run([A*((A+1)+(A-1)*c+q)/a0,-2*A*((A-1)+(A+1)*c)/a0,A*((A+1)+(A-1)*c-q)/a0,2*((A-1)-(A+1)*c)/a0,((A+1)-(A-1)*c-q)/a0],x,o);
      const H=38.13547*w,ah=Math.sin(H)/(2*.5003270),d=Math.cos(H),h0=1+ah;run([(1+d)/2/h0,-(1+d)/h0,(1+d)/2/h0,-2*d/h0,(1-ah)/h0],o.slice(),o);return o};
    const kl=k(L),kr=k(R),hop=rate/10|0,blocks=[];
    for(let i=0;i+hop*4<=kl.length;i+=hop){let e=0;for(let j=i;j<i+hop*4;j++)e+=kl[j]*kl[j]+kr[j]*kr[j];blocks.push(e/(hop*4))}
    const db=x=>-.691+10*Math.log10(Math.max(x,1e-12)),mean=l=>l.reduce((a,b)=>a+b,0)/Math.max(1,l.length);
    let g=blocks.filter(x=>db(x)>-70);const rel=db(mean(g))-10;g=g.filter(x=>db(x)>rel);
    let peak=0;for(let i=0;i<L.length;i++)peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
    let busy=0,voices=0;for(const [t,n]of life.flatMap(v=>[[v.a,1],[v.b,-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]))if(t<seconds)voices=Math.max(voices,busy+=n);
    cost.sort((a,b)=>a-b);
    const out={lufs:+db(mean(g)).toFixed(1),peak:+(20*Math.log10(peak)).toFixed(1),voices,nodes:Math.round(nodes/seconds),
      'tick p95':+cost[cost.length*.95|0].toFixed(2),'tick max':+cost[cost.length-1].toFixed(1),'cpu %':+(ms/seconds/10).toFixed(1),log,notes,off,
      curve:blocks.filter((_,i)=>i%10===0).map(x=>Math.round(db(x)))};
    if(wav){const n=L.length,d=new Int16Array(n*2);for(let i=0;i<n;i++){d[i*2]=Math.max(-1,Math.min(1,L[i]))*32767;d[i*2+1]=Math.max(-1,Math.min(1,R[i]))*32767}
      const u=new Uint8Array(d.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));out.pcm=btoa(s)}
    return out;
  };
};
function save(file,pcm){
  const d=Buffer.from(pcm,'base64'),h=Buffer.alloc(44);
  h.write('RIFF');h.writeUInt32LE(36+d.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);
  h.writeUInt32LE(44100,24);h.writeUInt32LE(176400,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(d.length,40);
  fs.writeFileSync(file,Buffer.concat([h,d]));
}
(async()=>{
  global.window={};require('../rain/themes.js');const {songs,streets,rivals}=window.RainThemes;
  const browser=await pkg.chromium.launch({headless:true,...(fs.existsSync(chrome)?{executablePath:chrome}:{}),args:['--mute-audio','--disable-audio-output']});
  const wav=arg('wav');if(wav)fs.mkdirSync(wav,{recursive:true});
  try{
    const page=await browser.newPage();page.on('pageerror',e=>console.error('page',e.message));
    await page.evaluate(bench,files);
    const take=async(name,o)=>{const q=await page.evaluate(o=>window.take(o),{...o,wav:!!wav});if(q.pcm){save(path.join(wav,name+'.wav'),q.pcm);delete q.pcm;fs.writeFileSync(path.join(wav,name+'.json'),JSON.stringify({log:q.log,notes:q.notes}))}delete q.notes;if(!q.off.length)delete q.off;return q};
    if(has('mortal')){
      const scene=(t,k,mode='play')=>[t,'scene',k,mode],boss=(t,index,kind,move,lost=0)=>[t,'immortal',{index,kind,move,lost,bare:lost===6}];
      const plan=[scene(0,16),scene(4,16,'boss'),boss(4,16,'rauf','heel'),boss(6,16,'rauf','roll'),
        scene(10,19),boss(12,19,'suna','listen'),boss(16,19,'suna','charge'),
        scene(21,20),scene(26,20,'boss'),boss(26,20,'sinan','focus'),boss(32,20,'sinan','flash',2),
        boss(36,20,'sinan','flash',5),boss(40.2,20,'sinan','retrieve',6),scene(46,20,'win')];
      const q=await take('last', {plan,seconds:55});
      const rows=q.log.map(l=>l[1]);
      for(const key of ['winch','Bed0.085','canopy','Bed0.16','lens','Cut2','Cut5','Cut6','homebound'])
        assert(rows.some(s=>s.includes(key)),key+' missing: '+JSON.stringify(rows));
      assert.equal(rows.filter(r=>r.startsWith('lens opening')).length,1);
      assert(q.curve.slice(42,46).every(d=>d< -65),'Final duel music still audible '+q.curve.slice(42,46));
      assert(q.curve.slice(-3).every(d=>d>-47),'No music on the ferry');
      console.log('Dynamic score passed. Last duel / ferry, LUFS',q.curve.slice(40));return;
    }
    if(has('journey')){
      const plan=[[0,'scene',0,'title'],[14,'scene',0,'play'],[14,'level',0],[34,'level',1],[42,'level',2],[60,'level',0],[74,'scene',6,'play'],[92,'level',2],[108,'level',0],
        [116,'scene',2,'play'],[132,'scene',2,'boss'],[132,'level',2],[156,'phase',2],[176,'phase',3],[196,'bosskill',{kind:'collector'}],[196.05,'scene',2,'play'],[196.1,'level',0],[222,'scene',5,'win']];
      const q=await take('journey',{plan,seconds:240,fx:.0001});
      console.log(q.log.map(l=>l.join('  ')).join('\n'));console.log(q.curve.join(' '));delete q.log;delete q.curve;console.table([q]);return;
    }
    const only=arg('only')?.split(','),level=arg('level'),seconds=+(arg('seconds')||48),rows=[],PARTS=4,part=/^\d$/.test(process.argv[2]||'')?+process.argv[2]:null;
    for(const [n,id] of Object.keys(songs).entries()){
      if(part!==null&&n%PARTS!==part)continue;
      if(only&&!only.includes(id))continue;
      const boss=Object.keys(rivals).find(k=>rivals[k]===id),track=streets.indexOf(id);
      const scene=boss?[0,'scene',+boss,'boss']:track>=0?[0,'scene',track,'play']:[0,'scene',id==='homebound'?20:id==='crossing'?13:id==='title'?0:5,id==='title'?'title':'win'];
      const plan=[scene];if(id==='crossing')plan.unshift([0,'scene',13,'play']);
      for(const l of level?[+level]:track>=0?[0,2]:boss?[0,2]:[0]){
        const p=[...plan,[0,'level',l]];if(boss&&l)p.push([.1,'phase',l+1]);
        const q=await take(id+'_'+l,{plan:p,seconds});
        rows.push({piece:id,level:boss?'phase '+(l+1):['walk','watch','fight'][l],...q,log:undefined,curve:undefined});
        if(has('log'))console.log(id,q.log.map(x=>x.join(' ')).join(' | '),'\n',q.curve.join(' '));
      }
    }
    console.table(rows.map(({log,curve,...r})=>r));
    for(const r of rows){
      assert(r.peak<=-.9,'Too close to the ceiling: '+r.piece);
      assert(r.voices<=44,'Voice budget: '+r.piece+' '+r.voices);
    }
    // Every street sits in the same two-decibel window, so each part of the
    // run can judge its own pieces and together they prove the whole is even.
    if(!only&&!level)for(const r of rows){
      const aim=streets.includes(r.piece)?{walk:-21.1,fight:-17.6}[r.level]:null;
      if(aim)assert(Math.abs(r.lufs-aim)<=1,'Uneven street: '+r.piece+' '+r.level+' '+r.lufs);
    }
    if(part){console.log('Score part '+part+' passed.');return}
    // The janissary's drum in the street leads the band, through a change of pace.
    const duel=await take('drum',{plan:[[0,'scene',8,'boss'],[0,'level',2],[.4,'beat',.62],[16,'beat',.5]],seconds:30});
    for(const [from,to] of [[9,15.5],[24,30]])assert(duel.off.filter(o=>o[0]>from&&o[0]<to).every(o=>Math.abs(o[1])<.06),'The band lost the drum: '+JSON.stringify(duel.off.filter((_,i)=>i%30===0)));
    // Most phones and laptops run at 48 kHz.
    const wide=await take('rate',{plan:[[0,'scene',0,'play'],[0,'level',2]],seconds:8,rate:48000});
    assert(wide.lufs>-30&&wide.voices>10,'Silent at 48 kHz');
    console.log('Score renders passed.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

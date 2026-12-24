// Render named foley scenes to WAV through the real audio graph, offline.
// No sound is sent to an audio device.   node tests/sound-scenes.cjs outDir [scene ...]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const [out,...wanted]=process.argv.slice(2);
if(!out)throw Error('usage: sound-scenes.cjs outDir [scene ...]');
fs.mkdirSync(out,{recursive:true});
const src=['score','audio'].map(n=>fs.readFileSync(path.join(__dirname,'../rain',n+'.js'),'utf8'));
let pkg;try{pkg=require('playwright')}catch{pkg=require(path.join(process.env.USERPROFILE||process.env.HOME,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright'))}
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const hit=(t,o)=>[t,'hit',{source:'blade',face:1,material:'flesh',kind:'viper',combo:1,power:.34,...o}];
const swing=(t,o)=>[t,'slash',{face:1,combo:1,type:'cut1',power:.34,duration:.345,contactAt:.2065,...o}];
const trio=(t,kind,material)=>[swing(t),hit(t+.071,{kind,material}),swing(t+.36,{combo:2,type:'cut2',duration:.385,contactAt:.2045}),hit(t+.44,{kind,material,combo:2,power:.52}),
  swing(t+.76,{combo:3,type:'cut3',duration:.5,contactAt:.332}),hit(t+.926,{kind,material,combo:3,power:.88,lethal:true}),[t+.93,'kill',{kind,material,face:1}]];
const kinds='guard viper hunter drone heavy ronin reaper kangal angler hamal kestane topac chainmaw collector ferryman janissary cranequeen basilisk emperor'.split(' ');
const scenes={
  tether:{d:6.5,ev:[...[0,1,2,3,4,5].flatMap(i=>[[.3+i*.62,'tether',{face:1}],[.72+i*.62,'tetherdrop',{face:1}]]),[4.8,'tether',{face:1}]]},
  arena:{d:8,ev:[[.3,'arenastart',{}],[2,'arenawave',{}],[3.4,'arenaedge',{}],[4.6,'arenaclear',{}]]},
  combo:{d:7.5,ev:[...trio(.3,'viper','flesh'),...trio(2.7,'guard','armor'),...trio(5.1,'heavy','machine')]},
  repeat:{d:5,ev:Array.from({length:12},(_,i)=>hit(.3+i*.38,{kind:'guard',material:'armor'}))},
  defence:{d:8,ev:[[.3,'guard',{face:1}],[.42,'parry',{face:1,kind:'guard'}],[1.8,'parry',{face:1,perfect:true,kind:'guard'}],[3.8,'guard',{face:1,kind:'warden',blocked:true}],[4.8,'guard',{face:1,kind:'warden',broken:'air'}],[6,'hurt',{face:1}],[6.8,'die',{}]]},
  heavy:{d:8,ev:[[.3,'slam',{kind:'heavy',face:1}],[1.8,'quake',{power:1,surface:'roof'}],[3.3,'crash',{kind:'guard',power:.8,surface:'dock'}],[4.5,'mineBlast',{}],[6.2,'cargo',{variant:'port'}]]},
  bow:{d:5,ev:[[.3,'nock',{}],[.55,'shoot',{face:1}],[.9,'hit',{source:'bow',kind:'hunter',power:.3}],[1.9,'charge',{}],[2.5,'charged',{}],[2.8,'shoot',{charged:true,face:1}],[3.1,'hit',{source:'bow',kind:'guard',power:.9}]]},
  move:{d:7,ev:[...[0,1,2,3,4,5].map(i=>[.3+i*.24,'step',{surface:'roof',speed:430,foot:i%2}]),[1.9,'jump',{surface:'roof'}],[2.2,'double',{}],[2.8,'land',{velocity:950,surface:'dock'}],[3.4,'dash',{face:1}],[4.1,'rail',{face:1}],[4.9,'spring',{}],[5.6,'land',{velocity:700,surface:'steel'}],[6.2,'balloon',{}]]},
  steps:{d:9,ev:'roof market steel glass arch awning skiff'.split(' ').flatMap((k,n)=>[0,1,2].map(i=>[.3+n*1.2+i*.22,'step',{surface:k,speed:400,foot:i%2}]).concat([[.3+n*1.2+.75,'land',{surface:k,velocity:900}]]))},
  tells:{d:kinds.length*.9+.6,ev:kinds.map((kind,i)=>[.3+i*.9,'windup',{kind,face:1}])},
  bosses:{d:16,ev:'collector ferryman janissary cranequeen basilisk emperor'.split(' ').map((kind,i)=>[.3+i*2.6,i%2?'phase':'boss',{kind,phase:2,face:1}])},
  city:{d:12,ev:[[.3,'meow',{}],[1.3,'meow',{kit:true}],[2.1,'purr',{}],[3.8,'gull',{}],[5.2,'horn',{}],[7.8,'trambell',{}],[9,'simit',{}],[10,'shatter',{}],[11,'seal',{}]]},
  crowd:{d:5,ev:Array.from({length:90},(_,i)=>{const n=['hit','slash','kill','windup','slam','fire','parry','step','hurt'][i*5%9];return [.3+i*.045,n,{kind:kinds[i*7%19],source:'blade',combo:1+i%3,face:i%2?1:-1,surface:'steel'}]})},
  ...Object.fromEntries([0,5,10,12].map(i=>['street'+i,{d:14,street:i,live:true,music:0,ev:[[1,'step',{surface:'arch',speed:400}],hit(3,{combo:3,power:.9}),[6,'parry',{face:1}]]}])),
  mixed:{d:9,music:1,rain:1,live:true,ev:[...trio(1,'viper','flesh'),...trio(3.2,'guard','armor'),[5.6,'parry',{face:1,perfect:true}],[7,'slam',{kind:'heavy'}]]},
  music:{d:9,music:1,rain:1,ev:[],live:true}
};
if(process.env.SCENES)Object.assign(scenes,JSON.parse(fs.readFileSync(process.env.SCENES,'utf8')));
(async()=>{
  const b=await pkg.chromium.launch({headless:true,...(fs.existsSync(chrome)?{executablePath:chrome}:{}),args:['--mute-audio','--disable-audio-output']});
  try{
    const page=await b.newPage();
    for(const [name,sc] of Object.entries(scenes)){
      if(wanted.length&&!wanted.includes(name))continue;
      const {pcm,voices}=await page.evaluate(async({src,sc})=>{
        const rate=44100,ctx=new OfflineAudioContext(2,Math.ceil(rate*sc.d),rate),ready=[];let now=0,tick,run=false;const spans=[];
        const face=new Proxy(ctx,{get(o,k){
          if(k==='currentTime')return now;if(k==='state')return run?'running':'suspended';if(k==='resume')return()=>Promise.resolve();
          if(k==='decodeAudioData')return(a,ok)=>{const p=ctx.decodeAudioData(a).then(ok);ready.push(p);return p};
          const v=o[k];if(typeof v!=='function')return v;
          if(k==='createBufferSource'||k==='createOscillator')return()=>{const n=v.call(o),l=[1e9,1e9],a=n.start,z=n.stop;spans.push(l);n.start=function(t=0){l[0]=t;return a.apply(this,arguments)};n.stop=function(t=0){l[1]=Math.min(l[1],t);return z.call(this,t)};return n};
          return v.bind(o)}});
        const env={AudioContext:class{constructor(){return face}},document:{hidden:false,addEventListener(){}},setInterval(f){tick=f;return 1},clearInterval(){tick=null},location:{search:''}};
        for(const f of src)new Function('window',f)(env);
        const S=env.Sound,zones=[0,6,1,2,3,4,5,7,8,9,10,11,12,13];
        S.setScene(zones[sc.street||0],'play');S.setVolume(1);S.setMix('music',sc.music||0);S.setMix('effects',1);S.setMix('rain',sc.rain??(sc.live?1:0));S.start();await Promise.all(ready);run=true;
        const ev=sc.ev.slice().sort((a,b)=>a[0]-b[0]);let i=0;
        const p={x:500,y:560,vx:0,vy:0,hp:5,ground:true,action:'run',surface:{kind:sc.street===10?'arch':'roof'}},s={p,enemies:[],surfaces:[p.surface],time:0};
        for(let k=0;k*.016<sc.d;k++){now=k*.016;
          if(sc.live)S.hear(s,84,.016);
          while(i<ev.length&&ev[i][0]<=now){S.play(ev[i][1],ev[i][2]);i++}
          if(!(k%2))tick?.()}
        const r=await ctx.startRendering(),L=r.getChannelData(0),R=r.getChannelData(1),n=L.length,a=new Int16Array(n*2);let clip=0;
        for(let j=0;j<n;j++){a[2*j]=Math.max(-1,Math.min(1,L[j]))*32767;a[2*j+1]=Math.max(-1,Math.min(1,R[j]))*32767}
        const u=new Uint8Array(a.buffer);let t='';for(let j=0;j<u.length;j+=32768)t+=String.fromCharCode(...u.subarray(j,j+32768));
        let v=0,m=0;for(const [,x] of spans.flatMap(([a,b])=>[[a,1],[Math.min(b,a+9),-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]))m=Math.max(m,v+=x);
        return {pcm:btoa(t),voices:m};
      },{src,sc});
      const data=Buffer.from(pcm,'base64'),h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+data.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(44100,24);h.writeUInt32LE(176400,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(data.length,40);
      fs.writeFileSync(path.join(out,name+'.wav'),Buffer.concat([h,data]));
      let pk=0;for(let i=0;i<data.length;i+=2)pk=Math.max(pk,Math.abs(data.readInt16LE(i)));
      console.log(name.padEnd(10),'peak dB',(20*Math.log10(pk/32768)).toFixed(1),'voices',voices);
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

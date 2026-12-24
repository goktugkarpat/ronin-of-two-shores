// Every simulation event must be heard, and nothing may pass the ceiling.
// Offline render, no audio device.   node tests/foley.cjs
'use strict';
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const box={document:null,location:{search:''}};new Function('window',fs.readFileSync(path.join(__dirname,'../rain/audio.js'),'utf8'))(box);
const src=fs.readFileSync(path.join(__dirname,'../rain/audio.js'),'utf8');
assert(src.length<1.5e6,'audio.js is over 1.5 MB');
const names=Object.keys(box.Sound.events).filter(n=>!/^(exit|relic|heal|hush|chat|lighter)$/.test(n));
const cues={collector:'gate token leap lock fall taps flood gallery overdue tick hand spill name',ferryman:'horn whirl throw catch taut sweepLow sweepHigh castoff storm',janissary:'torch plant dusk orta shade eyes banner kazan',
  cranequeen:'crane wings steel whoosh thud land',basilisk:'rumble bubble splash roar hiss gurgle charge beam crack stone flood drain collapse',emperor:'gear horn charge collapse steel whoosh cloth'};
const step=.8,ev=[],label=[];
const push=(play,d,l)=>{ev.push([.2+ev.length*step,play,{face:1,...d}]);label.push(l)};
for(const n of names)push(box.Sound.events[n],{kind:'guard',source:'blade',combo:2,power:.6,surface:'roof',accent:1,velocity:700,speed:400},n);
for(const [kind,list] of Object.entries(cues))for(const name of list.split(' '))push('bossCue',{kind,name},kind+':'+name);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'foley-'));
try{
  const file=path.join(dir,'s.json');fs.writeFileSync(file,JSON.stringify({all:{d:ev.length*step+1,ev}}));
  const log=execFileSync(process.execPath,[path.join(__dirname,'sound-scenes.cjs'),dir,'crowd','all'],{env:{...process.env,SCENES:file},encoding:'utf8'});
  const peaks=[...log.matchAll(/peak dB (\S+) voices (\d+)/g)];
  assert.equal(peaks.length,2);
  for(const [,p,v] of peaks){assert(+p<=-1,'Over the ceiling: '+p);assert(+v<=48,'Too many voices: '+v)}
  const b=fs.readFileSync(path.join(dir,'all.wav')).subarray(44),quiet=[];
  ev.forEach(([t],i)=>{let e=0;const a=Math.floor(t*44100),n=Math.floor(.5*44100);for(let j=a;j<a+n;j++){const x=b.readInt16LE(j*4)/32768;e+=x*x}
    const db=10*Math.log10(e/n+1e-12);if(db<-46)quiet.push(label[i]+' '+db.toFixed(0))});
  assert.deepEqual(quiet,[],'Inaudible events');
  console.log(ev.length+' events audible, peak '+peaks.map(p=>p[1]).join(' / ')+' dB, voices '+peaks.map(p=>p[2]).join(' / '));
}finally{fs.rmSync(dir,{recursive:true,force:true})}

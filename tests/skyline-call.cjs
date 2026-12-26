// node tests/skyline-call.cjs. No device, browser, or decoding.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = ['audit/rain','../rain'].map(d=>path.resolve(__dirname,d))
  .find(d=>fs.existsSync(path.join(d,'score.js')));
const install = ['themes','score','audio'].map(n=>
  new Function('window',fs.readFileSync(path.join(base,n+'.js'),'utf8')));
const noop=()=>{};
const points=fs.readFileSync(path.join(base,'main.js'),'utf8')
  .match(/const zones=\[([\d, ]+)\]/)[1].split(',').map(Number);
assert.equal(new Set(points).size,21);

function game(search=''){
  const calls=[],voice={duration:16};
  let ac,tick,visibility,index,frames=0;
  function node(){
    const outputs=[];
    const n={outputs,connect(to){outputs.push(to)},disconnect:noop,stop:noop,
      start(at){if(this.buffer===voice){
        assert.equal(this.loop||false,false);
        assert.equal(outputs.length,1,'one direct path without artificial echoes');
        calls.push({at,index,active:frames/20+at-ac.currentTime,level:outputs[0].outputs[0].gain});
      }}};
    for(const k of 'gain frequency detune Q playbackRate threshold knee ratio attack release delayTime'.split(' '))
      n[k]={setValueAtTime:noop,setTargetAtTime(v){this.target=v},cancelScheduledValues:noop,
        linearRampToValueAtTime:noop,exponentialRampToValueAtTime:noop};
    return n;
  }
  const w={location:{search},RainInstruments:{order:noop},
    document:{hidden:false,addEventListener(k,f){if(k==='visibilitychange')visibility=f}},
    setInterval(f){tick=f;return 1},clearInterval(){tick=null},
    AudioContext:class{constructor(){
      ac=this;this.state='running';this.currentTime=0;this.sampleRate=8000;
      this.createBuffer=(_,len)=>({getChannelData:()=>new Float32Array(len)});
      this.decodeAudioData=(bytes,done)=>{if(bytes.byteLength<200000)done(voice)};
      for(const k of ['Gain','DynamicsCompressor','BiquadFilter','BufferSource','Delay','Oscillator'])
        this['create'+k]=node;
    }}};
  for(const f of install)f(w);
  const a=w.Sound;
  a.setMix('effects',0);a.setMix('rain',0);a.start();
  function scene(i,mode='play'){index=i;a.setScene(points[i],mode)}
  function run(seconds,value=1,combat=false,active=true){
    for(let j=0;j<seconds*20;j++){
      if(active)frames++;
      ac.currentTime+=.05;
      a.landmark(index,typeof value==='function'?value(j):value,.05);
      if(combat&&j%20===0)a.play('hit');
      tick?.();
    }
  }
  return {a,calls,scene,run,hidden(v){w.document.hidden=v;visibility()},
    suspend(v){ac.state=v?'suspended':'running'},
    reopen(){ac.state='closed';a.start()},started:()=>!!ac};
}

const g=game(),{a,scene,run,calls}=g;
assert.ok(a.score);
for(const i of points.keys())if(i!==1&&i!==9){scene(i);run(35)}
assert.equal(calls.length,0,'all other streets stay quiet');
scene(1);run(30,j=>j%14<12?1:0);run(12,1,true);
assert.equal(calls.length,0,'fleeting views and combat');
a.pause(true);run(15);a.pause(false);
a.mute(true);run(15);a.mute(false);
g.hidden(true);run(15);g.hidden(false);
a.setMix('music',0);run(15);a.setMix('music',.25);
a.setVolume(0);run(15);a.setVolume(.5);
assert.equal(calls.length,0,'silent controls');
run(7);assert.equal(calls.length,1);
a.pause(true);assert.equal(calls[0].level.target,0,'fade on pause');
run(600);a.pause(false);run(20);
a.play('die');scene(1);run(26);
scene(9);run(85);scene(9,'boss');run(25);scene(9);run(30);
assert.equal(calls.length,1,'pause and quick crossings do not bypass the gap');
scene(1);run(180);
assert.equal(calls.length,1,'returning to market after cooldown');
scene(9);run(35);
assert.deepEqual(calls.map(c=>c.index),[1,9]);
g.reopen();run(330);scene(1);run(35);scene(9);run(35);
assert.equal(calls.length,2,'device reopen and revisits');

const h=game();
h.scene(9);h.run(20);
assert.equal(h.calls.length,1,'chapter two can be entered directly');
h.a.play('die');assert.equal(h.calls[0].level.target,0,'fade on death');
h.scene(9);h.run(25);h.scene(1);h.run(260);
assert.equal(h.calls.length,1,'under five minutes of live play');
h.run(20);assert.equal(h.calls.length,2,'five minutes elapsed');
assert.equal(game('?sessiz').started(),false,'silent capture');

// World time keeps moving in this fake device. Only the explicitly
// active frames count, including play on the seven final streets.
for(const [first,second] of [[1,9],[9,1]]){
  const q=game();
  const wait=()=>q.run(310,1,false,false);
  q.scene(first);q.run(25);
  assert.equal(q.calls.length,1,'first clear view');
  q.scene(second);
  q.a.pause(true);wait();q.a.pause(false);
  q.a.mute(true);wait();q.a.mute(false);
  q.hidden(true);wait();q.hidden(false);
  q.a.setMix('music',0);wait();q.a.setMix('music',1);
  q.a.setVolume(0);wait();q.a.setVolume(1);
  q.suspend(true);wait();q.suspend(false);
  q.scene(second,'home');wait();
  q.scene(second,'boss');wait();
  for(let i=14;i<21;i++){q.scene(i);q.run(34)}
  q.scene(second);q.run(30);
  assert.equal(q.calls.length,1,'inactive time advanced the cooldown');
  q.run(35);
  assert.deepEqual(q.calls.map(o=>o.index),[first,second]);
  const gap=q.calls[1].active-q.calls[0].active;
  assert(gap>=300,'only '+gap+' seconds of active music');
  console.log(first+' to '+second+' after '+gap.toFixed(2)+' active seconds');
  for(const i of [first,second]){q.scene(i);q.run(320)}
  assert.equal(q.calls.length,2,'more than one visit to a skyline');
}
// The score queues its sources ahead of the current frame by up to 200ms.
// Measure actual start times, including a crossing at the very edge.
{
  const q=game();q.scene(1);q.run(25);q.scene(16);q.run(40.75);q.scene(9);q.run(270);
  assert.equal(q.calls.length,2);
  assert(q.calls[1].at-q.calls[0].at>=300,'scheduled calls less than five minutes apart');
}
console.log('PASS: 21 streets, two sites, 300s active cooldown, silence, death, pause, combat, transitions, device reopen.');

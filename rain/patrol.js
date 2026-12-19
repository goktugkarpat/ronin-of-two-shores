/* Short patrol stops sit on the guard's own deck. No backtracking across
   gaps, no re-spawn or extra enemies. These watchmen also yield to an
   arrow, a plunging strike or a falling crate before the runner arrives. */
(() => {
 'use strict';
 const posts=[
  [5657,8478,18636],[805,7403,12246],[3598,7906,10451,19717],
  [665,2691,9362],[5003,8874,12004,19064],[1606,7336,10430,16574,19288],
  [1724],[845,7588,12647,16098,22440],[5716,8460,12328],
  [1190,5418,8718,10556,13338],[844,5337,8580,15017],
  [818,9593,12057,17060,23572],[875,2190,8923,13393,17547],
  [2346,4051,6110,9129]
 ];
 function setup(s){
    if(s.index===12&&s.gate?.target?.originX===4611){
      s.gate.target.shallowExit=true;
      RainSim.updateLocks(s);
    }
    for(const e of s.enemies)if(!e.boss&&posts[s.index].includes(e.originX)){
      e.watch=true;e.patrol=true;
    }
 }
 function light(c,s,cam,t){
    const gate=s.gate;
    if(!gate||gate.x<cam-100||gate.x>cam+1480)return;
    const {x,y,target:e}=gate;
    if(!e)return;
    const gold='#ffc35c',white='#fff5cb',black='#15132c';
    const X=e.x,Y=e.y-e.stats.height-31-(e.elite?25:e.kind==='ronin'?10:0);
    c.save();c.lineJoin=c.lineCap='round';
    // Pair the gold marker with the actual gate, including the air lane.
    const top=y-236;
    const g=c.createLinearGradient(x,top,x,top-463);
    g.addColorStop(0,'#ffed9adc');g.addColorStop(.28,'#f8ad476c');g.addColorStop(1,'#eeac4c00');
    c.fillStyle=g;c.fillRect(x-2,top-463,4,475);
    for(let i=0;i<3;i++){
       const k=(t*.63+i/3)%1,q=top-k*370;
       c.globalAlpha=(1-k)*.82;
       c.strokeStyle=gold;c.lineWidth=2;c.beginPath();
       c.moveTo(x+6,q-8);c.lineTo(x-4,q);c.lineTo(x+6,q+8);c.stroke()
    }
    c.globalAlpha=.88;
    const high=Math.min(Y-55,top-34);
    c.beginPath();c.moveTo(X,Y);c.quadraticCurveTo((X+x)*.5,high,x,top);
    c.strokeStyle=black;c.lineWidth=3;c.stroke();
    c.strokeStyle=gold;c.lineWidth=1.65;c.setLineDash([6,5]);c.lineDashOffset=-t*27;c.stroke();c.setLineDash([]);
    c.translate(x,top);c.beginPath();c.moveTo(-12,0);c.lineTo(0,-13);c.lineTo(12,0);c.lineTo(0,13);c.closePath();
    c.fillStyle=black;c.fill();c.strokeStyle=gold;c.lineWidth=2;c.stroke();
    c.beginPath();c.arc(0,-2,3.5,Math.PI,2*Math.PI);c.strokeStyle=white;c.stroke();
    c.fillStyle=gold;c.fillRect(-5,-2,10,7);
    c.restore()
 }

 window.RainPatrol={setup,posts,light}
})();

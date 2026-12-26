/* Stage adapter for the ink plates. Local +x points towards the trailing
   foot. A step is measured in stage pixels, never in render frames. */
(()=>{
  'use strict';
  const {sin,cos,PI,min,max,abs}=Math,TAU=PI*2;
  const height={1:194,2:195,3:194,4:191,5:180,6:192,7:188,'7bare':174,
    '1a':104,'1b':93,'2a':96,'2b':99,'3a':96,'3b':95,'4a':101,'4b':97,'5a':101,'5b':100,'6a':91,'6b':98,'7a':101,'7b':102};
  const clamp=v=>min(1,max(0,v||0));
  const empty={options:{},walk:0,turn:0,tilt:0,weight:0,lift:0,stride:0,travel:0};
  const rig={...empty};
  let active=null;
  function motion(c){return active===c?rig:empty}
  // Linear stance, then a smooth heel lift and toe roll. Coordinates are
  // relative to the hip, so the foot moves backwards while supporting weight.
  function foot(c,side,length=1,phase=0){
    const m=motion(c);
    if(!m.walk)return planted;
    const u=m.stride+phase+(side<0?.5:0),f=u-Math.floor(u);
    const rise=max(0,(f-.52)/.48),bend=sin(rise*PI),air=bend*bend;
    const d=rise?1-2*rise*rise*(3-2*rise):2*f/.52-1;
    const swing=length*m.walk;
    return {x:d*swing,y:-.77*air*swing,knee:swing*(.46*d-.59*bend),up:swing*(.5*air+.1*bend),
      roll:(.43-.79*rise)*bend*m.walk};
  }
  const planted={x:0,y:0,knee:0,up:0,roll:0};
  function draw(c,id,t,pose=0,lag=pose,opts={}){
    const paint=window.RainMortalPoses[id];
    if(!paint)return;
    const h=height[id],scale=opts.height>0?opts.height/h:1;
    const m=rig;
    m.options=opts;m.walk=clamp(opts.walk);m.turn=clamp(opts.turn);
    m.travel=(opts.travel||0)/scale;
    m.stride=m.travel/(h*(id==='6a'?.85:id==='6'?.79:id==='1a'?.57:.64));
    m.weight=sin(TAU*m.stride)*m.walk;
    m.lift=.5*(1-cos(TAU*2*m.stride))*m.walk;
    m.tilt=(.013*m.weight+.022*m.walk)*(1-clamp(pose));
    active=c;
    c.save();
    try{
      // Pivot through the shoulders, retain the width of both feet at
      // the turn. Hair, steel and cloth still use their own lagged poses.
      const dir=opts.face>0?-1:1;
      c.scale(scale*dir,scale);
      if(m.turn>.001)c.transform(1-.14*m.turn,0,-.047*m.turn,1,0,0);
      if(id==='1b')c.translate(0,(-2.4*sin(6*t)-3.3*m.walk)*(opts.fall?.dim??1));
      if(m.tilt&&id!=='1'&&id!=='3')c.transform(1,0,m.tilt,1,0,0);
      if(window.RainMortalBeasts?.draw(c,id,t,pose,lag,opts))return;
      if(window.RainMortalSkins?.draw(c,id,t,pose,lag,opts))return;
      paint(c,t,pose,lag);
    }finally{c.restore();active=null;m.options=empty.options}
  }
  window.RainMortalArt={draw,motion,foot};
})();

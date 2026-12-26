/* Rain District. Coordinates are measured from the left, at the walking surface.
   A street has a continuous lower route and handmade upper detours. */
(() => {
  'use strict';
  const levels = [];
  // Traversal kit. Every coordinate is a world position; surfaces come back
  // ready for perch, place or ribbon. Behaviour and drawing: parkour.js, rigging.js.
  function kit(level) {
    level.park=[];level.pits=[];
    const still=(x,y,w,kind,o)=>{
      const b={x,y,w,h:840-y,kind,thin:false,...o};level.platforms.push(b);return b;
    };
    const deck=(x,y,w,kind,o)=>{
      const b={x,y,w,h:34,kind,thin:true,travel:0,rise:0,...o};level.crossings.push(b);return b;
    };
    const prop=(type,o)=>{const q={type,...o};level.park.push(q);return q};
    const kitlist={
      block:(x,y,w,h,kind='rampart')=>still(x,y,w,kind,{h,solid:h,block:true}),
      shaft(x,yTop,yBottom,gap,{wall=56,kind='tower'}={}){
        const h=yBottom-yTop;
        return {left:kitlist.block(x-wall,yTop,wall,h,kind),right:kitlist.block(x+gap,yTop,wall,h,kind)};
      },
      slope:(x,y,w,dy,kind='tiles',o)=>still(x,y,w,kind,{slope:dy,h:840-Math.min(y,y+dy),...o}),
      dome:(x,y,w,rise,kind='dome',o)=>still(x,y,w,kind,{dome:rise,...o}),
      steps:(x,y,n,w,dy,kind='ledge')=>Array.from({length:n},(_,i)=>still(x+i*w,y+i*dy,w,kind,{step:true})),
      belt(b,speed){b.belt=speed;return b},
      crumble:(x,y,w,kind='plank',{hold=.6,back=3,bounce=0}={})=>
        deck(x,y,w,kind,{move:{type:'crumble',hold,back,bounce},unsafe:true}),
      stall:(x,y,w,{open=1.7,shut=1.2,phase=0,kind='eave'}={})=>
        deck(x,y,w,kind,{move:{type:'stall',open,shut,phase},unsafe:true}),
      semazen:(x,y,{w=210,beat=2.4,phase=0}={})=>
        deck(x-w/2,y,w,'semazen',{move:{type:'semazen',cx:x,span:w,beat,phase},unsafe:true}),
      sink:(x,y,w,{depth=120,kind='skiff'}={})=>
        deck(x,y,w,kind,{move:{type:'sink',depth},phase:(x*.013)%6,unsafe:true}),
      press:(x,w,yTop,yBottom,{h=70,period=3.2,phase=0,kind='press'}={})=>
        deck(x,yTop,w,kind,{h,solid:h,thin:false,press:{top:yTop,bottom:yBottom,h},move:{type:'press',top:yTop,bottom:yBottom,period,phase},unsafe:true}),
      skylight:(x,y,w,kind='glass')=>deck(x,y,w,'skylight',{skin:kind,brittle:true,move:{type:'still'},unsafe:true}),
      swing:(x,y,len,{kind='lantern',amp=.5,phase=0}={})=>prop('swing',{x,y,len,kind,amp,phase}),
      bar:(x,y)=>prop('swing',{x,y,len:158,kind:'bar',amp:0,phase:0}),
      climb:(x,yTop,yBottom,{kind='ladder',folded=false,auto}={})=>
        prop('climb',{x,yTop,yBottom,kind,folded,auto:auto??(kind==='chain'||kind==='mast'||kind==='rope')}),
      wallrun:(x,y,w,h,kind='tiles')=>prop('wallrun',{x,y,w,h,kind}),
      // A light-tether anchor: always part of the street (sign arm, lamp, crane, drone).
      anchor:(x,y,{skin='neon'}={})=>{const h={x,y,skin,anchor:true};level.hooks.push(h);return h},
      // Cut it in midair: the leap and the dash come back. lantern | drone | kite
      paper:(x,y,{kind='lantern',back=1.8}={})=>prop('paper',{x,y,kind,back}),
      balloon:(x,y,{power=1000,r=30,back=2.2,kind='water'}={})=>prop('balloon',{x,y,power,r,back,kind}),
      vent:(x,w,yTop,yBottom,{on=0,off=0,phase=0,kind='steam'}={})=>prop('vent',{x,w,yTop,yBottom,on,off,phase,kind}),
      wind:(x,y,w,h,{vx=0,vy=0,on=0,off=0,phase=0}={})=>prop('wind',{x,y,w,h,vx,vy,on,off,phase}),
      wall:(x,y,w,h,{kind='brick'}={})=>prop('wall',{x,y,w,h,kind}),
      shutter:(x,yTop,yBottom,{open=1.8,shut=1.4,phase=0,w=34}={})=>prop('shutter',{x,yTop,yBottom,w,open,shut,phase}),
      beam:(x0,x1,y,{speed=-620,every=2.6,phase=0,kind='bridge'}={})=>prop('beam',{x0,x1,y,speed,every,phase,kind}),
      door:(x1,y1,x2,y2,{kind='han'}={})=>prop('door',{x1,y1,x2,y2,kind}),
      cover:(x,y,w,h,kind='tiles')=>prop('cover',{x,y,w,h,kind}),
      pit(x1,x2,y){const q={x1,x2,y};level.pits.push(q);return q}
    };
    return kitlist;
  }
  function street(name, subtitle, material, layout) {
    const index = levels.length;
    const level = {
      id: 'rain-' + index, name, subtitle, platforms: [], hooks: [], encounters: [],
      streetLamps: [], crossings: [], pickups: [], hints: [], approaches: [], rails: [], cargo: [], arenas: [], bossKind: null
    };
    let edge = 0;
    let last;
    let legacyPickCount=0;
    function platform(x, y, w, kind, thin) {
      const surface = { x, y, w, h: thin ? 34 : 840 - y, kind, thin };
      level.platforms.push(surface);
      return surface;
    }
    function floor(gap, w, y, kind = material) {
      const surface = platform(edge + gap, y, w, kind, false);
      edge = surface.x + surface.w;
      last = surface;
      return surface;
    }
    function perch(base, offset, w, y, kind='sign', coins=0, coinLift=52) {
      const panel={x:base.x+offset,y,w,travel:0,kind,thin:true,rise:0};
      level.crossings.push(panel);
      // Credit these separately from the original street's tokens and memories.
      if(coins){
        const j=Math.floor(coins/2);
        const x=panel.x+w/2+49*(j-(coins-1)/2);
        level.pickups.push({x,y:y-coinLift-12*Math.sin((j+.5)*Math.PI/coins),kind:'coin',
          id:level.id+'-line-'+level.crossings.length+'-'+j,taken:false,
          ...(kind==='sling'?{carrier:level.crossings.length-1,dx:x-panel.x,dy:-55-12*Math.sin((j+.5)*Math.PI/coins)}:{})});
      }
      return panel;
    }
    function niche(base,offset,w,y,kind,id){
      // The old transit authority left a single token above the street.
      perch(base,offset,w,y,kind,1);
      level.niche=level.crossings.length-1;
      const token=level.pickups[level.pickups.length-1];
      token.niche=true;
      if(id)token.id=level.id+'-'+id;
    }
    function manifest(base,offset,y) {
      level.manifest={x:base.x+offset,y,id:level.id+'-manifest'};
    }
    function span(gap, w, y, kind = material) {
      const start = last;
      const end = floor(gap, w, y, kind);
      level.hooks.push({
        x: end.x - gap / 2, y: Math.min(start.y,y) - 218,
        left: start, right: end
      });
      return end;
    }
    function shelf(base, offset, w, y, kind = 'steel') {
      return platform(base.x + offset, y, w, kind, true);
    }
    function place(base, offset, kind, lift = 0) {
      const encounter = {
        x: base.x + offset, y: base.y - lift, kind, surface: base,
        id: level.id + '-enemy-' + level.encounters.length
      };
      level.encounters.push(encounter);
      return encounter;
    }
    // A token at an exact spot, under the id an existing save already knows.
    function token(x,y,id,kind='coin'){
      level.pickups.push({x,y,kind,id:level.id+'-'+id,taken:false});
    }
    function streetLamp(base, offset = 116) {
      level.streetLamps.push({x:base.x+offset,y:base.y});
    }
    function pickup(base, offset, kind = 'coin', lift = 49) {
      const suffix = kind === 'relic' ? 'relic' : 'pick-' + legacyPickCount;
      legacyPickCount++;
      // Retired street hearts leave a hole in the old save's ID sequence.
      // Nothing picked up on a previous run can be credited again.
      if(kind==='retired')return;
      level.pickups.push({ x: base.x + offset, y: base.y - lift, kind, id: level.id + '-' + suffix, taken: false });
    }
    function ribbon(base, offset, count = 3) {
      // One token at the crest. Preserve the original ID for existing saves.
      const middle=Math.floor(count/2);
      legacyPickCount+=middle;
      pickup(base,offset+middle*55,'coin',base.thin?78:54);
      legacyPickCount+=count-middle-1;
    }
    function hint(base, offset, action, text, length=0, boardFirst=false) {
      const x=base.x+offset,y=base.y;
      // A split route needs a head start. Keep its cue through the apex
      // of a jump, but never carry it down to the street underneath.
      if(length)level.approaches.push({x,y,until:x+length,action,text,boardFirst});
      else level.hints.push({x,y,action,text});
    }
    // arena('collector',y)               the captain's floor at the end of a street
    // arena(x0,x1,{waves:[[..],[..]],kind,y})  a street fight, see encounters.js
    function arena(kind, y, plan) {
      if(typeof kind!=='string'){
        if(typeof kind==='object'){plan=y;y=kind.x+kind.w-36;kind=kind.x+36}
        const fight={kind:null,early:0,...plan,x0:kind,x1:y,waves:(plan?.waves||[[]]).map(w=>w.slice())};
        level.arenas.push(fight);return fight;
      }
      const base = floor(80,1280,y);
      level.bossKind = kind;
      level.arenaX = base.x;
      place(base,945,kind);
      return base;
    }
    // Positions of the shared street machinery, kept next to the layout:
    // {machine:{x,end,start,dock},stage,stretches,chimes,wire,finale:{x,y}}.
    // Anything left out falls back to the tables beside each machine.
    function works(o){level.works={...level.works,...o}}
    // Late additions have independent IDs so existing saves cannot pay twice.
    const guests=[];
    function visitor(base,offset,kind,lift=0){
      guests.push({x:base.x+offset,y:base.y-lift,kind,surface:base,
        id:level.id+'-enemy-guest-'+guests.length});
      return guests[guests.length-1];
    }
    function watch(base,offset,kind){
      const guard=visitor(base,offset,kind);
      guard.elite=true;
    }
    layout({park:kit(level),level,works,token,watch,niche,floor,perch,manifest,span,shelf,place,visitor,streetLamp,pickup,ribbon,hint,arena});
    level.encounters.push(...guests);
    // A placed foe named in a wave waits for its call instead of the street.
    const called=new Set(level.arenas.flatMap(a=>a.waves.flat()));
    level.encounters=level.encounters.filter(e=>!called.has(e));
    level.width = edge;
    level.spawn = {x:index===0 ? 355 : 160,y:level.platforms[0].y};
    level.exit = {x:edge-95,y:last.y};
    level.platforms.sort((a,b)=>a.x-b.x);
    level.pickups.sort((a,b)=>a.x-b.x);
    level.nicheToken=level.pickups.findIndex(p=>p.niche);
    levels.push(level);
  }

  // The Sunken Empire. Each section is one continuous space, with a low
  // combat path and optional runs across the rigging, eaves and galleries.
  function empire(name, subtitle, material, build) {
    street(name, subtitle, material, tools => {
      const {floor,span,place,perch,pickup,streetLamp} = tools;
      function path(gap,w,y,kind,patrol=[]){
        const deck = (gap>=400 ? span : floor)(gap,w,y,kind);
        for(const [id,dx] of patrol){
          place(deck,dx,id,id==='leech'||id==='peacock'?145:0);
        }
        return deck;
      }
      function high(base,...panels) {
        for(const [x,y,w,kind,coin=0,dy=0] of panels){
          const surface=perch(base,x,w,y,kind,coin);
          if(kind==='sling')surface.phase=(x*.017+y*.009)%(Math.PI*2);
          if(dy)surface.lift={span:dy,tempo:1.63+x%13*.03};
        }
      }
      function haven(base,dx=132) {
        streetLamp(base,dx);
        pickup(base,dx+130,'heart');
      }
      build({...tools,path,high,haven});
    });
  }

  window.RainStreets = {street,empire,levels};
  window.RainLevels = levels;
})();
if(typeof module!=='undefined'&&module.exports)for(const part of ['a','b','c','d','e'])require('./levels-'+part+'.js');

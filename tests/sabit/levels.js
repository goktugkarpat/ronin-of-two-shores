/* Rain District. Coordinates are measured from the left, at the walking surface.
   A street has a continuous lower route and handmade upper detours. */
(() => {
  'use strict';
  const levels = [];
  function street(name, subtitle, material, layout) {
    const index = levels.length;
    const level = {
      id: 'rain-' + index, name, subtitle, platforms: [], hooks: [], encounters: [],
      streetLamps: [], crossings: [], pickups: [], hints: [], approaches: [], rails: [], cargo: [], bossKind: null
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
    function ride(gap, w, y, travel, kind, rise=0) {
      const card={x:edge+gap,w,y,travel,kind,rise,thin:true};
      level.crossings.push(card);edge=card.x+w+travel;
      return card;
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
    function niche(base,offset,w,y,kind){
      // The old transit authority left a single token above the street.
      perch(base,offset,w,y,kind,1);
      level.niche=level.crossings.length-1;
      level.pickups[level.pickups.length-1].niche=true;
    }
    function harbor(east=false){
      // The waterline and the suspended pallets are two continuous routes.
      const west={x:edge},boats=[];
      const slips=east
        ? [[133,484,505,1.7],[765,833,525,4.5],[1733,545,510,.4]]
        : [[132,632,532,0],[927,567,526,2.1],[1655,623,519,4.2]];
      for(const [x,w,y,phase] of slips){
        const deck=perch(west,x,w,y,'skiff');
        deck.phase=phase;boats.push(deck);
      }
      const pallets=east
        ? [[154,442,191,4.87],[840,355,196,2.71],[1370,302,298,1.14],[1814,425,230,3.6]]
        : [[210,373,221,.6],[759,460,190,3.8],[1441,349,245,2.35],[1942,366,209,5.72]];
      for(const [x,w,y,phase] of pallets){
        const crane=perch(west,x,w,y,'sling',3);
        crane.phase=phase;
      }
      edge=west.x+2278;
      return boats;
    }
    function manifest(base,offset,y) {
      level.manifest={x:base.x+offset,y,id:level.id+'-manifest'};
    }
    function span(gap, w, y, kind = material) {
      const start = last;
      const end = floor(gap, w, y, kind);
      level.hooks.push({
        x: end.x - gap / 2, y: Math.max(112, Math.min(start.y,y) - 218),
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
    function arena(kind, y) {
      const base = floor(80,1280,y);
      level.bossKind = kind;
      level.arenaX = base.x;
      place(base,945,kind);
      return base;
    }
    // Late additions have independent IDs so existing saves cannot pay twice.
    const guests=[];
    function visitor(base,offset,kind,lift=0){
      guests.push({x:base.x+offset,y:base.y-lift,kind,surface:base,
        id:level.id+'-enemy-guest-'+guests.length});
      return guests[guests.length-1];
    }
    function watch(base,offset,kind){
      const guard=visitor(base,offset,kind);
      guard.marked=true;
      guard.elite=true;
    }
    function cargo(floor,dx,y,variant){
      level.cargo.push({x:floor.x+dx,y,baseY:floor.y,variant});
    }
    function rail(left,right){
      // Retain the ordinary hook traversal as a safety net for airborne
      // players who fall short of a moving handle.
      const hook=level.hooks.find(h=>h.left===left&&h.right===right);
      hook.track=level.rails.length;
      level.rails.push({x:left.x+left.w-85,y:176,x2:right.x+222,y2:209,left,right});
    }
    layout({watch,niche,floor,ride,perch,harbor,manifest,span,shelf,place,visitor,streetLamp,pickup,ribbon,hint,arena,rail,cargo});
    level.encounters.push(...guests);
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
      const {floor,span,place,perch,pickup,rail,streetLamp} = tools;
      function path(gap,w,y,kind,patrol=[]){
        const deck = (gap>=400 ? span : floor)(gap,w,y,kind);
        for(const [id,dx,marked] of patrol){
          const unit=place(deck,dx,id,id==='leech'||id==='peacock'?145:0);
          if(marked)unit.marked=true;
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
      function railTo(left,...args){
        const right=path(...args);
        rail(left,right);
        return right;
      }
      build({...tools,path,high,haven,railTo});
    });
  }

  window.RainStreets = {street,empire,levels};
  window.RainLevels = levels;
})();
if(typeof module!=='undefined'&&module.exports)for(const part of ['a','b','c','d'])require('./levels-'+part+'.js');

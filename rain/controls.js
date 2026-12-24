/* Unified input; edge-triggered commands survive until a simulation step consumes them. */
(() => {
  'use strict';
  const defaults={left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',
    attack:'KeyO',parry:'KeyP',bow:'KeyI',jump:'Space',dash:'ShiftLeft',
    grapple:'KeyE',controls:'KeyC',mute:'KeyM',fps:'Period',atlas:'Tab'};
  const names={Tab:'Tab',Space:'Space',ShiftLeft:'L Shift',ShiftRight:'R Shift',ArrowLeft:'←',ArrowRight:'→',
    ArrowUp:'↑',ArrowDown:'↓',Minus:'-',Equal:'=',Period:'.',Comma:',',Slash:'/',Backslash:'\\',
    Quote:"'",Semicolon:';',BracketLeft:'[',BracketRight:']',Backquote:'Grave',CapsLock:'Caps',Backspace:'Backspace'};
  const padLabels={knot:'↑ + RT',left:'←',right:'→',jump:'A',dash:'B',grapple:'RB',attack:'X',bow:'RT',parry:'LB',down:'↓ + A'};
  const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
  const fmt=code=>names[code]||code.replace(/^(Key|Digit)/,'');
  const valid=code=>typeof code==='string'&&(/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code)||Object.hasOwn(names,code));
  let bindings={...defaults},keys={},listen=null;
  function configure(saved){
    const next={...defaults};
    for(const action of Object.keys(defaults))if(valid(saved?.[action]))next[action]=saved[action];
    bindings=new Set(Object.values(next)).size===Object.keys(next).length?next:{...defaults};
    keys={...arrows,Escape:'pause',Enter:'accept'};
    for(const [action,code] of Object.entries(bindings))keys[code]=action;
    if(bindings.dash==='ShiftLeft'&&!keys.ShiftRight)keys.ShiftRight='dash';
    return {...bindings};
  }
  configure();
  function bind(action,code){
    const next={...bindings};
    const other=Object.keys(next).find(k=>next[k]===code);
    if(other)next[other]=next[action];
    next[action]=code;
    return configure(next);
  }
  const keyName=action=>fmt(bindings[action]);
  const mouseActions={0:'attack',2:'parry',3:'bow'};
  const mouseLabels={attack:'LMB',parry:'RMB',bow:'Mouse 4',knot:'Mouse 4'};
  function label(action){
    if(action==='dive')return (using==='pad'?'↓':keyName('down'))+' + '+label('attack');
    if(using==='pad')return padLabels[action];
    if(using==='mouse'&&mouseLabels[action])return mouseLabels[action];
    if(action==='knot')return keyName('up')+' + '+keyName('bow');
    if(action==='down')return keyName('down')+' + '+keyName('jump');
    return keyName(action);
  }
  const buttons=['jump','dash','attack','grapple','parry','grapple',null,'bow', 'controls','pause',null,null,'up','down','left','right'];
  const held=new Map(), pressed=new Set(), padWas=new Set();
  let mouseX=0,mouseY=0,stick=0,stickAim=NaN,using='keyboard',menuHeld='',nextMenuAt=0;
  let gamepad=null, blocked=false, focused=true, resync=false, neutralMenu=false, bowSource='';
  let onCommand=()=>{},inPlay=()=>false;
  function setDevice(kind){
    if(using===kind)return;
    using=kind;
    onCommand('device');
  }
  function down(source,action){
    if(!action||held.has(source))return;
    held.set(source,action);
    if(!inPlay()||['pause','mute','controls','fps','atlas'].includes(action)){
      onCommand(action);
    }else {
      if(action==='bow')bowSource=source;
      pressed.add(action);
    }
  }
  const isHeld=key=>{
    for(const action of held.values())if(action===key)return true;
    return false;
  };
  function clear(){
    held.clear();pressed.clear();stick=0;stickAim=NaN;menuHeld='';bowSource='';
  }
  function disconnected(){
    const pause=using==='pad';
    gamepad=null;stick=0;stickAim=NaN;padWas.clear();menuHeld='';
    held.delete('padDown');held.delete('padUp');
    for(let i=0;i<buttons.length;i++)held.delete('pad'+i);
    if(pause){
      clear();setDevice('keyboard');
      if(inPlay())onCommand('pause');
    }
  }
  function blur(){
    focused=false;resync=true;clear();
    if(inPlay())onCommand('pause');
  }
  function init(stage,active,command){
    inPlay=active;onCommand=command;
    window.addEventListener('keydown',event=>{
      if(listen){
        if(event.ctrlKey||event.altKey||event.metaKey)return;
        event.preventDefault();
        if(event.repeat)return;
        const cb=listen;listen=null;
        cb(event.code==='Escape'?null:valid(event.code)?event.code:false);
        return;
      }
      const key=(!inPlay()&&event.code==='Home'?'locate':null)||(!inPlay()&&arrows[event.code])||keys[event.code];
      if(!key||event.metaKey||event.altKey||event.ctrlKey)return;
      event.preventDefault();
      if(event.repeat){
        // A held arrow keeps walking through a menu, never through the game.
        if(!inPlay()&&['up','down','left','right'].includes(key))onCommand(key);
        return;
      }
      if(using==='pad'||key==='attack'||key==='bow')setDevice('keyboard');
      down(event.code,key);
    });
    window.addEventListener('keyup',e=>held.delete(e.code));
    function point(e){
      const r=stage.getBoundingClientRect();
      mouseX=(e.clientX-r.left)*1280/r.width;
      mouseY=(e.clientY-r.top)*720/r.height;
    }
    stage.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'){
        // The release can occur over browser chrome or a different window.
        if(!(e.buttons&1))held.delete('mouse0');
        if(!(e.buttons&2))held.delete('mouse2');
        if(!(e.buttons&8))held.delete('mouse3');
      }
      point(e);
      if((e.movementX||e.movementY)&&inPlay())setDevice('mouse');
    });
    function mouseDown(e){
      if(!inPlay())return;
      e.preventDefault();setDevice('mouse');point(e);
      down('mouse'+e.button,mouseActions[e.button]);
    }
    // Mouse events report every button transition. Pointer events alone only
    // report the first button down and the last one up during a chord.
    stage.addEventListener('mousedown',mouseDown);
    window.addEventListener('mouseup',e=>{
      // Mouse 4 also requests browser Back on release.
      if(e.button===3&&(held.has('mouse3')||inPlay()))e.preventDefault();
      held.delete('mouse'+e.button);
    });
    stage.addEventListener('auxclick',e=>{
      if(e.button===3&&inPlay())e.preventDefault();
    });
    stage.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')mouseDown(e)});
    window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')held.delete('mouse'+e.button)});
    window.addEventListener('pointercancel',()=>{
      held.delete('mouse0');held.delete('mouse2');held.delete('mouse3');
    });
    // The right button steps back out of any page.
    stage.addEventListener('contextmenu',e=>{e.preventDefault();if(!inPlay()&&e.button===2&&!listen)onCommand('dash')});
    window.addEventListener('blur',blur);
    window.addEventListener('focus',()=>{focused=true});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)blur();
      else focused=document.hasFocus();
    });
    window.addEventListener('gamepaddisconnected',event=>{
      if(gamepad&&(!event.gamepad||event.gamepad.index===gamepad.index))disconnected();
    });
  }
  function rumble(strength,duration){
    if(using!=='pad')return;
    try{
      gamepad?.vibrationActuator?.playEffect?.('dual-rumble',{
        duration,strongMagnitude:strength,weakMagnitude:Math.min(1,strength+.16)
      })?.catch?.(()=>{});
    }catch(_){ /* Optional haptics can be unavailable on an otherwise usable pad. */ }
  }
  function poll(){
    if(!focused||document.hidden||blocked)return;
    let pads;
    try {
      pads=navigator.getGamepads?.();
    } catch(error) {
      // Embedded browsers can block the API through their permissions policy.
      // This must not prevent the next frame from being scheduled.
      blocked=error?.name==='SecurityError';
    }
    let pad=gamepad&&pads?.[gamepad.index];
    if(!pad?.connected){
      if(gamepad)disconnected();
      pad=null;
      if(pads)for(const device of pads)if(device?.connected){pad=device;break;}
    }
    gamepad=pad;
    if(!pad){resync=false;return}
    const [x=0,y=0,rx=0,ry=0]=pad.axes;
    if(resync){
      // A button held while another window had focus cannot accept Resume.
      resync=false;padWas.clear();neutralMenu=Math.abs(y)>.55;
      for(let i=0;i<buttons.length;i++){
        const b=pad.buttons[i];
        if(b&&(b.pressed||b.value>.4))padWas.add(i);
      }
      return;
    }
    const analog=Math.abs(x)>.2||Math.abs(y)>.45||Math.hypot(rx,ry)>.28;
    if(analog)setDevice('pad');
    stick=Math.abs(x)>.2?Math.sign(x)*(Math.abs(x)-.2)/.8:0;
    stickAim=Math.hypot(rx,ry)>.28?Math.atan2(ry,rx):NaN;
    const wasPlaying=inPlay();
    for(let i=0;i<buttons.length;i++){
      const b=pad.buttons[i],active=b&&(b.pressed||b.value>.4),id='pad'+i;
      if(active&&!padWas.has(i)){
        padWas.add(i);setDevice('pad');down(id,buttons[i]);
      }else if(!active){padWas.delete(i);held.delete(id);}
    }
    if(wasPlaying!==inPlay())neutralMenu=Math.abs(y)>.55;
    if(inPlay()){
      if(y>.56)held.set('padDown','down');else held.delete('padDown');
      if(y<-.61)held.set('padUp','up');else held.delete('padUp');
      menuHeld='';
    }else{
      // Stick and D-pad share one repeat clock; the wider lean wins.
      const lean=Math.abs(y)>.55||Math.abs(x)>.6?(Math.abs(y)>=Math.abs(x)?(y>0?'down':'up'):x>0?'right':'left'):'';
      const cross=[12,13,14,15].find(i=>pad.buttons[i]?.pressed);
      const dir=lean||(cross?buttons[cross]:'');
      if(!dir)neutralMenu=false;
      if(neutralMenu)return;
      const now=performance.now();
      if(dir&&dir!==menuHeld){if(lean)onCommand(dir);nextMenuAt=now+380}
      else if(dir&&now>nextMenuAt){onCommand(dir);nextMenuAt=now+120}
      menuHeld=dir;
    }
  }
  function read(p,cam){
    // Pick aim from the action source so that a stray mouse movement doesn't
    // change keyboard auto-aim. Preserve the aim of a buffered bow tap until
    // the current attack finishes, even if the button was released earlier.
    const bow=pressed.has('bow')||p.inputBow>0 ? bowSource :
      held.has('mouse3') ? 'mouse3' : held.has(bindings.bow) ? bindings.bow : '';
    const zoom=p.frameScale||1;
    const aimX=(mouseX-640)/zoom+640+cam,aimY=mouseY/zoom-(p.frameLift||0);
    const aim=bow==='mouse3'?Math.atan2(aimY-p.y+114,aimX-p.x):bow===bindings.bow?NaN:stickAim;
    const input={move:(Number(isHeld('right'))-Number(isHeld('left')))||stick,aim,
      up:isHeld('up')||pressed.has('up'),down:isHeld('down')||pressed.has('down'),attack:isHeld('attack')||pressed.has('attack'),bow:isHeld('bow')||pressed.has('bow'),
      jump:pressed.has('jump'),jumpHeld:isHeld('jump'),parry:pressed.has('parry'),dash:pressed.has('dash'),grapple:pressed.has('grapple')};
    if(bow==='mouse3'){input.aimX=aimX;input.aimY=aimY}
    pressed.clear();
    return input;
  }
  // Pressed but not yet read: lets main.js replay a press made during a hit pause.
  window.RainInput={init,poll,read,clear,tapped:key=>pressed.has(key),rumble,get device(){return using},label,mouseLabels,configure,keyName,bind,listen:cb=>{clear();listen=cb}};
})();

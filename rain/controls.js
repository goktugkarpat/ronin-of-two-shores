/* Unified input; edge-triggered commands survive until a simulation step consumes them. */
(() => {
  'use strict';
  const defaults={left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',
    attack:'KeyO',parry:'KeyP',bow:'KeyI',jump:'Space',dash:'ShiftLeft',
    grapple:'KeyE',controls:'KeyC',mute:'KeyM',fps:'Period',atlas:'Tab'};
  const names={Tab:'Tab',Space:'Space',ShiftLeft:'L Shift',ShiftRight:'R Shift',ArrowLeft:'←',ArrowRight:'→',
    ArrowUp:'↑',ArrowDown:'↓',Minus:'-',Equal:'=',Period:'.',Comma:',',Slash:'/',Backslash:'\\',
    Quote:"'",Semicolon:';',BracketLeft:'[',BracketRight:']',Backquote:'Grave',CapsLock:'Caps',Backspace:'Backspace'};
  // Physical indices follow the browser's standard Xbox layout. The Guide
  // button belongs to the system; menu navigation always uses A, B and D-pad.
  const padLabels=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→'];
  const padDefaults={jump:0,dash:1,attack:2,atlas:3,parry:4,grapple:5,bow:7,controls:8,
    pause:9,mute:11,up:12,down:13,left:14,right:15,fps:null};
  const menuButtons={0:'jump',1:'dash',8:'controls',9:'pause',12:'up',13:'down',14:'left',15:'right'};
  const validPad=i=>Number.isInteger(i)&&i>=0&&i<padLabels.length;
  const padButtonName=i=>validPad(i)?padLabels[i]:'—';
  const padBindings=()=>({...padMap});
  const padName=action=>padButtonName(padMap[action]);
  let padMap,buttons,padListen=null,padWas=0,padTouched=0;
  function configurePad(saved){
    const next={...padDefaults};
    for(const action of Object.keys(next)){
      if(saved&&Object.hasOwn(saved,action)&&validPad(saved[action]))next[action]=saved[action];
    }
    const assigned=Object.values(next).filter(validPad);
    padMap=new Set(assigned).size===assigned.length?next:{...padDefaults};
    buttons=Array(padLabels.length).fill(null);
    for(const [action,index] of Object.entries(padMap))if(validPad(index))buttons[index]=action;
    clear();
    return padBindings();
  }
  function bindPad(action,index){
    if(!Object.hasOwn(padDefaults,action)||(!validPad(index)&&!(action==='fps'&&index===null)))return padBindings();
    const next=padBindings(),other=buttons[index];
    // The optional counter starts unbound. If assigned to an occupied
    // button, give the displaced action a free button so even Pause survives.
    if(other)next[other]=next[action]??buttons.indexOf(null);
    next[action]=index;
    return configurePad(next);
  }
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
  // Menus reserve their own navigation. Preserve a custom shortcut only
  // where it actually dispatches the same command as in play.
  function mapShortcut(){
    if(using==='pad')return menuButtons[padMap.atlas]?'':padName('atlas');
    return arrows[bindings.atlas]?'':keyName('atlas');
  }
  const mouseActions={0:'attack',2:'parry',3:'bow'};
  const mouseLabels={attack:'LMB',parry:'RMB',bow:'Mouse 4',knot:'Mouse 4'};
  function label(action){
    if(action==='dive')return (using==='pad'?padName('down'):keyName('down'))+' + '+label('attack');
    if(using==='pad'){
      if(action==='knot')return padName('up')+' + '+padName('bow');
      if(action==='down')return padName('down')+' + '+padName('jump');
      return padName(action);
    }
    if(using==='mouse'&&mouseLabels[action])return mouseLabels[action];
    if(action==='knot')return keyName('up')+' + '+keyName('bow');
    if(action==='down')return keyName('down')+' + '+keyName('jump');
    return keyName(action);
  }
  const held=new Map(), pressed=new Set();
  let mouseX=0,mouseY=0,stick=0,stickAim=NaN,using='keyboard',menuHeld='',nextMenuAt=0;
  let gamepad=null, blocked=false, focused=true, resync=false, neutralMenu=false, bowSource='';
  let padLayout=null,resetCount=0,waitStick=false,reconnect=false;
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
    resetCount++;
    held.clear();pressed.clear();stick=0;stickAim=NaN;menuHeld='';bowSource='';
  }
  function listenPad(cb){
    clear();
    if(padListen||cb)neutralMenu=true;
    if(cb){
      listen=null;
      // Some browsers return a new snapshot on every getGamepads call.
      // Include a trigger already in travel between the two display frames.
      const snapshot=connectedPads();
      const pad=gamepad?snapshot?.[gamepad.index]||gamepad:firstPad(snapshot);
      const current=pad?sampleButtons(pad,padLayout||layout(pad)).touched:0;
      const axes=pad?.axes,config=pad&&(padLayout||layout(pad));
      const centered=!pad||Math.hypot(axis(axes,config.rx),axis(axes,config.ry))<.32;
      padListen={cb,ignore:padWas|padTouched|current,centered};
    }else padListen=null;
  }
  function finishPad(value){
    if(!padListen)return;
    const {cb}=padListen;
    listenPad(null);
    cb(value);
  }
  function disconnected(){
    // Device labels follow the last input, which can be a key tapped
    // while the player is still steering or drawing a bow with the pad.
    const pause=using==='pad'||stick!==0||Number.isFinite(stickAim)||
      [...held.keys()].some(id=>id.startsWith('pad'));
    gamepad=padLayout=null;stick=0;stickAim=NaN;padWas=padTouched=0;menuHeld='';reconnect=true;
    finishPad(null);
    if(pause)clear();
    if(using==='pad')setDevice('keyboard');else onCommand('device');
    if(pause&&inPlay())onCommand('pause');
  }
  function blur(){
    focused=false;resync=true;clear();finishPad(null);
    if(inPlay())onCommand('pause');
  }
  function init(stage,active,command){
    inPlay=active;onCommand=command;
    window.addEventListener('keydown',event=>{
      if(padListen){
        if(event.ctrlKey||event.altKey||event.metaKey)return;
        event.preventDefault();
        if(event.code==='Escape'&&!event.repeat)finishPad(null);
        return;
      }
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
    stage.addEventListener('contextmenu',e=>{
      e.preventDefault();
      if(padListen)finishPad(null);
      else if(!inPlay()&&e.button===2&&!listen)onCommand('dash');
    });
    window.addEventListener('blur',blur);
    window.addEventListener('focus',()=>{focused=true});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)blur();
      else focused=document.hasFocus();
    });
    window.addEventListener('gamepadconnected',()=>{blocked=false});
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
  const axis=(axes,i)=>Number.isFinite(axes?.[i])?Math.max(-1,Math.min(1,axes[i])):0;
  const firstButton=bits=>31-Math.clz32(bits&-bits);
  // Some unlabelled Xbox drivers expose triggers on axes rather than
  // buttons. Recognise both the LT/RX/RY/RT and RX/RY/LT/RT layouts.
  function layout(pad){
    const a=pad.axes,b=pad.buttons;
    const raw=pad.mapping!=='standard'&&a?.length>=6;
    const split=raw&&axis(a,2)<-.8&&axis(a,4)>-.8;
    const extra=a?.length>=6&&/xbox|xinput|045e/i.test(pad.id||'');
    const triggers=raw||extra?[split?2:4,5]:null;
    const signed=triggers?.some(i=>axis(a,i)<-.7);
    // The compact raw layout omits the two trigger buttons. Some drivers
    // include Guide between Menu and the stick clicks, others omit it.
    const compact=raw&&b?.length<16,guide=compact&&b.length===15;
    const physical=padLabels.map((_,i)=>!compact||i<6?i:i<8?-1:i-2+(i>=10&&guide?1:0));
    return {rx:split?3:2,ry:split?4:3,triggers,signed,physical};
  }
  function sampleButtons(pad,map){
    let active=0,touched=0;
    for(let i=0;i<padLabels.length;i++){
      const bit=1<<i,b=pad.buttons?.[map.physical[i]];
      let value=typeof b==='number'?b:b?.value||0;
      if(map.triggers&&(i===6||i===7)){
        const trigger=axis(pad.axes,map.triggers[i-6]);
        value=Math.max(value,map.signed?(trigger+1)/2:trigger);
      }
      // Small hysteresis keeps the analog triggers from repeatedly firing
      // while held at their threshold. A half pull cannot arm capture.
      const threshold=(padWas&bit) ? .25 : .4;
      if(b?.pressed||value>threshold)active|=bit;
      if(b?.pressed||value>.18)touched|=bit;
    }
    return {active,touched};
  }
  function connectedPads(){
    if(blocked)return;
    try {
      return navigator.getGamepads?.();
    } catch(error) {
      // Embedded browsers can block the API through their permissions policy.
      // This must not prevent the next frame from being scheduled.
      blocked=error?.name==='SecurityError';
    }
  }
  function firstPad(pads){
    let pad=null;
    if(pads)for(const candidate of pads)if(candidate?.connected){
      if(/xbox|xinput|045e/i.test(candidate.id||''))return candidate;
      if(!pad||pad.mapping!=='standard'&&candidate.mapping==='standard')pad=candidate;
    }
    return pad;
  }
  function poll(){
    if(!focused||document.hidden||blocked)return;
    const pads=connectedPads();
    let pad=gamepad&&pads?.[gamepad.index];
    if(gamepad&&(!pad?.connected||pad.id!==gamepad.id)){
      disconnected();pad=null;
    }
    if(!pad)pad=firstPad(pads);
    if(!pad)return;
    const fresh=!gamepad;
    gamepad=pad;
    if(fresh)padLayout=layout(pad);
    const x=axis(pad.axes,0),y=axis(pad.axes,1);
    const rx=axis(pad.axes,padLayout.rx),ry=axis(pad.axes,padLayout.ry);
    const {active,touched}=sampleButtons(pad,padLayout),edges=active&~padWas;
    padWas=active;padTouched=touched;
    const lean=Math.abs(y)>.55||Math.abs(x)>.6?(Math.abs(y)>=Math.abs(x)?(y>0?'down':'up'):x>0?'right':'left'):'';
    const cross=active&0xf000;
    if(fresh)onCommand('device');
    if(resync||reconnect){
      // A held button cannot accept Resume on focus or reconnection.
      resync=reconnect=false;neutralMenu=!!(lean||cross);
      waitStick=Math.abs(x)>.2||Math.abs(y)>.45;
      if(padListen)padListen.ignore|=touched;
      return;
    }
    if(padListen){
      // If the controller appeared mid-capture, require any already
      // squeezed triggers to return to rest before they can be chosen.
      if(fresh)padListen.ignore|=touched&((1<<6)|(1<<7));
      padListen.ignore&=touched;
      const choice=edges&~padListen.ignore;
      // B is assignable. A deliberate right-stick tilt lets a controller-only
      // player back out, even if all the ordinary buttons are in use.
      const tilt=Math.hypot(rx,ry);
      if(tilt<.32)padListen.centered=true;
      if(!choice&&padListen.centered&&tilt>.87){
        setDevice('pad');finishPad(null);return;
      }
      if(choice){
        const button=firstButton(choice);
        setDevice('pad');
        finishPad(button);
      }
      return;
    }
    if(listen){
      // A gamepad-only visitor to Key bindings must be able to go back.
      if(edges&((1<<1)|(1<<9))){
        const cb=listen;listen=null;clear();setDevice('pad');cb(null);
      }
      return;
    }
    if(waitStick&&Math.abs(x)<=.2&&Math.abs(y)<=.45)waitStick=false;
    const aiming=Math.hypot(rx,ry)>.28;
    if(edges||aiming||(!waitStick&&(Math.abs(x)>.2||Math.abs(y)>.45)))setDevice('pad');
    stick=!waitStick&&Math.abs(x)>.2?Math.sign(x)*(Math.abs(x)-.2)/.8:0;
    stickAim=aiming?Math.atan2(ry,rx):NaN;
    const playing=inPlay(),generation=resetCount;
    for(let i=0;i<padLabels.length;i++){
      const bit=1<<i;
      if(!(active&bit))held.delete('pad'+i);
      else if((edges&bit)&&(playing||i<12)){
        // The map key can also close the map, unless A/B/Menu already
        // convey that intent. D-pad directions are reserved while in menus.
        const action=playing?buttons[i]:menuButtons[i]||(buttons[i]==='atlas'?'atlas':null);
        down('pad'+i,action);
        if(generation!==resetCount||playing!==inPlay()){
          neutralMenu=!!(lean||cross);
          waitStick=!!lean;
          return;
        }
      }
    }
    if(playing){
      if(!waitStick&&y>.56)held.set('padDown','down');else held.delete('padDown');
      if(!waitStick&&y<-.61)held.set('padUp','up');else held.delete('padUp');
      menuHeld='';
    }else{
      // Stick and D-pad share one repeat clock. A direction used for
      // rebinding cannot move the menu until the user releases it.
      const dir=lean||(cross?menuButtons[firstButton(cross)]:'');
      if(!dir)neutralMenu=false;
      if(neutralMenu)return;
      const now=performance.now();
      if(dir&&dir!==menuHeld){onCommand(dir);nextMenuAt=now+380}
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
  configurePad();
  window.RainInput={init,poll,read,clear,tapped:key=>pressed.has(key),rumble,get device(){return using},
    label,mouseLabels,configure,keyName,mapShortcut,bind,listen:cb=>{clear();if(cb)padListen=null;listen=cb},
    configurePad,padBindings,bindPad,padName,padButtonName,listenPad,
    get padConnected(){return !!gamepad},get padId(){return gamepad?.id||''}};
})();

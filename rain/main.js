/* Ronin of Two Shores — Rain District. The simulation emits events; this file owns UI, music and persistence. */
(() => {
  'use strict';
  const stage=document.querySelector('#stage'),ui=document.querySelector('#ui');
  const {max,min,round,ceil,abs}=Math;
  const secret='ronin-of-two-shores/rain/v1';
  const silent=new URLSearchParams(location.search).has('sessiz');
  const stories=[
    ['One last crossing','At 2:17 the lights go out across New Bosphorus. A hundred people wait for the last ferry. Under your door lies a brass ticket you issued thirty years ago, with three words scratched into it. “Open the gate.”'],
    ['The night shift','The market is shuttered, but its canopies are still up. Beneath them, conductors are tearing names out of a ledger. You know the blue stamp on their coats. It comes from your old dispatch office.'],
    ['A stolen current','The power never failed. Every light on the hill now feeds one private train. From the control tower you can read its destination through the rain. Tollhouse.'],
    ['The price of passage','The front door is only for those who pay. Go in by the roof. At the bottom of the house, the Collector has kept your old stool. “You signed the order,” he says. You did. You thought the gate would keep people safe.'],
    ['Under glass','In his ledger is a child’s drawing of a tulip. She drew it while she waited for a crossing you denied her. You have worn that flower ever since. Turn the mirrors. Someone at the top of the glass is signalling back.'],
    ['The names we carry','Mina is waiting in the last boat behind the breakwater. She sees the embroidery first. “You kept my tulip.” She wrote the message on the ticket. Light the lamp for her, and the boats can move again.'],
    ['The last watch','05:47. The last ferry is casting off, and you are on the wrong side of the customs hall. Run. The Ferryman waits on the quay. You taught him his first move. Behind the iron mask, your apprentice still keeps the promise you made him swear. Never open this gate.'],
    ['A light below','Halfway across, a golden eye opens under the ferry. Steel claws take Mina overboard. You follow the bubbles into a harbour of dead ships. Three flashes through the fog. Her signal.'],
    ['The ivory guard','Mina has left her brass stylus in the bark of a plane tree. Carved beneath it is the crest of a dead empire. In the palace beyond, the guards are still asleep on their feet. Tread lightly.'],
    ['A thread of red','A crimson silk line runs from the palace wall across the domes. At its far end, high on a minaret, an assassin holds the key to the cistern. She cuts the line. Run.'],
    ['The drowned cathedral','Below the city, a bronze serpent winds between the columns, and the water is rising. A voice breaks through its cracked speaker. “I am on the last train. Follow the blue lights.” Mina is alive.'],
    ['The forgotten line','A station no map remembers has switched on its lights. The westbound train is loading hollow suits, each waiting for a passenger’s name. Mina has jammed the signals. You have one chance to catch up.'],
    ['An army of echoes','The foundry is casting soldiers from the ferry register. Mina is inside the relay, holding back her own name. Break it before the Emperor can borrow her voice and command every ship on the strait.'],
    ['The last body','Seven towers. One signal. Mina is holding the channel open from inside the throne. Break the machine, then watch the blade. The Emperor has kept one body for himself.'],
    ['The watermark','Mina holds the ledger to the dawn. Behind every name is a second line, the body allowed to use it. Six seals are still warm. At the walls, the guns turn to face the city.'],
    ['A delivery in Balat','Mina finds your death recorded three times. Three dates, one delivery address. Under a balcony in Balat, a woman is hemming a red cloak exactly like yours.'],
    ['The ship that counts','The tailor turns your cloak inside out. A dozen numbers have been unpicked. Across the Horn, a captain with a voice like a ship’s horn asks Mina how much you weigh.'],
    ['Seventeen seats','At the moment you shut the gate, the ferry had room for seventeen more. In the last tram on İstiklal, a hundred screens are about to play the order in your voice.'],
    ['Four seconds','Mina finds a cut in the tape. You ordered the gate shut. Then you called them back. Someone bought the last four seconds. He is waiting in Levent, wearing your face.'],
    ['One more life','You signed for one more life to take back the order. Someone scratched out the word “one”. In the forest beyond the last train, a blind stag listens for your steps.'],
    ['A paper ticket','An old sword lies in the roots. Two words on the blade. “Mina lived.” One of you broke the order. Beyond the rocks the last light is still counting passengers.']
  ];
  const district=i=>i>=14?'The Last Mortal':i>=7?'The Sunken Empire':'Rain District';
  const section=i=>Math.floor((i||0)/7)*7;
  const around=(first,d=1)=>(first+21+d*7)%21;
  const faces=['I','II','III'];
  const number=i=>'0'+(i%7+1);
  const memories=[
    'A paper boat, folded from a cancelled ticket.',
    'A market token, still warm from a stranger’s palm.',
    'A conductor’s whistle. You remember the tune.',
    'Two names inked beside the closing order. One is yours.',
    'The pattern Mina drew for your coat.',
    'A photograph of the shore before the wall.',null,
    'A station clock stopped at dawn.','A leaf pierced by the brass stylus.',
    'A red silk knot tied in haste.','A scale from the bronze serpent.',
    'A blue lamp from the last train.','A face cast in unfinished gold.',null,
    'Three death certificates bearing your name.',
    'A paper tulip with the serial number unpicked.',
    'A logbook with seventeen empty berths.',
    'Four seconds of tape. “Bring them back.”',
    'A carbon copy. “One more life” is still legible.',
    'A rusty blade engraved with two words. “Mina lived.”',
    'A ticket for the morning ferry. The destination is blank.'
  ];
  // The stored skill keys and wallet remain compatible with earlier saves.
  const arts=[
    ['heart','Mended silk',[23,52],'Maximum hearts',r=>5+r,'One more heart per rank. It starts full.',
      'M16 27 Q1 16 4 9 Q8 2 16 9 Q24 2 28 9 Q31 16 16 27Z M7 16H12L15 12L17 20L20 16H25'],
    ['power','Folded steel',[34,76],'Three-cut combo damage',r=>['2 / 2 / 3','2 / 2 / 4','2 / 3 / 4'][r],'Rank I sharpens the third cut. Rank II sharpens the second as well.',
      'M10 20L26 4L24 11L13 23 M7 17L16 26 M4 28L10 22 M7 26L5 24 M15 8L10 13 M22 16L17 21'],
    ['focus','Still water',[26,58],'Maximum energy',r=>100+10*r,'Ten more energy, and it returns faster. An arrow costs 21, a heavy one 30.',
      'M5 26Q24 29 27 6L5 26L4 22M27 6L22 5 M5 5L24 24M18 24H24V18 M5 9L9 5'],
    ['riposte','Red answer',[20,43],'Counter damage bonus',r=>'+'+r*2,'Strike right after a parry. The answering cut bites deeper.',
      'M4 15Q5 5 16 5Q27 5 28 16Q28 26 17 28 M4 9V16L11 15 M20 11L12 19H21L15 25'],
    ['flow','Undertow',[15,45],'Energy per parry',r=>28+10*r,'Every blow you turn aside gives energy back. A last-moment parry gives 14 more.',
      'M3 18Q7 17 13 10Q20 1 27 11Q21 8 18 15Q16 21 28 18 M4 22Q10 18 16 22Q22 26 28 22 M9 26L13 26'],
    ['wind','Second wind',[32],'Midair dashes',r=>1+r,'Dash a second time before you land.',
      'M3 8H20Q28 8 25 4Q23 2 21 5 M5 14H25Q32 14 28 19Q25 21 23 18 M8 20H15Q22 20 18 26Q15 29 13 25']
  ];
  function emblem(path){
    return '<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>';
  }
  const tokenMark=emblem('M16 2A14 14 0 1 1 15.99 2Z M8 10L13 13L16 7L19 13L24 10Q23 20 16 20Q9 20 8 10Z M16 20V24 M10 24Q13 22 16 24T22 24');
  const emptyRun=()=>({index:0,ids:[],falls:0,time:0,kills:0,parries:0});
  const emptySkills=()=>Object.fromEntries(arts.map(([key])=>[key,0]));
  const freshProgress=()=>({cash:0,skills:emptySkills(),run:null,clears:0,album:[],book:[]});
  const profile={...freshProgress(),muted:false,music:100};
  let storage=true;
  try{
    const old=JSON.parse(localStorage.getItem(secret));
    if(old&&old.skills&&Number.isInteger(old.cash)&&(!old.run||(RainLevels[old.run.index]&&Array.isArray(old.run.ids)))){
      Object.assign(profile,old);
    }
  }catch(_){storage=false}
  for(const [key,,costs] of arts)profile.skills[key]=max(0,min(costs.length,profile.skills[key]|0));
  if(![0,25,50,75,100].includes(profile.music))profile.music=100;
  // Old saves retain the street and earned rewards, never the lantern position.
  if(profile.run)delete profile.run.checkpoint;
  function copyProgress({cash,skills,run,clears,album,book}){
    return {cash,skills:{...skills},run:run?{...run,ids:[...run.ids]}:null,clears,album:[...album],book:[...book]};
  }
  if(!Array.isArray(profile.book))profile.book=[];
  if(!Array.isArray(profile.album))profile.album=[];
  if(profile.run){
    for(let i=section(profile.run.index);i<profile.run.index;i++){
      const ids=profile.run.ids;
      RainBook.collect({book:profile.book,run:{ids,index:i}})
    }
  }
  let streetStart=copyProgress(profile);
  if(![1,1.15,1.3].includes(profile.textSize))profile.textSize=1;
  profile.assist=min(2,max(0,profile.assist|0));
  function applyPreferences(){
    stage.style.setProperty('--type',profile.textSize);
    if(window.RainFeel)RainFeel.noStop=!!profile.noStop;
    dirty=true;
  }
  function persist(preferencesOnly=false){
    if(bench?.hold||(rehearsal&&!preferencesOnly))return;
    try{
      // A player can set up the pad in practice. Keep the actual journey
      // and its receipts untouched, even when another tab has moved ahead.
      let snapshot;
      if(rehearsal){
        snapshot=JSON.parse(localStorage.getItem(secret))||freshProgress();
        for(const key of ['assist','hints','textSize','redFlash','steady','noStop','enemiesFirst','muted',
          'music','noRumble','simpleLight','bindings','padBindings']){
          if(Object.hasOwn(profile,key))snapshot[key]=profile[key];
        }
      }else snapshot={...profile,...streetStart};
      localStorage.setItem(secret,JSON.stringify(snapshot));storage=true;
    }catch(_){storage=false}
  }
  function saveProgress(){
    streetStart=copyProgress(profile);
    persist();
  }
  // Commit the wallet and its receipts together, never the player's position,
  // seal state, incomplete route discoveries or current attempt's kill count.
  function bankRewards(id){
    streetStart.cash=profile.cash;
    streetStart.skills={...profile.skills};
    if(id){
      streetStart.run.ids.push(id);
      streetStart.album=[...profile.album];
    }
    persist();
  }
  let state,mode='boot',cam=0,selection=0,menu=[],back,focusItem,renderMenu;
  let canvasSize=[1280,720],elapsed=0,prev=0,count=0,rate=0,fps=0,stats=false,resolution=1,dirty=true;
  const scene=RainScene,sim=RainSim,input=RainInput;
  input.configure(profile.bindings);
  input.configurePad?.(profile.padBindings);
  RainHud.bind(profile,()=>persist());
  const zones=[0,6,1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20];
  const dark=document.querySelector('#fade');
  const crossing=document.createElement('aside');
  crossing.className='crossing';crossing.hidden=true;
  stage.insertBefore(crossing,ui);
  // The panel keeps its live, responsive text. Bake both horizontal
  // gradients as strips so the first story doesn't compile new GPU fills.
  function storyStrip(colors){
    const strip=document.createElement('canvas');
    strip.width=1280;strip.height=1;strip.setAttribute('aria-hidden','true');
    const brush=strip.getContext('2d',window.RainPaintOptions);
    const ramp=brush.createLinearGradient(0,0,strip.width,0);
    for(const [x,c] of colors)ramp.addColorStop(x,c);
    brush.fillStyle=ramp;brush.fillRect(0,0,strip.width,1);
    return strip;
  }
  const wash=storyStrip([[0,'#03091400'],[.09,'#030914ec'],[.5,'#071426f2'],[.91,'#030914ec'],[1,'#03091400']]);
  const rule=storyStrip([[0,'#ffcc8500'],[.5,'#ffcc85'],[1,'#ffcc8500']]);
  rule.className='rule';
  function inPassage(){
    return state.cleared && state.level.link && state.p.x>=state.level.link.start;
  }
  function storyIndex(){return inPassage()?state.index+1:state.index}
  function updateCrossing(){
    const visible=!!inPassage();
    if(state.index>=14&&state.level.link&&state.cleared&&!state.preparedNext){
      state.preparedNext=true;
      RainMortalCity.prime(state.index+1);
    }
    if(visible && crossing.dataset.street!==String(state.index+1)){
      const i=state.index+1,[title,copy]=stories[i];
      crossing.dataset.street=String(i);
      crossing.innerHTML='<b>'+number(i)+'　·　'+RainLevels[i].name+'</b><strong>'+title+'</strong>'+copy;
      crossing.prepend(wash,rule);
    }
    if(crossing.hidden===visible)crossing.hidden=!visible;
  }
  function readStory(i){
    const [name,copy]=stories[i];
    const choices=[];
    if(i<storyIndex())choices.push(['Next street',()=>readStory(i+1)]);
    if(i%7>0)choices.push(['Previous street',()=>readStory(i-1)]);
    choices.push(['Back',pause]);
    panel('storyLog',heading(number(i)+' / '+RainLevels[i].name,name)+'<p>'+copy+'</p>',choices,pause,'reading');
  }
  function resize(){
    const r=stage.getBoundingClientRect();
    // Keep the last usable buffers while a tab or window has no layout.
    if(r.width<2||r.height<2)return;
    resolution=min(window.devicePixelRatio||1,2560/r.width);
    canvasSize=[max(1,round(r.width*resolution)),max(1,round(r.height*resolution))];scene.size(...canvasSize);
    dirty=true;
  }
  function choose(i,sound=true){
    if(!menu.length)return;
    const last=selection;
    selection=(i+menu.length)%menu.length;
    for(const [j,b] of [...ui.querySelectorAll('button')].entries()){
      b.classList.toggle('current',j===selection);
      b.tabIndex=j===selection?0:-1;
    }
    if(sound&&last!==selection)Sound.play('select');
    focusItem?.(selection);
    if(sound)foot();
  }
  // Move by where the entries stand on the page, whatever their layout.
  function steer(dir){
    const keys=[...ui.querySelectorAll('nav button')],from=keys[selection]?.getBoundingClientRect();
    if(!from)return;
    const flat=dir==='left'||dir==='right',way=dir==='left'||dir==='up'?-1:1;
    if(flat&&menu[selection]?.[3])return menu[selection][3](way);
    let best=-1,least=Infinity,far=-1,most=-Infinity;
    keys.forEach((key,i)=>{
      if(i===selection)return;
      const r=key.getBoundingClientRect();
      const x=(r.left+r.right-from.left-from.right)/2,y=(r.top+r.bottom-from.top-from.bottom)/2;
      const ahead=(flat?x:y)*way,aside=abs(flat?y:Math.max(0,r.left-from.right,from.left-r.right));
      if(ahead>3&&(!flat||aside<r.height*.6)&&ahead+aside*2<least){least=ahead+aside*2;best=i}
      if(ahead<-3&&!flat&&-ahead-aside*2>most){most=-ahead-aside*2;far=i}
    });
    if(best<0&&!flat)best=far;
    if(best>=0)choose(best);
    else if(flat)ui.querySelector('.flip')?.turn?.(way);
  }
  function foot(){
    const el=ui.querySelector('.footer');
    if(!el)return;
    const pad=input.device==='pad',turns=!!ui.querySelector('.flip')||!!menu[selection]?.[3];
    el.innerHTML='<span><b class="kbd">'+(pad?'D-PAD':'↑ ↓')+'</b> Navigate</span>'+(turns?'<span><b class="kbd">'+(pad?'◀ ▶':'← →')+'</b> '+(ui.querySelector('.flip')?'Chapter':'Change')+'</span>':'')+
      '<span><b class="kbd">'+(pad?'A':'Enter')+'</b> Select</span>'+
      (back?'<span class="leave"><b class="kbd">'+(pad?'B':'Esc')+'</b> Back</span>':'')+
      (storage?'':'<span>Session only · storage unavailable</span>');
    const leave=el.querySelector('.leave');if(leave)leave.onclick=()=>back?.();
  }
  const left={};
  function panel(id,html,items,prevPage=null,css='',selected=0,inspect=null){
    input.listen(null);input.listenPad?.(null);
    crossing.hidden=true;
    stage.classList.toggle("epilogue",id==="win");
    stage.classList.toggle("dawn",id==="win"&&state?.index===13);
    if(mode==='moves'&&id!=='moves'){RainMoves.close();if(!state)stage.className='title'}
    // Changing a value redraws the page in place, without its entrance.
    if(mode===id)css+=' still';
    // Coming back to a front page lands on the entry that led away from it.
    if(mode==='title'||mode==='pause'||mode==='controls')left[mode]=menu[selection]?.[0];
    if(!selected&&(id==='title'||id==='pause'||id==='controls')&&!['boot','play','win','lost','pause','atlas'].includes(mode))
      selected=max(0,items.findIndex(m=>m[0]===left[id]));
    mode=id;dirty=true;input.clear();menu=items;back=prevPage;focusItem=inspect;
    ui.innerHTML='<section class="screen '+css+'">'+html+'<nav></nav><div class="footer"></div></section>';
    const nav=ui.querySelector('nav');
    items.forEach(([label,action,price],i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=label;
      if(price){const value=document.createElement('span');value.className='price'+(items[i][3]?' dial':'');value.textContent=price;b.append(value)}
      b.addEventListener('pointermove',()=>{if(selection!==i&&!b.disabled)choose(i)});
      b.addEventListener('click',()=>{if(menu===items){choose(i,false);activate()}});
      b.style.setProperty('--i',i);nav.append(b);
    });
    choose(selected,false);foot();
  }
  function activate(){
    if(!menu.length)return;
    if(!silent)Sound.start();
    Sound.play('confirm');menu[selection][1]();
  }
  const heading=(line,title)=>'<div class="eyebrow">'+line+'</div><h2>'+title+'</h2>';
  let rehearsal=null;
  function empireStart(index=7,trial=false){
    if(trial)rehearsal=copyProgress(streetStart);
    profile.run={...emptyRun(),index};saveProgress();enter(true);
  }
  function flipper(first){
    const page=d=>faces[around(first,d)/7]+' · '+district(around(first,d));
    return '<div class="flip"><span>← '+page(-1)+'</span><span>'+page(1)+' →</span></div>';
  }
  function bindFlipper(turn){
    const link=ui.querySelector('.flip');
    link.turn=turn;
    link.onclick=e=>turn(e.target===link.firstElementChild?-1:1);
  }
  const skin=i=>i===14?' mortal':i?' empire':'';
  function empireMenu(startAt=7,at=0){
    // A direct visit is a rehearsal unless this chapter has been reached.
    const trial=!startAt||!!profile.run||!profile.clears||startAt===14&&!profile.book.includes('rain-13-crossed');
    const places=RainLevels.slice(startAt,startAt+7);
    const turn=dir=>empireMenu(around(startAt,dir),selection);
    const preview=slot=>{
      const i=startAt+slot, info=RainAtlas.info(i);
      RainCity.preload?.(i);
      const gallery=ui.querySelector('.print');
      if(!gallery)return;
      gallery.innerHTML='<div class="postcard"><img alt="" src="'+info.photo+'"><div class="stamp">0'+(slot+1)+'</div><div class="port">'+
        '<span>'+info.name.toLocaleUpperCase('tr-TR')+'</span><strong>'+stories[i][0]+'</strong></div></div>'+
        '<div class="slot"><b><small>Lost name</small>'+RainSignal.stages[i][2]+'</b><i><small>Trick</small>'+info.hint+'</i></div>';
      ui.querySelector('.modeNote').textContent=(trial||slot)?'Practice   /   Your campaign stays safe':'Continue   /   Keep your upgrades'
    };
    panel('chapter',heading('Chapter '+faces[startAt/7],district(startAt))+
      '<aside class="print"></aside><div class="modeNote"></div>'+
      flipper(startAt),
      places.map((l,i)=>[l.name,()=>empireStart(i+startAt,trial||i!==0),number(i)]),title,'reading routes'+skin(startAt),at,preview);
    bindFlipper(turn);
  }
  function title(){
    clearFerry();
    if(rehearsal){Object.assign(profile,rehearsal);streetStart=copyProgress(profile);rehearsal=null;}
    if(state)Object.assign(profile,copyProgress(streetStart));
    stage.className='title';state=null;
    RainCity.prime?.(profile.run?.index??0);
    Sound.setScene(0,'title');Sound.pause(false);
    const list=[];
    if(profile.run)list.push(['Continue',()=>enter(false),number(profile.run.index)]);
    list.push(['New game',start]);
    list.push(['Rain District',()=>empireMenu(0),'I'],['The Sunken Empire',()=>empireMenu(7),'II'],['The Last Mortal',()=>empireMenu(14),'III']);
    if(profile.run)list.push(['Night workshop',()=>workshop(title),walletLabel()]);
    if(profile.book.length)list.push(['Passenger book',()=>albumScreen(title,section(profile.run?.index))]);
    list.push(['Controls',()=>controls(title)],['Settings',()=>settings(title)]);
    panel('title','<h1 class="wordmark"><span>RONIN</span> <span>OF TWO SHORES</span></h1>',list,null,'front');
  }
  function start(){
    function launch(){
      Object.assign(profile,freshProgress(),{run:emptyRun()});
      saveProgress();enter(true);
    }
    if(!profile.run&&!profile.cash&&!profile.clears&&!profile.album.length&&!profile.book.length&&!Object.values(profile.skills).some(Boolean))return launch();
    panel('restart',heading('Rain District','Start over?')+'<p>All progress will be erased, including memories, map discoveries, upgrades, Ferry Tokens and completed crossings. Only settings and controls will remain.</p>',
      [['Cancel',title],['Start over',launch]],title);
  }
  function keyLayout(from,slot=0,tip='Pick an action, then press a key. A key in use trades places.'){
    const actions={attack:'Strike',parry:'Parry',bow:'Bow',jump:'Jump',dash:'Dash',grapple:'Light tether',
      left:'Move left',right:'Move right',up:'Aim up',down:'Aim down',controls:'Field guide',mute:'Mute',fps:'Frame counter',atlas:'District map'};
    const list=Object.keys(actions).map((action,i)=>[actions[action],()=>{
      ui.querySelector('p').textContent='Press a new key for '+actions[action]+'. Esc or Xbox B cancels.';
      ui.querySelectorAll('.price')[i].textContent='…';
      input.listen(code=>{
        if(code){profile.bindings=input.bind(action,code);persist(true)}
        keyLayout(from,i,code===false?'That key is reserved. Choose a letter, number, arrow, Shift or Space.':undefined);
      });
    },input.keyName(action)]);
    list.push(['Reset keys',()=>{profile.bindings=input.configure();persist(true);keyLayout(from,Object.keys(actions).length,'Default keys restored.')}],['Back',from]);
    panel('keys',heading('Keyboard  /  Esc to pause','Key bindings')+'<p>'+tip+'</p>',list,from,'binds',slot);
  }
  function controllerLayout(from,slot=0,notice=''){
    const map=input.padBindings(),showName=input.padName;
    const hints={
      attack:['Strike','Draw the katana. Tap again to chain attacks.'],
      parry:['Parry / reflect','Meet a blow just before it lands. Return a shot to its sender.'],
      bow:['Bow','Aim with the right stick. Hold to draw a heavy arrow.'],
      jump:['Jump','Tap again in the air. Hold down and jump to drop through.'],
      dash:['Dash','Slip through an incoming attack. Works in midair.'],
      grapple:['Light tether','Catch a hook or pull a light enemy towards you.'],
      atlas:['District map','Inspect the route, secrets and saved passengers.'],
      controls:['Field guide','See your controls and practice moves.'],
      mute:['Mute','Switch sound and music on or off.'],
      fps:['Frame counter','Show the live frame rate.'],
      pause:['Pause','Pause the game and open the menu.'],
      left:['Left','Move left.'],right:['Right','Move right.'],up:['Up','Aim up or choose a route.'],down:['Down','Aim down or choose a route.']
    };
    const actions=['attack','left','parry','right','bow','up','jump','down','dash','atlas','grapple','controls','pause','mute','fps'];
    let capture=-1;
    const options=actions.map((k,i)=>[hints[k][0],()=>{
      if(capture!==-1)return;
      capture=i;
      const box=ui.querySelector('.padbind'),note=box.querySelector('p');
      box.classList.add('waiting');
      // While polling for a physical button, accidental pointer motion
      // must not change the highlighted action or its diagram.
      for(const b of box.querySelectorAll('nav button'))b.disabled=true;
      box.querySelector('h3').textContent='Press a button';
      box.querySelectorAll('button .price')[i].textContent='…';
      note.textContent='Choose a new button for '+hints[k][0]+'.';
      box.querySelector('small').textContent='Tilt the right stick to cancel.';
      const cancel=()=>controllerLayout(from,i,'Assignment cancelled.');
      back=cancel;
      const footer=box.querySelector('.footer');
      footer.innerHTML='<span class="cancel"><b class="kbd">Esc</b> Cancel</span>';
      footer.querySelector('.cancel').onclick=cancel;
      input.listenPad(code=>{
        if(capture!==i||mode!=='padkeys')return;
        if(code==null)return cancel();
        if(code===false)return controllerLayout(from,i,'That button is reserved. Choose another one.');
        const other=actions.find(a=>a!==k&&map[a]===code);
        profile.padBindings=input.bindPad(k,code);persist(true);
        const summary=hints[k][0]+' · '+showName(k)+(other?'     /     '+hints[other][0]+' · '+showName(other):'');
        controllerLayout(from,i,summary);
      });
    },showName(k)]);
    options.push(['Reset buttons',()=>{
      profile.padBindings=input.configurePad();persist(true);
      controllerLayout(from,actions.length,'Default Xbox buttons restored.');
    }],['Back',from]);
    const preview=i=>{
      const box=ui.querySelector('.diagram'),k=actions[i],a=hints[k];
      for(const marker of box.querySelectorAll('[data-pad]')){
        marker.classList.toggle('lit',!!k&&Number(marker.dataset.pad)===map[k]);
      }
      box.querySelector('h3').textContent=options[i][0]+(k?'   /   '+showName(k):'');
      box.querySelector('p').textContent=i===slot&&notice?notice:
        a?a[1]+' Select to reassign. Used buttons swap places.':
        i===actions.length?'Restore Xbox buttons. Your keyboard layout stays as it is.':'Return to the previous screen.';
    };
    panel('padkeys',heading('Xbox controller  /  '+(input.padConnected?'Connected':'Press a button to connect'),'Button bindings')+
      '<section class="diagram">'+RainPadDiagram.pad()+'<h3></h3><p aria-live="polite"></p><small>Menus &nbsp; · &nbsp; A selects &nbsp; / &nbsp; B goes back</small></section>',
      options,from,'padbind',slot,preview);
  }
  // One key cap per press; a plus sign joins keys held together.
  function caps(combo){
    const pad=input.device==='pad',arrows={up:'↑',down:'↓',left:'←',right:'→'};
    return combo.split('+').map(part=>{
      const [action,more='']=part.split(' ');
      const name=pad&&arrows[action]&&input.padName(action)||(action==='down'||arrows[action]?input.keyName(action):null)||(input.keyName(action)==='undefined'?null:input.label(action));
      return '<span class="kbd cap">'+(name||part)+(more?' '+more:'')+'</span>';
    }).join('<i>+</i>');
  }
  function moveList(from,at=0){
    const list=RainMoves.list,show=i=>{
      const m=list[i],page=ui.querySelector('.move');
      if(!page)return;
      if(!m){page.innerHTML='';return}
      page.innerHTML='<h3>'+m.name+'</h3><div class="caps">'+m.keys.map(k=>k==='× 3'?'<b>Three different moves</b>':caps(k)).join('<u>›</u>')+'</div><p>'+m.text+'</p>';
      RainMoves.open(i);
    };
    panel('moves',heading('Field guide','Move list')+'<aside class="move" aria-live="polite"></aside>',
      [...list.map((m,i)=>[m.name,()=>RainMoves.open(i),m.empire?'II':'']),['Back',()=>controls(from)]],()=>controls(from),'moves',at,show);
    stage.className='';
    renderMenu=()=>moveList(from,selection);
  }
  function giftKeys(){
    const name=input.device==='pad'?input.padName:input.keyName;
    return name('up')+' or '+name('down')+' between streets';
  }
  function controls(from){
    const key=input.keyName,pad=input.device==='pad';
    const withMouse=action=>key(action)+' / '+input.mouseLabels[action];
    const rows=pad?
      [['Move','Stick / '+input.padName('left')+' '+input.padName('right')],['Strike',input.padName('attack')],['Jump',input.padName('jump')+' · again in the air'],
       ['Parry / reflect',input.padName('parry')],['Dash',input.padName('dash')],['Bow',input.padName('bow')+' · hold for a heavy arrow'],
       ['Light tether',input.padName('grapple')],['Aim bow','Right stick'],['Drop through',input.label('down')],['District map',input.padName('atlas')],
       ['Field guide',input.padName('controls')],['Pause',input.padName('pause')]]:
      [['Move',key('left')+' / '+key('right')],['Strike',withMouse('attack')],['Jump',key('jump')+' · again in the air'],['Parry / reflect',withMouse('parry')],['Dash',key('dash')],['Bow',withMouse('bow')+' · hold: heavy'],
       ['Light tether',key('grapple')],['Aim bow','Mouse / by itself'],['Drop through',key('down')+' + '+key('jump')],['District map',key('atlas')],['Mute',key('mute')],['Pause','Esc']];

    const table=list=>'<div class="keys">'+list.map(([a,b])=>'<div>'+a+'<span class="kbd">'+b+'</span></div>').join('')+'</div>';
    const tactics=()=>panel('tactics',heading('Field guide','Read the street')+
      table([['Gold ↓ over a foe','Falling edge'],['Gold ↑ over a foe','Strike in the air'],['Gold → over a foe','Dash, then strike'],['Marked ground','Get clear'],
        ['A light that brightens','In reach of the hook'],['Hook a light foe','He comes to you'],['Hook a heavy one','You go to him'],['Cut a drone in the air','Jump and dash return'],
        ['Red curtain','Falls with the last foe'],['Hanging lantern','Aim up and shoot'],['Gold / red / blue','Guard / birds / stun'],['Choose a gift',giftKeys()]]),[['Back',()=>controls(from)]],()=>controls(from),'guide');
    panel('controls',heading('Field guide',pad?'Xbox controller':'Keyboard & mouse')+table(rows),
      [['Move list',()=>moveList(from)],['Read the street',tactics],['Key bindings',()=>keyLayout(()=>controls(from))],['Xbox buttons',()=>controllerLayout(()=>controls(from))],['Back',from]],from,'guide');
    renderMenu=()=>controls(from);
  }
  function mute(){profile.muted=!profile.muted;Sound.mute(silent||profile.muted);persist(true)}
  const levels=[['Ronin','The intended fight.'],['Passenger','Two more hearts, and lost ones slowly mend.'],['Story','You cannot fall. For those here for the city.']];
  function settings(from,slot=0){
    const list=[],notes=[];
    // Enter steps forwards; left and right walk through the same values.
    const dial=(label,note,values,read,write,names)=>{
      const i=list.length;
      const turn=way=>{
        const at=max(0,values.indexOf(read()));
        write(values[(at+way+values.length)%values.length]);
        applyPreferences();persist(true);Sound.play('select');settings(from,i);
      };
      notes.push(note);list.push([label,()=>turn(1),names[max(0,values.indexOf(read()))],turn]);
    };
    const flag=(label,note,key,on='On',off='Off')=>dial(label,note,[false,true],()=>!!profile[key],v=>{profile[key]=v},[on,off]);
    dial('Difficulty',levels[profile.assist][1],[0,1,2],()=>profile.assist,v=>{profile.assist=v;aid(state)},levels.map(l=>l[0]));
    dial('Prompts','Quiet introduces routes, tethers and lanterns. Full keeps nearby moves visible.',['','always','off'],()=>profile.hints||'',v=>{profile.hints=v},['Quiet','Full','Never']);
    dial('Text size','Larger prompts, notices and menu text.',[1,1.15,1.3],()=>profile.textSize,v=>{profile.textSize=v},['Normal','Large','Largest']);
    dial('Red flash','The red rim of the picture when you are hurt.',['','soft','off'],()=>profile.redFlash||'',v=>{profile.redFlash=v},['Full','Soft','Off']);
    flag('Camera shake','A short push of the picture on the heaviest blows.','steady');
    flag('Hit pause','A blink of stillness when a heavy blow lands.','noStop');
    dial('Bow priority','What the bow seeks by itself. Hold Up to pick a lantern; the mouse aims freely.',[false,true],()=>!!profile.enemiesFirst,
      v=>{profile.enemiesFirst=v;if(state)state.enemiesFirst=v},['Lanterns','Enemies']);
    dial('Sound','All sound and music.',[false,true],()=>!!(profile.muted||silent),()=>mute(),['On','Off']);
    dial('Music','Music alone. The street stays as loud.',[0,25,50,75,100],()=>profile.music,v=>{profile.music=v;Sound.setMix('music',v/100)},['Off','25%','50%','75%','100%']);
    flag('Controller vibration','Rumble on hits and parries.','noRumble');
    flag('Wet reflections','Street reflections and lantern light.','simpleLight');
    dial('Frame counter','For the curious.',[false,true],()=>stats,v=>{stats=v},['Off','On']);
    list.push(['Key bindings',()=>keyLayout(()=>settings(from,list.length-3))],['Xbox buttons',()=>controllerLayout(()=>settings(from,list.length-2))],['Back',from]);
    notes.push('Give any action another key.','Change Xbox controller buttons. Menu navigation stays the same.','');
    panel('settings',heading('Preferences','Settings')+'<p class="aside"></p>',list,from,'preferences',slot,i=>{ui.querySelector('.aside').textContent=notes[i]});
    renderMenu=()=>settings(from,selection);
  }
  // Difficulty never changes what a street contains or pays.
  function aid(s){
    if(!s)return;
    const p=s.p,extra=profile.assist?2:0,was=s.aided|0;
    p.maxHp+=extra-was;p.hp=min(p.maxHp,max(1,p.hp+max(0,extra-was)));s.aided=extra;
  }
  function soften(s){
    if(!profile.assist||s.done)return;
    const p=s.p;
    if(profile.assist===2&&p.hp===1&&p.maxHp>1)p.hp=2;
    if(p.hp>0&&p.hp<p.maxHp&&s.time-max(p.hitAt,s.mendedAt||0)>8){p.hp++;s.mendedAt=s.time;s.emit('heal',{x:p.x,y:p.y-80})}
  }
  function walletLabel(){
    const available=arts.some(([key,,costs])=>costs[profile.skills[key]]<=profile.cash);
    return profile.cash+(profile.cash===1?' Token':' Tokens')+(available?'  ·  Upgrade':'');
  }
  function workshop(from,chosen=0,learned=false){
    const items=arts.map(([key,name,costs],i)=>{
      const rank=profile.skills[key],cost=costs[rank];
      return [name,()=>{
        if(!cost||profile.cash<cost)return;
        profile.cash-=cost;profile.skills[key]++;Sound.play('perk');
        bankRewards();
        if(state){
          const p=state.p;
          if(key==='heart'){p.maxHp++;p.hp++}
          else if(key==='focus'){p.focus++;p.energy+=10;p.maxEnergy+=10}
          else p[key]=profile.skills[key];
        }
        workshop(from,i,true);
      },cost?String(cost):'Mastered'];
    });
    items.push(['Back',from]);
    const wallet='<div class="wallet">'+tokenMark+profile.cash+' Ferry Tokens</div><div class="earn">You keep tokens and upgrades when you retry.</div>';
    panel('workshop',heading('Journey upgrades','Night workshop')+wallet+'<article aria-live="polite"></article>',items,from,'workshop',chosen,i=>{
      const card=ui.querySelector('.workshop article');
      if(!arts[i]){
        card.innerHTML=tokenMark+'<h3>Ferry Tokens</h3><p>Found on rooftops, carried by patrols, and earned with one bonus trick on every street. The map knows which.</p>';
        return;
      }
      const [key,name,costs,stat,value,desc,path]=arts[i],r=profile.skills[key],cost=costs[r];
      const canBuy=profile.cash>=cost;
      const message=!cost?'Fully upgraded':canBuy?'Select to spend '+cost+' Ferry Tokens':'Need '+(cost-profile.cash)+' more Ferry Tokens';
      card.innerHTML=emblem(path)+'<small>RANK '+r+' / '+costs.length+'</small><h3>'+name+'</h3>'+
        '<div class="craftStat">'+stat+'<strong>'+value(r)+(cost?' <i>→</i> '+value(r+1):'')+'</strong></div>'+
        '<p>'+desc+'</p><div class="craftPrice">'+(learned&&chosen===i?'Upgraded　·　':'')+message+'</div>';
    });
    ui.querySelectorAll('nav button').forEach((b,i)=>{
      if(!arts[i])return;
      const [key,name,costs,,,,path]=arts[i],rank=profile.skills[key],cost=costs[rank];
      b.insertAdjacentHTML('afterbegin',emblem(path));
      const price=b.querySelector('.price');
      price.insertAdjacentHTML('beforebegin','<span class="ranks">'+'●'.repeat(rank)+'○'.repeat(costs.length-rank)+'</span>');
      if(cost)price.insertAdjacentHTML('afterbegin',tokenMark);
      const available=!!cost&&cost<=profile.cash;
      b.classList.toggle('affordable',available);
      b.setAttribute('aria-disabled',String(!available));
      b.setAttribute('aria-label',name+', rank '+rank+' of '+costs.length+(cost?', '+cost+' Ferry Tokens':', mastered'));
    });
  }
  function albumScreen(from=title,chapter=section(state?.index),chosen=state?.index%7||0){
    const ids=Array.from(new Set([...profile.book,...(profile.run?.ids||[])]));
    const view={...profile,book:ids};
    const show=pos=>{
      const i=chapter+Math.min(pos,6);
      const found=RainBook.has(ids,i,'rescue');
      const [name,job,reply]=RainBook.people[i];
      const info=RainAtlas.info(i);
      const signal=RainSignal.stages[i];
      const page=ui.querySelector('.reply');
      page.innerHTML='<img alt="" src="'+info.photo+'">'+
        '<small>'+number(i)+'　/　'+info.name.toLocaleUpperCase('tr-TR')+'</small>'+
        '<h3>'+(found?name+' · '+job:job)+'</h3>'+
        '<p>'+(found?reply:signal[3]+'. '+(RainLevels[i].bossKind?'Survive one fatal blow in the arena.':'One wave fewer in the next fight.'))+'</p>'+
        '<div class="bookLine">'+RainBook.marks(ids,i)+'</div>'+
        '<div class="tallies">'+[signal[2],info.hint].map((t,n)=>'<span class="'+(RainBook.has(ids,i,['rescue','flair'][n])?'punched':'')+'">'+t+'</span>').join('')+'</div>';
      if(found)RainFolk.stamp(page,i);
    };
    const turn=dir=>albumScreen(from,around(chapter,dir),Math.min(6,selection));
    const rows=RainLevels.slice(chapter,chapter+7).map((l,i)=>[l.name,()=>{
      const index=chapter+i,record=RainBook.people[index],m=RainSignal.stages[index],info=RainAtlas.info(index);
      const found=RainBook.has(ids,index,'rescue');
      const close=()=>albumScreen(from,chapter,i);
      const body=found?record[2]:(m[3]+'. '+(RainLevels[index].bossKind?'A recovered name shields you from one fatal hit in the arena.':'A recovered name thins the next fight by one wave.'));
      panel('dispatch',heading(l.name+'   /   '+info.name,found?record[0]+' · '+record[1]:record[1])+'<p>'+body+'</p><p class="micro">Trick　·　'+info.hint+'</p>',[['Back to ledger',close]],close,'reading');
    }]);
    const backTo=()=>albumScreen(from,chapter,Math.min(6,selection));
    rows.push(['Lost & found',()=>journal(backTo,chapter),profile.album.length+' / 19']);
    rows.push(['Back',from]);
    panel('ledger',heading(district(chapter),'Passenger book')+
      RainBook.summary(ids,chapter)+'<aside class="reply"></aside>'+flipper(chapter),
      rows,from,'reading ledger'+skin(chapter),chosen,show);
    bindFlipper(turn);
    [...ui.querySelectorAll('nav button')].slice(0,7).forEach((b,i)=>{
      b.innerHTML=RainBook.row(view,chapter+i);
      b.title=RainLevels[chapter+i].name;
    });
  }
  // One shelf per chapter keeps all 19 objects accessible on a pad and
  // at the largest text size. Uncollected memories never reveal story text.
  function journal(from=pause,chapter=section(state?.index),slot){
    const has=i=>profile.album.includes('rain-'+i+'-relic');
    const total=memories.reduce((n,m,i)=>n+(m&&has(i)?1:0),0);
    const items=memories.slice(chapter,chapter+7).map((m,i)=>chapter+i).filter(i=>memories[i]);
    const count=items.filter(has).length;
    const start=slot==null?Math.max(0,items.findIndex(has)):Math.min(slot,items.length-1);
    const show=sel=>{
      const i=items[sel]??items[start],k=has(i),info=RainAtlas.info(i),page=ui.querySelector('.archive');
      if(page.dataset.slot===String(i))return;
      page.dataset.slot=i;
      page.innerHTML='<div class="keepsake"><img src="'+info.photo+'" alt=""><canvas width="520" height="520"></canvas></div>'+
        '<small>'+number(i)+'　/　'+info.name.toLocaleUpperCase('tr-TR')+'</small>'+
        '<h3>'+(k?RainRelics.names[i]:'Missing memory')+'</h3>'+
        '<p>'+(k?memories[i]:'Look for a blue tulip on the upper paths of '+RainLevels[i].name+'.')+'</p>';
      const c=page.querySelector('canvas').getContext('2d');
      c.setTransform(7.5,0,0,7.5,260,260);
      if(!k||!RainRelics.draw(c,i,0,true))RainRelics.seal(c);
    };
    const rows=items.map((i,pos)=>[RainLevels[i].name,()=>{
      const found=has(i),backTo=()=>journal(from,chapter,pos);
      const text=found?memories[i]:'Look for a blue tulip on the upper paths.';
      panel('keepsake',heading(district(i)+'   /   '+number(i),found?RainRelics.names[i]:RainLevels[i].name)+
          '<p>'+text+'</p><p class="micro">'+RainAtlas.info(i).name+'</p><canvas class="relicClose" width="680" height="680"></canvas>',
          [['Back to memories',backTo]],backTo,'reading artifact'+skin(chapter));
      const c=ui.querySelector('.relicClose').getContext('2d');
      c.setTransform(9.7,0,0,9.7,340,340);
      if(!found||!RainRelics.draw(c,i,0,true))RainRelics.seal(c);
    },has(i)?'◆':'◇']);
    rows.push(['Back',from]);
    panel('journal',heading('Memories   ·   '+total+' / 19','Lost &amp; found')+
      '<small class="shelf">'+district(chapter)+'　'+count+' / '+items.length+'</small>'+
      '<aside class="archive"></aside>'+flipper(chapter),rows,from,'reading ledger collection'+skin(chapter),start,show);
    bindFlipper(d=>journal(from,around(chapter,d),selection));
  }
  let streetIndex=0;
  function openChart(){
    if(!state)return;
    mode='atlas';input.clear();menu=[];crossing.hidden=true;Sound.pause(true);
    inspectStreet(state.index);
  }
  function inspectStreet(index){
    streetIndex=section(state.index)+(index+7)%7;
    RainAtlas.draw(ui,state,profile,streetIndex,input,inspectStreet,play);
  }
  function quitStreet(){
    panel('quit',heading(district(state.index),rehearsal?'Leave practice?':'Leave this street?')+(rehearsal?'<p>Your campaign will resume exactly as you left it. Practice rewards stay here.</p>':'<p>You will restart at the street entrance with your remaining tokens and all purchased upgrades.</p>'),
      [['Cancel',pause],['Quit to title',title]],pause);
  }
  // A punched ferry ticket for the current street. Practice reads its
  // temporary journal, never the campaign behind it.
  function streetTicket(){
    const s=state,i=s.index,l=s.level,run=profile.run,info=RainAtlas.info(i);
    const ticket=l.pickups[l.nicheToken],ids=run.ids,mem=l.pickups.find(x=>x.kind==='relic');
    const done=s.arenas.filter(a=>a.state==='done').length,n=s.arenas.length;
    const mono=(a,b)=>'<span>'+a+'<b>'+b+'</b></span>';
    const stamp=(d,word,on)=>'<div class="'+(on?'punched':'')+'">'+emblem(d)+'<span>'+word+'</span>'+(on?'<b>✓</b>':'')+'</div>';
    const saved=ids.includes(l.id+'-rescue'),a=s.arena,q=a?.lantern;
    const streetEnd=l.link?.start??l.width;
    const progress=min(1,max(0,s.p.x/streetEnd));
    const guard=q||s.lastArena?.lantern;
    const tip=guard?.shield>s.time&&!s.boss?['Sun guard', 'The next hit is covered for '+Math.ceil(guard.shield-s.time)+'s. Keep moving.']:
      q&&!q.spent?[RainLanterns.names[q.kind],RainLanterns.prize[q.kind]+'. Jump and cut the lantern, or aim up and shoot.']:
      s.boss?[RainHud.bossName(s.boss.kind)[0],l.subtitle]:
      s.flair?[saved?'Street trick complete':RainSignal.stages[i][2],saved?'One extra Ferry Token earned.':RainSignal.stages[i][3]+'.']:
      ['Street trick',info.hint];
    const location=s.boss?'Boss':a?'Wave '+(a.wave+1)+' / '+a.plan.length:
      inPassage()?'Crossing':(rehearsal?'Practice':'Journey');
    const ticketRail=s.arenas.map(r=>'<i class="'+(r.state==='done'?'open':r===a?'current':'')+'" style="left:'+((r.x0+r.x1)*50/streetEnd)+'%"></i>').join('');
    return '<aside class="logbook"><div class="ticketSky"><img src="'+info.photo+'" alt=""><b>'+location+'</b><strong>'+info.name+'</strong>'+
      '<div class="ticketRail"><u style="width:'+(progress*100)+'%"></u>'+ticketRail+'<em style="left:'+(progress*100)+'%"></em></div></div>'+
      '<div class="ticketStats">'+mono('Patrols',done+' / '+n)+mono('Best chain',RainHud.chain.best)+mono('Run parries',run.parries||0)+'</div>'+
      '<div class="ticketStamps">'+stamp('M4 12L8 25H24L28 12L16 18Z M10 14L16 5L22 14 M16 6V17','Passenger',saved)+
      stamp('M3 15L10 9L11 13L16 11L21 13L22 9L29 15L25 25L16 28L7 25Z M10 18L13 19M19 19L22 18M14 23H18','Cat',profile.book.includes('stray-'+i))+
      (ticket?stamp('M6 26V14A10 10 0 0 1 26 14V26H21V14A5 5 0 0 0 11 14V26Z M4 27H28','Passage',ids.includes(l.id+'-passage')||ids.includes(ticket.id)):'')+
      (mem?stamp('M5 9Q5 22 16 22Q27 22 27 9L21 13L16 4L11 13Z M16 22V29M16 28L9 25','Memory',profile.album.includes(mem.id)):'')+
      '</div><div class="logTip">'+emblem('M3 23L20 6L28 4L26 11L9 28 M9 17L16 24 M7 25L4 28')+
      '<span><b>'+tip[0]+'</b>'+tip[1]+'</span></div></aside>';
  }
  function pause(){
    if(!state)return title();
    Sound.pause(true);
    panel('pause',heading(district(state.index)+'  /  '+number(state.index),state.level.name)+'<p>'+state.level.subtitle+'</p>'+streetTicket(),
      [['Resume',play],['District map',openChart,input.mapShortcut()||' '],['Night workshop',()=>workshop(pause),walletLabel()],['Story so far',()=>readStory(storyIndex())],['Passenger book',()=>albumScreen(pause)],['Controls',()=>controls(pause)],['Settings',()=>settings(pause)],['Restart street',()=>enter(false)],['Quit to title',quitStreet]],play,'rest');
  }
  function play(){
    if(state&&!scene.available())return holdPicture();
    ui.replaceChildren();menu=[];back=null;mode='play';input.clear();Sound.pause(false);prev=performance.now();
    updateCrossing();
  }
  function enter(story,again=null){
    const run=profile.run;stage.className='';scene.clear();RainImpact.clear();paused=false;replay=null;
    Sound.pause(false);Sound.setScene(zones[run.index],'play');
    const view=RainCity.preload?.(run.index);
    if(run.index>=14)RainMortalCity.prime(run.index);
    state=sim.create(run.index,profile.skills,emit);
    // The story panel normally paints just once. Refresh its view when the
    // selected sky is ready, but never invalidate a different street.
    if(story&&run.index<14&&view){
      const arrival=state;
      view.then(()=>{if(state===arrival&&mode==='story')dirty=true});
    }
    restoreStreet(run);if(again)revive(again);aid(state);
    cam=sim.camera(state,state.p.x-390,0);
    dirty=true;sim.update(state,{},.0001);

    if(!story){play();if(!again)placeCard();return}
    const [name,description]=stories[state.index];
    panel('story',heading(number(state.index)+' / '+state.level.name,name)+'<p>'+description+'</p>',
      [[state.index?'Continue':'Step outside',()=>{play();placeCard()}],['Night workshop',()=>workshop(()=>showStory()),walletLabel()]],title,'reading');
  }
  function showStory(){enter(true)}
  function placeCard(){RainHud.place(number(state.index),state.level.name,RainAtlas.info(state.index).name)}
  function restoreStreet(run){
    RainJourney.restore(state,run);
    RainSignal.create(state,run);RainPatrol.setup(state);
    const chapter=section(run.index);
    state.passengers=[];state.strays=profile.book;
    for(let j=chapter;j<=run.index;j++)if(RainBook.has(run.ids,j,'rescue'))state.passengers.push(j);
    window.RainFinale?.create(state);RainBloom.create(state);
    state.enemiesFirst=!!profile.enemiesFirst;
    state.manifestCount=run.ids.filter(id=>id.endsWith('-manifest')).length;
    state.flair=run.ids.includes('rain-'+state.index+'-flair');
    if(state.post?.id&&run.ids.includes(state.post.id))state.post.open=true;
    for(const pick of state.level.pickups)if(run.ids.includes(pick.id))pick.taken=true;
  }
  // The last lantern passed, or the threshold of an arena. Kept in memory
  // only: leaving for the title still returns to the street entrance.
  function lantern(s){
    const p=s.p;
    if(s.boss){
      if(!s.threshold){
        const rim=s.level.arenaX??s.boss.surface.x;
        const b=s.level.platforms.filter(b=>!b.thin&&b.x+b.w<=rim+4&&b.w>220).sort((a,b)=>b.x+b.w-a.x-a.w)[0];
        s.threshold=true;if(b)s.lantern={x:b.x+b.w-170,y:b.y};
      }
      return;
    }
    if(!p.ground||p.hp<=0||p.x>s.level.width)return;
    // A fight begins where it was entered and, once won, is never repeated.
    if(!!s.arena!==!!s.fought){s.fought=!!s.arena;s.lantern={x:p.x,y:p.y};return}
    for(const lamp of s.level.streetLamps)
      if(abs(lamp.x-p.x)<70&&abs(lamp.y-p.y)<60&&!(s.lantern?.x>=lamp.x))s.lantern={x:lamp.x,y:lamp.y};
  }
  function died(){
    const run=profile.run,old=state;
    run.falls++;old.streak=(old.streak|0)+1;
    mode='lost';menu=[];back=null;focusItem=null;input.clear();ui.replaceChildren();crossing.hidden=true;
    if(bench?.hold)return;
    // Whoever fell stays fallen, and everything found stays found.
    const alive=new Set(old.enemies.filter(e=>e.hp>0).map(e=>e.id).concat(RainArena.crewOf(old)));
    const lines=old.index>=7?['Rise again.','The city holds its breath.','Not here. Not yet.']:['Still raining.','The ferry waits.','Not here. Not yet.'];
    dark.textContent=lines[run.falls%3];dark.classList.add('shut');
    setTimeout(()=>{
      if(mode!=='lost'||state!==old)return dark.classList.remove('shut');
      try{enter(false,{spot:old.lantern,alive,streak:old.streak,old})}
      finally{dark.classList.remove('shut')}
      if(old.streak===3&&!profile.assist)scene.toast('A HARD NIGHT','Settings  ·  Difficulty can lend two hearts.',4);
    },520);
  }
  function revive({spot,alive,streak,old}){
    const s=state,p=s.p;s.streak=streak;
    for(let i=s.enemies.length-1;i>=0;i--)if(!s.enemies[i].boss&&!alive.has(s.enemies[i].id))s.enemies.splice(i,1);
    RainArena.restore(s,old);RainSignal.retry(s,old);
    if(!spot)return;
    const b=s.level.platforms.filter(b=>!b.thin&&b.x<=spot.x&&b.x+b.w>=spot.x).sort((a,b)=>abs(a.y-spot.y)-abs(b.y-spot.y))[0];
    if(!b||abs(b.y-spot.y)>90)return;
    Object.assign(p,{x:spot.x,y:b.y,surface:b,ground:true,invulnerable:1.4,safe:{x:spot.x,y:b.y,surface:b}});s.lantern=spot;
  }
  // The last ferry is a playable coda. The victory is banked first, and
  // none of its steps or passengers count as another street / purchase.
  let ferry=null;
  function clearFerry(){
    if(ferry){ferry.canvas.remove();ferry=null}
    stage.classList.remove('aboard');
  }
  function sail(){
    clearFerry();state=null;
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-label','First light aboard the last ferry');
    stage.insertBefore(canvas,ui);stage.className='aboard';
    ferry={story:RainHome.create(profile.book),canvas,c:canvas.getContext('2d',{alpha:false})};
    Sound.setScene(20,'win');
    return resumeFerry();
  }
  function resumeFerry(){
    ui.replaceChildren();menu=[];back=null;crossing.hidden=true;focusItem=null;
    input.clear();mode='aboard';Sound.pause(false);prev=performance.now();
    drawFerry();
  }
  function pauseFerry(){
    Sound.pause(true);
    panel('ferryPause',heading('First light','The last ferry'),
      [['Resume',resumeFerry],['Return to title',title]],resumeFerry,'rest');
  }
  function drawFerry(){
    const {story,canvas,c}=ferry,[w,h]=canvasSize;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    RainHome.draw(story,c,w,h,!!profile.steady,input.device==='pad'?'Stick →  /  '+input.padName('right'):input.keyName('right'));
  }
  function walkFerry(dt,keys){
    const s=ferry.story;
    RainHome.step(s,dt,keys);
    if(s.done){
      clearFerry();stage.className='title';
      Sound.setScene(0,'title');
      albumScreen(title,14,6);
    }
  }
  function next(){
    const run=profile.run;
    RainBook.collect(profile);
    if(state.level.link){
      RainJourney.depart(state,run);
      const {origin,floor,arrival}=state.level.link;
      cam-=origin;
      state=sim.cross(state,profile.skills,emit);
      scene.cross(-origin,arrival-floor);
      RainImpact.cross(-origin,arrival-floor,state);
      run.index=state.index;
      restoreStreet(run);
      saveProgress();Sound.setScene(zones[run.index],'play');Sound.play('checkpoint');state.aided=profile.assist?2:0;
      placeCard();
      return;
    }
    if(run.index===20){
      profile.run=null;
      saveProgress();return sail();
    }
    const finale=run.index===13;profile.run=null;if(run.index===6)profile.clears++;saveProgress();Sound.setScene(5,'win');Sound.play('win');
    const duration=Math.floor(run.time/60)+':'+String(Math.floor(run.time%60)).padStart(2,'0');
    const names=run.ids.filter(id=>id.endsWith('-manifest')).length;
    if(finale)return panel('win',heading('The Sunken Empire','First light')+
      '<p>Mina pulls the register from the throne. The hollow soldiers kneel. '+(names===3?'Three horns answer her signal. A fleet of empty ferries comes to carry the survivors home.':'A single ferry answers her signal. The way home is open.')+'</p><p class="micro">'+duration+'  ·  '+run.kills+' defeated  ·  '+run.parries+' parries</p>'+RainBook.epilogue(run.ids,7)+RainAtlas.ticket(run.ids,7),[['The Last Mortal',()=>empireStart(14)],['Return to title',title]],title,'reading');
    panel('win',heading('Rain District  /  Crossing '+profile.clears,'Both shores')+
      (names===3?'<p>One by one, the three pier lights turn green. A hundred passengers pour out of the dark. Mina hands you the last ticket. This time, you go with them.</p>':'<p>The harbour lights come on. Mina sounds the horn twice. For the first time in thirty years, you step aboard without asking anyone for a ticket.</p>')+
      '<p class="micro">'+duration+'  ·  '+run.kills+' defeated  ·  '+run.parries+(run.parries===1?' parry':' parries')+
      '  ·  '+run.falls+(run.falls===1?' fall':' falls')+'</p>'+RainBook.epilogue(run.ids,0)+RainAtlas.ticket(run.ids),
      [['The Sunken Empire',()=>empireStart()],['Return to title',title]],title,'reading');
  }
  // Names and layers live in audio.js: add a row to `events` or `sheet` there.
  const sounds=Sound.events;
  function emit(type,d){
    const run=profile.run;
    RainHud.event(type,d);
    if((type==='coin'||type==='relic')&&run.ids.includes(d.id))return;
    window.RainFinale?.event(state,type,d);
    if(type==='finale'){Sound.play('trick',d);return}
    if(type==='bloomReady'){Sound.play('nameSaved',d);return}
    if(type==='bloom'){Sound.play('trick',d);if(!profile.noRumble)input.rumble(.51,90);return}
    RainBloom.event(state,type,d);
    if(RainJourney.event?.(state,type,d))return;
    if(RainSignal.event(state,type,d))return;
    if(type==='nameSaved'){
      if(!run.ids.includes(d.id))run.ids.push(d.id);
      state.journey.rescued++;
      if(!state.passengers.includes(state.index))state.passengers.push(state.index);
      scene.toast('NAME RECOVERED   ·   '+RainBook.name(state.index).toLocaleUpperCase('tr-TR'),d.ward?'One fatal blow in the arena will be blocked.':d.thinned?'The next ambush comes one wave short.':'Breath restored.',2.25);
      Sound.play('nameSaved',d);return
    }
    if(type==='stray'){
      // A cat is befriended once per save, whichever run finds her.
      if(profile.book.includes(d.id))return;
      profile.book.push(d.id);streetStart.book.push(d.id);
      profile.cash+=d.amount;bankRewards();
      scene.toast('STREET CAT   ·   '+d.name,'+'+d.amount+(d.amount===1?' FERRY TOKEN     ':' FERRY TOKENS     ')+profile.book.filter(id=>id.startsWith('stray-')).length+' / 21 friends',2.6,'#ffb98a');
      Sound.play('nameSaved',d);return
    }
    if(type==='lastFerry'){
      scene.toast('A LIFE RETURNED',RainBook.name(state.index)+' sent the boat back for you.',1.5); Sound.play('heal',d);return
    }
    if(type==='wakeCut'){Sound.play('sheathe',{...d,linked:false,remaining:.09});return}
    if(type==='lanternOpen'){
      Sound.play(d.variant===2?'heal':d.variant===1?'trick':'bell',d);
      if(!profile.noRumble)input.rumble(.31,58);
      return
    }
    if(type==='selectGift'){Sound.play('journey',d);return}
    if(type==='passage'){
      if(!run.ids.includes(d.id)){
        run.ids.push(d.id);
        if(!run.ids.includes(state.level.pickups[state.level.nicheToken].id))
          scene.toast('HIDDEN PASSAGE','Marked on the district map.',1.8);
      }
      return;
    }
    scene.effect(type,d);RainImpact.trigger(type,d,state);window.RainCats?.event(type,d);
    if(type==='trick')Sound.play('trick',d);
    if(sounds[type]){
      const contextual=type==='guard'||type==='arrival'||type==='departure'||type==='bell';
      Sound.play(sounds[type],contextual?{...d,ride:d.ride||(state.machine?.active?state.machine.kind:null),
        signal:!!state.signal?.visible,street:state.streetWorks?.until>state.time}:d);
    }
    if(!profile.noRumble){
      if(type==='hurt')input.rumble(.74,118);
      if(type==='parry')input.rumble(.48,57);
      if(type==='cargo'&&d.count)input.rumble(.41,66);
      if(type==='land'&&d.plunge)input.rumble(.34,49);
      if(type==='hit'){
        const heavy=d.source==='blade'&&d.combo===3;
        input.rumble(d.plunge?.71:d.passCut?.40:heavy?.61:.24,heavy?78:d.passCut?51:39);
      }
    }
    switch(type){
      case 'manifest':{
        const names=run.ids.filter(id=>id.endsWith('-manifest')).length;
        state.manifestCount=names;
        Sound.play('perk',d);
        scene.toast('FERRY LIGHT   ·   +4 FERRY TOKENS',names===3?'All three piers are answering.':names+' of 3 ferry signals restored.',2.75);
        break;
      }
      case 'jump':Sound.play(d.second?'double':'jump',d);break;
      case 'swing':Sound.play('slash',d);break;
      case 'hit':Sound.play('hit',d);break;
      case 'coin':case 'relic':
        profile.cash+=d.amount;run.ids.push(d.id);
        if(type==='relic'){
          if(!profile.album.includes(d.id))profile.album.push(d.id);
          scene.toast('A MEMORY  ·  +5 FERRY TOKENS',memories[state.index],4, '#7fe9ef');
        }else if(!d.id.includes('enemy')&&!d.id.endsWith('-machine'))Sound.play('coin');
        bankRewards(d.id);
        break;
      case 'break':run.kills++;if(!d.boss)Sound.play('kill',d);break;
      case 'parry':run.parries++;break;
      case 'boss':Sound.setScene(zones[state.index],'boss');break;
      case 'victory':Sound.setScene(zones[state.index],'play');break;
      case 'rescue':scene.toast('BACK ON YOUR FEET','Jump again in the air, or dash to clear a gap.',2);break;
      case 'death':died();break;
      case 'exit':next();break;
    }
  }
  function command(action){
    if(mode==='boot')return;
    if(mode==='aboard'){
      if(action==='pause')pauseFerry();
      if(action==='mute')mute();
      return;
    }
    if(action==='atlas'&&(mode==='play'||mode==='pause'))return openChart();
    if(mode==='atlas'){
      if(action==='left'||action==='up')return inspectStreet(streetIndex-1);
      if(action==='right'||action==='down')return inspectStreet(streetIndex+1);
      if(action==='locate')return inspectStreet(state.index);
      if(action==='device')return inspectStreet(streetIndex);
      if(['pause','dash','accept','jump','atlas'].includes(action))return play();
      if(action==='mute')mute();
      return;
    }
    if(action==='device'){
      if(mode==='controls'||mode==='moves')renderMenu();
      else if(mode==='pause'){
        const price=ui.querySelector('nav button:nth-child(2) .price');
        if(price)price.textContent=input.mapShortcut();
        foot();
      }else if(mode==='tactics'){
        ui.querySelector('.keys > div:last-child .kbd').textContent=giftKeys();
        foot();
      }else if(mode==='padkeys'){
        ui.querySelector('.eyebrow').textContent='Xbox controller  /  '+(input.padConnected?'Connected':'Press a button to connect');
        if(!ui.querySelector('.waiting'))foot();
      }else foot();
      return;
    }
    if(action==='mute'){mute();if(mode==='settings')renderMenu();return}
    if(action==='fps'){stats=!stats;dirty=true;if(mode==='settings')renderMenu();return}
    if(mode==='play'){
      if(action==='pause')pause();
      if(action==='controls'){Sound.pause(true);controls(play)}
    }else{
      if(['up','down','left','right'].includes(action))steer(action);
      if(action==='accept'||action==='jump')activate();
      if(action==='pause'||action==='dash')back?.();
      if(action==='controls'&&mode==='controls')back?.();
    }
  }
  // Hit pause (feel.js): only the fighters wait. Presses made meanwhile stay
  // queued in RainInput. The sim compares attack and bow with its last step,
  // so a re-press during the hold first shows it one released step.
  let paused=false,replay=null;
  function resumeKeys(p,read){
    const late=paused&&{attack:input.tapped('attack')&&p.lastAttack,bow:input.tapped('bow')&&p.lastBow};
    paused=false;
    const keys=read();
    if(replay){for(const k in replay)keys[k]=keys[k]||replay[k];replay=null}
    if(late&&(late.attack||late.bow)){
      replay={up:keys.up,down:keys.down};
      if(late.attack){replay.attack=true;keys.attack=false}
      if(late.bow){replay.bow=true;keys.bow=false}
    }
    return keys;
  }
  let weatherTime=0;
  // ?dene: test bench for captures. Steps the live game by hand, one input at a time.
  const bench=!new URLSearchParams(location.search).has('dene')?null:window.Dene={hold:false,
    get ferry(){return ferry?.story},get state(){return state},get mode(){return mode},get cam(){return cam},set cam(v){cam=v},
    open(i){clearFerry();this.hold=true;profile.run={...emptyRun(),index:i};saveProgress();enter(true);mode='play';ui.innerHTML='';return state},
    step(dt,read){
      if(mode==='aboard')return walkFerry(dt,read?.(ferry.story)||{});
      const n=max(1,ceil(dt*120));elapsed+=dt;
      for(let i=0;i<n&&mode==='play';i++){
        scene.advance(dt/n);RainImpact.advance(dt/n);
        if(RainFeel.hold(dt/n))continue;
        const keys={move:0,aim:NaN,...read?.(state)};
        RainJourney.advance(state,keys);const before=state;RainSignal.prepare(state,keys);
        sim.update(state,keys,dt/n);
        if(state===before){RainSignal.update(state,dt/n);window.RainFinale?.step(state,dt/n);RainBloom.step(state);lantern(state);soften(state)}
      }
      if(state)cam=sim.camera(state,cam,dt);weatherTime=elapsed;
    },
    draw(){if(ferry)drawFerry();else if(state)scene.draw(state,cam,weatherTime,profile,0,true)}};
  function frame(now){
    const raw=max(0,(now-prev)/1000),dt=min(raw,.067);prev=now;elapsed+=dt;
    rate+=raw;count++;if(rate>=.5){fps=round(count/rate);count=0;rate=0}
    // Booked first: one bad frame must never freeze the whole game.
    requestAnimationFrame(frame);
    input.poll();
    if(bench?.hold)return;
    if(mode==='aboard'){
      walkFerry(dt,input.read(ferry.story.p,0));
      if(ferry)drawFerry();
      return;
    }
    if(mode==='ferryPause')return;
    if(mode==='play'){
      if(!scene.available())return holdPicture();
      RainFeel.noStop=!!profile.noStop;
      const n=max(1,ceil(dt*120));
      for(let i=0;i<n&&mode==='play';i++){
        profile.run.time+=dt/n;
        scene.advance(dt/n);RainImpact.advance(dt/n);
        if(RainFeel.hold(dt/n)){paused=true;continue}
        const keys=resumeKeys(state.p,()=>input.read(state.p,cam));
        RainJourney.advance(state,keys);
        const before=state;
        RainSignal.prepare(state,keys);
        sim.update(state,keys,dt/n);
        if(state===before){
          RainSignal.update(state,dt/n);
          window.RainFinale?.step(state,dt/n);
          RainBloom.step(state);lantern(state);soften(state);
        }
      }
      if(state){
        if(mode==='play')updateCrossing();
        cam=sim.camera(state,cam,dt);
        if(!silent&&!profile.muted&&mode==='play'){Sound.landmark(state.index,RainCity.landmark(state,cam),dt);Sound.hear(state,cam,dt);Sound.follow(state)}
        dirty=true;
      }
    }
    if(mode==='play'||mode==='story')weatherTime=elapsed;
    if(mode==='display')return;
    if(mode==='moves'){RainMoves.step(dt);RainMoves.draw(elapsed,profile)}
    else if(mode==='win'||!state){scene.weather(elapsed,0,true);if(!state)RainTitle.draw(elapsed,mode,...canvasSize)}
    else if(dirty){
      dirty=false;
      try{scene.draw(state,cam,weatherTime,profile,stats?fps:0,mode==='play')}
      catch(error){
        console.error('Unable to recover street image',state.index,cam,error);
        if(mode==='play')holdPicture();
      }
    }
  }
  // No invisible fight while the display is unavailable. A retry must
  // restore the same instant before another simulation step is allowed.
  function holdPicture(){
    Sound.pause(true);
    const retry=()=>{
      if(!scene.available())return;
      try{scene.draw(state,cam,weatherTime,profile,stats?fps:0,true)}
      catch(error){console.error(error);return}
      play();
    };
    panel('display',heading(state.level.name,'Game paused')+
      '<p>The display was interrupted. Your fight is paused right here.</p>',
      [['Restore picture',retry],['Restart street',()=>enter(false)],['Quit to title',quitStreet]],retry,'reading');
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause();else if(document.hidden&&mode==='aboard')pauseFerry()});
  window.addEventListener('resize',resize);
  stage.addEventListener('actorslost',()=>{
    if(mode==='play')holdPicture();
  },true);
  const repaint=()=>{dirty=true};
  for(const event of ['contextrestored','webglcontextlost','webglcontextrestored','repaint']){
    stage.addEventListener(event,repaint,true);
  }
  window.addEventListener('pageshow',resize);
  input.init(stage,()=>mode==='play'||mode==='aboard',command);
  resize();
  Promise.all([RainCity.ready,RainFoes.ready,Ronin.ready,RainPassage.ready,window.RainGround?.ready,window.RainMortalSkins?.ready,window.RainMortalBeasts?.ready,window.RainFolk?.ready,window.RainPier?.ready,window.RainHome?.ready]).then(async()=>{
    Sound.setMix('music',profile.music/100);Sound.mute(silent||profile.muted);applyPreferences();
    // Submit the entire opening stack under the loading cover, including
    // the actor reflection, HUD and first patrol. No live event handler.
    const opening=sim.create(profile.run?.index??0,profile.skills);
    await Promise.all([RainCity.preload?.(opening.index),opening.index>=14&&RainMortalCity.prime(opening.index)]);
    sim.update(opening,{},.0001);
    const firstCam=sim.camera(opening,opening.p.x-390,0);
    const paintFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    // Warm common GPU paint paths behind the loading cover, in a disposable
    // simulation. No gameplay events, audio, progress or RNG from a live run.
    if(window.RainPaintOptions?.willReadFrequently===false){
      const trial=sim.create(opening.index,profile.skills);
      const seen=new Set();
      for(const e of trial.enemies){
        if(seen.has(e.kind)||!e.surface)continue;
        seen.add(e.kind);
        const p=trial.p;
        Object.assign(p,{x:e.x-115,y:e.surface.y,surface:e.surface,ground:true,face:1,action:'attack',combo:1+seen.size%3,progress:.36,duration:.4});
        Object.assign(e,{awake:true,action:'windup',move:e.boss?'slam':'slash',progress:.61,duration:.6});
        if(e.boss){
          trial.boss=e;
          if(trial.index>=14){trial.lockX=trial.level.arenaX;RainBoss[e.kind].wake(trial,e)}
        }
        const d={x:e.x,y:e.y-74,kind:e.kind,source:'blade',face:1,combo:p.combo,lethal:true};
        RainImpact.trigger('hit',d,trial);
        scene.effect('break',d);
        RainImpact.advance(.06);scene.advance(.06);
        scene.draw(trial,e.x-640,.15,profile,0,true);
        await paintFrame();
        RainImpact.clear();scene.clear();trial.boss=null;
      }
      if(trial.level.link){
        const x=trial.level.link.origin-4500;
        trial.cleared=true;trial.p.x=x+420;trial.p.action='idle';
        scene.toast('PASSAGE OPEN','',1.6);scene.advance(.16);
        scene.draw(trial,x,.2,profile,0,true);await paintFrame();scene.clear();
      }
      window.RainCats?.clear();
    }
    scene.draw(opening,firstCam,0,profile,0,true);
    if(!profile.simpleLight)await RainCity.primeWater(paintFrame);
    await paintFrame();
    scene.draw(opening,firstCam,.016,profile,0,true);
    // Leave the compositor a chance to finish uploads before accepting
    // input, with a bounded wait on slower displays.
    let last=await paintFrame(),steady=0;
    const began=last;
    for(let i=0;i<38&&last-began<350&&(steady<4||last-began<90);i++){
      const now=await paintFrame();
      steady=now-last<35?steady+1:0;last=now;
    }
    scene.clear();
    title();
    prev=performance.now();requestAnimationFrame(frame);
  }).catch(err=>{
    console.error(err);ui.innerHTML='<div class="load">Missing game art. Please open the complete game folder.</div>';
  });
  if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(console.warn);
})();

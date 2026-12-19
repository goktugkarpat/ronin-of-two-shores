/* Ronin of Two Shores — Rain District. The simulation emits events; this file owns UI, music and persistence. */
(() => {
  'use strict';
  const stage=document.querySelector('#stage'),ui=document.querySelector('#ui');
  const {max,min,round,ceil}=Math;
  const secret='ronin-of-two-shores/rain/v1';
  const silent=new URLSearchParams(location.search).has('sessiz');
  const stories=[
    ['One last crossing','At 2:17 the lights go out across New Bosphorus. A hundred people wait for the last ferry. Under your door lies a brass ticket you issued thirty years ago. Someone has scratched three words into it. “Open the gate.”'],
    ['The night shift','The market is shuttered. Two conductors are still here, tearing names out of a ledger. You recognise the blue stamp on their coats. Your old dispatch office.'],
    ['A stolen current','The power never failed. Every light along this line now feeds one private train. In the rain you can still make out its destination. Tollhouse.'],
    ['The price of passage','The Collector has kept your stool behind his desk. “You signed the order,” he says. You did. Thirty years ago, you thought the gate would keep people safe.'],
    ['Under glass','Inside his ledger is a child’s drawing of a tulip. The girl drew it while she waited for a crossing you denied her. You’ve worn that flower ever since.'],
    ['The names we carry','The ferry captain recognises the embroidery. “You kept my tulip.” Mina smiles, a brass stylus in her hand. She wrote the message. She’s waited thirty years for an answer.'],
    ['The last watch','You know the Ferryman’s first move. You taught it to him. Behind the iron mask, your old apprentice is still keeping the promise you made him swear. Never open this gate.'],
    ['A light below','Halfway across, a golden eye opens under the ferry. Steel claws take Mina overboard. You follow a trail of bubbles to the abandoned station. Three flashes through the fog. Her signal.'],
    ['The ivory guard','Mina has left her brass stylus in the bark of a plane tree. Carved beneath it is the crest of a dead empire. Through the park, a white sentinel guards the palace gate.'],
    ['A thread of red','A crimson silk line runs from the palace wall across the domes. At its far end an assassin holds the key to the cistern. She cuts the line. Run.'],
    ['The drowned cathedral','Below the city, a bronze serpent winds between the columns. A voice breaks through its broken speaker. “I am on the last train. Follow the blue lights.” Mina is still alive.'],
    ['The forgotten line','Beyond the cistern, a buried service line leads to the westbound train. Its cargo is an army of hollow suits, each waiting for a passenger’s name. Mina has jammed the switches. You have one chance to catch up.'],
    ['An army of echoes','At the coastal works, the foundry is printing soldiers from the ferry register. Mina needs you to break the relay before the Emperor can copy her voice and command every ship on the strait.'],
    ['The last body','Seven towers. One signal. Mina is holding the channel open from inside the throne. Break the machine, then watch the blade. The Emperor has kept one body for himself.']
  ];
  const district=i=>i>=7?'The Sunken Empire':'Rain District';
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
    'A blue lamp from the last train.','A face cast in unfinished gold.'
  ];
  // The stored skill keys and wallet remain compatible with earlier saves.
  const arts=[
    ['heart','Mended silk',[23,52],'Maximum hearts',r=>5+r,'Gain one heart per rank. Your new heart starts full.',
      'M16 27 Q1 16 4 9 Q8 2 16 9 Q24 2 28 9 Q31 16 16 27Z M7 16H12L15 12L17 20L20 16H25'],
    ['power','Folded steel',[34,76],'Three-cut combo damage',r=>['2 / 2 / 3','2 / 2 / 4','2 / 3 / 4'][r],'Rank I adds 1 damage to the third cut. Rank II also boosts the second cut. Single strikes stay unchanged.',
      'M10 20L26 4L24 11L13 23 M7 17L16 26 M4 28L10 22 M7 26L5 24 M15 8L10 13 M22 16L17 21'],
    ['focus','Still water',[26,58],'Maximum energy',r=>100+10*r,'Each rank adds 10 maximum energy and 2 energy per second. Arrows still deal 2 damage and cost 21 energy.',
      'M5 26Q24 29 27 6L5 26L4 22M27 6L22 5 M5 5L24 24M18 24H24V18 M5 9L9 5'],
    ['riposte','Red answer',[20,43],'Counter damage bonus',r=>'+'+r*2,'Strike within 0.65 seconds of a successful parry. The returning cut deals extra damage.',
      'M4 15Q5 5 16 5Q27 5 28 16Q28 26 17 28 M4 9V16L11 15 M20 11L12 19H21L15 25'],
    ['flow','Undertow',[15,45],'Energy per parry',r=>28+10*r,'Earn energy by parrying a blow or reflecting a projectile. Each rank adds 10 energy per parry.',
      'M3 18Q7 17 13 10Q20 1 27 11Q21 8 18 15Q16 21 28 18 M4 22Q10 18 16 22Q22 26 28 22 M9 26L13 26'],
    ['wind','Second wind',[32],'Midair dashes',r=>1+r,'Dash a second time before landing. Tap dash again after the first burst.',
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
    for(let i=profile.run.index<7?0:7;i<profile.run.index;i++){
      const ids=profile.run.ids;
      RainBook.collect({book:profile.book,run:{ids,index:i}})
    }
  }
  let streetStart=copyProgress(profile);
  function persist(){
    if(rehearsal)return;
    // Preferences and earned rewards may change without advancing the route.
    try{localStorage.setItem(secret,JSON.stringify({...profile,...streetStart}));storage=true}
    catch(_){storage=false}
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
  let elapsed=0,prev=0,count=0,rate=0,fps=0,stats=false,resolution=1,dirty=true;
  const scene=RainScene,sim=RainSim,input=RainInput;
  input.configure(profile.bindings);
  const zones=[0,6,1,2,3,4,5,7,8,9,10,11,12,13];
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
    resolution=min(window.devicePixelRatio||1,2560/max(r.width,1));
    scene.size(max(1,round(r.width*resolution)),max(1,round(r.height*resolution)));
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
  }
  function foot(){
    const el=ui.querySelector('.footer');
    if(!el)return;
    const pad=input.device==='pad';
    el.innerHTML='<span><b class="kbd">'+(pad?'D-PAD':'↑ ↓')+'</b> Navigate</span><span><b class="kbd">'+(pad?'A':'Enter')+'</b> Select</span>'+
      (back?'<span><b class="kbd">'+(pad?'B':'Esc')+'</b> Back</span>':'')+
      (storage?'':'<span>Session only · storage unavailable</span>');
  }
  function panel(id,html,items,prevPage=null,css='',selected=0,inspect=null){
    input.listen(null);
    crossing.hidden=true;
    stage.classList.toggle("epilogue",id==="win");
    mode=id;dirty=true;input.clear();menu=items;back=prevPage;focusItem=inspect;
    ui.innerHTML='<section class="screen '+css+'">'+html+'<nav></nav><div class="footer"></div></section>';
    const nav=ui.querySelector('nav');
    items.forEach(([label,action,price],i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=label;
      if(price){const value=document.createElement('span');value.className='price';value.textContent=price;b.append(value)}
      b.addEventListener('pointermove',()=>{if(selection!==i)choose(i)});
      b.addEventListener('click',()=>{if(menu===items){choose(i,false);activate()}});
      nav.append(b);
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
  function empireMenu(startAt=7,at=0){
    const trial=!startAt||!!profile.run||!profile.clears;
    const places=RainLevels.slice(startAt,startAt+7);
    const turn=()=>empireMenu(7-startAt,selection);
    const preview=slot=>{
      const i=startAt+slot, info=RainAtlas.info(i), ride=RainMachines.at(i);
      const gallery=ui.querySelector('.print');
      if(!gallery)return;
      gallery.innerHTML='<div class="postcard"><img alt="" src="'+info.photo+'"><div class="stamp">0'+(slot+1)+'</div><div class="port">'+
        '<span>'+info.name.toLocaleUpperCase('tr-TR')+'</span><strong>'+stories[i][0]+'</strong></div></div>'+
        '<div class="slot"><b><small>Street ride</small>'+ride.title+'</b><i><small>Lost name</small>'+RainSignal.stages[i][2]+'</i></div>'+
        '<p>'+info.hint+'</p>';
      ui.querySelector('.modeNote').textContent=(trial||slot)?'Practice   /   Your campaign stays safe':'Continue   /   Keep your upgrades'
    };
    panel('chapter',heading('Chapter '+(startAt?'II':'I'),district(startAt))+
      '<aside class="print"></aside><div class="modeNote"></div>'+
      '<div class="flip">←  '+district(7-startAt)+'  →</div>',
      places.map((l,i)=>[l.name,()=>empireStart(i+startAt,trial||i!==0),number(i)]),title,'reading routes'+(startAt?' empire':''),at,preview);
    ui.querySelector('.flip').onclick=turn;
  }
  function title(){
    if(rehearsal){Object.assign(profile,rehearsal);streetStart=copyProgress(profile);rehearsal=null;}
    if(state)Object.assign(profile,copyProgress(streetStart));
    stage.className='title';state=null;
    RainCity.prime?.(profile.run?.index??0);
    Sound.setScene(0,'title');Sound.pause(false);
    const list=[];
    if(profile.run)list.push(['Continue',()=>enter(false),number(profile.run.index)]);
    list.push(['New game',start]);
    list.push(['Rain District',()=>empireMenu(0),'I'],['The Sunken Empire',()=>empireMenu(7),'II']);
    if(profile.run)list.push(['Night workshop',()=>workshop(title),walletLabel()]);
    if(profile.book.length)list.push(['Passenger book',()=>albumScreen(title,profile.run?.index>=7?7:0)]);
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
  function keyLayout(from,slot=0,tip='Select an action, then press a key. A key already in use swaps the two actions.'){
    const actions={attack:'Strike',parry:'Parry',bow:'Bow',jump:'Jump',dash:'Dash',grapple:'Grapple',
      left:'Move left',right:'Move right',up:'Aim up',down:'Aim down',controls:'Field guide',mute:'Mute',fps:'Frame counter',atlas:'District map'};
    const list=Object.keys(actions).map((action,i)=>[actions[action],()=>{
      ui.querySelector('p').textContent='Press a new key for '+actions[action]+'. Esc cancels.';
      ui.querySelectorAll('.price')[i].textContent='…';
      input.listen(code=>{
        if(code){profile.bindings=input.bind(action,code);persist()}
        keyLayout(from,i,code===false?'That key is reserved. Choose a letter, number, arrow, Shift or Space.':undefined);
      });
    },input.keyName(action)]);
    list.push(['Reset keys',()=>{profile.bindings=input.configure();persist();keyLayout(from,Object.keys(actions).length,'Default keys restored.')}],['Back',from]);
    panel('keys',heading('Keyboard  /  Esc to pause','Key bindings')+'<p>'+tip+'</p>',list,from,'binds',slot);
  }
  function controls(from){
    const key=input.keyName;
    const withMouse=action=>key(action)+' / '+input.mouseLabels[action];
    const keys=input.device==='pad'?
      ['Left stick / D-pad','A × 2','B','RB / Y','X','RT','Right stick','LB','↓ + A','Menu','↑ + X','↓ + X','B then X','LB then X']:
      [key('left')+' / '+key('right'),key('jump')+' × 2',key('dash'),key('grapple'),withMouse('attack'),withMouse('bow'),'Mouse / Auto',withMouse('parry'),key('down')+' + '+key('jump'),'Esc',key('up')+' + Strike',key('down')+' + Strike','Dash then Strike','Parry then Strike'];
    const actions=['Move','Double jump','Dash','Grapple','Strike · hold for combo','Bow · hold to fire','Aim bow','Parry / reflect','Drop through','Pause','Overhead cut','Plunge in midair','Passing cut','Riposte'];
    const up=input.device==='pad'?'↑':key('up'),down=input.device==='pad'?'↓':key('down');
    const tactics=()=>panel('tactics',heading('Field guide   /   Both shores','Read the opening')+
      '<div class="keys">'+[
        ['Gold ↓','Overhead or plunge'],['Gold ↑','Strike in the air'],
        ['Gold →','Dash then strike'],['Marked ground','Get clear of the markers'],
        ['Board a ride','Hold '+up+' near a wheel'],['Leave a ride',input.label('dash')],
        ['Take a gift',up+' or '+down+' in a crossing'],['Find a ride',input.device==='pad'?'Pause · district map':key('atlas')+' · district map']
      ].map(([a,b])=>'<div>'+a+'<span class="kbd">'+b+'</span></div>').join('')+'</div>'+
      '<p class="micro">Land three different moves to fill the tulip. Dash through a foe to spend Bloom. Mix sword, bow, parry, aerial or passing cuts.</p>',[['Back',()=>controls(from)]],()=>controls(from),'guide');
    const guide=()=>panel('techniques',heading('Chapter II','Empire techniques')+
      '<div class="keys">'+[
      ['Run up a wall','Hold Up at a ledge'],['Closing cut','Up + Grapple · 18'],
      ['Lightning arrow','Down + Bow · 35'],['Blade storm','Down + Strike · full energy'],
      ['Slow time','Dash just before impact'],['Air counter','Parry in midair']
      ].map(([a,b])=>'<div>'+a+'<span class="kbd">'+b+'</span></div>').join('')+'</div>'+
      '<p class="micro">Run toward a wall to climb it. Aim the hook at a foe. Start Blade storm on the ground.</p>',[['Back',()=>controls(from)]],()=>controls(from),'guide');
    panel('controls',heading('Field guide',input.device==='pad'?'Xbox controller':'Keyboard & mouse')+
      '<div class="keys">'+actions.map((k,i)=>'<div>'+k+'<span class="kbd">'+keys[i]+'</span></div>').join('')+'</div>'+
      '<p class="micro">Strike while the hilt shines gold to riposte. Hold Up + Bow to target red knots or lanterns.</p>',[['Street tactics',tactics],['Empire techniques',guide],['Key bindings',()=>keyLayout(()=>controls(from))],['Back',from]],from,'guide');
    renderMenu=()=>controls(from);
  }
  function mute(){profile.muted=!profile.muted;Sound.mute(silent||profile.muted);persist()}
  function settings(from,slot=0){
    panel('settings',heading('Preferences','Settings')+'<p>Auto-aim chooses what to shoot first. Hold Up to pick a knot or lantern. Mouse and right stick aim freely.</p>',[
      ['Sound',()=>{mute();settings(from,0)},profile.muted||silent?'Off':'On'],
      ['Camera impact',()=>{profile.steady=!profile.steady;settings(from,1);persist()},profile.steady?'Off':'On'],
      ['Frame counter',()=>{stats=!stats;settings(from,2)},stats?'On':'Off'],
      ['Controller vibration',()=>{profile.noRumble=!profile.noRumble;settings(from,3);persist()},profile.noRumble?'Off':'On'],
      ['Wet reflections',()=>{profile.simpleLight=!profile.simpleLight;settings(from,4);persist()},profile.simpleLight?'Off':'On'],
      ['Music',()=>{
        profile.music=profile.music===0?100:profile.music-25;
        Sound.setMix('music',profile.music/100);settings(from,5);persist();
      },profile.music?profile.music+'%':'Off'],
      ['Bow priority',()=>{
        profile.enemiesFirst=!profile.enemiesFirst;
        if(state)state.enemiesFirst=profile.enemiesFirst;
        persist();settings(from,6);
      },profile.enemiesFirst?'Enemies first':'Knots & lanterns first'],
      ['Key bindings',()=>keyLayout(()=>settings(from,7))],
      ['Back',from]
    ],from,'preferences',slot);
    renderMenu=()=>settings(from,selection);
  }
  function walletLabel(){
    const available=arts.some(([key,,costs])=>costs[profile.skills[key]]<=profile.cash);
    return profile.cash+(profile.cash===1?' Token':' Tokens')+(available?'  ·  Upgrade ready':'');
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
        card.innerHTML=tokenMark+'<h3>Ferry Tokens</h3><p>Search rooftops, defeat patrols and check the map for a bonus trick on each street. Rewards pay once. New game resets your journey.</p>';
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
  function albumScreen(from=title,chapter=state?.index>=7?7:0,chosen=state?.index%7||0){
    const ids=Array.from(new Set([...profile.book,...(profile.run?.ids||[])]));
    const view={...profile,book:ids};
    const show=pos=>{
      const i=chapter+Math.min(pos,6);
      const found=RainBook.has(ids,i,'rescue');
      const [name,job,reply]=RainBook.people[i];
      const info=RainAtlas.info(i);
      const ride=RainMachines.at(i),signal=RainSignal.stages[i];
      const page=ui.querySelector('.reply');
      page.innerHTML='<img alt="" src="'+info.photo+'">'+
        '<small>'+number(i)+'　/　'+info.name.toLocaleUpperCase('tr-TR')+'</small>'+
        '<h3>'+(found?name+' · '+job:job)+'</h3>'+
        '<p>'+(found?reply:signal[3]+'. '+(RainLevels[i].bossKind?'Survive one fatal blow in the arena.':'Open the last seal early.'))+'</p>'+
        '<div class="bookLine">'+RainBook.marks(ids,i)+'</div>'+
        '<div class="tallies">'+[signal[2],ride.title,info.hint].map((t,n)=>'<span class="'+(RainBook.has(ids,i,['rescue','machine','flair'][n])?'punched':'')+'">'+t+'</span>').join('')+'</div>';
      if(found)RainFolk.stamp(page,i);
    };
    const turn=()=>albumScreen(from,7-chapter,Math.min(6,selection));
    const rows=RainLevels.slice(chapter,chapter+7).map((l,i)=>[l.name,()=>{
      const index=chapter+i,record=RainBook.people[index],m=RainSignal.stages[index],info=RainAtlas.info(index);
      const found=RainBook.has(ids,index,'rescue');
      const close=()=>albumScreen(from,chapter,i);
      const body=found?record[2]:(m[3]+'. '+(RainLevels[index].bossKind?'A recovered name shields you from one fatal hit in the arena.':'A recovered name releases the final seal on this street.'));
      panel('dispatch',heading(l.name+'   /   '+info.name,found?record[0]+' · '+record[1]:record[1])+'<p>'+body+'</p><p class="micro">Ride　·　'+RainMachines.at(index).title+'<br>Trick　·　'+info.hint+'</p>',[['Back to ledger',close]],close,'reading');
    }]);
    const backTo=()=>albumScreen(from,chapter,Math.min(6,selection));
    rows.push(['Lost & found',()=>journal(backTo),profile.album.length+' / 12']);
    rows.push(['Back',from]);
    panel('ledger',heading(district(chapter),'Passenger book')+
      RainBook.summary(ids,chapter)+'<aside class="reply"></aside><div class="flip">←  '+district(7-chapter)+'  →</div>',
      rows,from,'reading ledger'+(chapter?' empire':''),chosen,show);
    ui.querySelector('.flip').onclick=turn;
    [...ui.querySelectorAll('nav button')].slice(0,7).forEach((b,i)=>{
      b.innerHTML=RainBook.row(view,chapter+i);
      b.title=RainLevels[chapter+i].name;
    });
  }
  function journal(from=pause){
    const entries=memories.filter((m,i)=>m&&profile.album.includes('rain-'+i+'-relic'));
    panel('journal',heading('Memories  ·  '+entries.length+' / 12','Lost & found')+
      '<p>'+(entries.join('<br>')||'Look for blue tulips on the upper paths. Each holds a memory of the night the gate closed.')+'</p>',[['Back',from]],from,'reading memories');
  }
  let streetIndex=0;
  function openChart(){
    if(!state)return;
    mode='atlas';input.clear();menu=[];crossing.hidden=true;Sound.pause(true);
    inspectStreet(state.index);
  }
  function inspectStreet(index){
    streetIndex=(state.index>=7?7:0)+(index+7)%7;
    RainAtlas.draw(ui,state,profile,streetIndex,input,inspectStreet,play);
  }
  function quitStreet(){
    panel('quit',heading(district(state.index),rehearsal?'Leave practice?':'Leave this street?')+(rehearsal?'<p>Your campaign will resume exactly as you left it. Practice rewards stay here.</p>':'<p>You will restart at the street entrance with your remaining tokens and all purchased upgrades.</p>'),
      [['Cancel',pause],['Quit to title',title]],pause);
  }
  function pause(){
    if(!state)return title();
    Sound.pause(true);
    panel('pause',heading(district(state.index)+'  /  '+number(state.index),state.level.name)+'<p>'+state.level.subtitle+'</p>',
      [['Resume',play],['District map',openChart,input.device==='pad'?'':input.keyName('atlas')],['Night workshop',()=>workshop(pause),walletLabel()],['Story so far',()=>readStory(storyIndex())],['Passenger book',()=>albumScreen(pause)],['Controls',()=>controls(pause)],['Settings',()=>settings(pause)],['Quit to title',quitStreet]],play);
  }
  function play(){
    ui.replaceChildren();menu=[];back=null;mode='play';input.clear();Sound.pause(false);prev=performance.now();
    updateCrossing();
  }
  function enter(story){
    const run=profile.run;stage.className='';scene.clear();RainImpact.clear();
    Sound.pause(false);Sound.setScene(zones[run.index],'play');
    state=sim.create(run.index,profile.skills,emit);
    restoreStreet(run);
    cam=sim.camera(state,state.p.x-390,0);
    dirty=true;sim.update(state,{},.0001);

    if(!story){play();return}
    const [name,description]=stories[state.index];
    panel('story',heading(number(state.index)+' / '+state.level.name,name)+'<p>'+description+'</p>',
      [[state.index?'Continue':'Step outside',play],['Night workshop',()=>workshop(()=>showStory()),walletLabel()]],title,'reading');
  }
  function showStory(){enter(true)}
  function restoreStreet(run){
    RainJourney.restore(state,run);
    RainSignal.create(state,run);RainPatrol.setup(state);
    const chapter=run.index<7?0:7;
    state.passengers=[];
    for(let j=chapter;j<=run.index;j++)if(RainBook.has(run.ids,j,'rescue'))state.passengers.push(j);
    window.RainFinale?.create(state);RainBloom.create(state);
    state.paidMachine=run.ids.includes(RainMachines.at(state.index).id);
    state.enemiesFirst=!!profile.enemiesFirst;
    state.manifestCount=run.ids.filter(id=>id.endsWith('-manifest')).length;
    state.flair=run.ids.includes('rain-'+state.index+'-flair');
    if(state.post?.id&&run.ids.includes(state.post.id))state.post.open=true;
    for(const pick of state.level.pickups)if(run.ids.includes(pick.id))pick.taken=true;
  }
  function died(){
    const {falls,time}=profile.run;
    Object.assign(profile,copyProgress(streetStart));
    profile.run.falls=falls+1;
    profile.run.time=time;
    retryMenu();
  }
  function retryMenu(){
    panel('lost',heading(state.level.name+'  /  Attempt '+(profile.run.falls+1),state.index>=7?'Rise again.':'Still raining.')+
      '<p>Your tokens and upgrades are safe. Retry from the entrance and finish the street in one life.</p>',
      [['Retry street',()=>enter(false)],['Night workshop',()=>workshop(retryMenu),walletLabel()],['Main menu',title]],title);
  }
  function next(){
    const run=profile.run;
    RainBook.collect(profile);
    if(state.level.link){
      RainJourney.depart(state,run);
      cam-=state.level.link.origin;
      state=sim.cross(state,profile.skills,emit);
      run.index=state.index;
      restoreStreet(run);
      saveProgress();Sound.setScene(zones[run.index],'play');Sound.play('checkpoint');
      scene.toast(rehearsal?'PRACTICE':storage?'PROGRESS SAVED':'SESSION ONLY',number(run.index)+'  ·  '+state.level.name,1.8);
      return;
    }
    const finale=run.index===13;profile.run=null;if(!finale)profile.clears++;saveProgress();Sound.setScene(5,'win');Sound.play('win');
    const duration=Math.floor(run.time/60)+':'+String(Math.floor(run.time%60)).padStart(2,'0');
    const names=run.ids.filter(id=>id.endsWith('-manifest')).length;
    if(finale)return panel('win',heading('The Sunken Empire','First light')+
      '<p>The last blade falls. Mina pulls the register from the throne. Across the water, the hollow soldiers kneel. '+(names===3?'Three horns answer her signal. A fleet of empty ferries comes to carry the survivors home.':'A single ferry answers her signal. The way home is open.')+'</p><p class="micro">'+duration+'  ·  '+run.kills+' defeated  ·  '+run.parries+' parries</p>'+RainBook.epilogue(run.ids,7)+RainAtlas.ticket(run.ids,7),[['Return to title',title]],title,'reading');
    panel('win',heading('Rain District  /  Crossing '+profile.clears,'Both shores')+
      (names===3?'<p>One by one, the three pier lights turn green. A hundred passengers pour out of the dark. Mina hands you the last ticket. This time, you go with them.</p>':'<p>The gate rises. Mina sounds the horn twice. For the first time in thirty years, you step aboard without asking anyone for a ticket.</p>')+
      '<p class="micro">'+duration+'  ·  '+run.kills+' defeated  ·  '+run.parries+(run.parries===1?' parry':' parries')+
      '  ·  '+run.falls+(run.falls===1?' fall':' falls')+'</p>'+RainBook.epilogue(run.ids,0)+RainAtlas.ticket(run.ids),
      [['The Sunken Empire',()=>empireStart()],['Return to title',title]],title,'reading');
  }
  const sounds={rope:'rope',cargo:'cargo',bridge:'bridge',latch:'latch',crack:'crack',shatter:'shatter',nock:'nock',bell:'bell',spring:'spring',departure:'departure',arrival:'arrival',sheathe:'sheathe',dash:'dash',land:'land',step:'step',bow:'shoot',hook:'rail',parry:'parry',guard:'guard',heal:'heal',hurt:'hurt',relic:'perk',boss:'boss',victory:'bosskill',death:'die',exit:'door',seal:'seal',slam:'slam',phase:'phase',fire:'fire',swipe:'swipe'};
  function emit(type,d){
    const run=profile.run;
    if((type==='coin'||type==='relic')&&run.ids.includes(d.id))return;
    window.RainFinale?.event(state,type,d);
    if(type==='finale'){Sound.play('trick',d);return}
    if(type==='bloomReady'){Sound.play('nameSaved',d);return}
    if(type==='bloom'){Sound.play('trick',d);if(!profile.noRumble)input.rumble(.51,90);return}
    RainBloom.event(state,type,d);
    if(type==='machine'){
      if(run.ids.includes(d.id))return;
      state.paidMachine=true;
      const amount=d.perfect?4:2;
      emit('coin',{...d,amount});
      Sound.play('machine',d);
      scene.toast((d.perfect?'FLAWLESS':'FINISH')+'   ·   +'+amount+' FERRY TOKENS',state.machine.title+'   '+d.score+' / '+d.total,2.1);
      return;
    }
    if(RainJourney.event?.(state,type,d))return;
    if(RainSignal.event(state,type,d))return;
    if(type==='nameSaved'){
      if(!run.ids.includes(d.id))run.ids.push(d.id);
      state.journey.rescued++;
      if(!state.passengers.includes(state.index))state.passengers.push(state.index);
      scene.toast('NAME RECOVERED   ·   '+RainBook.name(state.index).toLocaleUpperCase('tr-TR'),d.unlocked?'The last seal is open.':d.ward?'One fatal blow in the arena will be blocked.':'Energy restored.',2.25);
      Sound.play('nameSaved',d);return
    }
    if(type==='lastFerry'){
      scene.toast('A LIFE RETURNED',RainBook.name(state.index)+' sent the boat back for you.',1.5); Sound.play('heal',d);return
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
    if(type==='windup'&&['collector','ferryman','janissary','cranequeen','basilisk','emperor'].includes(d.kind))Sound.play('windup',d);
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
      case 'seal':if(!d.local)scene.toast(d.left?'SEAL BROKEN':'ROUTE CLEAR','',1.15);break;
      case 'blocked':scene.toast('GATE SEALED','Defeat the guard with the gold mark.',2);break;
      case 'boss':Sound.setScene(zones[state.index],'boss');break;
      case 'victory':Sound.setScene(zones[state.index],'play');if(state.level.link)scene.toast('PASSAGE OPEN','',1.6);break;
      case 'rescue':scene.toast('BACK ON YOUR FEET','Jump again in the air, or dash to clear a gap.',2);break;
      case 'death':died();break;
      case 'exit':next();break;
    }
  }
  function command(action){
    if(mode==='boot')return;
    if((mode==='chapter'||mode==='ledger')&&(action==='left'||action==='right')){ui.querySelector('.flip').click();return}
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
    if(action==='device'){if(mode==='controls')renderMenu();else foot();return}
    if(action==='mute'){mute();if(mode==='settings')renderMenu();return}
    if(action==='fps'){stats=!stats;dirty=true;if(mode==='settings')renderMenu();return}
    if(mode==='play'){
      if(action==='pause')pause();
      if(action==='controls'){Sound.pause(true);controls(play)}
    }else{
      if(mode==='keys'&&(action==='left'||action==='right'))choose(selection+(action==='left'?-1:1));
      if(action==='up'||action==='down')choose(selection+(action==='up'?-1:1));
      if(action==='accept'||action==='jump')activate();
      if(action==='pause'||action==='dash')back?.();
      if(action==='controls'&&mode==='controls')back?.();
    }
  }
  let weatherTime=0;
  function frame(now){
    const raw=max(0,(now-prev)/1000),dt=min(raw,.067);prev=now;elapsed+=dt;
    rate+=raw;count++;if(rate>=.5){fps=round(count/rate);count=0;rate=0}
    input.poll();
    if(mode==='play'){
      const n=max(1,ceil(dt*120));
      for(let i=0;i<n&&mode==='play';i++){
        profile.run.time+=dt/n;
        scene.advance(dt/n);RainImpact.advance(dt/n);
        const keys=input.read(state.p,cam);
        RainJourney.advance(state,keys);
        const before=state;
        RainSignal.prepare(state,keys);
        sim.update(state,keys,dt/n);
        if(state===before){
          RainSignal.update(state,dt/n);
          window.RainFinale?.step(state,dt/n);
          RainBloom.step(state);
        }
      }
      if(state){
        if(mode==='play')updateCrossing();
        cam=sim.camera(state,cam,dt);
        if(!silent&&!profile.muted&&mode==='play')Sound.landmark(state.index,RainCity.landmark(state,cam),dt);
        dirty=true;
      }
    }
    if(mode==='play'||mode==='story')weatherTime=elapsed;
    if(mode==='win'||!state)scene.weather(elapsed,0,true);
    else if(dirty){scene.draw(state,cam,weatherTime,profile,stats?fps:0,mode==='play');dirty=false}
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()});
  window.addEventListener('resize',resize);
  input.init(stage,()=>mode==='play',command);
  resize();
  Promise.all([RainCity.ready,RainFoes.ready,Ronin.ready,RainPassage.ready]).then(async()=>{
    Sound.setMix('music',profile.music/100);Sound.mute(silent||profile.muted);
    // Submit the entire opening stack under the loading cover, including
    // the actor reflection, HUD and first patrol. No live event handler.
    const opening=sim.create(profile.run?.index??0,profile.skills);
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
        if(e.boss)trial.boss=e;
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

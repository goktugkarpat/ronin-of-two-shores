// Rendered only on opening the map or changing the inspected street.
(() => {
  'use strict';
  const stops=[[103,374],[233,260],[415,286],[542,148],[741,205],[785,365],[925,429]];
  const gold='#ffcd83',red='#ff5245',ice='#88ebee',milk='#fff2da',muted='#9aafbf';
  const photos=stops.map((_,i)=>{
    const name='map'+i+'.jpg';
    return window.RainTextures?.[name]||'rain/art/'+name;
  });
  let atlasBase;
  const routes=[
    'Dash on a moving tram to boost it.',
    'Dive from an awning to stun a patrol.',
    'Strike on the rail to hit a guard on exit.',
    'Parry a seal back at the Collector.',
    'Drop a glass pane onto a guard.',
    'Leap from one swinging pallet to another.',
    'Parry wave one. Up close, stop its echo too.'
  ];
  const routeIcons=[
   'M-12 3 Q0-15 12 3 L-12 3 M0-7V-10M0 3V10Q-4 14-5 9',
   'M-6-10H6M-6 9H6M0 9V13M-5-7Q-12 0-5 6H5Q12 0 5-7ZM-1-6V5',
   'M-8 7V-6Q-8-10-4-10H4Q8-10 8-6V7ZM-8 0H8M-4 4h1m6 0h1M-4 8L-8 12M4 8L8 12',
   'M-10-5L-4-2L0-10L4-2L10-5L8 6H-8ZM-7 10H7',
   'M-10-4L-5-10H5L10-4L0 11ZM-10-4H10M-4-4L0 11L4-4L0-10Z',
   'M0-5A3 3 0 1 1 .1-5V11M-6-2H6M-11 3Q0 19 11 3M-11 7V3H-7M11 7V3H7',
   'M-11 1L0-2L11 1L7 8H-7ZM-7-1V-7H7V-1M0-7V-11M-10 11H10'];
  const line=(d,c,w=1,extra='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+extra+'/>';
  const textAt=(x,y,str,size,c=milk,anchor='start',style='')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'" style="'+style+'">'+str+'</text>';
  const micro=(x,y,s,c=gold,a='start')=>textAt(x,y,s,15,c,a,'font-family:monospace;font-weight:bold;letter-spacing:2px');
  const titleAt=(x,y,s,size)=>textAt(x,y,s,size,milk,'start','font: bold '+size+'px Georgia,serif');
  function chart(){
    let seed=1917;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    let blocks='',lights='',wakes='',coast='M680 -40L665 44L621 73L619 99L587 129L576 189L551 215L550 242L502 267L466 351L435 369L435 394L361 423L336 472L268 490L211 575H-50V-40Z M835 -40L820 68L769 117L740 145L696 224L692 266L634 327L622 393L550 456L497 565H1050V-40Z';
    for(let y=-120;y<720;y+=32){
      for(let x=-200;x<1240;){
        const w=10+rand()*39,h=10+rand()*18;
        blocks+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+['#142837','#243744','#193143','#1b2c39','#253543'][Math.floor(rand()*5)]+'" stroke="#344456" stroke-width=".65"/>';
        if(rand()<.43)lights+=line('M'+x+' '+y+'h'+w*.38,rand()<.63?'#d89054':'#67dce5',1);
        x+=w+4+rand()*5
      }
    }
    for(let i=0;i<750;i++)wakes+=line('M'+(rand()*1030)+' '+(rand()*560)+'l'+(4+rand()*18)+' -2','#5ed7df',.65);
    let roads='';
    for(const d of ['M-40 303Q180 323 295 127T540 89L703 120','M55 510Q177 366 363 380L624 80','M110 0L296 175L509 236','M583 535L942 206L1040 48','M1000 510Q845 364 922 98L950 0','M-20 482L256 169L240 0','M710 305Q870 220 1040 384','M0 204Q204 188 402 300L458 465']){
      roads+=line(d,'#091720',11)+line(d,'#43505b',3)+line(d,'#c49259',1,'stroke-dasharray="1 9"')
    }
    const bridge='M562 151L733 204';
    return `<defs>
      <clipPath id="shore"><path d="${coast}"/></clipPath>
      <clipPath id="mapbox"><path d="M0 0H1018V550H0Z"/></clipPath>
      <linearGradient id="water" x2="0.42" y2="1"><stop stop-color="#071827"/><stop offset=".55" stop-color="#0c4152"/><stop offset="1" stop-color="#061622"/></linearGradient>
      <radialGradient id="shade"><stop offset=".48" stop-color="#040d17" stop-opacity=".05"/><stop offset="1" stop-color="#020915" stop-opacity=".84"/></radialGradient>
      <linearGradient id="shadeR" x2="0" y2="1"><stop stop-color="#05101d" stop-opacity=".03"/><stop offset=".6" stop-color="#06111e" stop-opacity=".1"/><stop offset="1" stop-color="#06111e"/></linearGradient>
      <filter id="bloom" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
      </defs><g clip-path="url(#mapbox)"><rect width="1020" height="550" fill="url(#water)"/><g opacity=".23">${wakes}</g>
      ${[10,28,47].map(w=>line(coast,'#59bac6',w,'opacity=".08"')).join('')}
      <g clip-path="url(#shore)"><rect width="1020" height="550" fill="#0a1927"/><g transform="rotate(-23 500 270)">${blocks}<g opacity=".5">${lights}</g></g>${roads}</g>
      ${line(coast,'#53929b',2)}${line(bridge,'#06101b',27)}${line(bridge,'#8b8080',21)}${line(bridge,'#16222c',18)}
      ${line('M593 144l-10 33M690 174l-10 33','#d18266',5)}
      <rect width="1020" height="550" fill="url(#shade)"/>
      <g transform="translate(541 345) rotate(-52)">${textAt(0,0,'THE STRAIT',16,'#93d5db','middle','letter-spacing:5px;font-family:Georgia')}</g>
      <g transform="translate(950 68)">${micro(0,-26,'N',gold,'middle')}<circle r="21" stroke="#b69767" fill="none"/><path d="M0-21L7 12L0 6L-7 12Z" fill="#edb674"/>${line('M-28 0H-14M14 0H28M0 14V27',gold)}</g>
      ${line('M48 46h33',red,3)}${micro(94,51,'NEW BOSPHORUS    /    01')}${titleAt(46,108,'Rain District',53)}
      </g>`;
  }

  const symbols={
    passage:['#85e7b4','M-8 8V-1A8 8 0 0 1 8-1V8H4V-1A4 4 0 0 0-4-1V8ZM-2 8H2','Hidden passage'],
    memory:['#72ceff','M0 4Q-9 3-9-7L-4-3L0-10L4-3L9-7Q9 3 0 4V11M0 10L-6 6M0 9L6 5','Memory'],
    boss:['#ff7568',routeIcons[3],'Boss']
  };
  const keepsakes=['Paper boat','Market token','Conductor’s whistle','Closing order','Tulip pattern','Shore photograph'];
  function badge(kind,x,y,name){
    const [c,d,label]=symbols[kind];
    return '<g data-mark="'+kind+'" transform="translate('+x+' '+y+')"><title>'+(name||label)+'</title><circle r="14" stroke="'+c+'" fill="#05101e"/>'+line(d,c,2,'class="ink" pathLength="1"')+'</g>';
  }
  // A street cat keeping the traveller company on the current marker.
  const catShape='<path d="M-7 0C-8.4-6-5-11-1-12C4-12 7.4-7 7 0Z"/><circle cx="-1" cy="-15" r="4.7"/><path d="M-5.4-16.6L-5-22.4L-1.7-19.2ZM3.4-16.6L3-22.4L-.3-19.2Z"/>';
  const catTail='M5.5-1.4Q13.5-1.2 12.6-9.5';
  const cat='<g class="cat" transform="translate(37 24) scale(1.38)" aria-hidden="true"><ellipse cx="1" cy=".6" rx="10" ry="1.8" fill="#02060c" opacity=".55"/>'+
    '<g class="ctail" fill="none" stroke-linecap="round"><path d="'+catTail+'" stroke="#86b4c6" stroke-width="3.5" opacity=".7"/><path d="'+catTail+'" stroke="#03070d" stroke-width="2.3"/></g>'+
    '<g fill="#86b4c6" stroke="#9cc9da" stroke-width="1.2" stroke-linejoin="round" opacity=".85">'+catShape+'</g><g fill="#03070d">'+catShape+'</g>'+
    '<g class="ceye" fill="#ffb94d"><ellipse cx="-2.9" cy="-15.2" rx=".95" ry="1.15"/><ellipse cx=".9" cy="-15.2" rx=".95" ry="1.15"/></g></g>';
  const motion='@media(prefers-reduced-motion:no-preference){'+
    '.pulse{transform-box:fill-box;transform-origin:center;animation:apulse 2.6s ease-out infinite backwards}.pulse.b{animation-delay:1.3s}'+
    '@keyframes apulse{from{transform:scale(1);opacity:.8}to{transform:scale(2.15);opacity:0}}'+
    '.sel{animation:aglide .28s cubic-bezier(.2,.8,.2,1)}@keyframes aglide{from{transform:translate(var(--gx,0px),var(--gy,0px))}to{transform:none}}'+
    '.spin{transform-box:fill-box;transform-origin:center;animation:aspin 16s linear infinite}@keyframes aspin{to{transform:rotate(360deg)}}'+
    '.intro .ink{stroke-dasharray:1;animation:aink .8s ease-out backwards}@keyframes aink{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}'+
    '.intro .pin .rim{animation:arim .45s ease-out backwards}@keyframes arim{from{opacity:0}to{opacity:1}}'+
    '.bob{animation:abob 1.4s ease-in-out infinite alternate}@keyframes abob{to{transform:translateY(-3px)}}'+
    '.ctail{transform-box:fill-box;transform-origin:0% 100%;animation:atail 3.2s ease-in-out infinite alternate}@keyframes atail{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}'+
    '.ceye{transform-box:fill-box;transform-origin:center;animation:ablink 5.4s infinite}@keyframes ablink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}}';
  let shown=-1,opened=null;
  function marksFor(l,i,profile){
    const result=[],token=l.pickups[l.nicheToken],ids=profile.run.ids;
    if(token&&(ids.includes(l.id+'-passage')||ids.includes(token.id)))
      result.push({kind:'passage',x:token.x,y:l.crossings[l.niche].y,label:'Hidden passage'});
    const relic=l.pickups.find(p=>p.kind==='relic');
    if(relic&&profile.album.includes(relic.id))
      result.push({kind:'memory',x:relic.x,y:relic.y,label:keepsakes[i]});
    if(l.bossKind){
      const boss=l.encounters.find(e=>e.kind===l.bossKind);
      result.push({kind:'boss',x:boss.x,y:boss.y,label:l.bossKind==='collector'?'The Collector':'Iron Ferryman'});
    }
    return result;
  }
  function draw(ui,state,profile,selected,input,inspectStreet,play){
    const all=RainLevels.map((l,i)=>marksFor(l,i,profile)),marks=all[selected];
    const pad=input.device==='pad';
    const cur=state.index,l=RainLevels[selected],here=cur===selected,seen=selected<=cur;
    let s=atlasBase??=chart();
    const keep=!!ui.firstElementChild?.dataset?.atlas;

    for(let i=1;i<7;i++){
      const [x,y]=stops[i], [a,b]=stops[i-1];
      const d='M'+a+' '+b+['','l56 0L','l50 26L','l50 -51L','L','l0 115L','l50 0L'][i]+x+' '+y;
      s+=line(d,'#040b16',10)+(i<=cur?line(d,'#ff9632',10,'filter="url(#bloom)" opacity=".6"')+line(d,gold,4,'class="ink" pathLength="1" style="animation-delay:'+(i*.09).toFixed(2)+'s"'):line(d,'#bbd4d8',3,'stroke-dasharray="7 9"'))
    }
    stops.forEach(([x,y],i)=>{
      const on=i===selected,now=i===cur,c=now?milk:i<cur?gold:'#bfd4df',label=RainLevels[i].name;
      const ly=[54,-50,54,-50,-50,54,54][i],dx=i===6?-10:0;
      s+='<g class="pin" data-pin="'+i+'" transform="translate('+x+' '+y+')" role="button" aria-label="'+label+'">'+
       (now?'<circle class="pulse" r="24" fill="none" stroke="'+red+'" stroke-width="2.6"/><circle class="pulse b" r="24" fill="none" stroke="#ffb07a" stroke-width="1.2"/>':'')+
       (on?'<g class="sel"><circle r="34" fill="none" stroke="'+(now?red:gold)+'" stroke-width="2"/><circle class="spin" r="30" fill="none" stroke="'+milk+'" stroke-dasharray="1 7"/></g>':'')+
       '<circle class="rim" r="23" fill="'+(now?'#ba202d':'#081624')+'" stroke="'+c+'" stroke-width="2" style="animation-delay:'+(i*.07).toFixed(2)+'s"/>'+line(routeIcons[i],c,2,'class="ink" pathLength="1" style="animation-delay:'+(.12+i*.07).toFixed(2)+'s"')+
       all[i].map((m,j)=>badge(m.kind,(j-(all[i].length-1)/2)*33,ly<0?56:-56,m.label)).join('')+
       textAt(dx,ly,label,20,on?milk:c,'middle','font-weight:700;paint-order:stroke;stroke:#07121e;stroke-width:6px')+
       (now?'<path d="M-41 -7V7L-32 0Z" fill="#ff5847"/>'+cat:'')+'</g>'
    });
    s+=line('M48 510h38',gold,4)+micro(98,515,'TRAVELLED',milk)+line('M261 510h40',muted,3,'stroke-dasharray="6 6"')+micro(312,515,'AHEAD',muted);
    s+='<image x="1018" y="-76" width="422" height="344" preserveAspectRatio="xMidYMid slice" href="'+photos[selected]+'"/><rect x="1018" width="422" height="268" fill="url(#shadeR)"/>'+line('M1018 0V550','#6c6457')+
     micro(1054,267,'STREET  0'+(selected+1)+'   /   07')+titleAt(1051,316,l.name,41)+textAt(1054,350,l.subtitle,20,'#c9d9df')+line('M1054 370H1404','#3a4856')+
     '<circle cx="1062" cy="396" r="6" fill="'+(here?red:seen?gold:muted)+'"/>'+micro(1082,402,here?'YOU ARE HERE':seen?'CLEARED':'UP AHEAD',here?'#ff7965':seen?gold:muted);
    const goal=state.cleared?'Next  /  Street exit':state.targetsLeft?'Seals left  /  '+state.targetsLeft:'Next  /  Boss arena';
    const stamped=profile.run.ids.includes('rain-'+selected+'-flair');
    s+=micro(1403,402,stamped?'BONUS EARNED':selected<cur?'BONUS MISSED':'BONUS  +1',stamped?ice:selected<cur?muted:gold,'end');
    s+=textAt(1054,434,here?goal:seen?'Street completed':l.bossKind?'Boss arena':'Two seals',20);
    const defeated=selected<cur||(here&&state.cleared);
    marks.forEach((m,j)=>{
      const y=463+j*32;
      s+=badge(m.kind,1067,y,m.label)+textAt(1091,y+6,m.label+(m.kind==='boss'&&defeated?'  ·  Defeated':''),18,symbols[m.kind][0]);
    });
    s+=line('M0 550H1440M48 744H1392','#384757')+micro(48,587,'0'+(selected+1)+'   /   '+l.name.toUpperCase())+micro(1052,587,'STREET EXIT',gold)+micro(1282,587,'GRAPPLE',ice);
    s+=badge('passage',492,581)+micro(515,587,'PASSAGE',symbols.passage[0])+badge('memory',680,581)+micro(703,587,'MEMORY',symbols.memory[0])+badge('boss',853,581)+micro(875,587,'BOSS',symbols.boss[0]);
    function exitIcon(x,y){return '<g transform="translate('+x+' '+y+')">'+line('M4 -6V-10H-8V10H4V6M-3 0H11M7 -4L11 0L7 4',gold,2)+'</g>'}
    s+=exitIcon(1031,582)+line('M1259 574l7 7-7 7-7-7Z',ice,2);
    const X=x=>50+1338*x/l.width,Y=y=>620+(y-120)*.212;
    for(const p of l.platforms){
      const x=X(p.x),y=Y(p.y),w=p.w*1338/l.width;
      if(!p.thin)s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+Math.max(0,730-y)+'" fill="#142836"/>';
      s+=line('M'+x+' '+y+'h'+w,p.thin?'#598891':'#90aaba',p.thin?2:3)
    }
    for(const [i,p] of l.crossings.entries()){
      if(i===l.niche&&!marks.some(m=>m.kind==='passage'))continue;
      const b=here?state.rides[i]:p;
      if(b.kind==='bridge'&&(!here||b.goneUntil>state.time))continue;
      s+=line('M'+X(b.x)+' '+Y(b.y)+'h'+b.w*1338/l.width,i===l.niche?symbols.passage[0]:'#538594',3);
    }
    for(const h of l.hooks)s+=line('M'+X(h.x)+' '+Y(h.y)+'l5 5-5 5-5-5Z',ice,1.7);
    s+=exitIcon(X(l.exit.x),Y(l.exit.y)-11);
    for(const m of marks){
      const x=X(m.x);
      s+=line('M'+x+' 626V'+Math.max(627,Y(m.y)),symbols[m.kind][0],1.5,'stroke-dasharray="3 3"')+badge(m.kind,x,613,m.label);
    }
    if(here){
      const x=X(Math.max(0,Math.min(l.width,state.p.x))),y=Math.min(710,Y(state.p.y));
      s+=line('M'+x+' '+(y+3)+'V729',red,1.5)+'<path class="bob" d="M'+x+' '+(y+4)+'l-10 15h20Z" fill="'+red+'" stroke="#ffdfad" stroke-width="1.6"/>'
    }
    s+=micro(48,785,pad?'D-PAD':'←  →',gold)+micro(137,785,'INSPECT STREET',milk)+(pad?'':micro(429,785,'HOME',gold)+micro(500,785,'MY LOCATION',milk))+ '<g class="pin" data-pin="exit"><rect x="1114" y="749" width="290" height="60" fill="transparent"/>'+micro(1254,785,pad?'B':input.keyName('atlas').toUpperCase()+' / ESC',gold,'end')+micro(1280,785,'RESUME',milk)+'</g>';
    // The route tip changes with the inspected street, not the current one.
    s+='<g transform="translate(725,779)" stroke="'+(stamped?ice:gold)+'" stroke-width="1.7" fill="none"><path d="'+(stamped?'M-9 0L-3 6L10-8':routeIcons[selected])+'"/></g>'+
      textAt(751,785,routes[selected],17,milk);
    ui.innerHTML='<svg viewBox="0 0 1440 810" style="background:#06111e;width:100%;height:100%;display:block" xmlns="http://www.w3.org/2000/svg"><style>.pin{cursor:pointer}.pin:hover .rim{stroke:white;stroke-width:4px}.pin:hover text{fill:white}'+motion+'</style>'+s+'</svg>';
    // Presentation only: first opening inks the marks in; later the ring glides from the last stop.
    const svg=ui.firstElementChild,was=opened===svg?.parentNode&&keep?shown:-1;
    if(svg?.classList){
      if(!keep)svg.classList.add('intro');
      const ring=svg.querySelector('.sel');
      if(ring&&was>=0&&was!==selected){
        ring.style.setProperty('--gx',(stops[was][0]-stops[selected][0])+'px');
        ring.style.setProperty('--gy',(stops[was][1]-stops[selected][1])+'px');
      }
      svg.dataset.atlas='1';opened=svg.parentNode;
    }
    shown=selected;
    for(const pin of ui.querySelectorAll('[data-pin]'))pin.onclick=()=>pin.dataset.pin==='exit'?play():inspectStreet(+pin.dataset.pin)
  }
  // The same seven seals as on the map, punched into the brass ticket
  // from the opening story. No additional save or unlock state.
  function ticket(ids){
    const earned=routeIcons.map((_,i)=>ids.includes('rain-'+i+'-flair'));
    const count=earned.filter(Boolean).length;
    const edge='M5 2H474L478 6V26Q464 36 478 46V66L474 70H5L2 66V46Q16 36 2 26V6Z';
    let s='<svg class="fare" viewBox="0 0 480 72" role="img" aria-label="'+count+' of 7 street tricks">'+
       '<style>@media(prefers-reduced-motion:no-preference){.fare .pring{transform-box:fill-box;transform-origin:center;animation:pring .5s ease-out both}@keyframes pring{0%{opacity:0;transform:scale(.9)}30%{opacity:.95}100%{opacity:0;transform:scale(1.75)}}}</style>'+
      '<defs><linearGradient id="brass" x2=".94" y2=".23"><stop stop-color="#d9a965"/><stop offset=".36" stop-color="#ffe2a3"/><stop offset=".63" stop-color="#edc282"/><stop offset="1" stop-color="#c5924e"/></linearGradient></defs>'+
      '<path d="'+edge+'" fill="url(#brass)" stroke="#ffe3ad" stroke-width="1.1"/>';
    for(let i=0;i<9;i++)s+=line('M22 '+(43+i*2.4)+'q60 -29 111 -6t105 -1t105 2t111 -6','#916037',.65,'opacity=".27"');
    s+=line('M15 21V8H465V21M15 51V64H465V51','#8c5626',1)+
       line('M111 4V69','#704226',1.5,'stroke-dasharray="2 4"')+
       textAt(61,30,'TRICKS',13,'#54321f','middle','font: 800 13px monospace;letter-spacing:2px')+
       textAt(61,54,count+' / 7',21,'#43251c','middle','font-weight:bold');
    for(let i=0;i<7;i++){
      const hit=earned[i],col=hit?'#802722':'#826442';
      s+='<g transform="translate('+(144+i*49)+',36) rotate('+(hit?[-7,4,-3,5,-6,2,-4][i]:0)+')"><g'+(hit?' class="punched" style="animation-delay:'+i*.073+'s"':'')+'>'+
        '<circle r="18" fill="'+(hit?'#932c21':'none')+'" stroke="'+col+'" stroke-width="1.4" '+(hit?'':'stroke-dasharray="3 3"')+'/>'+
        (hit?'<circle r="16.2" fill="none" stroke="#edc58d" stroke-width=".9"/>':'')+
        line(routeIcons[i],hit?'#ffe8b2':col,hit?1.95:1.4)+'</g>'+
        (hit?'<circle class="pring" r="18" fill="none" stroke="#fff3d2" stroke-width="1.6" opacity="0" style="animation-delay:'+(.16+i*.073).toFixed(3)+'s"/>':'')+'</g>';
    }
    return s+'</svg>';
  }
  window.RainAtlas={draw,ticket};
})();

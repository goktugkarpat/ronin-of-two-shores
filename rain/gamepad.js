/* Etched diagram for the controller workbench. Menu navigation is fixed:
   a bad combat binding must never make it impossible to change it back. */
(()=>{
  'use strict';
  const button=(i,x,y,r,type,label,color='#e7bf84')=>'<g class="pad-key '+type+'" transform="translate('+x+' '+y+')" data-pad="'+i+'" style="--ink:'+color+'">'+
    (type==='bar'?'<rect x="-30" y="-12" width="60" height="24" rx="10"/>':'<circle r="'+r+'"/>')+
    '<text y="1">'+label+'</text></g>';
  const stick=(i,x,y)=>'<g transform="translate('+x+' '+y+')"><circle r="39" class="well"/><circle r="33" class="rim"/>'+
    button(i,0,0,27,'stick',i===10?'LS':'RS')+'</g>';
  const pad=()=>'<svg viewBox="0 0 520 360" class="etch" role="img" aria-label="Xbox controller, selected button highlighted">'+
    '<defs><linearGradient id="casing" x1="0" x2=".23" y1="0" y2="1"><stop stop-color="#343c49"/><stop offset=".42" stop-color="#101e2c"/><stop offset="1" stop-color="#070f1d"/></linearGradient>'+
    '<pattern id="grip" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 0L9 9M0 9L9 0" stroke="#58788c" stroke-width=".55"/></pattern></defs>'+
    '<g fill="#0a1726" stroke="#8c7354" stroke-width="2">'+
    '<path d="M106 68L123 21Q164 5 166 24L180 65M414 68L397 21Q356 5 354 24L340 65"/>'+
    '<path d="M73 115Q74 45 130 38L184 42L209 70H311L336 42L390 38Q446 45 447 115"/>'+
    '<path fill="url(#casing)" stroke="#cc9a62" stroke-width="3" d="M170 61Q260 82 350 61Q411 43 441 96Q490 174 498 303Q496 344 462 344C411 344 412 241 340 245Q260 234 180 245C108 241 109 344 58 344Q24 344 22 303Q30 174 79 96Q109 43 170 61Z"/>'+
    '<path fill="url(#grip)" stroke="#273e50" d="M60 156Q81 222 151 221C99 266 89 337 58 337Q26 336 31 298Q38 205 60 156ZM460 156Q439 222 369 221C421 266 431 337 462 337Q494 336 489 298Q482 205 460 156Z"/>'+
    '<path d="M75 235L105 241L71 300L75 278L55 285ZM445 235L415 241L449 300L445 278L465 285Z" fill="#8d2036" stroke="#cc9058"/>'+
    '<path d="M88 81Q113 53 171 68M349 68Q407 53 432 81" stroke="#fdd38d" fill="none"/>'+
    '<circle cx="260" cy="101" r="22" fill="#351724" stroke="#d5a762"/>'+
    '<path d="M260 117Q235 104 247 89L256 100L260 86L265 100L274 89Q281 104 260 117Z" fill="#ea6347"/>'+
    '</g>'+
    button(6,140,22,0,'bar','LT')+button(7,380,22,0,'bar','RT')+
    button(4,124,52,0,'bar','LB')+button(5,396,52,0,'bar','RB')+
    button(8,217,130,15,'aux','▣')+button(9,303,130,15,'aux','☰')+
    stick(10,133,126)+stick(11,320,202)+
    '<g stroke="#698193" stroke-width="2" fill="#060f1b"><path d="M184 166H210V190H233V216H210V240H184V216H161V190H184Z"/></g>'+
    button(12,197,179,11,'cross','↑')+button(13,197,227,11,'cross','↓')+
    button(14,173,203,11,'cross','←')+button(15,221,203,11,'cross','→')+
    button(0,389,165,18,'face','A','#92e0af')+button(1,425,130,18,'face','B','#ff7669')+
    button(2,353,130,18,'face','X','#66b9ff')+button(3,389,95,18,'face','Y','#ffd265')+
    '</svg>';
  window.RainPadDiagram={pad};
})();

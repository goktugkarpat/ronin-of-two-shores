/* The passenger ledger is filled only at the end of a street.
   Practice owns a copy of the same ledger. */
(()=>{
  'use strict';
  // Name, trade and the trace that appears once their ticket has been saved.
  const people=[
    ['Nuri','Lamplighter','A blue lantern blinks twice over the old inn. Nuri is back on his rounds.'],
    ['Aya','Kite maker','Above the shutters, a little red kite tugs at a piece of butcher’s string.'],
    ['Ilyas','Switchman','A gloved hand moves the lever. The last local rolls out first.'],
    ['Sora','Clocksmith','The little clock over the toll desk ticks past 2:17.'],
    ['Leyla','Glass painter','A tulip opens in a window that had been dark since the fire.'],
    ['Kenji','Deckhand','Kenji catches the stern line. The whole pier leans in to pull.'],
    ['Ada','Bell keeper','Two bells across the water. This time a third answers.'],
    ['Orhan','Diver','A trail of bronze bubbles leads Mina past the first mine.'],
    ['Yuri','Garden guard','The sentry leaves a key in a hollow plane tree.'],
    ['İpek','Weaver','A thread runs from the broken loom to a hidden door under the square.'],
    ['Ren','Canal keeper','The bronze fish gives a final flick. Ren opens the sluice.'],
    ['Bora','Night driver','Three quick taps on the glass. The empty train has a driver again.'],
    ['Aslı','Foundry hand','A copper face drops from the mould. The one behind it is blank.'],
    ['Ekin','Signal child','The youngest voice on the line asks if the sun is always this bright.'],
    ['Azra','Garden clerk','Azra put a line through each empty space. Nobody can add a name to the evacuation roll.'],
    ['Tuna','Pattern cutter','Tuna turns the paper tulip over. On its back are the measurements of every man who wore your coat.'],
    ['Cem','Sailor','Cem pumps the last water out of the cabin and hangs a page of the old log up to dry.'],
    ['Derya','Sound engineer','Derya kept the discarded end of every broadcast on a spool above the arcade.'],
    ['Emi','Courier','There was no childhood in the file they gave her. Emi starts her own with a photograph of the morning sky.'],
    ['Can','Forester','Can lifts a sword from the roots. Even after the rust is gone he leaves the two words on the blade.'],
    ['Selim','Ticket inspector','The old man finds a paper ticket in his cuff. He has been keeping a seat for you.']
  ];
  // Older saves also hold 'machine' stamps. They stay in the file, unshown.
  const kinds=['rescue','machine','flair'],pages=['rescue','flair'];
  const key=(i,kind)=>'rain-'+i+'-'+kind;
  const has=(ids,i,kind)=>ids.includes(key(i,kind));
  function collect(profile){
    const {index,ids}=profile.run;
    const id=key(index,'crossed');
    if(!profile.book.includes(id))profile.book.push(id);
    for(const kind of kinds){
      const k=key(index,kind);
      if(ids.includes(k)&&!profile.book.includes(k))profile.book.push(k)
    }
  }
  const count=(ids,start,kind)=>people.slice(start,start+7).filter((_,i)=>has(ids,i+start,kind)).length;
  const glyphs=[
   'M3 12L10 23H30L37 12L20 17Z M11 14L20 4L28 14M20 4V16 M6 27Q10 25 15 27T25 27T35 27',
   'M20 3L24 12L35 13L27 19L29 29L20 24L11 29L13 19L5 13L16 12Z'
  ];
  function emblem(n){
    return '<svg viewBox="0 0 40 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="'+glyphs[n]+'"/></svg>'
  }
  function marks(ids,i){
    return pages.map((kind,n)=>'<span class="'+(has(ids,i,kind)?'punched':'')+'">'+emblem(n)+'</span>').join('')
  }
  function summary(ids,start){
    return '<div class="punchline">'+pages.map((kind,n)=>'<b>'+emblem(n)+['Names','Tricks'][n]+' <strong>'+count(ids,start,kind)+'/7</strong></b>').join('')+'</div>'
  }
  function row(profile,i){
    const l=RainLevels[i],found=has(profile.book,i,'rescue');
    return '<span class="pagePlace">'+l.name+'</span><span class="pageName">'+(found?people[i][0]:'—')+'</span><span class="punches">'+marks(profile.book,i)+'</span>'
  }
  function name(i){return people[i][0]}
  function epilogue(ids,start){
    const names=people.slice(start,start+7).filter((_,i)=>has(ids,start+i,'rescue'));
    const held=names.length, tricks=count(ids,start,'flair');
    const title=held===7?'Full passage':held?held+' '+(held===1?'name':'names')+' returned':'The night ferry';
    const row=held?names.map(p=>p[0]).join('   ·   '):'Find the paper boats to restore lost names.';
    return '<div class="answer"><b>'+emblem(0)+title+'</b><span>'+row+'</span><i>'+tricks+' / 7 tricks</i></div>'
  }
  window.RainBook={people,collect,summary,marks,row,epilogue,has,count,name};
})();


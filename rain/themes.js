/* RONIN OF TWO SHORES • the songbook.
   Melodies are scale degrees in a makam, tuned in fifty-third-octave commas.
   Token: degree, accidental (# b), ornament (~ mordent, / slide, * tremolo),
   then :length in sixteenths (2 if omitted). - is a breath, | a bar line.
   Chords: semitones above the tonic plus M m p(ower) s(us4) 7. Drums, bass and
   arpeggio lines are one character per sixteenth. Pure data plus a parser. */
(() => {
  'use strict';
  const makams={
    hicaz:[0,5,17,22,31,35,44],hicazkar:[0,5,17,22,31,36,48],nihavent:[0,9,13,22,31,35,44],
    huzzam:[0,5,14,19,31,36,48],saba:[0,8,13,18,31,35,44],kurdi:[0,4,13,22,31,35,44],
    huseyni:[0,8,13,22,31,39,44],karcigar:[0,8,13,22,27,39,44],nikriz:[0,9,13,26,31,39,44],
    neveser:[0,9,13,26,31,36,48],rast:[0,9,17,22,31,40,48],mahur:[0,9,18,22,31,40,49]
  };
  const pitch=(scale,degree,shift=0)=>{
    const i=degree-1,o=Math.floor(i/7);
    return scale[i-o*7]*12/53+12*o+shift;
  };
  /* Usul library. calm walks, mid watches, full fights. Upper case is the
     accent. Each line belongs to one drum; o opens the hat. */
  const usul={
    street:{
      calm:{bendir:'D.......t...t...',riq:'....x.......x...'},
      mid:{darbuka:'D.T...T.D...T.k.',kick:'X.......x.......',hat:'..x...x...x...x.'},
      full:{darbuka:'D.TkT.TkD.tkT.tk',kick:'X...X...X...X...',snare:'....X.......X...',hat:'x.X.x.X.x.X.x.Xo',riq:'..x...x...x...x.'}},
    rails:{
      calm:{clack:'X.......x.......',bendir:'D...t...d...t...'},
      mid:{clack:'X...x...X...x...',darbuka:'D.kkT.kkD.kkT.kk',kick:'x...x...x...x...',hat:'..x...x...x...x.'},
      full:{darbuka:'DkkkTkkkDkkkTktk',kick:'X...X...X...X.x.',snare:'....X.......X..x',hat:'xxXxxxXxxxXxxxXo',clack:'X.......X.......'}},
    toll:{
      calm:{kudum:'D.......D...T...',},
      mid:{kudum:'D...T.T.D...T...',kick:'X.........x.....',rim:'........x.......',hat:'..x...x...x...x.'},
      full:{kudum:'D.TTT.T.D.D.T.TT',kick:'X.....X...X.....',snare:'........X.......',hat:'x.x.X.x.x.x.X.xo',darbuka:'D...T.T.D.kkT...',rim:'....x.......x..x'}},
    pier:{ // 6/8, a hull against its ropes
      calm:{bendir:'D.....t.....',},
      mid:{bendir:'D...t.D.t...',kick:'X.....x.....',hat:'..x.x...x.x.'},
      full:{darbuka:'D.kkT.D.T.kk',bendir:'D.....D.....',kick:'X.....X...x.',snare:'......X.....',hat:'x.x.X.x.x.Xo',riq:'..x...x...x.'}},
    karsilama:{ // 9/8, two two two three
      calm:{darbuka:'d...t...d...t...t.',finger:'....x.......x.....'},
      mid:{darbuka:'D...T.k.D...T.k.T.',kick:'X.......x.........',hat:'..x...x...x...x.x.',finger:'....x.......x.....'},
      full:{darbuka:'D.kkT.kkD.kkT.T.Tk',kick:'X...X...X...X...x.',snare:'....X.......X...x.',hat:'x.X.x.X.x.X.x.X.Xo',riq:'..x...x...x...x.x.'}},
    aksak:{ // 9/8 the other way about, two three two two
      calm:{kudum:'D.......T.....T...',},
      mid:{kudum:'D...T.T...D...T...',kick:'X.........x.......',hat:'..x...x...x...x...',riq:'....x.........x...'},
      full:{darbuka:'D.kkD.T.kkD.kkT.kk',kick:'X...X.....X...X...',snare:'....X.........X...',hat:'x.X.x.X.X.x.X.x.Xo',kudum:'D...T.T...D...T...'}},
    curcuna:{ // 10/8, three two two three
      calm:{darbuka:'d.....t...d...t.....',finger:'......x.......x.....'},
      mid:{darbuka:'D...t.T...D...T...t.',kick:'X.........x.........',hat:'..x...x...x...x...x.'},
      full:{darbuka:'D.kkt.T.kkD.kkT.k.tk',kick:'X.....X...X...X.....',snare:'......X.......X.....',hat:'x.X.x.X.x.X.x.X.x.Xo',riq:'....x...x.....x...x.'}},
    horon:{ // 7/8, two two three, quick feet
      calm:{bendir:'D...t...d.t...',},
      mid:{davul:'D...t...D...t.',kick:'X.......x.....',hat:'..x...x...x.x.'},
      full:{davul:'D.t.t.t.D.t.tt',kick:'X...X...X..x..',snare:'....X.......X.',hat:'x.X.x.X.x.X.Xo',riq:'..x...x...x.x.'}},
    forge:{ // 7/8, three two two under the hammers
      calm:{anvil:'X.............',kudum:'D.....D...T...',},
      mid:{anvil:'X.........x...',davul:'D.....D...t...',kick:'X.....x.......',hat:'x.x.x.x.x.x.x.'},
      full:{anvil:'X.....x...X...',davul:'D..tt.D.t.D.tt',kick:'X..x..X...X...',snare:'......X.......',hat:'xxXxxxXxxxXxXo',tom:'....x.......xx'}},
    fog:{
      calm:{bendir:'D...............'},
      mid:{bendir:'D.....t.d.......',kick:'x.........x.....',rim:'........x.......'},
      full:{bendir:'D...t.D...D.t...',kick:'X.....X...X.....',snare:'........X.......',hat:'..x...x...x...x.',darbuka:'....T.k.....T.kk',tom:'.............xxx'}},
    march:{ // Mehter: the great drum speaks, the kettles answer
      calm:{davul:'D.......t...t...',},
      mid:{davul:'D...t.t.D...t...',nakkare:'D.TTD.T.D.TTD.T.',zil:'X...............'},
      full:{davul:'D...t.t.D.D.t...',nakkare:'D.TTD.TTD.TTDTTT',zilShut:'x...X...x...X...',kick:'X...X...X...X...',snare:'....X.......X...'}},
    dawn:{
      calm:{bendir:'D.......t...t...',finger:'....x.......x...'},
      mid:{darbuka:'D.T...T.D...T...',kick:'x.......x.......',riq:'..x...x...x...x.'},
      full:{darbuka:'D.TkT.TkD.tkT.tk',kick:'X...X...X...X...',snare:'....X.......X...',hat:'x.X.x.X.x.X.x.Xo'}}
  };
  // hall: room response. trim: measured level match, see tests/score.cjs.
  const songs={
    /* 0 • Rain Street. Hicaz on E. The city's own motif: one, five, five, six. */
    rain:{makam:'hicaz',tonic:64,bpm:116,meter:[4,4,4,4],usul:'street',hall:'street',
      calm:['ney','kanun'],fight:['saz','synth'],pad:'pad',
      bass:['1-------1-5-1---','1..1..1.1..1..5.','1.881.881.881.58'],arp:['0...2...3...2...','0.2.3.2.4.3.2.1.'],
      form:['X_','A0','X_','B1','C0','A2','X_','B2','A3'],
      A:['1:3 5:3 5 6 5 4 3 | 4:3 3:3 2 3~:6 - | 1:3 5:3 5 6 7 6 5 | 6:3 5:3 4 5~:6 - | 8:3 7:3 6 7 6 5 4 | 5:3 4:3 3 4 3 2:4 | 3 4 5 4 3 2 3 2 | 1~:10 -:6',
         '0M | 10m 0M | 0M | 1M 0M | 5m | 0M 1M | 0M 10m | 0M'],
      B:['8:6 9 10~:8 | 9:4 8:4 7 8:6 | 6:6 7 8~:8 | 7:4 6:4 5:8 | 4:4 5 6 7:4 6:4 | 5:4 6 5 4:4 3:4 | 2:6 3 4:4 3 2 | 3:4 2:4 1:8',
         '0M | 1M 0M | 5m | 10m 0M | 5m 10m | 0M | 1M 10m | 0M'],
      C:['-:4 5/:6 6:1 5:1 4 3 | 4 3:1 2:1 3~:8 -:4 | 5 6 7 8/:6 7:1 6:1 5 | 6:1 5:1 4:1 3:1 2:4 1~:8','0p | 0p | 0p | 0p']},
    /* 6 • Lantern Market. Nihavent on G, a nine-beat wedding step. */
    market:{makam:'nihavent',tonic:67,bpm:126,meter:[4,4,4,6],usul:'karsilama',hall:'street',
      calm:['kanun','ney'],fight:['kanun','kemence'],pad:'strings',
      bass:['1...5...1...5.....','1...8...1...5.8...','1.8.5.8.1.8.5.8.5.'],arp:['..0...2...0...3...','0.2.3.2.0.2.3.2.4.'],
      form:['X_','A0','B1','X_','A2','C1','B2','A3'],
      A:['5 6 5 4 5:4 3 4 5 | 4 5 4 3 4~:4 2 3 4 | 3 4 3 2 3:4 1 2 3 | 2 1 0# 2 1~:6 -:4 | 8:4 7 8 9 8 7 6 5 | 6:4 5 6 7 6 5 4 3 | 5 4 3 2 3 4 3 2 0# | 1:4 5 1 1:4 -:6',
         '0m | 10M | 8M | 7M 0m | 0m | 5m | 7M | 0m'],
      B:['10:4 9 8 9:4 8 7 8 | 9~:4 8 7 8:4 7 6 7 | 8:4 7 6 7:4 6 5 6 | 5:4 4 3 5~:4 -:6 | 3 3 5 5 8:4 7 6 5 | 4 4 6 6 9:4 8 7 6 | 5 7# 9 7# 8:4 9 8 7# | 8:4 5 8 8:4 -:6',
         '0m | 10M | 8M | 3M | 0m | 5m | 7M | 0m'],
      C:['5/:12 4 3 2 | 3*:8 2 1:8 | 4/:12 5 4 3 | 2*:8 0#:4 1:6','0m | 0m | 5m | 7M 0m']},
    /* 1 • Switchyard. Kurdi on A over the rail joints. */
    yard:{makam:'kurdi',tonic:69,bpm:128,meter:[4,4,4,4],usul:'rails',hall:'street',
      calm:['saz','bell'],fight:['saz','synth'],pad:'pad',
      bass:['1.1.1.1.1.1.1.1.','1.111.111.111.11','1.881.881.881.88'],arp:['0.0.2.0.3.0.2.0.','0123012301230124'],
      form:['X_','A0','X_','B1','A2','C0','B2','X_'],
      A:['1:1 1:1 5 4 5 3 4 2 3 | 1:6 - 1:1 2:1 3 2 1 | 1:1 1:1 5 4 5 6 5 4 3 | 4~:6 - 4:1 5:1 6 5 4 | 1:1 1:1 8 7 8 6 7 5 6 | 5~:6 - 5:1 6:1 5 4 3 | 4 3 2 3 4 5 3 2 | 1:8 -:8',
         '0m | 0m | 0m | 5m | 0m 8M | 0m | 10m 1M | 0m'],
      B:['5:6 4 3:4 4:4 | 5:4 8~:8 7:4 | 6:6 5 4:4 5:4 | 6:4 4~:12 | 3:6 4 5:4 3:4 | 2:4 4~:8 3:4 | 2:4 3:4 4:4 2:4 | 1:12 -:4',
         '0m | 0m | 8M | 5m | 3M | 10m | 1M | 0m'],
      C:['5 4:1 3:1 4~:12 | 3 2:1 1:1 2:4 3~:8 | 5 6:1 7:1 8/:12 | 7 6 5 4 3 2 1:4','0p | 0p | 0p | 0p']},
    /* 2 • Tollhouse. Hicazkar on D: a slow coin turned over and over. */
    toll:{makam:'hicazkar',tonic:62,bpm:98,meter:[4,4,4,4],usul:'toll',hall:'court',
      calm:['oud','ney'],fight:['oud','boru'],pad:'pad',
      bass:['1-------------5-','1-----1---1---5-','1..1..1.8.1.1.58'],arp:['0.......3.......','0..2..3...2.0.2.'],
      form:['X_','A0','B1','C0','X_','A2','B2'],
      A:['1:4 1 2 3:4 2 1 | 3:4 4 3 2:4 1:4 | 5:4 5 6 5:4 4 3 | 4:4 3 4 5~:8 | 8:4 7 6 7:4 6 5 | 6:4 5 4 5:4 4 3 | 4 3 2:4 3 2 0:4 | 1~:12 -:4',
         '0M | 0M 1M | 0M | 5m 0M | 5m 0M | 5m 0M | 1M 0M | 0M'],
      B:['5:6 6 7:4 8:4 | 9:4 8:4 7 6 5:4 | 4:6 5 6:4 7:4 | 8:4 7 6 5~:8 | 6:6 5 4:4 3:4 | 4:6 3 2:4 3:4 | 2 3 4 5 6:4 2:4 | 1:12 -:4',
         '0M | 1M 0M | 5m | 5m 0M | 5m 0M | 5m 0M | 1M | 0M'],
      C:['-:4 5/:4 6:1 5:1 4:1 3:1 4~:4 | 3:1 2:1 3 2~:6 - 1:4 | 5 6:1 7:1 8/:8 7:1 6:1 5 | 4 3 2~:4 1:8','0p | 0p | 0p | 0p']},
    /* 3 • Glass Alley. Nihavent on C sharp, ten beats of falling panes. */
    glass:{makam:'nihavent',tonic:61,bpm:122,meter:[6,4,4,6],usul:'curcuna',hall:'court',
      calm:['kanun','bell'],fight:['kanun','synth'],pad:'strings',
      bass:['1-----5---8---5-----','1...1.5...1...5...8.','1.8.1.5.8.1.8.5.8.5.'],arp:['0.2.3.4.3.2.4.3.2.3.','0.2.4.5.4.2.5.4.3.2.'],
      form:['X_','A0','X_','B1','A2','C0','B2'],
      A:['5 8 10 9 8 7:4 5 6 7 | 8~:6 5:4 4:4 3 4 5 | 4 6 8 7 6 5:4 3 4 5 | 6:6 4:4 3:4 2~:6 | 3 5 8 7 5 6:4 5 4 3 | 4:6 5 6 5:4 4 3 2 | 5 4 3 2 3 4:4 2 1 0# | 1:14 -:6',
         '0m | 0m | 5m | 5m 7M | 0m 8M | 5m 7M | 7M | 0m'],
      B:['10:6 9 8 9:4 10:6 | 8~:6 7 6 7:4 8:6 | 6:6 5 4 5:4 6:6 | 5~:14 -:6 | 8:6 9:4 10:4 11:6 | 12~:6 10:4 9:4 8:6 | 9:6 7#:4 8:4 9:6 | 8~:14 -:6',
         '0m | 8M | 5m | 7M | 0m | 3M 0m | 7M | 0m'],
      C:['12*:10 10*:10 | 9*:10 8*:10 | 6 5 4 5 6 8:10 | 7# 8 9 8 7# 5~:10','0m | 7M 0m | 5m | 7M']},
    /* 4 • Last Pier. Huzzam on D, a boat rocking in six. */
    pier:{makam:'huzzam',tonic:62,bpm:86,meter:[6,6],usul:'pier',hall:'street',
      calm:['ney','kemence'],fight:['kemence','synth'],pad:'strings',
      bass:['1-----5---..','1...1.5...8.','1.8.1.5.8.5.'],arp:['0..2..3..2..','0.2.3.4.3.2.'],
      form:['X_','A0','X_','B1','C0','A2','B2'],
      A:['5:6 4 5 6 | 5~:6 4:4 3 | 4:6 3 4 5 | 3~:9 -:3 | 6:4 7 8:4 7 | 6:4 5 6:4 5 | 4:4 3 4 3 2 | 1~:10 -',
         '0M | 0M 0m | 0M | 8M | 8M | 8M 0M | 0m | 8M'],
      B:['8/:6 9:4 8 | 7:4 8 6~:6 | 6:6 7:4 6 | 5~:12 | 5:4 6 5:4 4 | 3:4 4 5~:6 | 4:4 3 2:4 3 | 1~:12',
         '8M | 5m | 8M | 0M | 0M | 0m 0M | 8M | 8M'],
      C:['-:2 5/:4 6:1 5:1 4:4 | 3~:8 2 1 | 5 6:1 7:1 8/:8 | 7:1 6:1 5:1 4:1 3:2 1:6','8p | 8p | 8p | 8p']},
    /* 5 • The Ferry Gate. Huseyni on A, a Black Sea horon in seven. */
    gate:{makam:'huseyni',tonic:69,bpm:134,meter:[4,4,6],usul:'horon',hall:'street',
      calm:['kemence','ney'],fight:['kemence','zurna'],pad:'pad',
      bass:['1---1---5-----','1...1...5...1.','1.1.8.1.5.1.8.'],arp:['0...2...3.2...','0.2.3.2.4.3.2.'],
      form:['X_','A0','A2','B1','X_','C1','A2','B2'],
      A:['5 5 4 5 6 5 4 | 3 4 5 4 3 2 1 | 5 5 4 5 7 6 5 | 4:4 5:4 4~:6 | 8 8 7 8 7 6 5 | 6 6 5 6 5 4 3 | 4 4 3 4 3 2 1 | 1:4 1:4 -:6',
         '0m | 0m | 0m | 10M | 0m | 5M | 10M | 0m'],
      B:['1 3 5:4 5 4 3 | 4 3 4:4 2~:6 | 2 4 6:4 6 5 4 | 5 4 5:4 3~:6 | 8:4 7 6 7 6 5 | 6:4 5 4 5 4 3 | 4 3 2 4 3 2 0 | 1:8 -:6',
         '0m | 10M | 5M | 3M | 0m | 5M 0m | 10M | 0m'],
      C:['5/:8 6 5 4 | 5~:14 | 8/:8 7 6 5 | 4 3 2 1:8','0p | 0p | 0p | 0p']},
    /* 7 • Ghost Harbour. Saba on D, almost no floor under it. */
    harbour:{makam:'saba',tonic:62,bpm:80,meter:[4,4,4,4],usul:'fog',hall:'cistern',colour:'fogsignal',
      calm:['ney','oud'],fight:['ney','synth'],pad:'pad',
      bass:['1---------------','1-------1-----5-','1..1....1.1..8..'],arp:['0.....3.....2...','0..3..2.4..3..2.'],
      form:['X_','A0','X_','C1','B0','X_','A2','B2'],
      A:['3:6 4 3:4 2:4 | 1:4 2:4 3~:8 | 4:6 5 4:4 3:4 | 2:4 3 2 1~:8 | 5/:6 6 5:4 4:4 | 3:4 4 5 4~:8 | 3:4 4 3 2:4 3 2 | 1~:12 -:4',
         '3M | 0m | 0p | 0m | 3M | 0p | 0m | 0m'],
      B:['8/:8 7:4 6:4 | 7:4 6:4 5~:8 | 6:6 5 4:4 5:4 | 3~:16 | 5:4 6:4 7:4 8:4 | 7:6 6 5~:8 | 4:4 3:4 2:4 3:4 | 1~:12 -:4',
         '8M | 3M | 8M 0p | 3M | 3M | 3M | 0m | 0m'],
      C:['-:4 5:4 4~:8 | 3 4:1 3:1 2:4 1:8 | 5:4 6 5 4~:8 | 3:4 2:4 1:8','0p | 0p | 0p | 0p']},
    /* 8 • The Silent Palace. Mahur on F, gilded, with a minor draught. */
    palace:{makam:'mahur',tonic:65,bpm:108,meter:[6,4,4,6],usul:'curcuna',hall:'court',
      calm:['oud','kanun'],fight:['kanun','strings'],pad:'strings',
      bass:['1-----5---1---5-----','1.....5...1...5.....','1...1.5.8.1...5...8.'],arp:['0...2...3...2...4...','0.2.3.2.4.3.2.4.3.2.'],
      form:['X_','A0','B1','X_','A2','C0','B2'],
      A:['5:4 3 4:4 5:4 8~:6 | 7:4 6 5:4 4:4 3:6 | 4:4 2 3:4 4:4 6:6 | 5~:14 -:6 | 5:4 3 4:4 5:4 9~:6 | 8:4 7 6:4 5:4 4:6 | 3:4 4 2:4 3 2 0:6 | 1:14 -:6',
         '0M | 7M | 5M | 7M | 0M 2m | 5M 7M | 2m 7M | 0M 5m'],
      B:['5:6 6b:4 5:4 3b~:6 | 4:6 5:4 4:4 2:6 | 3b:6 4:4 3b:4 1:6 | 2~:14 -:6 | 5:6 6b:4 8:4 7b:6 | 6b:6 5:4 4:4 3b:6 | 4:4 3b 2:4 3b:4 0:6 | 1:14 -:6',
         '0m | 5m 7M | 8M | 7M | 0m 3M | 5m 0m | 5m 7M | 0m'],
      C:['8*:10 7b*:10 | 6b*:10 5*:10 | 4 5 6b 5 4 3b:10 | 2 3b 2 0 2 1~:10','0M 3M | 5m 0m | 5m 0m | 7M 0m']},
    /* 9 • Beneath the Crown. Zirgule on F sharp, silk over nine beats. */
    crown:{makam:'hicazkar',tonic:66,bpm:114,meter:[4,6,4,4],usul:'aksak',hall:'court',
      calm:['kemence','kanun'],fight:['kemence','kanun'],pad:'strings',
      bass:['1---5-----1---5---','1...5.....1...8...','1.8.5.8.5.1.8.5.8.'],arp:['0...2.3...2...3...','0.2.3.4.3.2.3.4.2.'],
      form:['X_','A1','B0','X_','C1','A2','B2'],
      A:['5 6 8:6 7 6 5 4 | 3 4 5~:6 4 3 2:4 | 3 4 6:6 5 4 3 2 | 3:4 2 1~:8 -:4 | 5 6 9:6 8 7 6 5 | 6 7 8:6 7 6 5:4 | 4 5 6:6 5 4 3 2 | 1~:14 -:4',
         '5m 0M | 0M 1M | 5m 1M | 0M | 1M 0M | 5m 0M | 5m 1M | 0M'],
      B:['8:4 9:6 8:4 7:4 | 6:4 7:6 6:4 5:4 | 4:4 5~:6 4:4 3:4 | 2:4 3:6 2~:8 | 5:4 8:6 7:4 6:4 | 5:4 6~:6 5:4 4:4 | 3 4 5 4 3 2 1 0:4 | 1~:14 -:4',
         '1M 0M | 5m 0M | 5m 0M | 1M | 0M 5m | 0M 5m | 0M 1M | 0M'],
      C:['5*:10 6:1 5:1 4 3:4 | 4*:10 3 2 1:4 | 8/*:10 9:1 8:1 7 6:4 | 5 4 3 2~:4 1:8','0p | 0p | 0p | 0p']},
    /* 10 • The Drowned Cathedral. Nikriz on C: chant, drone, falling water. */
    cathedral:{makam:'nikriz',tonic:60,bpm:76,meter:[4,4,4,4],usul:'fog',hall:'cistern',colour:'water',
      calm:['choir','oud'],fight:['choir','oud'],pad:'pad',
      bass:['1---------------','1-------5-------','1..1..1.5..5.1..'],arp:['0.......2...3...','0..2..3..2..4.3.'],
      form:['X_','A0','X_','B1','C1','A3','B2'],
      A:['1:8 2:4 3:4 | 2:4 1:4 1:8 | 3:6 4 5~:8 | 4:4 3:4 2:8 | 5:8 6:4 7:4 | 6:4 5:4 5:8 | 4:6 3 2:4 3:4 | 1:16',
         '0m | 0m | 0m | 2M | 0m 10p | 2M 0m | 2M | 0m'],
      B:['5 8 7 5 6 5 4:4 | 3 5 4 3 2~:8 | 5 8 7 5 9 8 7:4 | 6 7 6 5 4~:8 | 3 4 5 7 6:4 5:4 | 4 5 4 3 2~:8 | 1 2 3 4 5 4 3 2 | 1:12 -:4',
         '0m 2M | 0m 2M | 0m 7m | 2M | 0m | 2M | 0m 2M | 0m'],
      C:['-:4 5/:6 6:1 5:1 4:4 | 3:2 2:2 1:4 2~:8 | 5 6:1 7:1 8/:8 7:4 | 6 5 4 3 2:4 1:4','0p | 0p | 0p | 0p']},
    /* 11 • The Forgotten Line. Rast on D, a gallop with a bright third. */
    line:{makam:'rast',tonic:62,bpm:138,meter:[4,4,4,4],usul:'rails',hall:'street',
      calm:['saz','ney'],fight:['saz','zurna'],pad:'pad',
      bass:['1...1.1.1...1.5.','1..11..11..15..1','1.1.8.1.1.1.8.58'],arp:['0.2.0.3.0.2.0.3.','0.2.3.2.4.2.3.2.'],
      form:['X_','A0','B1','X_','A2','B2','C0'],
      A:['1:4 1 2 3:4 3 4 | 5~:4 4 3 4:4 2:4 | 2:4 2 3 4:4 4 5 | 6:4 5 4 5~:8 | 8:4 8 7b 6:4 5:4 | 6:4 6 5 4:4 3:4 | 4 5 4 3 2:4 3 2 | 1:4 1 1 1:4 -:4',
         '0M | 0M 7M | 2m | 5M 0M | 5M 0M | 5M 0M | 2m 7M | 0M'],
      B:['5:6 6 8:4 6:4 | 5:4 3:4 5~:8 | 4:6 5 6:4 4:4 | 3:4 1:4 3~:8 | 2:6 3 4:4 6:4 | 5:4 4 3 2~:8 | 2:4 4:4 3:4 2:4 | 1:12 -:4',
         '0M | 0M | 5M | 0M | 2m | 0M 7M | 2m 7M | 0M'],
      C:['5 6:1 5:1 4~:8 3 2 | 3 4:1 3:1 2~:4 1:8 | 5 6 7b 8/:10 | 7b 6 5 4 3 2 1:4','0p | 0p | 0p | 0p']},
    /* 12 • The Black Arsenal. Neveser on B, three two two under the hammers. */
    arsenal:{makam:'neveser',tonic:59,bpm:128,meter:[6,4,4],usul:'forge',hall:'street',
      calm:['oud','boru'],fight:['boru','synth'],pad:'pad',
      bass:['1-----1---1---','1...1.1...8...','1.11.11.8.1.8.'],arp:['0.....3...2...','0.2.3.0.2.0.3.'],
      form:['X_','A0','X_','B1','A2','C0','B2'],
      A:['1:4 1 4:4 3 2 | 1:4 1 5~:4 4:4 | 1:4 1 6:4 5 4 | 5 4 3 4:4 2:4 | 8:4 7 6:4 5:4 | 6:4 5 4:4 3:4 | 4 3 2 3 2 0:4 | 1:10 -:4',
         '0m | 0m 7M | 0m 8M | 7M | 0m 8M | 8M 0m | 7M | 0m'],
      B:['5:6 6~:8 | 5:6 4:4 5:4 | 3:6 4:4 5:4 | 5~:14 | 8:6 7~:8 | 6:6 5~:8 | 4:6 3:4 2:4 | 1:14',
         '0m 8M | 0m | 0m | 7M | 0m 7M | 8M 0m | 0p 7M | 0m'],
      C:['1:2 1:2 1:2 4~:8 | 1 1 1 6~:8 | 1 1 1 8/:8 | 7 6 5 4 3 2 1','0p | 0p | 0p | 0p']},
    /* 13 • The Emperor's Tomb. Rain Street's motif, slowed to stone. */
    tomb:{makam:'hicaz',tonic:64,bpm:88,meter:[4,4,4,4],usul:'toll',hall:'cistern',
      calm:['choir','ney'],fight:['choir','boru'],pad:'strings',
      bass:['1---------------','1-------1---5---','1..1..1.8..1..58'],arp:['0.......3...2...','0..2..3..4..3.2.'],
      form:['X_','A0','X_','B1','C1','A2','B2'],
      A:['1:6 5:6 5:4 | 6:4 5:4 4:4 3:4 | 4:6 3:6 2:4 | 3~:12 -:4 | 1:6 5:6 5:4 | 6:4 7:4 6:4 5:4 | 8:6 7:6 6:4 | 5~:12 -:4',
         '0M | 5m 0M | 10m | 0M | 0M | 5m 0M | 5m | 0M'],
      B:['8/:8 9:4 8:4 | 7:4 6:4 7~:8 | 6:8 7:4 6:4 | 5:4 4:4 5~:8 | 4:8 5:4 4:4 | 3:4 2:4 3~:8 | 2:4 3:4 4:4 2:4 | 1:16',
         '5m | 10m | 1M | 0M | 10m | 0M | 10m 1M | 0M'],
      C:['-:4 5/:6 6:1 5:1 4 3 | 4 3:1 2:1 3~:8 -:4 | 5 6 7 8/:6 7:1 6:1 5 | 6:1 5:1 4:1 3:1 2:4 1~:8','0p | 0p | 0p | 0p']},

    /* THE SIX. lift raises the tonic, pace the tempo, phase by phase. */
    collector:{boss:true,makam:'hicazkar',tonic:62,bpm:120,meter:[4,4,4,4],usul:'march',hall:'court',colour:'coins',
      calm:['kanun','boru'],fight:['kanun','boru'],pad:'strings',lift:[0,0,1],pace:[1,1.04,1.08],
      bass:['1.8.1.8.1.8.1.8.','1.881.881.881.88','1181118111811185'],arp:['0.2.0.3.0.2.0.3.','0.2.3.2.4.3.2.3.'],
      form:['A0','B1','A2','C1','B2','D_'],
      A:['1 1:1 1:1 8 1 7 1 6 5 | 1 1:1 1:1 6 1 5 1 4 3 | 1 1:1 1:1 5 1 4 1 3 2 | 3 2 1:4 0 1 2~:4 | 1 1:1 1:1 8 1 9 1 8 7 | 6 5 6 7 8~:4 6:4 | 5 4 3 2 3 4 3 2 | 1:4 1 1 1:8',
         '0M | 0M | 0M | 0M 1M | 0M | 5m 1M | 0M 1M | 0M'],
      B:['5~:8 6:4 5:4 | 4:6 3 4~:8 | 3:8 4:4 3:4 | 2:6 3 2~:8 | 5:4 6:4 7:4 8:4 | 9~:6 8 7:4 6:4 | 5:4 6 5 4:4 2:4 | 1:16',
         '0M | 5m | 0M | 1M | 0M 5m | 1M | 0M 1M | 0M'],
      C:['8:3 7:3 6 5~:8 | 6:3 5:3 4 3~:8 | 5:3 4:3 3 2~:8 | 0 1 2 3 4 3 2 0','0M | 5m 0M | 1M | 1M']},
    ferryman:{boss:true,makam:'kurdi',tonic:69,bpm:136,meter:[4,4,6],usul:'horon',hall:'street',colour:'foghorn',
      calm:['zurna','kemence'],fight:['zurna','kemence'],pad:'pad',lift:[0,0,2],pace:[1,1.04,1.09],
      bass:['1...1...1.1.5.','1.1.8.1.1.1.8.','11811181118118'],arp:['0...3...2...3.','0.2.3.2.4.3.2.'],
      form:['A0','A2','B1','D_','A3','B2','C1'],
      A:['1:4 1 2 3 2 1 | 5~:4 4 3 4 3 2 | 1:4 1 2 3 4 5 | 5b:4 4:4 3~:6 | 8:4 7 8 7 6 5 | 6:4 5 6 5 4 3 | 4 3 2 4 3 2 0 | 1:8 -:6',
         '0m | 0m 10m | 0m | 0m | 0m | 8M | 10m | 0m'],
      B:['5:8 6~:6 | 5:4 4:4 3:6 | 4:8 5~:6 | 4:4 3:4 2:6 | 3:8 4~:6 | 5:4 6:4 7:6 | 8:4 7:4 6 5 4 | 5:4 3 2 1:6',
         '0m 8M | 3M | 5m | 10m | 3M | 0m 3M | 8M | 1M 0m'],
      C:['8/:14 | 7:4 6:4 5~:6 | 6/:14 | 5 4 3 2 1:6','0m | 3M | 8M | 1M 0m']},
    janissary:{boss:true,makam:'huseyni',tonic:69,bpm:96.8,meter:[4,4,4,4],usul:'march',hall:'court',colour:'mehter',
      calm:['zurna','boru'],fight:['zurna','boru'],pad:'pad',lift:[0,0,2],pace:[1,1.033,1.24],
      bass:['1...5...1...5...','1.1.5.5.1.1.5.5.','1.188.181.188.18'],arp:['0...0...3...2...','0.0.3.0.2.0.3.2.'],
      form:['A0','B1','A2','D_','B2','A3'],
      A:['5:4 5 5 6:4 5:4 | 7:4 6 5 6:4 5:4 | 4:4 4 4 5:4 4:4 | 3:4 4 3 2~:8 | 5:4 5 5 8:4 7:4 | 6:4 5 6 7:4 5:4 | 4 5 4 3 2:4 3 2 | 1:8 1:4 -:4',
         '0m | 10M 0m | 5M | 0m 10M | 0m | 5M 0m | 5M 10M | 0m'],
      B:['8:6 7 8:4 9:4 | 10~:4 9 8 7:8 | 6:6 5 6:4 7:4 | 8:4 7 6 5~:8 | 8:6 7 8:4 9:4 | 10:4 11 10 9~:8 | 8 7 6 5 4 5 3 2 | 1:12 -:4',
         '0m | 3M 10M | 5M | 5M 0m | 0m | 3M 10M | 5M 10M | 0m'],
      C:['5/:8 6:4 5:4 | 4:8 5~:8 | 8/:8 7:4 6:4 | 5:4 4:4 2~:8','0m | 5M 0m | 0m 5M | 10M']},
    crane:{boss:true,makam:'nihavent',tonic:71,bpm:150,meter:[4,4,4,6],usul:'karsilama',hall:'court',colour:'silk',
      calm:['kemence','kanun'],fight:['kemence','kanun'],pad:'strings',lift:[0,0,1],pace:[1,1.04,1.08],
      bass:['1...5...1...5...8.','1.8.5.8.1.8.5.8.5.','1181158111811581.8'],arp:['0.2.3.2.4.2.3.2.3.','023423042342304234'],
      form:['A0','B0','A2','C1','B2','D_'],
      A:['1 3 5 8 7#:4 8 5 3 | 4 6 8 6 5~:4 4 3 2 | 1 3 5 8 9:4 10 9 8 | 7# 9 8 7# 8~:4 -:6 | 10 9 8 7 6:4 8 7 6 | 9 8 7 6 5:4 7 6 5 | 4 5 6 4 5 3 2 3 0# | 1:4 5 1 1:4 -:6',
         '0m | 5m 0m | 0m | 7M | 8M | 3M | 5m 7M | 0m'],
      B:['5/:12 6 5 4 | 3~:12 4 3 2 | 1:4 2:4 3:4 4 5 6 | 5~:12 -:6 | 8/:12 9 8 7# | 6~:12 7 6 5 | 4:4 6:4 5:4 7#:6 | 8~:12 -:6',
         '0m | 3M | 0m 5m | 7M | 0m | 5m | 5m 7M | 0m'],
      C:['8*:8 7#*:10 | 8*:8 9*:10 | 10*:8 9*:10 | 8 7# 8 9 7# 5:8','0m 7M | 0m 7M | 8M 7M | 0m 7M']},
    basilisk:{boss:true,makam:'karcigar',tonic:60,bpm:132,meter:[4,6,4,6],usul:'coil',hall:'cistern',colour:'coil',
      calm:['oud','choir'],fight:['oud','choir'],pad:'choir',lift:[0,0,2],pace:[1,1.04,1.09],
      bass:['1---1-----1---5-----','1.1.1.8.1.1.1.5.8.5.','11811811811181181158'],arp:['0...2.....3...2.....','0.2.3.2.4.0.2.3.4.2.'],
      form:['A0','B1','A2','D_','B3','C1'],
      A:['1:4 2 3 2 1:4 5 4 3 | 4~:4 3 2 3 2:4 1 0 1 | 1:4 2 3 4 5:4 6 5 4 | 5~:4 4 3 4 3:4 2:6 | 8:4 7 6 7 6:4 5 4 5 | 6:4 5 4 5 4:4 3 2 3 | 4 5 4 3 2 3 4 3 2 0 | 1:4 1:6 1:4 -:6',
         '0m 3m | 5M 10M | 0m 3m | 3m 10M | 5M 3m | 5M 10M | 5M 10M | 0m'],
      B:['5:10 4:10 | 3:10 4:10 | 5:10 6:10 | 5~:20 | 8:10 7:10 | 6:10 5:10 | 4:10 2:10 | 1:20',
         '3m 5M | 0m 5M | 3m 5M | 3m | 0m 10M | 5M 3m | 5M 10M | 0m'],
      C:['5:6 6:4 5:6 4:4 | 3:6 4:4 2:10 | 8:6 7:4 6:6 5:4 | 4 3 2 3 4 3 2:4 1:4','3m 5M | 0m 10M | 5M 3m | 5M 10M']},
    emperor:{boss:true,makam:'hicaz',tonic:64,bpm:124,meter:[4,4,4,4],usul:'march',hall:'cistern',colour:'mehter',
      calm:['boru','zurna'],fight:['zurna','boru'],pad:'choir',lift:[0,1,3],pace:[1,1.05,1.11],
      bass:['1.1.1.1.1.1.1.5.','1.881.881.881.58','1181118111811185'],arp:['0.2.0.3.0.2.0.3.','0123012301230124'],
      form:['A0','B1','A2','D_','B2','C1','A3'],
      A:['1 1 5:4 5 6 5:4 | 4 4 3:4 2:4 3~:4 | 1 1 5:4 5 6 7:4 | 6 6 5:4 4:4 5~:4 | 8 8 7:4 7 8 6:4 | 7 7 6:4 5 4 5:4 | 4 3 2 3 4 5 3 2 | 1:4 1 1 1:8',
         '0M | 10m 0M | 0M | 1M 0M | 5m | 10m 0M | 10m 1M | 0M'],
      B:['8/:8 9:8 | 10~:8 9:4 8:4 | 9:8 8:8 | 7:8 8~:8 | 6:8 7:8 | 8:8 7:4 6:4 | 5:4 6:4 4:4 2:4 | 1:16',
         '0M 1M | 0M | 1M 5m | 10m 0M | 1M 10m | 5m 10m | 0M 10m | 0M'],
      C:['1:3 5:3 5 6 5 4 3 | 4:3 3:3 2 3~:8 | 1:3 5:3 5 6 7 6 5 | 6:3 5:3 4 5~:8','0M | 10m 0M | 0M | 1M 0M']},

    /* The two shores at night, then at first light. */
    title:{makam:'nihavent',tonic:69,bpm:88,meter:[4,4,4,4],usul:'dawn',hall:'court',level:.5,
      calm:['ney','kanun'],fight:['ney','kanun'],pad:'pad',
      bass:['1-----------5---','1-----1-1-----5-','1..1..1.1..1..5.'],arp:['0...2...3...4...','0.2.3.4.3.2.4.3.'],
      form:['X_','A0','B1','A2','C0','X_','B2','A3'],
      A:['5/:6 6 5:4 3:4 | 4:6 5 4:4 2:4 | 3:6 4 5:4 8~:4 | 7:4 5:4 5:8 | 6:6 7 8:4 6:4 | 5:6 4 3:4 5:4 | 4:4 3 2 3 2 0#:4 | 1~:12 -:4',
         '0m | 5m | 3M | 3M | 8M | 0m | 5m 7M | 0m'],
      B:['8:6 9 10~:8 | 9:4 8:4 7:8 | 8:6 7 6:8 | 5~:16 | 6:6 5 4:4 6:4 | 5:6 4 3~:8 | 2:4 4:4 3:4 2:4 | 1:12 -:4',
         '8M | 10M | 5m | 7M | 5m | 0m | 7M | 0m'],
      C:['-:4 5/:6 6:1 5:1 4 3 | 4 3:1 2:1 3~:8 -:4 | 5 6 7 8/:6 7:1 6:1 5 | 6:1 5:1 4:1 3:1 2:4 1~:8','0p | 0p | 0p | 0p']},
    dawn:{makam:'mahur',tonic:67,bpm:96,meter:[4,4,4,4],usul:'dawn',hall:'court',level:1,
      calm:['kanun','ney'],fight:['ney','kanun'],pad:'strings',
      bass:['1-------5-------','1-----1-5-----8-','1..1..5.1..1..58'],arp:['0...2...3...4...','0.2.3.4.5.4.3.2.'],
      form:['A0','A2','B1','A3','X_'],
      A:['1:4 3:4 5:6 6 | 5:4 3:4 4~:8 | 2:4 4:4 6:6 5 | 5~:12 -:4 | 5:4 6:4 8:6 7 | 6:4 5:4 4:4 6:4 | 5:4 4 3 2:4 3 2 | 1~:12 -:4',
         '0M | 0M 5M | 2m | 7M | 0M | 5M | 0M 7M | 0M'],
      B:['8:6 9 10~:8 | 9:4 8:4 7:8 | 6:6 7 8:8 | 5~:16 | 6:6 5 4:4 6:4 | 5:6 4 3~:8 | 2:4 4:4 3:4 2:4 | 1:12 -:4',
         '0M | 7M | 5M | 0M | 2m | 0M | 7M | 0M'],
      C:['5:16 | 6:8 5:8 | 4:8 3:8 | 2:16','0M | 5M | 2m | 7s 7M']},
    crossing:{makam:'mahur',tonic:62,bpm:104,meter:[4,4,4,4],usul:'march',hall:'cistern',level:2,
      calm:['strings','ney'],fight:['choir','boru'],pad:'strings',
      bass:['1-------5-------','1-----1-5-----8-','1...1.1.5...1.58'],arp:['0...2...3...4...','0.2.3.4.5.4.3.2.'],
      form:['A2','B2','A3','X_'],
      A:['1:3 5:3 5 6 5 4 3 | 4:3 3:3 2 3~:8 | 1:3 5:3 5 6 7 8:4 | 6:3 5:3 4 5~:8 | 8:3 7:3 6 7 6 5 4 | 5:3 4:3 3 4 3 2:4 | 3 4 5 4 3 2 3 2 | 1~:16',
         '0M | 5M 0M | 0M | 5M 7M | 5M | 0M 7M | 0M 7M | 0M'],
      B:['8:6 9 10~:8 | 9:4 8:4 7:8 | 6:6 7 8:8 | 5~:16 | 6:6 5 4:4 6:4 | 5:6 4 3~:8 | 2:4 4:4 3:4 2:4 | 1:16',
         '0M | 7M | 5M | 0M | 2m | 0M | 7M | 0M'],
      C:['5:16 | 6:8 5:8 | 4:8 3:8 | 2:16','0M | 5M | 2m | 7s 7M']}
  };
  usul.coil={ // 5/8 twice, a tail that never lands where you expect
    calm:{bendir:'D...t.....D...t.....'},
    mid:{bendir:'D...t.D.t.D...t.D.t.',kick:'X.....x...X.....x...',riq:'....x...x.....x...x.'},
    full:{darbuka:'D.kkT.D.T.D.kkT.D.Tk',davul:'D.........D.........',kick:'X.....X...X.....X...',snare:'....X.....X...X.....',hat:'x.X.x.X.x.X.x.X.x.Xo'}};

  // III. Keep the street score on the same clock when an Immortal arrives.
  // The resonances are shared with the mechanisms in mortal-foley.js.
  usul.shuttle={
    calm:{bendir:'D.........t.....',clack:'..x..x....x..x..'},
    mid:{kick:'X.....x.X.......',clack:'..x..x....x..x..',riq:'....x.......x...'},
    full:{kick:'X..x....X..x....',snare:'....X.......X..x',clack:'..x..x....x..x.x',darbuka:'D..t..k.D..Tk.k.',hat:'..X...X...X...Xo'}};
  usul.reel={
    calm:{rim:'X.....x..x......',kudum:'D...........T...'},
    mid:{kick:'X.....x.X..x....',rim:'..x..x.......x..',hat:'..x...x...x...x.'},
    full:{kick:'X...X..xX...X...',snare:'....X.......X.x.',rim:'..x..x....x..x..',hat:'x.X.x.X.x.x.x.Xo'}};
  usul.keep={
    calm:{davul:'D.........t.....',bendir:'......T.....t...'},
    mid:{kick:'X.....x.X.......',davul:'D.....t...D.....',riq:'....x.......x...'},
    full:{kick:'X...X...X..xX...',davul:'D.....T.D....T..',snare:'....X.......X...',hat:'..x...x...x...xo'}};
  Object.assign(songs,{
    walls:{makam:'kurdi',tonic:50,bpm:112,meter:[4,4,4,4],usul:'keep',hall:'street',
      calm:['oud','boru'],fight:['saz','synth'],pad:'strings',
      bass:['1-----5---1-----','1..1..5.1---..5.','181.1.5.188.1.5.'],arp:['0.....1.3...2...','0.1..23.1.4..32.'],
      form:['A0','X_','B1','C0','A2','B3','X_','C2'],
      A:['1:4 2 1 5:6 - | 4 3 2~:4 1:6 - | 1:4 2 1 6:4 5:4 | 4:4 3 4 2:4 -:4 | 5:6 5 6 5 4 3 | 4:4 2 1 0:4 1:4 | 2 3 5:4 4:4 2:4 | 1:10 -:6',
         '0p | 1M 0m | 0m 8M | 5m 1M | 3M | 5m 10m | 1M | 0p'],
      B:['5 5 6 8 7:6 - | 5/:6 3 4 2 1:4 | 5 5 6 8 10:4 9:4 | 8~:6 5 4:4 2:4','3M | 5m 0m | 8M 3M | 0p 1M'],
      C:['- 1 0 1 - 4 3 2 | - 1 0 1 2:6 - | 5 3 2 1 5 6 4 2 | 1:4 -:4 1:4 -:4','0p | 1M | 0m 5m | 0p']},
    stitch:{makam:'nihavent',tonic:57,bpm:126,meter:[4,4,4,4],usul:'shuttle',hall:'street',
      calm:['kanun','saz'],fight:['kanun','kemence'],pad:'strings',
      bass:['1---5-----1-----','1..5..1.1..5..8.','1..85.1.1..85.88'],arp:['0..1..2.4..2..1.','0.21.43.0.21.34.'],
      form:['X_','A0','B1','A2','C1','X_','B2','C3'],
      A:['3 4:1 5:1 3 2 1:4 5:4 | 6 5:1 4:1 3 2 3~:6 - | 3 4:1 5:1 6 8 7:4 5:4 | 6:3 5:1 4 3 2:6 - | 4 5:1 6:1 5 4 3:4 1:4 | 2 3 4 2 0#:4 5:4 | 8 7:1 6:1 5 4 3 2 3 5 | 1~:6 - 1:4 -:4',
         '0m | 5m 0m | 8M 3M | 5m 7M | 5m 0m | 7M | 0m 7M | 0m'],
      B:['- 8 7:3 5:1 6~:8 | 4:6 3 2:4 0#:4 | - 6 5:3 3:1 4~:8 | 3:6 2 1:4 -:4','8M | 5m 7M | 5m | 0m'],
      C:['1:3 3:1 5 3 4:3 6:1 8 6 | 5 3 2 1 0#:4 -:4 | 3:3 5:1 8 5 6:3 8:1 9 6 | 5:4 4 2 1:8','0m 5m | 7M | 3M 5m | 0m']},
    winch:{makam:'saba',tonic:51,bpm:87,meter:[4,4,4,4],usul:'fog',hall:'cistern',
      calm:['strings','oud'],fight:['synth','saz'],pad:'pad',
      bass:['1---------5-----','1------.5-----1.','1---.51.8---5-1.'],arp:['0.......2.....3.','0...2.1.3...2.1.'],
      form:['A0','X_','B0','C1','B2','A3','X_','C0'],
      A:['1/:8 2 3 4:4 | 3~:8 -:4 1:4 | 0:6 1 3:6 2 | 1:10 -:6 | 5/:8 6 5 4:4 | 3:6 2 4:4 3:4 | 2:4 - 3 2:4 0:4 | 1~:12 -:4',
         '0p | 3M | 10s 3M | 0m | 8M | 3M 4p | 10m | 0p'],
      B:['8:6 7 6:4 5:4 | 3:8 2:4 3:4 | 6:6 5 4:4 2:4 | 1:8 -:4 0:4','8M | 0m | 4p 10m | 0p'],
      C:['1 1 -:4 3 4 3:4 | 2 2 -:4 5~:8 | 3 3 -:4 6 5 4:4 | 2:4 0:4 1:8','0p | 10m | 3M 4p | 0p']},
    ether:{makam:'rast',tonic:60,bpm:135,meter:[4,4,4,4],usul:'rails',hall:'street',
      calm:['kanun','ney'],fight:['kemence','synth'],pad:'strings',
      bass:['1---1-----5-----','1.51..5.1.51..5.','1.815.1.1.815.58'],arp:['0.1...3.2.1...3.','0.12.32.0.12.34.'],
      form:['B1','A0','C0','X_','A3','B2','A2','C1'],
      A:['- 5 3:3 2:1 3:4 1:4 | 0 1 2:4 5:6 - | - 5 6:3 5:1 8:4 7:4 | 6 5 4 3 2~:6 - | 4:3 6:1 4 3 5 3 1:4 | 5:3 8:1 5 3 4 3 2:4 | 3 4 5 6 5 3 2 0 | 1:6 - 5:4 -:4',
         '0M | 7M | 0M | 5M 7M | 5M 0M | 0M 7M | 5M 7M | 0M'],
      B:['1:3 2:1 3 5 - 4 3:4 | 1:3 2:1 3 5 - 6 5:4 | 4:3 5:1 6 8 - 7 6:4 | 5~:8 2:4 -:4','0M | 0M 9m | 5M | 7s 7M'],
      C:['8:4 - 5 6:3 8:1 6 5 | 3:4 - 4 5:6 3 | 4 2 6 4 5 3 2 0 | 1:6 - 1:6 -','0M 5M | 0M | 2m 7M | 0M']},
    tape:{makam:'neveser',tonic:54,bpm:128,meter:[4,4,4,4],usul:'reel',hall:'street',
      calm:['synth','oud'],fight:['synth','kanun'],pad:'pad',
      bass:['1--.1--.1--.1--.','1..1..1.5..5..1.','1.181.1.5.581.1.'],arp:['0.....2.1.....3.','0..2..3.1..3..4.'],
      form:['X_','A1','C0','B1','X_','A2','B3','C2'],
      A:['1:3 -:1 2 3 - 5 4 3 | 1:3 -:1 2 3 - 5 6 5 | 1:3 -:1 2 3 - 7 6 5 | 4 3 -:4 2:4 -:4 | 6 5 3 2 1:3 -:1 0:4 | 7 6 4 3 2:3 -:1 1:4 | 8 7 6 5 6 5 4 3 | 2:4 1:4 -:8',
         '0m | 0m | 0m 7M | 6p 7M | 8M 7M | 7M 0m | 8M 6p | 7M 0m'],
      B:['5:6 6 5 3 -:4 | 3:6 4 3 1 -:4 | 2:6 3 4 5 -:4 | 8:4 7:4 6 5 4:4','0m | 6p | 7M | 8M 7M'],
      C:['1 - 5 3 - 4 2 - | 2 - 6 4 - 5 3 - | 3 - 7 5 - 6 4 - | 5:3 4:1 3 2 1:4 -:4','0p | 6p | 7p | 0m']},
    canopy:{makam:'huseyni',tonic:55,bpm:79,meter:[4,4,4,4],usul:'toll',hall:'court',
      calm:['strings','ney'],fight:['saz','kemence'],pad:'strings',
      bass:['1-----------5---','1-----5-1-----5-','1-5-..1.1---..58'],arp:['0.....3.....2...','0.2...4.3...1.0.'],
      form:['A0','B1','X_','A3','C2','X_','C1','B2'],
      A:['-:4 1 2 4~:8 | 3:6 2 1:6 - | 4:6 5 6:4 4:4 | 5~:10 -:6 | -:4 6 5 4:8 | 2:6 3 1~:8 | 0 1 3 4 2:4 0:4 | 1:12 -:4',
         '0s | 0m | 5M | 7m | 5M | 0m | 10M | 0p'],
      B:['5/:8 8:4 7:4 | 6:6 4 5:6 - | 4~:8 2:4 3:4 | 1:6 0 1:4 -:4','7m | 5M 7m | 10M 0m | 0s 0m'],
      C:['- 6 5 4 - 5 3 1 | 2:6 1 0:8 | - 4 3 2 - 5 4 3 | 2:4 1~:8 -:4','5M 0m | 10M | 7m 5M | 10M 0m']},
    lens:{makam:'hicazkar',tonic:50,bpm:109,meter:[4,4,4,4],usul:'march',hall:'court',
      calm:['boru','kanun'],fight:['kemence','synth'],pad:'strings',
      bass:['1-----8-----5---','1..8..5.1..8..5.','1.858.1.1.858.15'],arp:['0..1..3.2..1..4.','0.2.4.2.1.3.4.3.'],
      form:['A0','C1','B2','X_','A3','B0','C2','B3'],
      A:['1:6 5 5:6 6 | 4:6 2 3:4 -:4 | 0 1 2 4 5:4 6:4 | 5~:12 -:4 | 6:6 5 8:6 7 | 5:6 4 2:4 -:4 | 4 3 2 1 0:4 2:4 | 1:12 -:4',
         '0M | 1M 0M | 1M 7M | 7M | 8M | 7M 1M | 1M 7M | 0p'],
      B:['- 8 7 6 5:4 2:4 | 3 5 4 2 1:6 - | - 5 6 7 8:4 9:4 | 8 7 6 5 4:4 2:4','8M 7M | 0M | 7M 1M | 8M 1M'],
      C:['5:3 6:1 5 3 1 2 3 4 | 5:3 6:1 5 2 1:6 - | 8:3 9:1 8 6 4 3 2 0 | 1~:8 -:8','0M 1M | 7M 0M | 5m 7M | 0p']},
    // First street motif, returned to a ferry at sunrise. Just the oud,
    // a reply on ney and a low string. The first phrase starts on the pier.
    homebound:{makam:'hicaz',tonic:64,bpm:80,meter:[4,4,4,4],usul:'dawn',hall:'street',
      calm:['oud','ney'],fight:['oud','ney'],pad:'strings',
      bass:['1---------------','1-------5-------','1-------5-------'],arp:['0...............','0.......2.......'],
      form:['A0','B1','X_','C2'],
      A:['1:4 5:4 5 6 5:4 | 4:4 2 3 1:8 | 1:4 5:4 5 6 7:4 | 6:4 4:4 5:6 - | 8:8 6 5 4:4 | 5:6 4 3:4 2:4 | 3 4 5 4 3:4 2:4 | 1:10 -:6',
         '0M | 1M 0M | 0M | 5m 0M | 5m | 0M 1M | 0M 10m | 0M'],
      B:['5~:8 6 5 3:4 | 2:6 3 1:8 | 4 5 6 7 8:8 | 5:6 - 4:4 2:4','0M | 1M 0M | 5m | 0M 1M'],
      C:['1:8 5:6 - | 5 6 4:4 3:8 | 4:4 2:4 3:6 2 | 1:12 -:4','0M | 5m 0M | 1M 0M | 0M']}
  });

  // Session numbers follow the audio track, not the campaign order.
  const streets=['rain','yard','toll','glass','pier','gate','market','harbour','palace','crown','cathedral','line','arsenal','tomb','walls','stitch','winch','ether','tape','canopy','lens'];
  const rivals={2:'collector',5:'ferryman',8:'janissary',9:'crane',10:'basilisk',13:'emperor'};
  const breath=new Set(['ney','zurna','boru','kemence','choir','strings','synth']);

  function readMelody(text,song){
    const bar=song.meter.reduce((a,b)=>a+b),scale=makams[song.makam];
    return text.split('|').map((part,index)=>{
      let at=0;const notes=[];
      for(const token of part.trim().split(/\s+/)){
        const m=/^(-(?!\d)|-?\d+)([#b]?)([~/*]*)(?::(\d+))?$/.exec(token);
        if(!m)throw Error('Unreadable note '+token+' in '+song.id);
        const len=+(m[4]||2);
        if(m[1]!=='-')notes.push({at,len,pitch:pitch(scale,+m[1],m[2]==='#'?1:m[2]==='b'?-1:0),
          turn:m[3].includes('~'),slide:m[3].includes('/'),roll:m[3].includes('*'),
          next:pitch(scale,+m[1]+1)});
        at+=len;
      }
      if(at!==bar)throw Error(song.id+' bar '+(index+1)+' holds '+at+' of '+bar+': '+part);
      return notes;
    });
  }
  const shapes={M:[0,4,7],m:[0,3,7],p:[0,7,12],s:[0,5,7]};
  function readChords(text){
    return text.split('|').map(part=>part.trim().split(/\s+/).map(c=>{
      const m=/^(\d+)([Mmps])$/.exec(c);if(!m)throw Error('Unreadable chord '+c);
      return {root:+m[1],shape:shapes[m[2]],kind:m[2]};
    }));
  }
  for(const [id,song] of Object.entries(songs)){
    song.id=id;song.steps=song.meter.reduce((a,b)=>a+b);
    // Strong steps, and the half-bar point where a second chord may enter.
    song.beats=[];let at=0;for(const n of song.meter){song.beats.push(at);at+=n}
    song.half=song.beats.find(b=>b>=song.steps*.4);
    song.parts={};
    for(const key of ['A','B','C'])song.parts[key]={bars:readMelody(song[key][0],song),chords:readChords(song[key][1])};
    for(const p of Object.values(song.parts))if(p.bars.length!==p.chords.length)throw Error('Uneven part in '+id);
    song.parts.X={bars:[[],[],[],[]],chords:song.parts.A.chords.slice(0,3).concat(song.parts.A.chords.slice(-1))};
    song.parts.D={bars:[[],[],[],[]],chords:[0,1,2,3].map(()=>[{root:0,shape:shapes.p,kind:'p'}])};
    song.drums=usul[song.usul];
    for(const [level,kit] of Object.entries(song.drums))for(const [k,line] of Object.entries(kit))
      if(line.length!==song.steps)throw Error(id+' '+level+' '+k+' line is '+line.length+' of '+song.steps);
    for(const line of [...song.bass,...song.arp])if(line.length!==song.steps)throw Error(id+' figure is '+line.length+' of '+song.steps+': '+line);
  }
  window.RainThemes={songs,streets,rivals,makams,breath,pitch};
})();

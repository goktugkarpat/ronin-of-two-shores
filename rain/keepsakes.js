/* Seven pocket-sized memories. Plates are inked once at 7× for the album.
 * All dimensions below are world pixels, measured from the pickup centre. */
(() => {
  'use strict';
  const density=7, size=64*density;
  const ink='#111423',cut='#312034',paperInk='#6b3c2e',glint='#ffe6a4',gold='#df9c45';
  const sea='#133752',water='#5de8e7',scarlet='#a22631';
  const plates=[];
  let grain;

  // Fibre and pigment in a single transparent glaze shared by all seven plates.
  function stock(){
    const tile=size/2,m=document.createElement('canvas');m.width=m.height=tile;
    const g=m.getContext('2d',{willReadFrequently:true}),data=g.createImageData(tile,tile),px=data.data;
    let seed=8143;
    function sample(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    for(let j=0;j<px.length;j+=4){
      const v=sample()-.55;
      px[j]=v>0?255:43;px[j+1]=v>0?211:18;px[j+2]=v>0?152:43;px[j+3]=Math.abs(v)*68;
    }
    g.putImageData(data,0,0);
    for(let j=0;j<1200;j++){
      g.fillStyle=sample()<.5?'#ffe5b426':'#1e0f3223';
      g.fillRect(sample()*tile,sample()*tile,1+sample()*9,.65+sample()*1.65);
    }
    return m;
  }
  function paint(id){
    const plate=document.createElement('canvas');plate.width=plate.height=size;
    const c=plate.getContext('2d',{willReadFrequently:true});
    c.scale(density,density);c.translate(32,32);
    c.lineJoin=c.lineCap='round';
    let seed=8547+id;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    function at(x,y,angle,fn,s=1){
      c.save();c.translate(x,y);c.rotate(angle);if(s!==1)c.scale(s,s);fn();c.restore();
    }
    function wash(x,y,u,v,...colors){
      const g=c.createLinearGradient(x,y,u,v);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    const brass=(x,y,u,v)=>wash(x,y,u,v,'#fff0a6','#c57227','#79331e','#eb9a35','#ffdf85','#9d4a23');
    function stroke(p,color,width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
    function fill(p,color,edge,width){
      if(color){c.fillStyle=color;c.fill(p)}
      if(edge)stroke(p,edge,width);
      return p;
    }
    function shape(d,color,edge,width=1){return fill(new Path2D(d),color,edge,width)}
    function line(d,color=ink,w=.42){stroke(new Path2D(d),color,w)}
    function oval(x,y,rx,ry,color,edge,width=.45){
      const path=new Path2D();path.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      return fill(path,color,edge,width);
    }
    function clip(p,fn){c.save();c.clip(p);fn();c.restore()}
    function patch(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
    function print(words,x,y,height,col,w,face='Georgia,serif'){
      c.fillStyle=col;c.font='bold '+(height*10)+'px '+face;c.textAlign='center';
      c.save();c.scale(.1,.1);c.fillText(words,10*x,10*y,10*w);c.restore();
    }
    // A scattering of chips in the paint and dry runs of the brush.
    function age(x,y,w,h,n,color,fleck){
      for(let j=0;j<n;j++){
        const a=x+random()*w,b=y+random()*h,r=.1+random()**4*.74;
        oval(a,b,r,.08+random()*r,random()<.76?color:fleck);
      }
    }
    function script(x,y,w,color=paperInk){
      let a=x,p='M'+a+' '+y;
      while(a<x+w-1){
        p+='q'+random()+' '+(-.2-random()*1.25)+' 1 '+(random()-.5)*.32;a++;
        if(random()<.18){p+='m.7 0';a+=.7}
      }
      line(p,color,.32);
    }
    function rivet(x,y,r=.8){
      oval(x,y+.18,r*1.15,r*1.15,ink);
      oval(x,y,r,r,brass(x-r,y-r,x+r,y+r));
      oval(x-r*.32,y-r*.45,r*.32,r*.22,glint);
    }
    function tie(d,w=1.6){
      line(d,ink,w+1);line(d,'#78202b',w);line(d,'#f45336',w*.53);line(d,'#ffb565',w*.14);
    }
    // The same blue tulip in every setting, made as a tiny enamel pin.
    function pin(x,y,rot=0,s=1){
      at(x,y,rot,()=>{
        const edge='M-.55 4.4L-.66 2.6Q-5 1.7-4.55-4.6L-1.82-2.44 0-6.27 1.75-2.47 4.58-4.6Q5.04 1.63.63 2.65L.51 4.44Z';
        line(edge,ink,2.1);
        shape(edge,wash(-3,-4,2.7,2.6,'#abffed','#31d9ed','#057898','#2ab9b5'),glint,.63);
        shape('M-4.08-3.86Q.34-1.47.14 2Q-3.93 1.14-4.08-3.86','#47f6f7');
        shape('M-.37.17L-.28-4.4 1-2.19Z','#bdfff1');
        line('M-.04 1.91Q.33-.84 2-2.4M.07 1.67Q-.18-.95-1.84-2.36','#063d68',.52);
        line('M-3.61-2.53Q-3.79-.27-2.4.52','#d3fff6',.63);
      },s);
    }
    function anchor(x,y,s,col,shade){
      at(x,y,0,()=>{
        const p='M0-4V4.9M-3.3-2.4H3.3M-5 .38Q-3.79 4 0 4.9Q3.87 4 5 .38';
        line(p,shade,1.48);line(p,col,.87);
        shape('M-5.86 1.76L-5.56-.9-3.32.4ZM5.86 1.76L5.56-.9 3.32.4Z',col,shade,.23);
        oval(0,-5.18,1.25,1.25,null,shade,1.47);oval(0,-5.18,1.25,1.25,null,col,.77);
      },s);
    }
    function certificates(){
      const sheet='M-14.4-20L-9-20.54-7-20 11-20.6 14-19.8 13.78-9 14.4-5.4 13.9 10 14.25 19 4 19.8 2 19.4-9.4 19.8-10.4 19.3-13.75 19.65-14.4 14.2-13.8 4.1-14.5 3Z';
      function page(tone,front){
        const p=shape(sheet,tone,ink,1.52);
        clip(p,()=>{
          shape('M-15-7L-4-16 4-20 0-7-14 1ZM-14 19L8-2 14-3 10 20Z','#ffedac41');
          shape('M-14-.1L11-3 15-2-16 2ZM-15-17L-9-16-7-22-16-23Z','#81311c2a');
          line('M-14 .4L12-2.7M-11.7 19L12 18.6','#fff7cc9e',.45);
          line(sheet,'#62221d77',2.65);
          age(-14,-20.2,29,40,133,'#79290f3a','#fffbc78e');
          line('M-12.8-18.38L11.91-18.7 12.2 17.1-11.7 17.9ZM-11.84-17.54L11.08-17.91 11.46 16.25-10.95 16.99Z',paperInk,.42);
          line('M-12-15L-9.33-17.4M8.67-17.6L11.7-14.7M-11 14L-8.16 16.7',scarlet,.61);
          oval(.1,-14.6,5.3,2.3,null,scarlet,.38);
          line('M-8-14.1L-4.05-14.45M4-14.45L8-14.68M-1.9-13.5L-.06-15.8 1.82-13.6Z',scarlet,.46);
          for(let j=front?3:0;j<6;j++)script(-9.35,-5.83+j*3.52,13+random()*5);
          if(front){
            patch(-10,-7,20,7.4,'#ebc57d');
            print('DEATH',0,-7.43,5.05,cut,19.4);
            print('CERTIFICATE',0,-4.08,2.96,cut,19.8);
            line('M-9-3H9M-7-2.3H7M-9 4H9',scarlet,.35);
            print('RONIN',-.5,2.93,4,scarlet,13.6);
            line('M-9 14.2Q-5.2 10.3-3.9 11.8C-3 13.6-11.68 16.67-5.42 11.37L-7.49 14.6Q-3 11.17-4.1 14.1L-.2 12.96M-9.55 15.09H1',sea,.52);
            shape('M6-20.4L9-16.8 14-14.1 14-20.48Z','#8c4523');
            shape('M6-20.32L8.85-15.4 14.14-14Z',wash(9,-20,11,-14,'#985029','#ffefbd'),paperInk,.44);
          }
        });
        line('M-14-17.5L-13.76-8M-12-19.86L5.43-19.72',glint,.75);
      }
      at(8,-.6,.43,()=>page(wash(-13,-20,14,12,'#ffdb8e','#d6873b','#70272a')));
      at(-7,-.4,-.46,()=>page(wash(-8,-19,8,20,'#eaa750','#c67d36','#ffc865','#854431')));
      at(-.4,.3,-.115,()=>{
        page(wash(-13,-18,11,17,'#efaa4c','#fff0b6','#efc780','#ffdf92','#c7813b'),true);
        shape('M3 11L.1 25 3.38 23 5.43 26.6 8.97 12 12.79 24.92 15 22 18.7 22.91 13 10Z',wash(2,11,17,22,'#d8441d','#681429','#c7252e','#fc623a'),ink,1.18);
        line('M5 14L3.3 21.8M11 12L14.98 21.23',gold,.56);
        at(8.7,10.11,.19,()=>{
          shape('M-7-2Q-5.8-4-5.9-5.39L-3.3-6.88Q.36-6 2.6-7.36L5.7-5.9 6.67-3 8-.23 7.29 3.52Q4.19 4.82 4 6.46L1.65 7.6-1.36 6.69-5 7-7.3 4-7.15 2.46-8.1 .5Z',wash(-4,-8,4.9,7.3,'#ff8155','#be2529','#771331','#ee381b'),ink,1.1);
          oval(.18,.13,5.57,5.51,'#95202c','#f87539',.68);
          oval(.12,.16,4.59,4.56,null,'#3f1527',.66);
          line('M-6.5-1Q-5.43-4.6-2.65-5.59M2.67 5.8L4 5.1','#ffab6f',.71);
          pin(.18,.62,-.04,.78);
        });
      });
    }
    function pattern(){
      // Three pleats of dyed pattern paper. A ripped seam still trails from the selvage.
      at(.8,.2,.31,()=>{
        shape('M-1.1 1L1.35-.82 1.87 24.6-.73 27Z',wash(-1,0,2,0,'#2a4d45','#f5d978','#56804e'),ink,1.33);
        shape('M-.17 23.98L-16.75 15.2-21 3.5-10.22 8.76-4.13 15.7ZM.73 21.81L6.54 8.54 18.22-.34 15.78 11.3Z',wash(-14,0,12,22,'#bfe390','#449986','#0b524e','#99ae49'),ink,1.4);
        shape('M-.17 23.04L-16.5 14.59-19.65 5.49ZM1.88 20.67L7.1 8.91 16.98 1.7Z','#143e49');
        line('M-20 4.7L-12 11.7-.66 23.37M1.63 20.59L17.38 1.33','#f7da79',.61);
        line('M-14 9L-12 11.75-14.95 10.98M11 9L13 7 12 10','#8dc079',.49);
        const bud=shape('M-16.7-21.45L-7.45-16.71-.75-27.35 7.42-16.2 16.3-21.4 14-5.17 6.38 4.06-.32 6.6-10.31 1.82-15.52-6.68Z',wash(-6,-24,8,5,'#fe7744','#cc1638','#690e2c','#bd2d25'),ink,1.86);
        clip(bud,()=>{
          shape('M-.6-26.88L-.52-5.31 8-15.36Z','#851430');
          shape('M-.6-26.88L-7.65-16.27-.52-5.31Z',wash(-7,-20,0,-10,'#ffb658','#ed3137','#ab1224'));
          shape('M-16.66-21.58L-5.86-15.91 6.52 4.23-10.86 2.5Z',wash(-12,-20,-3,2,'#ffcc63','#f65027','#ef1833','#8b0c28'));
          shape('M-16.73-21.61L-15.5-3.41-8.53 1.53Z','#981a2e');
          shape('M16.31-21.35L6-15.87-8.77 2.2-.1 6.41 7 4.08 13.8-5.19Z',wash(8,-20,-.6,6,'#ff9942','#f82e30','#b11a28','#630c32'),cut,.7);
          shape('M16-21L-6 1.49 6.11-15.45Z','#ffbc60');
          shape('M16-21L6.34 3.87 14.05-4Z','#8f182d');
          shape('M-10.31 1.82L-4.8-1.38 6.38 4.06-.32 6.6Z','#5a1f34');
          line('M-15.3-19.6L-6.1-14.9-.64-7.38M-6.48-16.49L-1.29-24.87M-15.21-16.22L-11.67-6.48M8.4 .79L12.8-5.39',glint,.62);
          line('M-12-11L-8.3-5.09-9.1-8.72M2.4-19.4L4.88-15','#5c1a333d',1.6);
          age(-16,-22,32,26,160,'#6a0c1f44','#ffdf9288');
        });
        line('M-3-23.36L-1.07-26.05 1.49-22.71M7.5-16L15.7-20.26',glint,.48);
        // Loose burgundy thread is caught on the final needle hole.
        tie('M11-4.1C26-10 28.9 1.28 22 4.4S14.88-7.77 23 2.7S21.3 17.59 15 16.87',.99);
        at(.42,-2.76,-.26,()=>{
          shape('M-12-2L-9-2.65 9.6-2.5 12.16-3.49 11.44-1.21 12.86.07 10 .19 11.16 2.1 4.1 2.6-9 2-11.2 2.7Z',wash(-11,0,11,1,'#b56832','#ffd584','#ffecaf','#c87d3c'),ink,.8);
          for(let j=0;j<12;j++)oval(-8.54+j*1.51,j%2?.51:-.44,.38,.48,'#5e3028');
          line('M-9-1.66L-5.22-1.38M7 1.9L10.81 1.31',glint,.5);
        });
        pin(-1,7,-.41,.89);
      });
    }
    function logbook(){
      at(0,-1,-.19,()=>{
        const cover='M-24-16Q-12-20 0-15Q10-19 23-15L25 17Q9 15 .2 20Q-13 15-24 18Z';
        shape(cover,wash(-24,-14,20,17,'#198395','#19416c','#121b32','#325579'),ink,1.9);
        line('M-22 17.4Q-11 15.1 .3 19.51Q10 15.58 23.6 16.28M-23.3 8V-14.4',gold,.82);
        shape('M-2.5 14L-4.58 25-1.32 22.6 1.27 25.93 2 16Z',scarlet,ink,1);
        line('M-1.71 15.76L-2.81 23.12','#ff8241',.57);
        shape('M-21-15Q-12-20 1-16Q11-19 21-16L23 14Q12 13 .2 17.3Q-11 13.2-22.1 15.2Z',wash(-5,10,-5,17,'#653125','#efc683','#ae5b2f'),ink,1.08);
        line('M.21 16.3Q11 12.8 21.72 13.11M-20.17 14.13Q-11.85 12.47-3.37 14.57',glint,.5);
        const leaf=shape('M-.34-16Q9.24-21.42 20-17.91L21.77 11.98Q11.7 10.66 .13 15.08Z',wash(0,0,21.1,-1,'#8d492b','#dc9b4d','#ffdd8f','#ffe9af','#ce7539'),cut,.96);
        clip(leaf,()=>{
          line('M.74-15Q10.28-20.47 19.48-17M3.61 13Q13.42 10.09 21.74 11.11',glint,.63);
          print('BERTHS',10.9,-13.76,3.22,sea,15.4);
          for(let i=0;i<18;i++){
            const y=-11.49+i*1.4;
            line('M2.75 '+y+'q7.15-1.96 16.78-1.3','#6a3434c2',i===0||i===17?.54:.26);
            if(i<17)patch(3.42,y+.3,.58,.44,sea);
          }
          line('M5.27-12L5.66 11.47M16.02-12.59L16.92 10.73',scarlet,.38);
          age(2,-18,19,29,99,'#bb4b1e45','#fffcd276');
        });
        const fly=shape('M-22.5-16.88Q-13.66-21.85-.34-16L.13 15.08Q-9 9.28-21.86 12.32Z',wash(-22,-19,-1,14,'#356f78','#13415c','#131c34','#276c72'),ink,1);
        clip(fly,()=>{
          shape('M-19-19Q-12-18-7-10L0 6V-20Z','#55c7b53a');
          line('M-20.7 10.32L-20.82-15.79Q-14-19-2.62-15.04L-2.1 11.86Q-11 7.65-20.7 10.32Z',gold,.57);
          oval(-11.74,-2.69,7.65,8.83,null,gold,.36);
          oval(-11.74,-2.69,7.22,8.21,null,'#ffa54b9e',.44);
          anchor(-11.6,-1.83,1.06,glint,'#593422');
          print('LOG',-12,-12.15,3.44,glint,13);
          print('17',-11.84,8.73,2.97,glint,6.5);
          age(-22,-19,21,33,177,'#0d0f2455','#fcd6696f');
        });
        line('M-.15 12.38L-.61-14.44','#6f452a',.69);
        for(let j=0;j<4;j++){
          const y=-12+j*7.65;
          line('M-2.47 '+y+'q2-2.26 4 .67',ink,1.48);
          line('M-2.47 '+y+'q2-2.26 4 .67',glint,.62);
        }
        for(const side of [-1,1]){
          c.save();c.scale(side,1);
          shape('M16.97 16.87L24.86 9.13 25.26 17.7Z',brass(19,16,24,11),ink,.9);
          rivet(23.25,15.56,.75);c.restore();
        }
        pin(19,12.78,.35,.97);
      });
    }
    function voice(){
      at(-4,-4,-.17,()=>{
        const film='M-9.47-16.5C-35.42-6.2-21 25.25-1 23.46S27.19 11.9 28.13 19.72C29.32 29.07 12.52 20.19 7 29.2';
        line(film,ink,4.4);line(film,'#953e23',2.57);line(film,'#ff9d53',.65);
        line('M-18 15.8Q-11.8 24.35-1.48 23.33M10 20.8L16 18.53',glint,.79);
        oval(-.37,.76,21.42,21.41,brass(-19,-8,20,18),ink,1.77);
        oval(0,0,20.42,20.43,null,glint,1.24);
        oval(0,0,18.87,18.87,wash(-17,-16,16,15,'#722d32','#181825','#593031','#080f20'),cut,1.85);
        for(let j=0;j<10;j++)oval(0,0,10+j*.91,10+j*.91,null,j%2?'#ff986d63':'#140e1caa',.41);
        const wheel=brass(-15,-14,15,17);
        oval(0,0,18.2,18.2,null,ink,4.17);
        oval(0,0,18.2,18.2,null,wheel,2.88);
        for(let j=0;j<5;j++)at(0,0,j*2*Math.PI/5,()=>{
          shape('M-6.5-18Q-1-16-5.2-5.4L4.6-4.3Q.4-14 6.6-17.86L4-19.55-2.7-19.7Z',brass(-4,-18,4,-6),ink,.72);
          line('M-5.67-18.27Q.11-15-4.36-6M-2.11-12.46L-.5-17.55',glint,.59);
          rivet(.26,-15.23,1.12);
          line('M6.75-12.47L9.21-10.73M7.53-14.28L10.35-12.11','#ffc2699c',.53);
        });
        oval(0,0,9,9,wheel,ink,.94);
        oval(0,0,7.52,7.52,sea,glint,.6);
        oval(0,0,5.89,5.89,wash(-4,-6,3,5,'#1db5aa','#176986','#15253f'),ink,.48);
        oval(0,0,2.97,2.97,ink,glint,.76);
        oval(-.68,.8,1.66,1.76,'#3c1d2b');
        line('M-19.55-.92Q-18.38-15.91-3.21-19.39M8-17.74L11-16.09',glint,1.12);
        at(13,12,.42,()=>{
          shape('M-8-5.11L10-5.07 10.21 4.85-7 5.2-10.7.4Z',wash(2,-5,2,5,'#ffdd78','#ffedb4','#c17537'),ink,1.24);
          print('04 s',2.22,2.6,7.38,cut,13.74);
          rivet(-7.16,.4,.88);
        });
        pin(-12.53,14.74,-.1,1.07);
      });
    }
    function transfer(){
      at(-.22,.4,-.21,()=>{
        at(1,1,.45,()=>{
          const under=shape('M-16.68-21.62L11-21.37 16-18.6 16.7 21-16 20Z',wash(-16,-21,15,20,'#cb6f31','#ffdaa2','#fa8844','#9a3728'),ink,1.58);
          clip(under,()=>{
            line('M-14-19H14V19H-14ZM-13-18H13V18H-13Z',scarlet,.52);
            for(let j=0;j<12;j++)script(-12,-16+j*2.77,22+random()*3);
            line('M14.91-17.22V17.45M-14.88 19.28H11.42',glint,.69);
          });
        });
        const front=shape('M-17.58-21.49L-10-21.35-8-21.85 16.78-21.3 16.6-4 17.24 9.54 15 15.7 8 21.94 2.02 21.94-.86 21.41-3 22.1-9.27 20.67-14.22 21.28-16 20.36-16.15 4.78-18-1.59Z',wash(-17,-22,15,21,'#3e92bd','#124f83','#15385d','#1d5b7f','#071e41'),ink,1.51);
        clip(front,()=>{
          shape('M-22-21L-12-22-9 3-12 22-20 22Z','#68bec34b');
          shape('M-10-16L11-21-14 14-16 0ZM-10 19L17-10 18 5Z','#94d1de16');
          line('M-10.66-19.38L14.71-19.46 14.04 18.75-9.69 18.25ZM-9.39-17.95L13.4-18.46 13.23 17.72-8.89 17.43Z','#9ae2e098',.38);
          line('M-11.69-22L-10.9 22M-9.8-9.31H14.62M-10 8.97H14.6M-6.08-11.71H10.65','#85cec7',.49);
          print('COPY',.12,-13.32,4.35,'#aed8e0',12.75);
          for(let j=0;j<4;j++)script(-7,11+j*1.86,17+random()*2,'#7bbace');
          for(let j=0;j<6;j++){
            const y=j*6.89-17.81;
            oval(-14.13+.14*j,y,1.25,1.61,'#cd7436','#a5ebdd',.47);
            oval(-14.2+.14*j,y-.48,1.18,1.04,'#673235');
          }
          at(2.7,.29,-.076,()=>{
            print('ONE',0,-3.07,5.82,'#e1dbc0',15);
            print('MORE',0,1.75,5.91,'#f3e7c4',20);
            print('LIFE',0,7.66,7.53,'#f4edbb',19);
            line('M-9-4.71L8.11-5.63M-6.08-3.6L5.98-6.21M-3-4.31L9-4.39','#1a3555cf',.69);
            line('M-7-4.93L3-5.63M-7-3.37L5-6.35','#eb8956ab',.38);
          });
          age(-16,-21,33,43,347,'#05143166','#89d8db77');
          line('M-15.6-.14L17.42-1.23M-7.44 22L3.06 17.4 13.12 15.54M17.39-3.34L15.2 15.46','#c0eee756',.44);
          line('M-11.63-20.45H12.91M15.96-20.31L15.78-13.74M-15.25 6.88L-15.09 19.54','#aceeed',.78);
        });
        shape('M7 21.98Q10.73 20.08 8.54 14.31Q14.72 15.54 17.41 9.21Q17.55 18.4 7 21.98Z',wash(11,13,15,17,'#dcf4dc','#6dbbd4','#296690'),ink,.85);
        const wire='M3-21.61C3-26.69 9.82-26.9 9.82-21.57V-14.25C9.82-10.59 5.61-10.23 5.61-14.8V-21';
        at(3.04,0,0,()=>{
          line(wire,ink,2.17);line(wire,brass(4.68,-24,8,-13),1.4);line(wire,glint,.44);
        });
        pin(-10.41,16,-.19,1.32);
      });
    }
    function sword(){
      at(1.5,3.7,-.68,()=>{
        tie('M-31.36 0C-34.65 8.21-28.67 9.51-24.63 7.58S-13.06 4.56-9.56 9.55Q-8.11 12-4.49 10',2.4);
        tie('M-32.35 .21C-41.05 4.94-23.35 9.54-18.5 15.1',1.3);
        const metal=shape('M-12-5.7Q7-4.55 18.17-6.71L21.71-6.77 24.41-7.5 32.3-8.7Q39-9.91 40.78-12.32Q37.54-2.86 29.81 1.71L26.19 1.69 24.77 3.11 20 4.16 18.86 3.62 16.37 4.62Q1 6.82-11.38 6.54Z',wash(3,-7,4.4,6.8,'#efb164','#692e24','#c76d31','#72362b','#253945','#91adb0'),ink,1.7);
        clip(metal,()=>{
          shape('M-11-3.35L14-3.88 33-7 41-12 33-2.58 7 3.11-11 3.15Z',wash(-9,-3,29,3,'#5b392f','#1c2d35','#754025','#10243a','#9a4b24'));
          shape('M-12 3.3Q27 3.14 41-12L41 3-9 9Z',wash(-5,3,29,-5,'#85adbe','#ffe0a4','#487487','#b0d2ca','#be6837','#feecb2'));
          line('M-8 3.11Q27 3.18 40.07-10.55',ink,.71);
          line('M-9 5.64Q23 5.63 29.98.59Q35-1.47 38.99-9.35M-8.77-4.96Q14.3-3.74 31.27-7.88',glint,.63);
          shape('M12-9L15-4 21-4.41 26-1 31-2 38-9 23-7Z','#bc4a1c74');
          for(let j=0;j<8;j++){
            const x=-4+j*5.44,y=-4.53-Math.max(0,x-13)*.17;
            age(x,y-2.32,4.55,4.71,24,'#72301cbe','#ec7327cc');
          }
          age(17,-5,15,10,92,'#97401ace','#f876288c');
          age(-9,2,33,4,76,'#82321b89','#f2c773');
          at(6.42,-.12,-.043,()=>{
            print('MINA LIVED',.2,1.63,5.58,ink,27.4);
            print('MINA LIVED',0,1.23,5.58,glint,27.4);
          });
        });
        shape('M-34.68-3.5Q-20.8-2.96-13.4-4.13V4.19L-34.98 3.65Z',wash(0,-4,0,4,'#ec9250','#892837','#361429'),ink,1.67);
        for(let j=0;j<4;j++)at(-31+j*4.18,0,0,()=>{
          shape('M-2-3.14L2 0-2 3.09-3.2-.06Z',sea,ink,.52);
          line('M-3-2.87L2.92 3.16M-2.3 3L1.39-2.84','#be3932',1.33);
          line('M-3-2.87L2.92 3.16M-2.3 3L1.39-2.84','#f4905b',.37);
        });
        shape('M-36.3-3.27L-32-4.3-31.6 4.33-35.36 4Z',brass(-34,-4,-34,4),ink,1.27);
        rivet(-34,.13,1.26);
        shape('M-15.62-5L-7.23-6.14-7.64 6.42-15.6 6Z',brass(-11,-6,-11,6),ink,1.05);
        shape('M-18.3-11.46Q-9.81-8.79-12.46-5.48L-12 5.3Q-8.52 8.19-8.36 11.87L-14 10.85Q-18.38 5.94-17.38-2.03Z',brass(-17,-9.94,-11.3,9.32),ink,1.4);
        line('M-17.57-10.11Q-13.14-8.08-14.29-4.11M-15.72 5.04Q-15 9.61-10.61 10.77',glint,.78);
        pin(-14.39,.74,.49,.95);
      },.87);
    }
    function passage(){
      at(-.48,.37,-.47,()=>{
        const card=shape('M-25.44-14.5L-14-14.37-12.2-13.95-10-14.54 13-14.58Q15.34-10.83 17.69-14.55L25.45-14.52 25.91-4.48C20.27-2.25 20.84 2.64 25.9 3.88L26.14 13.79 17.72 14.22Q15.23 10.49 13.27 14.34L-25.37 14.58-25.88 4.2C-19.21 2.52-20.72-2.74-25.76-4.62Z',wash(-13,-15,-9,14,'#e59839','#ffcf71','#ffe8a1','#ebaf52','#ba652d'),ink,1.81);
        clip(card,()=>{
          patch(15.5,-16,14,32,scarlet);
          patch(16.59,-11.8,6.39,23.35,'#e6542e');
          line('M-23.8-12.56H13V12.34H-23.8ZM-22.77-11.44H12.13V11.29H-22.77Z',sea,.57);
          line('M17.18-11.66H23.43V11.46H17.18Z',glint,.48);
          for(let j=-10;j<11;j+=2.18)oval(15.49,j,.46,.67,'#54311f','#ffd083',.24);
          const scene=shape('M-19-10.37H9V4.52H-19Z',wash(-8,-10,-8,6,'#ed6330','#ffac4d','#fff0a4'),sea,.65);
          clip(scene,()=>{
            oval(-4.2,-.88,6.04,6.18,'#ffe994','#a94d29',.44);
            for(let i=0;i<=12;i++)at(-4.2,-.88,i*Math.PI/12,()=>line('M-6.66 0H-18','#ffef9fba',.53));
            patch(-20,1.49,31,5,'#176871');
            shape('M-13.79-1.01H5.27L2.69 2.03H-10.4Z',sea);
            shape('M-11-1.38V-3.01H1.76V-1.38ZM-8.13-3.13V-4.76H-.84V-3.13Z',glint,sea,.59);
            patch(-6.62,-7.39,1.97,2.81,sea);
            patch(-6.62,-6.91,1.97,.57,scarlet);
            for(let j=0;j<6;j++)patch(-10+j*1.91,-2.72,1.13,.95,sea);
            line('M-2.46-8.75V-4.4M.78-3.52L-2.46-7.87-7.58-4.6M-10.43-3L-11.05-6.77',sea,.41);
            line('M-13.49-.18H3.84','#ee8044',.61);
            line('M-18 2.66L-13 2.41M-10.21 3.14H-5M-3.54 2.44Q-1.69 2.04-.71 2.68L5.81 2.32M5.87 3.67H9.04',glint,.46);
            line('M2-5.4Q4.12-5.95 4.43-4.73Q4.77-6.17 6.08-6.48M-15.43-7.54Q-13.29-7.65-13.04-6.49Q-12.77-7.34-11.57-7.57',sea,.52);
          });
          print('TO',-11.04,9.7,4.3,sea,5.98);
          line('M-6.65 9.48H9.19',sea,.53);
          at(19.48,.26,Math.PI/2,()=>print('FERRY',0,1.62,5.06,glint,19.73));
          age(-27,-14,55,30,333,'#9b40244c','#ffed9880');
          line('M-24.63-13.71L-14.6-13.44M-10.56-13.63H12.75M17.9-13.6L24.42-13.68M24.8 5.38L25.12 12.77',glint,.76);
        });
        pin(-21.66,8.44,.17,1.15);
      });
    }
    [certificates,pattern,logbook,voice,transfer,sword,passage][id]();
    c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop';
    if(!grain)grain=stock();
    for(let j=0;j<4;j++)c.drawImage(grain,(j&1)*grain.width,(j>>1)*grain.height);
    // Downsample on the CPU once. Large GPU-to-screen reductions can make
    // the fine paper lines flicker when a pickup hovers between two pixels.
    const small=document.createElement('canvas');small.width=small.height=96;
    const ctx=small.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';ctx.drawImage(plate,0,0,96,96);
    return {large:plate,small};
  }
  const sparks=[[-13,-18],[-9,-24],[16,7],[-13,-21],[6,-25],[18,-18],[6,-18]];
  function draw(c,index,t=0,reduce=false){
    if(!Number.isInteger(index)||index<14||index>20||typeof document==='undefined')return false;
    const id=index-14,plate=plates[id]||(plates[id]=paint(id));
    c.save();
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
    const scale=c.getTransform?.().a||1;
    c.drawImage(Math.abs(scale)>1.6?plate.large:plate.small,-32,-32,64,64);
    const flash=reduce?0:Math.cos(t*2.35+id*1.3);
    if(flash>.84){
      const [x,y]=sparks[id],a=(flash-.84)*6.25;
      c.translate(x,y);c.scale(.4+a,.4+a);c.globalAlpha*=a*.81;
      c.beginPath();c.moveTo(0,-3);c.lineTo(.45,-.43);c.lineTo(2.64,0);
      c.lineTo(.44,.43);c.lineTo(0,3);c.lineTo(-.44,.43);
      c.lineTo(-2.64,0);c.lineTo(-.45,-.43);c.closePath();c.fillStyle=glint;c.fill();
    }
    c.restore();return true;
  }
  // Make one keepsake at a time while the rest of the game loads. Drawing is
  // still self-contained on platforms where the browser lacks an idle queue.
  if(typeof window.requestIdleCallback==='function'&&typeof document!=='undefined'){
    let next=0;
    function prepare(){
      if(!plates[next])plates[next]=paint(next);
      if(++next<7)window.requestIdleCallback(prepare);
    }
    window.requestIdleCallback(prepare);
  }
  window.RainKeepsakes={draw};
})();

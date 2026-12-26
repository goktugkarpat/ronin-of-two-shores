/* An object from each crossing. Brass edge, scraped lacquer, folded paper.
   The little blue flower on the objects is also the key on the map. */
(()=>{
 'use strict';
 const names=['The paper boat','A market token','The whistle','The closing order','Mina’s pattern','Before the wall',null,
   'Stopped at dawn','The brass stylus','The silk knot','The lost scale','The last train','The unfinished face',null,
   'Three death certificates','The paper tulip','Seventeen places','Four lost seconds','One more life','A blade in the roots','Morning passage'];
 const ink='#120f22',rust='#7a3027',tea='#542230',light='#ffeca6',cyan='#adfcff';
 function tools(c){
   c.lineJoin=c.lineCap='round';
   const line=(d,col,w=.62)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d))};
   const face=(d,col,edge=ink,w=1.22)=>{const p=new Path2D(d);c.fillStyle=col;c.fill(p);
     if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}};
   const oval=(x,y,r,h,col,edge=ink,w=1)=>{c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fillStyle=col;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}};
   const shade=(a,b,x,y,...cols)=>{const g=c.createLinearGradient(a,b,x,y);cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g};
   const brass=shade(-13,-19,8,20,'#66413b','#ed9c53','#fff1b5','#ae592e','#663337','#e7ae5e');
   const blue=shade(-9,-16,8,14,'#c7fcfa','#5bb5c9','#25537f','#081c35','#218099');
   const paper=shade(-11,-21,3,23,'#ffe3a1','#ffffde','#ecc996','#aa6a4a');
   const red=shade(-10,-18,7,15,'#730d25','#ff6343','#ac102f','#3e101f','#d5352f');
   return {line,face,oval,shade,brass,blue,paper,red};
 }
 function seal(c,at=0,bt=0,r=.93){
   c.save();c.translate(at,bt);c.scale(r,r);
   const {line,face,blue}=tools(c);
   face('M0 12Q-15 9 -15 -8L-7 -3L0 -16L7 -3L15 -8Q16 8 0 12Z',blue,ink,2.3);
   face('M0 10L-4 -3L0 -14L4 -3Z','#91eff0',null);
   line('M-14 -7L-6 -1L0 -15L6 -1L14 -7M0 11L0 19L9 15M0 19L-8 14',cyan,1.25);
   line('M0 11L-6 -1M0 11L6 -1',cyan,.75);
   c.restore();
 }
 const cache=new Map();
 function print(c,i){
   const {line:L,face:F,oval:O,shade:G,brass:b,blue:u,paper:h,red:r}=tools(c);
   function medallion(x,y,z){
     for(const [k,m,w] of [[1,b,1.15],[.88,tea,.48],[.82,b,.5],[.69,ink,.6]])O(x,y,z*k,z*k,m,ink,w);
     for(let k=0;k<26;k++)O(x+z*.75*Math.cos(k*Math.PI/13),y+z*.75*Math.sin(k*Math.PI/13),.5,.5,light,null);
   }
   switch(i){
    case 0:
     c.rotate(-.14);
     F('M-28 -5L-12 -1L2 -21L14 -2L28 -7L18 14L-18 17Z',h);
     F('M-25 -4L-8 -1L16 0L27 -6L0 10Z',tea);
     F('M-14 4L2 -21L15 4Z','#fee1a1');
     F('M2 -20L0 7L15 4Z','#b27754',rust,.65);
     F('M-28 -5L4 6L28 -7L18 14L-18 17Z',h);
     F('M-17 16L4 6L-26 -4Z','#c58358',null);
     L('M-21 1L-14 10M-18 3L-16 6M-5 12L18 10M21 1L18 7M-9 1L1 -18',rust,.78);
     L('M-10 0L8 -8M-6 2L10 -5','#b74130',1);break;
    case 1:
     medallion(0,0,24);medallion(0,0,12);
     for(let n=0;n<8;n++){c.rotate(Math.PI/4);F('M0 -11L-3 -15L0 -16L3 -15Z',light,rust,.44)}
     seal(c,0,0,.46);return;
    case 2:
     L('M-20 13Q-17 30 4 22Q24 19 21 -5',ink,3.5);L('M-20 13Q-17 30 4 22Q24 19 21 -5','#b33837',1.65);
     O(-19,9,6,6,'#6d343e');O(-19,9,4,4,ink);
     c.rotate(-.46);
     F('M-13 -12H21L26 -9V-3H-1L-7 7Q-16 13 -24 3Q-28 -8 -13 -12Z',b);
     F('M3 -10H13V-5H3Z',ink,null);L('M15 -10H23M1 -3H25',light,.81);
     O(-13,-1,10,10,b);O(-13,-1,7,7,ink);seal(c,-13,-1,.37);break;
    case 3:case 5:
     c.rotate(i===3?.13:-.12);
     F('M-20 -22L18 -24L20 22L-17 24L-20 7L-17 6L-20 5Z',h);
     if(i===3){
       L('M-16 -16H14M-15 -12H9M-14 -7H14M-14 -3H-4M-2 -3H10M-13 2H15M-13 5H12M-12 8H-2M-10 13H13',rust,.8);
       L('M-13 13l4 -3l-3 7l6 -5l-2 4l5 -3',ink,.68);
       O(9,11,7,6,r,rust,1);seal(c,9,11,.29);
     }else{
       F('M-17 -19L14 -20L16 14L-14 15Z',u);
       O(6,-9,6,6,'#ffc469','#ef937e',.44);
       F('M-15 1L-11 -3L-7 -1L-6 -13L-5 -3L1 0Q4 -9 9 -1L13 -10L14 3L-15 6Z',ink,null);
       L('M-12 6L11 4M1 8H14M-11 10L-4 9M-1 12H7',light,.64);
       L('M-9 19L-1 18M1 18H12',rust,.73);
     }break;
    case 4:
     F('M-5 24Q-28 19 -21 -7L-11 -4L0 -23L11 -4L23 -9Q27 17 7 23Z',r);
     L('M-5 22Q-21 13 -19 -4L-11 0L0 -20L11 0L20 -5Q21 13 5 21M-13 -2L-2 15L10 -2',light,1);
     F('M0 -12L-9 6L0 19L9 6Z',b);
     L('M-18 0L-14 2M-16 5L-12 7M-13 10L-10 12M16 0L12 2M15 5L12 7',light,.86);
     O(0,-9,3,3,b);break;
    case 7:
     medallion(-3,1,21);
     O(-3,1,12,12,u);
     for(let n=0;n<12;n++){
       c.save();c.translate(-3,1);c.rotate(n*Math.PI/6);L('M0 -10V-8',light,.86);c.restore()
     }
     L('M-3 -6V1L-10 -2',light,1.43);O(-3,1,1.5,1.5,r);
     for(let x of [-9,7])F('M'+x+' -19l1 -6h4l1 6Z',b);
     break;
    case 8:
     F('M-20 -21Q18 -26 16 3Q11 28 -12 21Q-16 14 -20 -21Z',u);
     L('M-19 -19Q1 -4 9 14L10 22M-9 -10L-4 -16M-6 -6L-15 -6M-1 -1L6 -11M3 5L-13 4M8 10L12 -2M7 13L-6 15',light,.7);
     O(2,-3,5,3,ink,light,.64);
     F('M-19 18L13 -19L22 -24L19 -15L-15 21L-23 24Z',b);
     L('M13 -13L17 -18M-14 14L7 -9',light,1.1);break;
    case 9:
     for(let j=0;j<4;j++){
       c.rotate(Math.PI/2);
       F('M-4 -1C-28 -26 4 -28 6 -19Q9 -7 3 -1L-1 -5Q7 -23 -4 -18Q-9 -16 1 -9Z',r);
       L('M-5 -6Q-18 -23 2 -21M-4 -18Q-11 -16 0 -8','#ffbb7e',1);
     }
     F('M-3 7Q-10 13 -14 25L-9 22L-7 26L1 8L11 26L12 21L18 22L5 4Z',r);
     medallion(0,0,8);seal(c,0,0,.29);break;
    case 10:
     for(let k=0;k<3;k++){c.save();c.translate((k-1)*10,k===1?-4:4);c.rotate((k-1)*.32);
       F('M0 -20L14 -6Q14 7 0 21Q-14 7 -14 -6Z',b);
       F('M0 -15L11 -4Q8 7 0 15Q-10 5 -11 -4Z',u,ink,.7);
       L('M0 -12V12M-9 -3L0 6L8 -4M-6 -8L0 -2L6 -8',light,.7);c.restore()
     }break;
    case 11:
     F('M-6 -17Q-6 -29 0 -29Q7 -29 7 -17L4 -16Q3 -25 0 -25Q-4 -25 -3 -17Z',b);
     F('M-15 -14L-11 -21H11L16 -14L18 -10L12 -7L13 13L18 18V22H-18V18L-14 13L-12 -7L-18 -10Z',b);
     F('M-12 -7H11L12 13H-13Z',u);
     O(-1,0,9,10,G(1,-5,5,10,'#f3ffff','#5bbde1','#07477d'),ink,.79);
     L('M-12 -16H13M-16 -12H16M-14 15H14M-16 20H16',light,.71);
     L('M-8 -8L-4 14M6 -8L8 14',ink,1.12);O(0,0,4,6,cyan,null);break;
    case 12:
     F('M-20 -7Q-21 -22 -11 -25L12 -22L20 -8L17 6L8 18L3 16L-1 24L-12 18L-18 6Z',b);
     F('M0 -22L-10 -12L-1 -4L-4 7L-1 13L-6 18L-1 24L3 16L8 18L17 6L20 -8L12 -22Z',u);
     F('M-16 -10L-3 -4L-7 0L-14 -3ZM3 -4L15 -9L11 -2L6 1Z',ink);
     L('M-14 -6L-6 -4M6 -3L13 -6',cyan,1.1);
     L('M-16 -17L-8 -21M-15 2L-10 9L-6 8M-10 11L-1 14M0 -19L8 -14L13 -14M6 10L12 7',light,1.24);break;
   }
   seal(c,i===11?-13:15,i===3?-16:14,.44);
 }
 function draw(c,i,t,reduce){
   if(i>=14)return window.RainKeepsakes?.draw(c,i,t,reduce);
   if(!names[i])return false;
   if(!cache.has(i)){
     const image=document.createElement('canvas');
     image.width=image.height=448;
     const ink=image.getContext('2d');ink.setTransform(7,0,0,7,224,224);
     print(ink,i);cache.set(i,image);
   }
   c.drawImage(cache.get(i),-32,-32,64,64);return true;
 }
 window.RainRelics={draw,seal,names};
})();

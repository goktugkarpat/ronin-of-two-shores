/* The two shores, seen through the windows. Hinged portraits share a neck,
   coat and arm socket with the ferry. The paper, tea and greeting live on
   the old pivots so they stay attached through a step, breath or nod. */
(()=>{
  'use strict';
  const {sin,cos,atan2,hypot,max,min}=Math;
  const paint=new Image(),file='mortal-pier.webp';
  paint.src=window.RainTextures?.[file]||new URL('art/'+file,document.currentScript.src).href;
  let loaded=false;
  const ready=paint.decode().then(()=>{loaded=true});
  // frame, arm socket, back of neck. Row one is Mina, reader and sailor.
  const frames=[
    [150,2,264,502,190,246,270,157],
    [625,3,284,501,665,245,754,156],
    [1130,0,289,506,1170,256,1252,160],
    [128,511,295,512,175,756,241,661],
    [625,510,290,514,700,768,754,675],
    [1130,511,301,513,1172,774,1257,678]
  ];
  const fabric=['#f5d8b4','#b8775d','#173750','#9a3948','#324992','#8a5039'];
  function torso(c,id,x,y,height,lean=0,nod=0){
    const [u,v,w,h,ax,ay,nx,ny]=frames[id];
    const s=height/h;
    c.save();c.translate(x,y);c.rotate(lean);c.scale(s,s);
    c.translate(-ax,-ay);
    c.drawImage(paint,u,ny,w,v+h-ny,u,ny,w,v+h-ny);
    c.translate(nx,ny);c.rotate(nod);c.translate(-nx,-ny);
    c.drawImage(paint,u,v,w,ny-v+5,u,v,w,ny-v+5);
    c.restore();
  }
  function seam(c,x,y,u,v,color,l){
    c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  // Cloth folds rotate along the sleeves instead of stretching with the arm.
  function fabricBone(c,id,x,y,u,v,r,glove=false){
    const len=max(1,hypot(u-x,v-y)),col=glove?'#593448':fabric[id];
    c.save();c.translate(x,y);c.rotate(atan2(x-u,v-y));c.lineCap='round';
    const g=c.createLinearGradient(-r,0,r,0);
    g.addColorStop(0,'#141523');g.addColorStop(.2,col);g.addColorStop(.49,id===0&&!glove?'#fff4db':col);
    g.addColorStop(.93,'#2c2436');g.addColorStop(1,'#452839');
    seam(c,0,0,0,len,'#130f21',2*r+2.7);seam(c,0,0,0,len,g,2*r);
    seam(c,-.71*r,0,-.7*r,len*.64,'#ffd19a88',1.4);
    for(let i=0;i<3;i++){
      const b=(i+1)*.167*len;
      seam(c,-.45*r,b+.23*r,.75*r,b-.12*r,'#0b092857',1.2);
    }
    const k=glove?len-4:len*.66;
    seam(c,-r*.77,k,r*.77,k-2,'#1b1528',4.3);
    seam(c,-r*.77,k,r*.77,k-2,'#cf8c50',2);
    seam(c,-r*.53,k-1,.1*r,k-2,'#ffe1a7',1);
    c.restore();
  }
  function sleeve(c,id,x,y,ex,ey,wx,wy,r=6.6){
    fabricBone(c,id,x,y,ex,ey,r);
    fabricBone(c,id,ex,ey,wx,wy,r*.79,true);
    RainMortalSkins.pin(c,x,y,r*.91);
    c.save();c.translate(wx,wy);c.rotate(atan2(wy-ey,wx-ex));
    c.fillStyle='#a66445';c.strokeStyle='#221328';c.lineWidth=1.4;
    c.beginPath();c.ellipse(2.5,0,r*.88,r*.6,0,0,Math.PI*2);c.fill();c.stroke();
    for(let j=0;j<3;j++)seam(c,1+j*1.9,-r*.3,2+j*1.8,-r*.09,'#f3b77d',1.4);
    c.restore();
  }
  function coat(c,id,t,scale=1,chin=0,arm=true){
    if(!loaded)return false;
    c.save();c.scale(scale,scale);
    const n=.016*sin(2.2*t+id);
    sleeve(c,id,14,15,17,35,21,49,6);
    torso(c,id,-15,16,83,n,n*1.3+chin);
    if(arm)sleeve(c,id,-15,16,-11,39,9,37+n*18,7);
    c.restore();return true;
  }
  function standing(c,id,t){
    if(!loaded||!window.RainMortalSkins?.loaded)return false;
    const z=RainMortalSkins;
    c.save();
    for(const d of [-1,1]){
      z.bone(c,0,7*d,-61,d*10+1,-33,16,.2,.22);
      z.bone(c,1,d*10+1,-33,10*d,-4,19,.2,.12);
    }
    c.translate(1,-94+sin(t*1.68)*.65);c.scale(.89,.89);coat(c,id,t);
    c.restore();return true;
  }
  window.RainPier={ready,get loaded(){return loaded},torso,sleeve,coat,standing,fabricBone};
})();

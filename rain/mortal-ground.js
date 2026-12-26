/* III • The paths between the aqueducts are earth and exposed roots, not
   shop fronts. These small repeatable paintings share the street sheet cache. */
(()=>{
  'use strict';
  const G=window.RainGround,D=G.decks,original=D.solid;
  const {box,bar,bake,stones,tex,ramp,rnd,sin,cos,floor,abs,min,max,still}=G.kit;
  const ink='#080f1a',W=384,H=288,up=34;
  function forest(c,w,seed){
    const r=n=>rnd(n+seed*127);
    box(c,0,0,w,H,'#122121');stones(c,0,9,w,H,31,seed*47);
    box(c,0,5,w,H,ramp(c,0,0,0,H,'#14271fde','#15231583','#081926ba','#08121c'));
    // Dark strata and breaks in the masonry.
    for(let i=0;i<13;i++){
      const x=i*32-22,y=11+r(i+3)*9;
      box(c,x,y,30,7,'#030f15bb');bar(c,x,y,x+28,y-1,1.5,'#6e7952');
    }
    c.lineCap='round';
    for(let i=0;i<15;i++){
      const x=r(i+28)*w,y=25+114*r(i+72),dx=88*(r(i+103)-.5);
      const branch=(off,width,color)=>{
        c.beginPath();c.moveTo(x,off+5);
        c.bezierCurveTo(x-30,off+29,x+dx+24,off+y*.5,x+dx,off+y);
        c.lineWidth=width;c.strokeStyle=color;c.stroke();
      };
      const d=2+6*r(i+57);
      branch(1,d+3,ink);branch(0,d,'#382b23');branch(-d*.3,d*.28,'#93815a99');
      bar(c,x+dx,y,x+dx+r(i+9)*8,y+29,1.2,'#71613a');
    }
    // Leaf banks drape down from the rim without crossing the walk line.
    const leaf=(x,y,a,l,tone)=>{
      const dx=cos(a)*l,dy=sin(a)*l;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+dx*.48-dy*.5,y+dy*.48+dx*.5,x+dx,y+dy);
      c.quadraticCurveTo(x+dx*.32+dy*.34,y+dy*.32-dx*.34,x,y);
      c.fillStyle=tone;c.fill();
    };
    for(let i=0;i<24;i++){
      const x=i*16,span=10+66*r(i+41)**3;
      for(let j=0;j<21;j++){
        const b=457*i+j,y=6+span*r(b);
        leaf(x+r(b+24)*23,y,.36+r(b+78)*2.8,4+r(b+12)*12,
          ['#091e17','#132e22','#274832','#355435','#607030','#95a544'][floor(r(b+9)*(y>31?4:6))]);
      }
    }
    box(c,0,-8,w,15,ramp(c,0,-8,0,6,'#293821','#5d6236','#58442d','#251c1c'));
    for(let i=0;i<760;i++){
      const x=r(3*i)*w,y=r(3*i+1)*13-7;
      box(c,x,y,1+5*r(3*i+2),1.5,i%3?'#17191d75':'#e3c36e88');
      if(i%3===0)leaf(x,-7,-2+r(2*i),4+r(i)*r(4*i)*18,i%2?'#617e3b':'#364f2b');
      if(i%8===0)leaf(x,y,.5+r(i+5)*2,3+r(i)*7,i%16?'#bd742c':'#efc259');
    }
    bar(c,0,.2,w,.2,1.5,'#e3d38fa1');
  }
  function gantry(c,w,seed,glass){
    const edge=glass?'#88dbea':'#f5bc70',rail=glass?'#164058':'#714628';
    box(c,0,-6,w,H,ink);
    for(let i=0;i<4;i++){
      const x=96*i;
      box(c,x+4,17,88,H,ramp(c,x,10,x+88,190,glass?'#234460':'#2d1f21','#0e202e','#050b14'));
      if(glass){
        for(let j=0;j<5;j++)bar(c,x+8,46+j*43,x+87,46+j*43,2,'#0b1828');
        for(let j=0;j<13;j++){
          const a=x+7+rnd(j*33+i+seed)*68;
          bar(c,a,18,a,54+rnd(j+i)*137,.5+rnd(j)*6,j%3?'#b8edff0f':'#a8d2ff28');
        }
      }else{
        for(let j=0;j<7;j++)bar(c,x+8+12*j,21,x+8+12*j,210,3,'#72543760');
        bar(c,x,26,x+96,122,13,ink);bar(c,x,24,x+96,120,7,rail);bar(c,x,21,x+96,117,1,edge);
      }
      bar(c,x+2,0,x+2,H,1.6,rail);
    }
    box(c,0,-8,w,24,ramp(c,0,-8,0,16,rail,'#283744',edge,'#111622',rail,'#09131f'));
    for(let i=0;i<w;i+=24){
      bar(c,i,-6,i+5,-1,2,ink);box(c,i+7,7,3,3,ink);box(c,i+7,7,2,1,edge);
    }
    box(c,0,16,w,1,edge);
    c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.6;tex(c,'demir',0,-8,w,220,204,seed,.14);c.restore();
    box(c,0,40,w,H-40,ramp(c,0,40,0,H-5,'#08111a00','#08121c'));
  }
  D.solid=(c,s,p,name,v,t)=>{
    const forestPath=s.index===19,stair=s.index===20&&p.slope,windows=s.index===18&&name==='tower';
    if((!forestPath&&!stair&&!windows)||p.solid||p.dome||p.x>=(s.level.link?.start??Infinity))return original(c,s,p,name,v,t);
    const {x,y,w}=p,n=max(1,Math.round(w/W)),sw=w/n,sl=(p.slope||0)/w;
    c.save();c.translate(x,y);
    if(sl)c.transform(1,sl,0,1,0,0);
    const end=max(H,v.bottom-y+abs(p.slope||0));
    if(end>H-2)box(c,0,H-2,w,end-H+6,'#08121c');
    for(let j=0;j<n;j++){
      const ax=j*sw;
      if(x+ax+sw<v.left-1||x+ax>v.right+1)continue;
      const seed=(j+floor(x/73))%3;
      const im=bake('mortal-path-'+s.index+'-'+seed,W,H+up,q=>{
        q.translate(0,up);
        if(forestPath)forest(q,W,seed);else gantry(q,W,seed,windows);
      });
      c.drawImage(im,ax,-up,sw+.6,H+up);
      if(forestPath&&!still)for(let k=0;k<4;k++){
        const u=seed*27+j*3+k,r=1+.72*sin(2*t+u);
        box(c,ax+sw*rnd(u+52)*.95+5*sin(t+u),-9-rnd(u+17)*50+7*sin(t*.8+u),r,r,'#e5fa8ec0');
      }
    }
    c.restore();
  };
})();

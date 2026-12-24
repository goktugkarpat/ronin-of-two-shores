// Small inked waterfront studies. Coordinates are relative to a 100-unit elevation.
// Draw once into each shore panorama. Lighting and masonry stay fixed as the camera moves.
window.ShoreArt=(()=>{
  'use strict';
  const night='#071428',stone='#745064',brass='#d97d4b',sun='#ffd28b',milk='#ffedbb';
  const modes={galata:40,maiden:136,ortakoy:131,beyler:420,dolma:590};
  function draw(c,kind,x,y,height){
    const w=modes[kind];
    if(!w||!(height>0))return;
    const unit=height/100;
    c.save();c.translate(x,y-height);c.scale(unit,unit);
    c.lineJoin='round';c.lineCap='round';
    const rect=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)};
    function poly(points,f,s=night,width=1){
      c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      if(f){c.closePath();c.fillStyle=f;c.fill()}
      if(s){c.strokeStyle=s;c.lineWidth=s===night?width*.45:width*.8;c.stroke()}
    }
    function dot(x,y,r,f){
      c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
    }
    function glow(x,y,r,color){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color+'bb');g.addColorStop(.29,color+'57');g.addColorStop(1,color+'00');
      rect(x-r,y-r,r*2,r*2,g)
    }
    function wash(x,y,dx,dy,...tones){
      const t=c.createLinearGradient(x,y,x+dx,y+dy);
      tones.forEach((f,i)=>t.addColorStop(i/(tones.length-1),f));return t
    }
    function wall(x,y,w,h,tone=0){
      const colors=tone===1?['#915458','#f5bc82','#ad6351','#41364a']:
        tone===2?['#3f344d','#92605a','#59465b','#252842']:['#583f52','#bf7c60','#92514b','#352d47'];
      rect(x-.35,y,w+.7,h,night);rect(x,y,w,h,wash(x,y,w,0,...colors));
      // Courses of worn stone: no two blocks take the light alike.
      for(let v=y+1,r=0;v<y+h-1;v+=2.1,r++)for(let u=x+(r%2?-1.6:0);u<x+w;u+=3.3){
        const n=Math.sin(u*12.9+v*78.2)*43758.5,k=n-Math.floor(n);
        if(k<.34)continue;
        const a=Math.max(x,u),b=Math.min(x+w,u+3);if(b<=a)continue;
        rect(a,v,b-a,1.75,k>.72?'#ffd9a01c':k>.5?'#1a102836':'#3a1c3426')
      }
      rect(x,y,w,h,wash(x,y,0,h,'#070e266e','#63241e00','#160c2866'));
      rect(x+1,y,1,h,'#ffc58c9c')
    }
    function ledge(x,y,w,bright=true){
      rect(x-.3,y-.1,w+.6,2.2,'#0b1730b0');rect(x,y,w,1.65,bright?brass:'#584962');
      rect(x+.2,y+.05,w-.4,.69,bright?milk:'#a48984')
    }
    function arch(x,y,w,h,lit=true,divided=false){
      const top=y+w/2;
      c.beginPath();c.arc(x,top,w/2,Math.PI,2*Math.PI);
      c.lineTo(x+w/2,y+h);c.lineTo(x-w/2,y+h);c.closePath();
      c.strokeStyle=night;c.lineWidth=Math.min(.8,w*.24);c.stroke();
      c.fillStyle=lit?wash(x,y,0,h,'#fff4c0','#ffbb60','#bd4126'):'#172139';c.fill();
      if(divided){
        rect(x-.5,y,1,h,night);rect(x-w/2,top,w,.9,night);
        rect(x-w/2,y+h*.72,w,1,'#422238')
      }
      if(lit)glow(x,top,w*1.4,'#ff8734')
    }
    function dome(x,y,r,rise){
      c.beginPath();c.ellipse(x,y,r,rise,0,Math.PI,2*Math.PI);c.closePath();
      c.fillStyle=wash(x-r,0,r*2,0,'#a26f69','#435073','#152744','#091327');c.fill();
      c.strokeStyle=night;c.lineWidth=.5;c.stroke();
      for(let j=-3;j<=3;j++){
        c.beginPath();c.moveTo(x,y-rise);c.quadraticCurveTo(x+j*r*.22,y-rise*.77,x+j*r*.31,y);
        c.lineWidth=.7;c.strokeStyle=j<0?'#ffc69f80':'#627d9a8c';c.stroke()
      }
      ledge(x-r-1,y-1,r*2+2,false)
    }
    function finial(x,y){
      rect(x-.5,y-7,1,7,sun);dot(x,y-3,1.26,brass);dot(x,y-6.6,1,milk);glow(x,y-6.6,4,'#ff9035')
    }
    function tower(){
      wall(-14,37,28,63,1);
      for(let i=0;i<42;i++){
        const xx=-13+(i*17%23),yy=47+(i*13%52);
        rect(xx,yy,1+i%4,.85,i%3?'#40243957':'#f0aa7366')
      }
      for(let i=0;i<4;i++){
        for(let j=-2;j<=2;j++){
          const u=j+(i%2?.32:0);
          if(u<=2)arch(13*Math.sin(u*.61),54+11*i,2.65-.38*Math.abs(u),4.5,(i*3+j+2)%4===0)
        }
      }
      ledge(-15,50,30,false);ledge(-15,81,30,false);
      wall(-15,28,30,16);
      for(let i=-4;i<=4;i++)arch(15*Math.sin(i*.33),31,2.9-.28*Math.abs(i),7.6,true);
      ledge(-18,39,36);
      for(let i=-8;i<=8;i++)rect(2*i-.29,36,.58,4,night);
      rect(-17,36,34,.8,night);
      for(let i=-3;i<=3;i++)arch(4*i,43,1.9,3.6,i%2===0);
      ledge(-16,27,32);
      poly([-17,27,-3,11,0,5,3,11,17,27],wash(-17,0,34,0,'#ac817a','#374465','#0a172d'));
      for(let i=-2;i<=2;i++)poly([0,7,i*6,26],null,i===-2?sun:'#7687aa',.55);
      finial(0,7);glow(-5,35,23,'#ff8b32')
    }
    function islet(){
      poly([-68,99,-62,92,-38,87,42,88,64,94,68,100],night);
      wall(-48,80,97,15,2);ledge(-50,79,101,false);
      wall(-15,72,63,19);
      poly([-24,72,-11,62,31,62,55,72],wash(0,62,0,10,'#637693','#18263e'));
      ledge(-22,71,76,false);
      for(let i=0;i<7;i++)arch(1+i*7,76,3,8,i!==3);
      wall(-34,48,31,43,1);wall(-4,48,8,43,2);
      for(const yy of [53,67])for(const xx of [-28,-19,-10])arch(xx,yy,3.3,6.5,xx!==-28);
      for(const yy of [61,76,88])ledge(-35,yy,40,false);
      wall(-32,31,33,15);
      for(let j=0;j<6;j++)arch(-29+j*5.4,32,3.3,9,true);
      ledge(-38,44,45);ledge(-36,29,41);
      poly([-36,29,-29,24,-26,17,-19,14,-12,14,-5,17,-2,24,5,29],wash(-36,0,41,0,'#b0847e','#455579','#10192f'));
      for(const x of [-31,-23,-15,-7,1])poly([x,28,(x-15)*.5,17,-15,14],null,'#8e9dbb',.7);
      ledge(-21,13,11);rect(-16,1,1.4,13,brass);dot(-15.4,1,1,milk);
      glow(-21,36,25,'#ff9434');
      wall(44,75,11,18,1);dome(49,75,6.1,3.6);dot(49,70,1.4,milk);glow(49,70,8,'#ff8924');
      ledge(-60,92,121);rect(-62,96,122,3,night);
      for(let i=0;i<12;i++)dot(i*10-56,94,1.1,sun)
    }
    function minaret(x,y){
      poly([x-3,86,x-1.5,y+17,x,y+1,x+1.6,y+17,x+3,86],stone);
      poly([x-2,81,x-1.5,y+19,x-.2,y+19,x+.25,81],'#efad76',null);
      poly([x-2,y+20,x,y+2,x+2,y+20],'#244264','#172039',.6);
      dot(x,y+1,1,milk);ledge(x-2.5,y+19,5);
      poly([x-1,y+42,x-5,y+35,x+5,y+35,x+1,y+42],brass);
      ledge(x-5,y+33,10);glow(x,y+34,8,'#ff9943')
    }
    function mosque(){
      minaret(-51,4);minaret(-14,0);
      wall(-60,62,52,35,2);ledge(-62,60,55);
      for(let i=0;i<6;i++)for(let j=0;j<2;j++)arch(-56+i*7,66+j*14,3.5,8,i%3!==0);
      dome(21,49,29,21);finial(21,28);
      wall(-16,51,73,46,1);wall(-16,52,17,44);
      for(let i=0;i<3;i++){
        const x=10+16*i;
        arch(x,55,10,22,true,true);arch(x,82,7,10,true,true);
        c.beginPath();c.arc(x,60,6.2,Math.PI,Math.PI*2);c.strokeStyle=milk;c.lineWidth=1.2;c.stroke()
      }
      arch(-8,57,6,19,true,true);arch(-8,83,5,9,true);
      ledge(-17,78,76);ledge(-17,49,76);
      for(const x of [-16,1,18,34,51,57]){
        const corner=(x===1||x===51||x===-16||x===57);
        wall(x-1,50,corner?4:2,45,1);ledge(x-2,52,6);ledge(x-2,89,6);
        if(corner){wall(x-2,43,5,9);dome(x,44,3.4,3);dot(x,40,1.15,sun)}
      }
      poly([1,50,9,48,17,46,26,40,35,46,43,48,51,50],brass,sun,1.1);
      dot(26,46,2.6,night);dot(26,46,1.57,milk);
      ledge(-64,95,129);rect(-65,98,130,2,night)
    }
    function palace(grand){
      const half=grand?286:199;
      const bay=(x,y,span,n,project,peak)=>{
        const pitch=span/n;
        const gap=95-y;
        const tint=project?1:0;
        const mid=y+gap*.49;
        poly([x-2,y,x+9,y-9,x+span-10,y-9,x+span+2,y],wash(0,y-9,0,10,'#566680','#17233d'));
        wall(x,y,span,gap,tint);
        for(let i=0;i<n;i++){
          const u=x+(i+.5)*pitch;
          const lit=(Math.floor(u*7)+i)%5!==0;
          const width=pitch*.43;
          arch(u,y+gap*.12,width,gap*.32,lit,project);
          arch(u,mid+gap*.095,width*.88,gap*.275,!lit||i%3===0,project);
          rect(u-width*.7,y+gap*.42,width*1.4,1.3,sun);
          rect(u-width*.7,y+gap*.10,width*1.4,1.2,'#ffe1a1cc');
          if(project)dot(u,y+4,1.45,milk)
        }
        ledge(x-1,mid,span+2,project);
        for(let i=0;i<=n;i++){
          const u=x+i*pitch;
          wall(u-1.4,y+3,3,gap-6,tint);
          ledge(u-2.4,y+5,5);ledge(u-2.4,89,5);
          if(project)rect(u-1,y+7,.9,gap-15,'#ffdea4');
        }
        ledge(x-3,y,span+6);ledge(x-2,93,span+4,false);
        for(let i=0;i<=n*3;i++)rect(x+i*pitch/3-.75,y-5,1.5,5,project?sun:stone);
        ledge(x-2,y-6,span+4,project);
        if(!peak)return;
        const center=x+span/2;
        const top=y-(grand?20:17);
        poly([x-4,y-6,center,top,x+span+4,y-6],stone,sun,1.5);
        poly([x+6,y-7,center,top+3,x+span-6,y-7],brass,night,1);
        dot(center,y-10,4.4,night);dot(center,y-10,2.65,sun);
        for(let j=-2;j<=2;j++)dot(center+j*6,y-8,.9,milk);
        for(const u of [x,center,x+span])finial(u,u===center?top:y-6);
      };
      const core=grand?114:94,side=grand?74:67;
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        bay(core*.5,grand?41:37,half-core*.5-side,grand?12:6,false,false);
        bay(half-side,grand?31:29,side,5,true,true);
        if(grand)bay(117,34,48,3,true,false);
        c.restore()
      }
      bay(-core*.5,grand?28:25,core,grand?7:5,true,true);
      if(grand){
        for(let i=-1;i<=1;i++){
          const x=i*17;
          arch(x,64,12,28,true,true);
          rect(x-8,62,2,30,sun);rect(x+6,62,2,30,sun)
        }
        for(const x of [-48,48])glow(x,64,29,'#fe8d38')
      }else{
        // Pair of low sea pavilions, their curved lead roofs visible on the quay.
        for(const x of [-185,185]){
          wall(x-19,72,38,22,1);
          for(const u of [-12,0,12])arch(x+u,74,7,17,true,true);
          dome(x,71,22,14);finial(x,57);ledge(x-23,69,46);
        }
      }
      rect(-w/2,95,w,5,night);ledge(-w/2+1,94,w-2);
      for(let i=9;i<w;i+=18){
        rect(i-w/2,90,1.1,6,night);dot(i-w/2,90,1.35,milk);glow(i-w/2,90,7,'#ff8133')
      }
    }
    switch(kind){
      case 'galata':tower();break;
      case 'maiden':islet();break;
      case 'ortakoy':mosque();break;
      case 'dolma':case 'beyler':palace(kind==='dolma');break;
    }
    c.restore()
  }
  return {draw};
})();

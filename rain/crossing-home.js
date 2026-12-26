/* First light. Still the same hero, same stride clock and same key bindings.
   The audience has finished the fight, but the last steps are theirs. */
(()=>{
  'use strict';
  const {sin,cos,abs,min,max,PI}=Math;
  const ink='#19182a',edge='#eab17a',file='mortal-dawn.webp',
    sky=new Image(),fit=n=>max(0,min(1,n)),ease=n=>{n=fit(n);return n*n*(3-2*n)},
    mix=(a,b,k)=>a+(b-a)*k;
  sky.src=window.RainTextures?.[file]||new URL('art/'+file,document.currentScript.src).href;
  const brass=new Image(),outfit='mortal-deck.webp';
  brass.src=window.RainTextures?.[outfit]||new URL('art/'+outfit,document.currentScript.src).href;
  const ready=Promise.all([sky.decode(),brass.decode()]);
  const pieces=[[92,3,586,336],[814,0,646,337],[165,342,490,315],[804,341,660,325],[143,671,504,352],[805,667,639,355]];
  function item(c,n,x,y,w,h){
    c.drawImage(brass,...pieces[n],x,y-h,w,h);
  }
  function line(c,x,y,u,v,w,color){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function spot(c,x,y,w,h,col){
    c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=col;c.fill();
  }
  function band(c,y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
  }
  function plank(c,x,y,w,h,colors){
    c.fillStyle=band(c,y,h,...colors);c.fillRect(x,y,w,h);
  }
  const wood=['#efb170','#aa5539','#743737','#3d2330'],steel=['#ffd286','#59767d','#20324b','#111424'];
  function grain(c){
    // Only baked once per crossing. The wet timbers pick up narrow ridges
    // of sunset and the comb of shadows cast by the uprights.
    let r=177;
    const random=()=>((r=Math.imul(r,1664525)+1013904223>>>0)/4294967296);
    c.save();
    for(let i=0;i<6300;i++){
      const x=random()*1280,y=450+random()*280;
      line(c,x,y,x+random()**3*63,y+random()-.5,random()*1+.3,i%3?'#3e172228':'#ffc39636');
    }
    for(let i=0;i<18;i++){
      const x=i*75;
      const ray=(x-930)*.22;
      line(c,x,464,x+ray,575,6,'#33163450');
      line(c,x,465,x+ray,578,13,'#41152927');
    }
    c.restore();
  }
  function deck(){
    const sheet=document.createElement('canvas');
    sheet.width=2560;sheet.height=760;const c=sheet.getContext('2d');
    c.scale(2,2);c.translate(0,-340);
    for(let k=0;k<12;k++){
      const y=458+16*k+.66*k*k,h=16.2+.66*(2*k+1);
      plank(c,0,y,1280,h,k%2?['#b06649','#85412f','#572933']:['#bd7855','#954a39','#673132']);
      for(let j=0;j<9;j++){
        const x=j*188-109+(k%2)*83;
        line(c,x,y,x+.02*(x-640),y+h,2,'#42222b');
        for(let a=0;a<6;a++){
          const u=sin(j*4+k*a+a)*45+x+58,v=y+3+(cos(a*47+j*k)*.5+.5)*(h-6);
          line(c,u,v,u+15+50*abs(cos(a+j)),v+.75,.92,a%2?'#ebc68b45':'#40182250');
        }
        for(let a=0;a<2;a++)spot(c,x+7,y+4+a*6,1.6,1,'#471f22');
      }
    }
    grain(c);
    for(let k=0;k<5;k++){
      c.save();c.beginPath();c.rect(256*k,334,256,137);c.clip();
      item(c,1,-12.5+256*k,463,281,122);c.restore();
    }
    for(let j=0;j<17;j++){
      const x=38+74*j;
      item(c,0,x-36,469,72,59);
    }
    // A narrow, sunlit wake reaches the foreground planks.
    const gl=c.createLinearGradient(664,580,1125,620);
    gl.addColorStop(0,'#ffbb7200');gl.addColorStop(.56,'#ffbb726b');gl.addColorStop(1,'#ffbb7200');
    c.fillStyle=gl;c.fillRect(0,440,1280,300);
    spot(c,796,585,146,10,'#25132588');
    item(c,0,657,586,273,135);
    spot(c,1098,554,117,11,'#26142588');
    item(c,3,993,555,227,112);
    item(c,2,-51,593,231,136);
    item(c,5,1050,666,306,171);
    item(c,4,-45,663,218,153);
    // A line and two thin brass strakes frame the foreground. Keep the
    // centre clear for the folded ticket and the last line of dialogue.
    for(const x of [0,1052]){
      c.save();c.translate(x,0);
      for(let i=0;i<6;i++)line(c,0,695+i*4,228,695+i*4,2.5,i%2?'#301e2c':'#a5784e');
      c.restore();
    }
    return sheet;
  }
  function card(c,x,y,fold,angle){
    c.save();c.translate(x,y);c.rotate(angle);
    c.fillStyle='#ffe5a2';c.strokeStyle='#451f21';c.lineWidth=1.7;
    c.fillRect(-8,-5,17,11);c.strokeRect(-8,-5,17,11);
    c.fillStyle='#bf3726';c.fillRect(-6,-3,4,6);
    line(c,-1,-2,7,-2,1,'#96442a');line(c,-1,1,6,1,1,'#96442a');
    c.translate(9,0);c.scale(1-2*fold,1);
    c.fillStyle='#eed59c';c.fillRect(0,-5,16,11);c.strokeRect(0,-5,16,11);
    for(let k=0;k<4;k++)line(c,2+k*3,-3,2+k*3,3,1,'#805647');
    c.restore();
  }
  function create(book){
    const p=RainSim.create(20).p;Object.assign(p,{x:326,y:585,vx:0,vy:0,ground:true,action:'idle',face:-1,gait:0,drawn:0,bench:0});
    const found=[];
    for(let j=0;j<21;j++){
      if(RainBook.has(book,j,'rescue'))found.push(j);
    }
    // The seventeen seats are occupied even on a route with no secrets.
    // A missed character must not appear as if their name was recovered.
    const base=['amca','w2','balikci','saz','teyze','w1','dede','cayci','w3','olta','simitci','w0','balikci','w2','dede','w3','amca'];
    const rows=base.slice();
    for(let i=0;i<found.length;i++)rows[i>=17?i:(i*7+3)%17]=found[i];
    return {time:0,p,deck:deck(),rows,arrived:null,done:false,lastWalk:0,ticketFacing:-1};
  }
  function step(s,dt,keys){
    s.time+=dt;const p=s.p;p.actionTime+=dt;
    // Let the hand travel across the coat when the wearer changes direction.
    s.ticketFacing=mix(s.ticketFacing,p.face,1-Math.exp(-dt*17));
    if(s.arrived!=null){
      p.bench=fit((s.time-s.arrived)/1.21);
      if(s.time-s.arrived>10.6)s.done=true;
      return;
    }
    if(s.time<3.82){
      if(s.time>2.77)p.face=1;
      return;
    }
    const direction=keys.move||0;
    p.vx+=(direction*162-p.vx)*(1-Math.exp(-dt*13));
    const old=p.x;p.x=min(740,max(172,p.x+p.vx*dt));
    const moved=p.x-old;
    if(moved!==0&&abs(p.vx)>4)p.face=Math.sign(moved);
    p.gait=(p.gait+abs(moved)/133)%1;
    if(abs(moved)>dt*6)s.lastWalk=s.time;
    const act=abs(moved)>dt*6?'run':'idle';
    if(act!==p.action){p.action=act;p.actionTime=0}
    if(p.x>=740){
      s.arrived=s.time;p.action='idle';p.vx=0;p.actionTime=0;p.face=1;
    }
  }
  function traveller(c,s,t,i,x,y,scale,face=1,walk=0,wave=0){
    c.save();c.translate(x,y);c.scale(scale*face,scale);
    if(RainFolk.traveller)RainFolk.traveller(c,i,t,wave,!!walk,walk);
    else RainFolk.painter(c,i,t,wave);
    c.restore();
  }
  function passenger(c,t,id,index,leave=0,standUp=true){
    const ht=id===13?.62:id===7?.724:.778;
    const x=38+74*index-(standUp&&index===3?45*leave:0);
    const y=468+26*leave;
    const phase=t*1.69+index*1.34;
    const r=cos(phase)*.5,sit=1-leave;
    const waving=(index===14||index===4||index===7)?max(0,sin(phase*.47))**7:0;
    const walking=leave*(1-leave)*4,lift=cos(leave*11)*walking;
    c.save();c.translate(x,y);
    c.scale((index===3||index%5<2?-1:1)*ht,ht);
    const hip=-55+sit*22+r;
    RainFolk.actor(c,id,{hip:[0,hip],phase:index,sit:sit>.5,lean:.022*sin(phase),
      far:[21,hip-8+3*r],near:[10+13*waving,hip+3-55*waving+2*r],
      feet:[[-8+22*sit+12*lift,-3-8*max(0,lift)],[7+17*sit-12*lift,-1-8*max(0,-lift)]],
      nod:.065*cos(phase*.63)+.06*sin(index),wave:waving},t);
    c.restore();
  }
  function mina(c,t,p,ticketFacing){
    const b=ease((t-2.5)/2.8),stride=sin(b*PI),phase=21*b,
      sit=ease((t-5.15)/1.16),x=405+455*b,y=585,breath=sin(2.1*t);
    const give=ease((t-1.05)/.78)*(1-ease((t-1.9)/.43));
    const hip=-76+26*sit-3*stride*sin(phase)**2+breath*.69;
    const sh=hip-41+5*sin(t*2)*.13;
    const dir=1-2*ease((t-2.31)/.33)+2*ease((t-4.91)/.41);
    const {torso,sleeve}=RainPier;
    c.save();c.translate(x,y);c.scale(dir>=0?-1:1,1);
    spot(c,0,2,37,6,'#160d1d8e');
    for(const k of [-1,1]){
      const strideX=26*stride*k*sin(phase),lift=14*stride*max(0,k*cos(phase));
      const knee=7+k*7+strideX*.46+sit*25+lift*.57;
      RainMortalSkins.bone(c,0,7*k,hip,knee,-41+lift*.46,21,.19,.16);
      RainMortalSkins.bone(c,1,knee,-41+lift*.46,11*k+strideX+sit*27,-4-lift,23,.22,.1);
    }
    const turning=1-abs(dir);
    // Tuck both wrists against her coat before each pivot.
    const hx=mix(23,59,give),hy=mix(sh+35,sh-3,give);
    const tuck=1-turning*turning;
    sleeve(c,0,14,sh,(31+11*give)*tuck,sh+24-17*give,(hx-6)*tuck,hy,8);
    torso(c,0,-16,sh,100,.03*breath+.09*give+.025*stride,.049*breath+.12*give);
    const swing=18*stride*sin(phase);
    sleeve(c,0,-16+11*turning,sh,(-16+45*give+swing)*tuck,sh+26-11*give,
      (hx-8+1.8*swing-28*stride)*tuck,hy+10*give+5*sit,9);
    if(t<1.87)card(c,hx,hy+2,ease((t-.52)/.51),-.19+.19*give);
    c.restore();
    if(t>=1.87){
      const passed=ease((t-1.87)/.25);
      card(c,mix(346,p.x-ticketFacing*21,passed),mix(467,p.y-116+p.bench*30,passed),1,.23*passed);
    }
  }
  function write(c,txt,x,y,size,k,accent=false){
    if(k<=0)return;
    c.save();c.globalAlpha=fit(k);c.textAlign='center';
    c.font=(accent?'bold ':'')+size+'px Georgia, serif';c.lineJoin='round';c.lineWidth=4;
    c.strokeStyle='#161120bb';c.strokeText(txt,x,y);
    c.fillStyle=accent?'#ffd796':'#fff4dc';c.fillText(txt,x,y);c.restore();
  }
  function draw(s,c,w,h,reduced=false,hint='D'){
    const t=s.time,p=s.p,u=s.arrived==null?-1:t-s.arrived;
    c.save();c.setTransform(w/1280,0,0,h/720,0,0);
    c.drawImage(sky,-23-(reduced?0:24*sin(t*.041)),-112+(reduced?0:3*sin(t*1.34)),1329,748);
    if(!reduced){
      for(let k=0;k<88;k++){
        const v=sin(18*k+t*2.34);
        if(v<0)continue;
        const x=910+sin(k*47)*(44+k*1.86)+9*sin(k+t*.7),y=348+(k*39)%90;
        spot(c,x,y,1+v*4,.63,'#ffedacb0');
      }
      for(let j=0;j<5;j++){
        const x=1290-(t*(21+j)+140*j)%1470,y=94+j*16+8*sin(t*.73+j);
        const up=sin(t*5.8+j)*5;
        line(c,x,y,x-8,y-up,1.7,ink);line(c,x,y,x+8,y-up,1.7,ink);
      }
    }
    c.drawImage(s.deck,0,340,1280,380);
    const shift=ease((t-4.8)/1.64);
    const approach=ease((t-5.46)/2.18);
    for(let i=0;i<17;i++)if(i!==3)passenger(c,t,s.rows[i],i);
    passenger(c,t,s.rows[3],3,shift);
    // One traveller rises, the waiting passenger crosses and takes the seat.
    const take=ease((t-7.63)/1.09);
    if(approach<1){
      c.save();c.translate(361-101*approach,494);c.scale(-.71,.71);
      const walk=sin(approach*11)*sin(PI*approach);
      RainFolk.actor(c,'w0',{hip:[0,-54],feet:[[8-15*walk,-6*max(0,walk)],[-8+15*walk,-5*max(0,-walk)]],
        lean:.04*walk,near:[4+12*walk,-53],far:[19-13*walk,-53],nod:.06*sin(t)},t);
      c.restore();
    }
    else passenger(c,t,'w0',3,1-take,false);
    for(let j=17;j<s.rows.length;j++)
      traveller(c,s,t,s.rows[j],1197-69*(j-17),480,.72);
    plank(c,0,462,1280,6,wood);
    c.save();c.translate(p.x,p.y);
    spot(c,0,2,56,7,'#130e1a82');
    Ronin.draw(c,p,t);c.restore();
    mina(c,t,p,s.ticketFacing);
    plank(c,0,630,1280,90,['#17121f00','#140f1edd','#110f1b']);
    const speech=ease((t-2.15)/.65)*(1-ease(u/.79));
    write(c,'“Where would you like to go this time?”',640,663,29,speech);
    if(s.arrived==null)write(c,hint+'   ›   Take a seat',640,698,18,ease((t-max(5.25,s.lastWalk+1))/.84),true);
    const end=ease((u-1.14)/1.3);
    if(end>0){
      c.fillStyle=band(c,0,315,'#0f1024dc','#231b3380','#261b3000');
      c.globalAlpha=end;c.fillRect(0,0,1280,315);c.globalAlpha=1;
      write(c,'R O N I N   O F   T W O   S H O R E S',640,93,22,end,true);
      write(c,'The Last Mortal',640,162,60,end);
      write(c,'Göktuğ Karpat',640,653,25,ease((u-3.4)/1.12),true);
      write(c,'With Claude Code and Codex',640,688,18,ease((u-4.8)/1.12));
    }
    const fade=max(1-ease(t/.96),ease((u-9)/1.56));
    if(fade){c.fillStyle='#100e19';c.globalAlpha=fade;c.fillRect(0,0,1280,720)}
    c.restore();
  }
  window.RainHome={ready,create,step,draw};
})();

/* RONIN OF TWO SHORES • the orchestra.
   Every voice is computed here once, from string, reed, membrane and bronze
   models. Nothing is recorded or downloaded. The workshop below is plain
   arithmetic: it runs in a worker, on the page or in Node, with fixed seeds.
   Pitched voices carry their own MIDI root. Loops close on whole cycles. */
(() => {
  'use strict';
  const workshop = () => {
    const R=44100, TAU=Math.PI*2;
    const hz=n=>440*2**((n-69)/12);
    const dice=seed=>()=>{
      seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);
      t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;
    };
    const blank=seconds=>new Float32Array(Math.round(seconds*R));
    // RBJ biquads, run in place. A second pass settles periodic noise.
    function eq(x,type,f,q=.7,db=0,passes=1){
      const w=TAU*Math.min(f,R*.46)/R,c=Math.cos(w),a=Math.sin(w)/(2*q),A=10**(db/40);
      let b0,b1,b2,a0,a1=-2*c,a2;
      if(type==='low'){b1=1-c;b0=b2=b1/2;a0=1+a;a2=1-a}
      else if(type==='high'){b1=-1-c;b0=b2=-b1/2;a0=1+a;a2=1-a}
      else if(type==='band'){b0=a;b1=0;b2=-a;a0=1+a;a2=1-a}
      else{b0=1+a*A;b1=-2*c;b2=1-a*A;a0=1+a/A;a2=1-a/A}
      b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;
      let x1=0,x2=0,y1=0,y2=0;
      for(let p=0;p<passes;p++)for(let i=0;i<x.length;i++){
        const v=x[i],y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;
        x2=x1;x1=v;y2=y1;y1=y;if(p===passes-1)x[i]=y;
      }
      return x;
    }
    function mixIn(to,from,level=1,at=0){
      const o=Math.round(at*R),n=Math.min(to.length-o,from.length);
      for(let i=0;i<n;i++)to[o+i]+=from[i]*level;
      return to;
    }
    function hush(x,seconds=.012){
      const n=Math.round(seconds*R),e=x.length;
      for(let i=0;i<n;i++)x[e-1-i]*=i/n;
      return x;
    }
    function peak(x,to=.9){
      let m=1e-9;for(let i=0;i<x.length;i++){const v=Math.abs(x[i]);if(v>m)m=v}
      const g=to/m;for(let i=0;i<x.length;i++)x[i]*=g;
      return x;
    }
    // Equal loudness between keys: match the strongest 90 ms above the rumble.
    function level(parts,to=.17){
      let best=1e-9;const n=Math.round(.09*R);
      for(const x of parts)for(let a=0;a+n<=x.length;a+=n>>1){
        let e=0,p=0;for(let i=a;i<a+n;i++){const d=x[i]-p*.93;p=x[i];e+=x[i]*x[i]*.12+d*d}
        if(e>best)best=e;
      }
      const g=to/Math.sqrt(best/n/parts.length);
      for(const x of parts)for(let i=0;i<x.length;i++)x[i]*=g;
      return parts;
    }
    function noise(seconds,seed){const x=blank(seconds),r=dice(seed);for(let i=0;i<x.length;i++)x[i]=r()*2-1;return x}
    function puff(seconds,seed,decay,type,f,q){
      const x=noise(seconds,seed);if(type)eq(x,type,f,q);
      for(let i=0;i<x.length;i++)x[i]*=Math.exp(-6.9*i/(decay*R));
      return x;
    }
    const drive=(x,k)=>{for(let i=0;i<x.length;i++)x[i]=Math.tanh(x[i]*k);return x};

    /* STRINGS • one travelling wave per string, its bend held by an allpass.
       pos: where the pick meets the string. dark: loss per round trip. */
    function string(f,seconds,{t60,dark,pos,soft,grit=.2,seed=1}){
      const out=blank(seconds),N=R/f,L=Math.floor(N-dark-.12),d=N-dark-L,C=(1-d)/(1+d);
      const line=new Float32Array(L),r=dice(seed);
      const w=Math.max(.85,soft*R/1000),hit=Math.max(1,Math.round(pos*L));
      for(let i=0;i<L;i++){
        const a=Math.min(i,L-i),b=Math.abs(i-hit);
        line[i]=Math.exp(-.5*(a/w)**2)-.92*Math.exp(-.5*(Math.min(b,L-b)/w)**2)+(r()*2-1)*grit*Math.exp(-i/(w*9));
      }
      let mean=0;for(const v of line)mean+=v/L;for(let i=0;i<L;i++)line[i]-=mean;
      const g=10**(-3/(f*t60));let p=0,x1=0,y1=0,z1=0;
      for(let i=0;i<out.length;i++){
        const x=line[p],y=(1-dark)*x+dark*x1;x1=x;
        const z=C*y+y1-C*z1;y1=y;z1=z;
        line[p]=z*g;if(++p===L)p=0;
        out[i]=x;
      }
      return out;
    }
    function body(x,dry,modes){
      const src=x.slice();for(let i=0;i<x.length;i++)x[i]*=dry;
      for(const [f,q,g] of modes)mixIn(x,eq(src.slice(),'band',f,q),g);
      return x;
    }
    function course(n,seconds,strings,o,wood,pick){
      const x=blank(seconds),f=hz(n);
      strings.forEach(([cents,amp,late],i)=>mixIn(x,string(f*2**(cents/1200),seconds-late,{...o,seed:n*17+i*5+1}),amp,late));
      body(x,.62,wood);
      mixIn(x,puff(.05,n+71,pick[1],'band',pick[2],.9),pick[0]*2.4);
      eq(x,'high',f*.55,.6);
      return hush(x,.16);
    }

    /* REEDS, BOWS AND VOICES • partials that all complete whole cycles inside
       one shared loop. Vibrato, slides and breath swells are played live. */
    function table(f,shape,top=11500){
      const t=new Float32Array(2049),n=Math.min(90,Math.floor(top/f));
      for(let h=1;h<=n;h++){
        const a=shape(h,h*f);if(Math.abs(a)<1e-5)continue;
        const phase=h*h*1.7;
        for(let i=0;i<2049;i++)t[i]+=a*Math.sin(TAU*h*i/2048+phase);
      }
      return t;
    }
    const formant=(f,list)=>{let g=.035;for(const [c,w,a] of list)g+=a/(1+((f-c)/w)**2);return g};
    function sustain(o){
      const {f,loop,attack,players,dull,bright,open=()=>0,air,seed=3}=o;
      const T=Math.round(loop*R),A=Math.round(attack*R),x=new Float32Array(A+T),r=dice(seed);
      for(const [cents,amp,sway=0,rate=5] of players){
        const step=Math.max(1,Math.round(f*2**(cents/1200)*T/R))*2048/T;
        const vr=Math.max(1,Math.round(rate*T/R))*TAU/T,depth=2048*f*sway*.000578/(vr*R);
        const wob=TAU*(1+Math.floor(r()*2))/T,offset=r()*6.28,start=r()*2048;
        for(let i=0;i<x.length;i++){
          const k=i-A;let ph=(start+k*step+(sway?depth*Math.sin(vr*k+offset):0))%2048;if(ph<0)ph+=2048;
          const j=ph|0,u=ph-j,b=dull[j]+(dull[j+1]-dull[j])*u;
          const m=Math.min(1,open(i/R))*(.86+.14*Math.sin(wob*k+offset));
          x[i]+=amp*(b+(bright?(bright[j]+(bright[j+1]-bright[j])*u-b)*m:0));
        }
      }
      if(air){
        for(const [fc,q,g] of air){
          const y=new Float32Array(T);for(let i=0;i<T;i++)y[i]=r()*2-1;
          eq(y,'band',fc,q,0,2);
          for(let i=0;i<x.length;i++)x[i]+=y[((i-A)%T+T)%T]*g*Math.sqrt(q);
        }
      }
      const rise=o.rise||.03;
      for(let i=0;i<A;i++){const u=Math.min(1,i/(rise*R));x[i]*=u*u*(3-2*u)}
      return {data:x,loop:[A/R,(A+T)/R]};
    }
    // Drum heads and bells. Each mode: frequency, level, seconds to silence, sag.
    function modes(seconds,list,phase=1){
      const x=blank(seconds);
      for(const [f,a,t60,sag=0] of list){
        const k=Math.exp(-6.9/(t60*R));let e=a,ph=phase*.4;
        for(let i=0;i<x.length;i++){
          if(e<2e-5)break;
          x[i]+=e*Math.sin(ph);e*=k;
          ph+=TAU*f/R*(sag?1+sag*Math.exp(-i/(.028*R)):1);
        }
      }
      return x;
    }
    // Two-pole lowpass with a moving cutoff, over band-limited sawtooth pairs.
    function analog(f,seconds,{cents,square=0,from,to,fall,res,decay,hold=0}){
      const x=blank(seconds),ph=cents.map((_,i)=>i*.31);
      const st=cents.map(c=>f*2**(c/1200)/R);let low=0,mid=0;
      for(let i=0;i<x.length;i++){
        let v=0;
        for(let j=0;j<ph.length;j++){
          const d=st[j];let p=ph[j]+=d;if(p>=1)p=ph[j]-=1;
          let s=2*p-1;
          if(p<d){const u=p/d;s-=u+u-u*u-1}else if(p>1-d){const u=(p-1)/d;s-=u*u+u+u+1}
          v+=s+(square?(p<.5?square:-square):0);
        }
        const t=i/R,cut=to+(from-to)*Math.exp(-t/fall),g=2*Math.sin(Math.PI*Math.min(cut,R*.15)/R);
        for(let k=0;k<2;k++){low+=g*.5*mid;const high=v/ph.length-low-res*mid;mid+=g*.5*high}
        x[i]=low*Math.min(1,t/.002)*(t<hold?1:Math.exp(-(t-hold)/decay));
      }
      return hush(x,.03);
    }

    // A struck body is loud at once but never from one sample to the next: a
    // millisecond of rise keeps the knock and loses the digital tick.
    const strike=x=>{const n=Math.round(.0009*R);for(let i=0;i<n;i++)x[i]*=.5-.5*Math.cos(Math.PI*i/n);return x};
    const keys=(list,make)=>list.map(n=>{
      const v=make(n),data=v.data?(Array.isArray(v.data)?v.data:[v.data]):[v];
      data.forEach(strike);level(data);return {root:n,data,loop:v.loop||null};
    });
    const drum=(...takes)=>takes.map(x=>({root:60,data:[peak(hush(strike(x)))],loop:null}));
    const cymbal=(seconds,seed,low,count,ring,hissLevel)=>{
      const r=dice(seed),list=[];
      for(let i=0;i<count;i++){const f=low*(1+r()*21*(i/count)+i*.13);list.push([f,.09*(.4+r()),ring*(.35+r()*.75)*Math.min(1,2600/f+.24)])}
      const x=modes(seconds,list);
      mixIn(x,eq(puff(seconds,seed+1,ring*.62,'high',3400,.6),'peak',7600,.8,5),hissLevel);
      mixIn(x,puff(.03,seed+2,.02,'band',2600,.7),.7);
      return drive(x,1.15);
    };
    const gated=(seconds,hold,seed)=>{
      const x=noise(seconds,seed);eq(x,'band',1750,.42);
      for(let i=0;i<x.length;i++){const t=i/R;x[i]*=t<hold?.62-.17*t/hold:Math.exp(-(t-hold)/.013)*.45}
      return x;
    };

    const bench={
      // Seventy-odd strings in threes over a fish-skin bridge.
      kanun:()=>keys([50,55,60,65,70,75,80,85],n=>course(n,n>72?1.35:1.9,[[0,1,0],[-2.6,.72,.0021],[2.3,.6,.0044]],
        {t60:n>72?1.9:3.1,dark:.045+(n-50)*.0009,pos:.115,soft:.024,grit:.2},[[310,2.2,.5],[620,2.6,.44],[1450,1.7,.65],[3400,1.1,.7]],[.2,.02,4600])),
      // Long-necked saz. Paired steel, an octave string, plectrum on spruce.
      saz:()=>keys([45,50,55,60,65,70,75],n=>drive(course(n,1.5,[[0,1,0],[3.4,.8,.0018],[n<62?1200:-1200,.36,.0035]],
        {t60:2.1,dark:.12,pos:.19,soft:.032,grit:.4},[[195,2.5,.55],[430,2.3,.7],[980,2,.62],[2650,1.2,.9]],[.42,.026,2300]),1.25)),
      oud:()=>keys([38,43,48,53,58,63,68],n=>course(n,1.6,[[0,1,0],[-3.1,.75,.0026]],
        {t60:1.5,dark:.33,pos:.24,soft:.11,grit:.2},[[108,2.2,.9],[214,2.5,.75],[390,2.2,.5],[820,1.8,.3]],[.36,.035,900])),
      ney:()=>keys([62,68,74,80],n=>{
        const f=hz(n);
        const warm=table(f,(h,q)=>[0,1,.42,.23,.10,.055,.026,.014][h]||0);
        const lit=table(f,(h,q)=>[0,.9,.66,.44,.21,.13,.07,.035,.02,.012][h]||0);
        const s=sustain({f,loop:1.3,attack:.24,rise:.055,players:[[0,1,1.5,4.6]],dull:warm,bright:lit,
          open:t=>.32+.68*Math.exp(-t/.07),seed:n,air:[[f,9,.36],[f*2,8,.3],[f*3.02,7,.18],[3300,.7,.05],[6200,.8,.018]]});
        mixIn(s.data,puff(.14,n+9,.11,'band',f*2.9,1.3),.95,.012);
        return s;
      }),
      zurna:()=>keys([62,68,74,80,86],n=>{
        const f=hz(n);
        const t=table(f,(h,q)=>formant(q,[[1150,420,1],[2900,700,.72],[4600,900,.22]])*h**-.18,10500);
        const d=table(f,(h,q)=>formant(q,[[1000,500,1],[2500,600,.3]])*h**-.3,7000);
        return sustain({f,loop:.9,attack:.1,rise:.018,players:[[0,1,3,6.7],[5,.28,2,5.4]],dull:d,bright:t,open:x=>.35+x*9,seed:n,air:[[2900,1.4,.05]]});
      }),
      // Valveless field trumpets, three abreast.
      boru:()=>keys([43,50,57,64,71],n=>{
        const f=hz(n);
        const d=table(f,(h,q)=>1/h**1.25/(1+(q/620)**2.4));
        const b=table(f,(h,q)=>1/h**.62/(1+(q/2500)**3.1)*(1+.5*formant(q,[[1200,500,1]])),9000);
        return sustain({f,loop:1.6,attack:.2,rise:.038,players:[[0,1,1,4.7],[-6,.8,1.4,5.1],[7,.7,1,4.2]],dull:d,bright:b,
          open:t=>.18+.82*(1-Math.exp(-t/.055)),seed:n,air:[[1500,.8,.02]]});
      }),
      // Black Sea fiddle: narrow box, hair close to the bridge.
      kemence:()=>keys([55,61,67,73,79,85],n=>{
        const f=hz(n);
        const box=[[430,130,.9],[780,160,.85],[1350,300,1],[2500,600,.7],[3600,700,.35]];
        const t=table(f,(h,q)=>formant(q,box)*h**-.62,10500),d=table(f,(h,q)=>formant(q,box)*h**-1.05,7000);
        const s=sustain({f,loop:1.4,attack:.14,rise:.028,players:[[0,1,4.5,5.7]],dull:d,bright:t,open:x=>.5+.5*Math.exp(-x/.09),seed:n,air:[[f*2,6,.05],[2700,.9,.075]]});
        mixIn(s.data,puff(.07,n+3,.05,'band',2300,.8),.5);
        return s;
      }),
      strings:()=>keys([43,50,57,64,71,78],n=>{
        const f=hz(n),box=[[290,120,.7],[480,160,.9],[1150,420,.75],[2300,700,.42]];
        const make=(seed,side)=>sustain({f,loop:2.6,attack:.34,rise:.3,seed,
          players:[[-7*side,1,5,4.9],[4*side,.95,6,5.6],[11*side,.75,5,5.2],[-13*side,.6,4,6.1]],
          dull:table(f,(h,q)=>formant(q,box)*h**-.72/(1+(q/5200)**2),9500)});
        const l=make(n,1),r=make(n+50,-1);
        return {data:[l.data,r.data],loop:l.loop};
      }),
      // Men's choir on an open vowel, for stone rooms.
      choir:()=>keys([43,49,55,61,67,73],n=>{
        const f=hz(n),low=n<58,vowel=low?[[560,95,1],[960,120,.55],[2500,220,.2],[2950,260,.16]]:[[690,120,1],[1130,150,.55],[2750,260,.18]];
        const make=(seed,side)=>sustain({f,loop:2.8,attack:.4,rise:.34,seed,
          players:[[-9*side,1,9,4.7],[3*side,.95,11,5.3],[12*side,.8,9,5.9],[-16*side,.55,12,4.3]],
          dull:table(f,(h,q)=>formant(q,vowel)*h**-.55,5200),air:[[vowel[0][0],2,.03],[2700,1.2,.02]]});
        const l=make(n+7,1),r=make(n+90,-1);
        return {data:[l.data,r.data],loop:l.loop};
      }),
      // Seven slow sawtooths behind a breathing filter.
      pad:()=>keys([43,50,57,64,71],n=>{
        const f=hz(n);
        const make=(seed,side)=>sustain({f,loop:3.2,attack:.5,rise:.46,seed,
          players:[[-11*side,1],[-4*side,.9],[2*side,.9],[8*side,.95],[14*side,.6]],
          dull:table(f,(h,q)=>1/h/(1+(q/640)**2.6),4500),bright:table(f,(h,q)=>1/h/(1+(q/1750)**2.8),8000),open:()=>.62});
        const l=make(n+1,1),r=make(n+2,-1);
        return {data:[l.data,r.data],loop:l.loop};
      }),
      pluck:()=>keys([40,47,54,61,68,75,82],n=>analog(hz(n),.85,{cents:[-6,5],square:.4,from:Math.min(5200,900+hz(n)*7),to:240+hz(n)*1.1,fall:.075,res:.62,decay:.17,hold:.02})),
      stab:()=>keys([45,52,59,66,73],n=>analog(hz(n),1.1,{cents:[-9,0,8],from:3400+hz(n)*2,to:520+hz(n),fall:.16,res:.8,decay:.24,hold:.12})),
      bell:()=>keys([64,72,80,88],n=>{
        const x=blank(1.9),f=hz(n);let a=0,b=0,c=0;
        for(let i=0;i<x.length;i++){
          const t=i/R;a+=TAU*f/R;b+=TAU*f*3.497/R;c+=TAU*f*1.0012/R;
          x[i]=(Math.sin(a+1.9*Math.exp(-t/.16)*Math.sin(b))*Math.exp(-t/.42)+.5*Math.sin(c+.7*Math.exp(-t/.5)*Math.sin(b*.2861))*Math.exp(-t/.62))*Math.min(1,t/.0015);
        }
        return hush(x,.2);
      }),

      // GOBLET, FRAME AND KETTLE DRUMS • two or three takes of each stroke.
      dum:()=>drum(...[0,1].map(i=>{const x=modes(.62,[[93+i*2,1,.62,.22],[214+i*5,.33,.24,.05],[347,.17,.15],[512+i*13,.09,.1]]);mixIn(x,puff(.05,i+4,.03,'low',1500,.7),.34);return drive(x,1.4)})),
      tek:()=>drum(...[0,1,2].map(i=>{const k=1+[0,.021,-.017][i],x=modes(.3,[[402*k,.18,.13],[1012*k,.62,.17],[1587*k,.5,.13],[2390*k,.42,.1],[3340*k,.3,.075],[4870*k,.18,.05]]);mixIn(x,puff(.03,i+14,.016,'high',3600,.7),1.5);return x})),
      ka:()=>drum(...[0,1].map(i=>{const k=.93+i*.03,x=modes(.22,[[388*k,.3,.1],[905*k,.55,.1],[1430*k,.4,.075],[2160*k,.22,.05]]);mixIn(x,puff(.02,i+24,.013,'band',2500,.6),.8);return x})),
      slap:()=>drum(((x)=>{mixIn(x,puff(.1,33,.055,'band',1250,.7),1.7);return drive(x,1.6)})(modes(.24,[[172,.5,.07],[610,.5,.05],[1180,.5,.045]]))),
      bendir:()=>drum(...[0,1].map(i=>{
        const x=modes(.95,[[72+i,1,.95,.13],[121,.42,.5],[166+i*3,.3,.36],[248,.14,.22]]),b=eq(noise(.95,i+41),'band',2100,.6);
        for(let j=0;j<x.length;j++)x[j]+=b[j]*.42*Math.max(0,x[j])*Math.exp(-j/(.19*R));   // gut snares ride the head
        mixIn(x,puff(.04,i+44,.03,'low',900,.7),.35);return drive(x,1.2)})),
      bendirTek:()=>drum(((x)=>{mixIn(x,puff(.16,47,.1,'band',2300,.6),.7);return x})(modes(.34,[[236,.5,.2],[418,.6,.16],[733,.42,.1],[1290,.24,.06]]))),
      kudum:()=>drum(...[118,186].map((f,i)=>{const x=modes(.8,[[f,1,.72,.07],[f*1.5,.52,.5],[f*1.98,.3,.34],[f*2.44,.18,.22],[f*3.1,.1,.12]]);mixIn(x,puff(.03,i+51,.02,'low',1900,.7),.42);return x})),
      nakkare:()=>drum(...[262,349].map((f,i)=>{const x=modes(.32,[[f,1,.26,.05],[f*1.52,.6,.19],[f*2.03,.46,.13],[f*2.9,.3,.08],[f*4.4,.16,.05]]);mixIn(x,puff(.02,i+61,.012,'high',1800,.7),.7);return x})),
      davul:()=>drum(...[0,1].map(i=>{const x=modes(1.15,[[57+i*1.5,1,1.05,.42],[91,.5,.5,.18],[126+i*3,.32,.34],[173,.2,.22],[262,.12,.12]]);mixIn(x,puff(.09,i+71,.055,'low',620,.7),1.15);mixIn(x,puff(.02,i+73,.012,'band',2600,.8),.22);return drive(x,1.9)})),
      cubuk:()=>drum(...[0,1].map(i=>{const x=modes(.24,[[231,.38,.14],[415+i*9,.5,.11],[798,.4,.08],[1510+i*31,.34,.05]]);mixIn(x,puff(.06,i+81,.04,'high',2100,.6),.9);return x})),
      kos:()=>drum(((x)=>{mixIn(x,puff(.14,91,.09,'low',380,.7),1.1);return drive(x,1.7)})(modes(2.1,[[43,1,2,.3],[65,.6,1.5,.08],[86.5,.42,1.1],[108,.24,.8],[151,.13,.4]]))),
      zil:()=>drum(cymbal(2.3,101,410,46,2.5,.62),cymbal(2.3,105,436,46,2.4,.6)),
      zilShut:()=>drum(((x)=>{for(let i=0;i<x.length;i++)x[i]*=Math.exp(-i/(.055*R));return x})(cymbal(.32,111,430,34,1.5,.7))),
      riq:()=>drum(...[0,1].map(i=>{const x=blank(.26);for(let j=0;j<4;j++)mixIn(x,cymbal(.2,121+i*9+j,3400+j*510,9,.17,.5),.6-j*.11,j*.0085+.001);return eq(x,'high',4300,.6)})),
      finger:()=>drum(modes(.9,[[2790,1,.8],[2806,.7,.7],[5420,.5,.42],[7710,.3,.28],[9400,.14,.16]])),

      // NIGHT DRIVE • the electric kit.
      kick:()=>drum(((x)=>{
        let ph=0;for(let i=0;i<x.length;i++){const t=i/R;ph+=TAU*(51+118*Math.exp(-t/.021)+260*Math.exp(-t/.0035))/R;x[i]=Math.sin(ph)*(t<.05?1:Math.exp(-(t-.05)/.1))}
        mixIn(x,puff(.012,131,.007,'band',3400,.6),.45);return drive(x,1.9)})(blank(.48))),
      snare:()=>drum(...[0,1].map(i=>{const x=modes(.42,[[186,.85,.16,.25],[332,.4,.1],[495,.2,.07]]);mixIn(x,puff(.3,141+i,.19,'high',1300,.6),.72);mixIn(x,gated(.42,.2,143+i),.72,.008);return drive(x,1.3)})),
      clap:()=>drum(((x)=>{for(const [at,g] of [[0,.7],[.011,.8],[.022,.75],[.031,1]])mixIn(x,puff(.24,151+at*999|0,at>.03?.19:.022,'band',1350,.95),g,at);return x})(blank(.3))),
      hat:()=>drum(...[0,1].map(i=>eq(puff(.09,161+i,.055,'high',7200,.8),'peak',9300+i*700,1.2,6))),
      open:()=>drum(eq(cymbal(.42,171,3100,16,.42,.9),'high',6300,.7)),
      crash:()=>drum(cymbal(2.6,181,340,54,2.9,1)),
      tom:()=>drum(((x)=>{mixIn(x,gated(.4,.16,191),.16);return drive(x,1.6)})(modes(.62,[[104,1,.5,.62],[171,.3,.22,.2],[260,.14,.12]]))),
      rim:()=>drum(((x)=>{mixIn(x,puff(.01,195,.006,'high',2000,.7),.6);return x})(modes(.12,[[512,.6,.05],[1705,.8,.045],[2620,.4,.03]]))),
      riser:()=>drum(((x)=>{let l=0,b=0;const r=dice(201),n=x.length;for(let i=0;i<n;i++){const u=i/n,g=2*Math.sin(Math.PI*(260*22**u)/R);l+=g*b;const h=r()*2-1-l-.55*b;b+=g*h;x[i]=b*u*u*(u>.985?(1-u)/.015:1)}return x})(blank(2.4))),
      boom:()=>drum(((x)=>{let ph=0;for(let i=0;i<x.length;i++){const t=i/R;ph+=TAU*(31+58*Math.exp(-t/.13))/R;x[i]=Math.sin(ph)*Math.exp(-t/.55)*Math.min(1,t/.002)}mixIn(x,puff(.5,211,.35,'low',300,.7),.8);return hush(drive(x,1.5),.3)})(blank(2.2))),

      // STREET COLOURS • rails, forge, cistern, fog signal.
      anvil:()=>drum(...[0,1].map(i=>{const f=i?604:532,x=modes(1.1,[[f,.6,.55],[f*2.71,.7,.9],[f*4.93,.5,.6],[f*7.2,.3,.35],[f*9.8,.16,.2]]);mixIn(x,puff(.05,221+i,.03,'band',2500,.5),1);return drive(x,1.6)})),
      clack:()=>drum(((x)=>{mixIn(x,puff(.08,231,.05,'low',700,.7),1);mixIn(x,puff(.07,233,.04,'low',620,.7),.7,.052);return x})(modes(.3,[[143,.6,.09],[471,.32,.07],[1180,.18,.05],[2240,.1,.04]]))),
      drop:()=>drum(...[0,1].map(i=>{const x=blank(.3);let ph=0;for(let j=0;j<x.length;j++){const t=j/R;ph+=TAU*(i?1130:810)*(1+Math.min(t,.05)*13)/R;x[j]=Math.sin(ph)*Math.exp(-t/.032)*Math.min(1,t/.003)}return x})),
      horn:()=>keys([38,45],n=>{const f=hz(n);return sustain({f,loop:2.2,attack:.7,rise:.6,seed:n,players:[[0,1],[-7,.8],[5,.5]],dull:table(f,(h,q)=>1/h**.8*formant(q,[[230,120,1],[520,160,.7],[900,300,.3]]),2600),air:[[420,.8,.07]]})})
    };
    // Room responses: a wet street, a tiled court, the flooded columns.
    const rooms={street:[1.25,5200,.012],court:[2,4300,.02],cistern:[4.1,2900,.034]};
    function room(name){
      const [t60,bright,gap]=rooms[name];
      return [0,1].map(ch=>{
        const x=blank(t60*1.05),r=dice(301+ch*7);let lp=0;
        for(let i=0;i<x.length;i++){
          const t=i/R,k=1-Math.exp(-TAU*(bright*Math.exp(-t*2.1/t60)+380)/R);
          lp+=k*(r()*2-1-lp);
          x[i]=t<gap?0:lp*Math.exp(-6.9*t/t60)*Math.min(1,(t-gap)/.03+.25);
        }
        for(let j=0;j<9;j++)x[Math.round((gap*.55+(j+1)**1.35*.0062*(1+ch*.07))*R)]+=(r()>.5?1:-1)*.62/(1+j*.5);
        return eq(hush(x,.2),'high',150,.6);
      });
    }
    return {rate:R,names:Object.keys(bench),rooms:Object.keys(rooms),
      make:name=>rooms[name]?[{root:60,data:room(name),loop:null}]:bench[name]()};
  };

  /* Build in a worker beside the loading cover. On a browser that refuses
     blob workers the same benches run in short slices on the page. */
  let local=null,worker=null,queue=[],busy=false;
  const ready=new Map(),waiting=new Map();
  function done(name,set){
    ready.set(name,set);
    const list=waiting.get(name);waiting.delete(name);
    if(list)for(const f of list)f(set);
  }
  function slice(){
    busy=false;const name=queue.shift();if(!name)return;
    if(!ready.has(name))done(name,(local||=workshop()).make(name));
    if(queue.length){busy=true;setTimeout(slice,4)}
  }
  function order(name,receive){
    if(ready.has(name)){receive?.(ready.get(name));return}
    const known=waiting.has(name);
    if(!known)waiting.set(name,[]);
    if(receive)waiting.get(name).push(receive);
    if(known)return;
    if(worker)worker.postMessage(name);
    else{queue.push(name);if(!busy){busy=true;setTimeout(slice,4)}}
  }
  function open(){
    if(worker||typeof Worker==='undefined'||typeof Blob==='undefined')return;
    try{
      const url=URL.createObjectURL(new Blob(['const w=('+workshop+')();onmessage=e=>{const s=w.make(e.data);postMessage([e.data,s],s.flatMap(k=>k.data.map(d=>d.buffer)))}'],{type:'text/javascript'}));
      const w=new Worker(url);worker=w;
      w.onmessage=e=>done(...e.data);
      w.onerror=()=>{ // Fall back once, keeping every order that is still open.
        if(worker!==w)return;worker=null;w.terminate();
        for(const name of waiting.keys())queue.push(name);
        if(!busy&&queue.length){busy=true;setTimeout(slice,4)}
      };
    }catch(_){worker=null}
  }
  window.RainInstruments={workshop,open,drop:name=>{if(!window.RainInstruments.sync)ready.delete(name)},
    order(name,receive){if(window.RainInstruments.sync)receive?.(window.RainInstruments.make(name));else order(name,receive)},
    // Offline renders and tests: everything at once, on this thread.
    make:name=>{if(!ready.has(name))done(name,(local||=workshop()).make(name));return ready.get(name)},
    names:()=>(local||=workshop()).names,rooms:()=>(local||=workshop()).rooms,rate:44100};
})();

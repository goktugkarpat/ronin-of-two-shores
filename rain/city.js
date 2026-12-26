// The distant shore, front elevations and walkable 3D roof edges scroll at different depths.
(() => {
  'use strict';
  // Attenuate only light reflected by the deck, including the Canvas fallback.
  // Keep the reflected hue tied to costume and weapon, including the
  // second shore. The same palette supplies both wet-deck renderers.
  const deckHues={
    hunter:'ice',drone:'ice',engineer:'ice',ferryman:'ice',
    viper:'red',collector:'red',shade:'red',reaper:'red',
    drowned:'ice',leech:'ice',railhunter:'ice',mantis:'ice',
    peacock:'opal',basilisk:'opal',immortal:'opal',
    silk:'red',cranequeen:'red',emperor:'red'
  };
  function deckGain(e){
    const gain=(e.boss?1.12:.72)+(e.action==='windup'?e.progress*.6:0);
    return gain*(e.kind==='viper'||e.kind==='collector' ? .76 : .86);
  }
  const images={},sourceRoot=document.currentScript?.src;
  // The same deck, carriage or tower can be requested by multiple districts.
  // A weak index lets those districts share one decoded source without
  // pinning the artwork after its last active consumer has let it go.
  const illustrations=new Map(),decodes=new WeakMap();
  function picture(name){
    const old=illustrations.get(name)?.deref();
    if(old&&!old.retryAt&&!(old.complete&&old.naturalWidth===0))return old;
    const image=new Image(),file=name+'.webp';
    image.decoding='async';
    image.src=window.RainTextures?.[file]||(sourceRoot?new URL('art/'+file,sourceRoot).href:'rain/art/'+file);
    if(typeof WeakRef==='function')illustrations.set(name,new WeakRef(image));
    return image;
  }
  function decode(image){
    let work=decodes.get(image);
    if(!work){
      work=unpack(image);
      decodes.set(image,work);
      work.catch(()=>decodes.delete(image));
    }
    return work;
  }
  // decode() may reject when Chrome suspends a tab even though the image
  // finished loading. Accept a drawable surface or fetch once more. Never
  // insert a broken image into a permanently cached canvas.
  async function unpack(image){
    for(let attempt=0;attempt<2;attempt++){
      try{
        if(image.decode)await image.decode();
        else if(!image.complete)await new Promise((resolve,reject)=>{
          image.addEventListener('load',resolve,{once:true});
          image.addEventListener('error',reject,{once:true});
        });
        if(image.width&&image.height)return image;
      }catch(error){
        if(image.complete&&image.naturalWidth&&image.naturalHeight)return image;
        if(attempt)throw error;
      }
      if(!attempt)image.src=image.src;
    }
    throw new Error('Empty city illustration');
  }
  // Keep opening the first district independent of the chapter's artwork.
  // Decode incoming streets in the background; use the first shore on failure.
  // Full-size panoramas cross the compositor boundary at native scale.
  // Keep only one decoded source. A slow or interrupted bitmap decode can
  // still use the regular Image loader, including mixed or file builds.
  async function panoramaSource(name){
    const file=name+'.webp',embedded=window.RainTextures?.[file];
    if(window.createImageBitmap){
      try{
        if(embedded?.startsWith('data:image/webp;base64,')&&Uint8Array.fromBase64){
          const bytes=Uint8Array.fromBase64(embedded.slice(23));
          return await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
        }
        if(!embedded&&/^https?:/.test(sourceRoot)&&window.fetch){
          const response=await fetch(new URL('art/'+file,sourceRoot));
          if(response.ok)return await createImageBitmap(await response.blob());
        }
      }catch{} // Retain the original element path on unsupported devices.
    }
    return decode(picture(name));
  }
  function paintedImage(cache,key){
    let im=cache[key];
    if(!im||im.retryAt&&performance.now()>=im.retryAt){
      const pending=im=cache[key]={};
      pending.task=panoramaSource(key).then(plate=>{
        if(cache[key]!==pending){plate.close?.();return false}
        plate.painted=true;cache[key]=plate;return true;
      }).catch(()=>{pending.retryAt=performance.now()+12000;return false});
    }
    return im;
  }
  function forgetImage(cache,key){
    cache[key]?.close?.();
    delete cache[key];
  }
  const empireImage=k=>paintedImage(images,'empire'+k);
  // Distant skies are the largest single group of images. Keep the first
  // painting for New game and the active approach for turning back. Menu
  // previews start their own decode, never a chain through the chapter.
  const skiesLoading=new Map();
  function holdSkies(index){
    for(let i=1;i<7;i++){
      if(index===i||district>=0&&district<7&&Math.abs(i-district)<=1)continue;
      delete images['sky-'+i];
      skiesLoading.delete(i);
    }
  }
  function sky(i){
    const file='sky-'+i,entry=skiesLoading.get(i);
    if(images[file])return Promise.resolve(true);
    if(entry&&(!entry.retry||performance.now()<entry.retry))return entry.ready;
    const image=picture(file),next={};
    skiesLoading.set(i,next);
    // A delayed or missing sky must not stall Continue. Keep painting
    // the street's own shore beneath the towers until decoding finishes.
    next.ready=new Promise(resolve=>{
      const timeout=setTimeout(()=>resolve(false),850);
      decode(image).then(()=>{
        clearTimeout(timeout);
        if(skiesLoading.get(i)===next)images[file]=image;
        resolve(true);
      },()=>{
        clearTimeout(timeout);
        next.retry=performance.now()+12000;
        resolve(false);
      });
    });
    return next.ready;
  }
  let requested=-1;
  function preload(i){
    if(!Number.isInteger(i)||i<0)return Promise.resolve(false);
    holdSkies(i);
    const old=requested;requested=i;
    if(i<7||i>=14){
      if(old>=7&&old<14&&(district<7||district>=14)){
        for(let j=0;j<7;j++)forgetImage(images,'empire'+j);
        window.RainEmpire?.release?.();
      }
      return i<7?sky(i):Promise.resolve(true);
    }
    // Resolve menu navigation bursts before starting a large decode.
    return Promise.resolve().then(()=>requested===i?previewEmpire(i):false).catch(()=>false);
  }
  function previewEmpire(i){
    // Start at chapter selection and release abandoned panoramas.
    for(let j=7;j<14;j++)if(Math.abs(j-i)>1)forgetImage(images,'empire'+(j-7));
    const plate=empireImage(i-7),panorama=plate.task||!!plate.painted;
    return new Promise(resolve=>{
      const cap=setTimeout(()=>resolve(false),850);
      Promise.all([panorama,window.RainEmpire?.preload?.(i)??true]).then(values=>{
        clearTimeout(cap);resolve(values.every(Boolean));
      },()=>{clearTimeout(cap);resolve(false)});
    });
  }
  const ready=Promise.all([sky(0),...['strait','quarter','station','glass','harbor','facades','railcar','houses',"shore0","shore1","shore2","shore3","shore4","shore5","shore6",
    ...[0,1,2,3,4,5,6].map(i=>"coast"+i),"far-bosphorus","far-harbor","near-galata","near-bridge","near-pier","near-haydarpasa","near-maiden","near-ortakoy","mega-back","mega-front","c-pillar"].map(name=>{
    return decode(images[name]=picture(name));
  })]).then(prepareBase);
  // Keep the previous and next paintings through a crossing. Preloading
  // the entire second chapter on the first title screen starves small GPUs.
  function evict(index){
    for(let k=0;k<7;k++)if(index<7||index>=14||Math.abs(index-7-k)>1)forgetImage(images,'empire'+k);
    if(index<7||index>=14)window.RainEmpire?.release?.();
    if(index<14)window.RainMortalCity?.release?.();
  }
  const skies=['strait','quarter','station','station','glass','harbor','harbor','harbor','quarter','glass','glass','station','station','harbor','quarter','quarter','harbor','station','glass','quarter','harbor'];
  const bg=document.getElementById('city').getContext('2d',{alpha:false});
  const surface=document.getElementById('solids');
  const random=i=>{const a=Math.sin(i*169.73+2.1)*5787.01;return a-Math.floor(a)};
  const lights=new Map();
  function glow(ctx,x,y,r,tint,brightness=1){
    if(ctx.canvas.id&&r>0&&r<=180&&(lights.has(tint)||lights.size<70)){
      let a=lights.get(tint);
      if(!a){
        a=document.createElement('canvas');a.width=a.height=256;
        glow(a.getContext('2d',window.RainPaintOptions),128,128,128,tint);
        lights.set(tint,a);
      }
      const old=ctx.globalAlpha;ctx.globalAlpha=old*brightness;
      ctx.drawImage(a,x-r,y-r,r*2,r*2);ctx.globalAlpha=old;
      return;
    }
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,tint);grad.addColorStop(1,tint.slice(0,7)+'00');
    const alpha=ctx.globalAlpha;ctx.globalAlpha=alpha*brightness;
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.globalAlpha=alpha;
  }
  const cameraDepth=1580;
  const deckLip=p=>p.kind==='train'?8:p.thin?10:23;
  const deckProjection=thin=>cameraDepth/(cameraDepth+(thin?84:150));
  function deckBack(front,ratio){
    const horizon=75/view.z-view.shift;
    return horizon+(front-horizon)*ratio;
  }
  function makeRenderer(){
    if(!window.THREE)return null;
    const gl=surface.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
    if(!gl)return null;
    const T=THREE;
    const renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:true,antialias:true});
    const scene=new T.Scene();
    const depth=cameraDepth;
    const camera=new T.PerspectiveCamera(2*Math.atan(360/depth)*180/Math.PI,1280/720,5,3500);
    camera.setViewOffset(1280,720,0,285,1280,720);
    camera.position.set(640,-75,depth);
    const hemi=new T.HemisphereLight(0xe2f4ff,0x6578a4,1.8);
    const sun=new T.DirectionalLight(0xffc589,1.85);
    sun.position.set(-500,230,340);
    scene.add(hemi,sun);
    const cube=new T.BoxGeometry(1,1,1);
    const mat=new T.MeshLambertMaterial();
    const lamps=new T.MeshBasicMaterial();
    // Keep the same instanced beams. Fit the paint in local mill units
    // on each face (a single unscaled UV would stretch as the span grows).
    const patina=new T.CanvasTexture(forgedSteel());
    patina.wrapS=patina.wrapT=T.RepeatWrapping;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.metalWash={value:patina};
      shader.vertexShader='varying vec4 plateFace;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 ext=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 size=vec2(abs(normal.x)>.5?ext.z:ext.x,abs(normal.y)>.5?ext.z:ext.y);
        plateFace=vec4(uv*size,size);
      `);
      // Work after Three's instance colour so glancing light survives on
      // dark posts and rivets, independently of the blue steel paint.
      shader.fragmentShader='uniform sampler2D metalWash;\nvarying vec4 plateFace;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 pxy=plateFace.xy;
        vec2 edgeDist=min(pxy,plateFace.zw-pxy);
        float edgeDepth=min(edgeDist.x,edgeDist.y);
        vec3 glaze=texture2D(metalWash,pxy/128.).rgb;
        float body=smoothstep(4.,11.,min(plateFace.z,plateFace.w));
        float bevel=1.-smoothstep(.15,1.05,abs(edgeDepth-1.7));
        float cool=step(pxy.x,plateFace.z*.5);
        float shade=.57+.43*smoothstep(.2,1.3,edgeDepth);
        vec3 paint=diffuseColor.rgb*(.02+glaze*2.2)*shade;
        paint+=bevel*glaze*mix(vec3(.031,.021,.014),vec3(.032,.045,.062),cool);
        paint+=smoothstep(.10,.31,glaze.r-glaze.b)*vec3(.112,.062,.023);
        paint+=smoothstep(.54,.84,glaze.b)*vec3(.019,.042,.069);
        diffuseColor.rgb=mix(diffuseColor.rgb,paint,body);
      `);
    };
    // A fixed light budget for the immediate foreground. Each source is a
    // vertical luminous ribbon standing behind the point of action. Keep the
    // uniforms allocated when moving from the street to an arena.
    const sources=Array.from({length:8},()=>new T.Vector4());
    const colors=Array.from({length:8},()=>new T.Vector3());
    // A seamless roof tile. RG = tangent normal, B = ridge occlusion, A = specular mask.
    // Bake once during asset loading, not per material or per frame.
    function weatheredPlate(){
      const w=256,h=128,bytes=new Uint8Array(w*h*4);
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const u=x%128,v=y%64,dx=Math.min(u,127-u),dy=Math.min(v,63-v);
        const bevel=Math.min(dx,dy),edge=Math.max(0,1-bevel*.27);
        const etch=Math.sin((x*3+y*7)*Math.PI/32);
        const pit=dx>5&&dy>5&&Math.hypot(dx-9,dy-9)<3;
        const rough=random(i+13),grain=random(y*17+Math.floor(x/22));
        bytes[i]=127+(rough-.5)*25+(dx<dy?(u<64?-1:1)*edge*89:0);
        bytes[i+1]=127+(grain-.5)*30+(dy<=dx?(v<32?-1:1)*edge*83:0);
        bytes[i+2]=pit?125:255-92*edge;
        bytes[i+3]=pit?235:44+grain*35+rough*68+Math.max(0,etch-.9)*690;
      }
      const map=new T.DataTexture(bytes,w,h);
      map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
      map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
      return map;
    }
    const wet=new T.ShaderMaterial({
      uniforms:{plate:{value:weatheredPlate()},time:{value:0},power:{value:0},gateX:{value:0},district:{value:0},joinX:{value:0},study:{value:0},rays:{value:1},
        localCount:{value:0},emitters:{value:sources},hues:{value:colors}},
      vertexShader:`
        varying vec3 pos;
        void main(){
          vec4 v=instanceMatrix*vec4(position,1.);
          pos=v.xyz;
          gl_Position=projectionMatrix*modelViewMatrix*v;
        }`,
      fragmentShader:`
        varying vec3 pos;
        uniform float time;
        uniform float power;
        uniform float gateX;
        uniform float district,joinX;
        uniform float study;
        uniform sampler2D plate;
        uniform float rays;
        uniform int localCount;
        uniform vec4 emitters[8];
        uniform vec3 hues[8];
        // Trace the bounce from the puddles to a row of illuminated windows and
        // neon tubes on the opposite wall. All intersections are in world space.
        vec3 mirror(vec3 at, vec3 ray,float zone) {
          if (ray.z >= -.01) return vec3(0.);
          float distanceToWall = (-690. - at.z) / ray.z;
          vec2 hit = at.xy + ray.xy * distanceToWall;
          vec2 tile = mod(hit,vec2(324.,176.));
          float bar = (1.-smoothstep(0.,13.,abs(tile.y-126.))) * step(tile.x,224.);
          vec2 windowPos = abs(mod(tile,vec2(54.,88.)) - vec2(27.,44.));
          float glass=(1.-smoothstep(14.,23.,windowPos.x))*(1.-smoothstep(21.,36.,windowPos.y));
          float lamp=step(.49,fract(sin(dot(floor(hit/vec2(54.,88.)),vec2(34.14,83.2)))*1273.47));
          vec3 hue=mod(floor(hit.x/324.)+zone,2.)>.5?vec3(.96,.19,.095):vec3(.09,.65,.89);
          if(zone>6.5){
            vec3 cold=zone<7.5?vec3(.29,.52,.88):zone<8.5?vec3(.63,.20,.12):zone<9.5?vec3(.58,.17,.71):zone<10.5?vec3(.04,.82,.71):zone<11.5?vec3(.12,.42,.88):vec3(.81,.1,.05);
            hue=mod(floor(hit.x/324.)+zone,2.)>.5?vec3(.94,.43,.125):cold;
          }
          return vec3(.86,.55,.25)*lamp*glass*.57 + hue*bar*.72;
        }
        float rand(vec2 p){return fract(sin(dot(mod(p,997.),vec2(43.39,87.71)))*1385.38);}
        // Intersect a single reflected camera ray with finite light cards.
        // A thin reflected strip and its wider, dimmer penumbra share one hit.
        vec3 localMirror(vec3 at,vec3 ray,float wetness){
          if(ray.z>=-.03)return vec3(0.);
          vec3 result=vec3(0.);
          float inverse=1./ray.z;
          for(int i=0;i<8;i++){
            if(i>=localCount)break;
            vec4 light=emitters[i];
            if(abs(at.x-light.x)>290.)continue;
            float reach=(-light.z-at.z)*inverse;
            vec2 hit=at.xy+ray.xy*reach;
            float dx=abs(hit.x-light.x);
            float dy=abs(hit.y+light.y);
            float halfWidth=light.w;
            float card=(1.-smoothstep(.12,1.2,dx/halfWidth))*(1.-smoothstep(27.,72.,dy));
            float pool=max(0.,1.-dx/(halfWidth*3.7))*(1.-smoothstep(30.,125.,dy));
            float spread=1.-smoothstep(0.,130.,abs(at.x-light.x)+.5*dy);
            result+=hues[i]*(card*.78*wetness+pool*pool*.62+spread*spread*.29);
          }
          return result;
        }
        void main(){
          // Keep the rain grain fixed across the change of world origin.
          vec2 p=pos.xz;
          float incoming=step(joinX-2400.,p.x);
          p.x-=joinX*incoming;
          float glint=rand(floor(p*vec2(.65,.78)));
          float block=rand(floor(p*vec2(.08,.27)));
          float wave=sin(p.y*.56+time*3.+sin(p.x*.21))*.85;
          float light=pow(max(0.,cos(p.x*.025+wave*.24)),12.);
          float cut=step(.019,fract(p.x/83.))*step(.037,fract(p.y/29.));
          vec3 steel=mix(vec3(.047,.085,.145),vec3(.34,.49,.64),block*.47+glint*.33);
          steel+=vec3(1.,.47,.16)*light*(glint*.65+.13);
          if(rays>.5){
            float ripple=sin(p.x*.088+sin(p.y*.11+time*1.72)+p.y*.19-time*1.25);
            float low=sin(p.y*.043+p.x*.037+.76*wave);
            vec3 n=normalize(vec3(wave*.015+.049*(glint-.5)+ripple*.021,1.,(block-.5)*.037+low*.022+wave*.012));
            vec4 detail=vec4(.5,.5,1.,.5);
            float puddle=0.;
            if(study>.5){
              detail=texture2D(plate,p/vec2(166.,116.));
              vec2 uv=p/vec2(58.,44.);
              vec2 cell=floor(uv);
              float phase=fract(time*1.51+rand(cell));
              vec2 dir=fract(uv)-.5;
              float r=length(dir);
              float ring=sin((r-phase*.43)*73.)*(1.-smoothstep(.01,.07,abs(r-phase*.43)))*(1.-phase);
              puddle=smoothstep(-.25,.66,sin(p.x*.041+.43*sin(p.y*.08))+.4*cos(p.y*.116+block*.4));
              n=normalize(vec3(n.xz*(1.-.59*puddle)+dir*ring*.24+(detail.rg-.5)*(.17-.12*puddle),1.).xzy);
            }
            vec3 bounce=reflect(normalize(pos-cameraPosition),n);
            float depth=.55+.23*low+.17*glint+.10*ripple;
            steel=steel*.78+mirror(vec3(p.x,pos.yz),bounce,district+(joinX>0.?incoming:0.))*(.29+.34*glint+.11*depth);
            vec3 lightHit=localMirror(pos,bounce,.29+.48*depth+.42*glint);
            // Expose the *sum* of sword, actor and hit light equally in
            // all channels. Per-channel clipping bleached the puddles.
            float peak=max(lightHit.r,max(lightHit.g,lightHit.b));
            lightHit*=1./(1.+.95*peak);
            steel+=lightHit*.97;
            if(study>.5){
              vec3 spec=vec3(.65,.87,1.)*pow(max(0.,dot(n,normalize(vec3(.16,1.,-.05)))),84.)*detail.a*.115;
              steel=detail.b*(mix(steel*.83,steel*1.06+lightHit*.11,puddle)+spec);
            }
            if (power>0.002) {
              // Warm ribbons below the gate lamps move with the wet deck.
              float glimmer=(.54+glint*.39+wave*.18)*power*(joinX>0.?1.-incoming:1.);
              if(district>5.5&&district<6.5) {
                float span=abs(pos.x-gateX+wave*12.);
                float x=min(span*.84,abs(span-522.));
                float lamp=1.-smoothstep(11.,104.,x);
                steel+=vec3(.99,.49,.14)*glimmer*(.045+.56*lamp);
              } else {
                steel+=vec3(.94,.54,.18)*glimmer*(.09+.08*light);
              }
            }
          }
          float hot=max(steel.r,max(steel.g,steel.b));
          steel/=1.+.92*max(0.,hot-.83);
          steel+=vec3(.63,.79,.84)*step(.976,glint)*max(0.,sin(time*6.+p.y));
          gl_FragColor=vec4(steel*(.48+.52*cut),1.);
        }`
    });
    let current=null;
    function rebuild(level){
      for(const mesh of [...scene.children])if(mesh.isInstancedMesh){scene.remove(mesh);mesh.dispose();}
      current=level;
      const buckets=new Map([[mat,[]],[lamps,[]],[wet,[]]]);
      function slab(x,y,z,w,h,d,color,material=mat,angle=0){
        const matrix=new T.Matrix4().makeRotationZ(angle);
        matrix.scale(new T.Vector3(w,h,d));
        matrix.setPosition(x,-y,z);
        buckets.get(material).push([matrix,new T.Color(color)]);
      }
      for(const p of level.platforms){
        // Dressed decks are painted on the stage; only plain spans stay wet steel.
        if(window.RainGround?.skin(level,p))continue;
        const x=p.x+p.w/2, y=p.y,thin=p.thin;
        const train=p.kind==='train';
        const lip=deckLip(p);
        const baseZ=thin?-42:-75;
        slab(x,y+lip+4,baseZ,p.w,9,-baseZ*2,0xffffff,wet);
        slab(x,y+lip+10,-8,p.w,15,16,train?0x164f5a:0x29394e);
        slab(x,y+lip+1,1,p.w,2.5,4,0xa0b7c9);
        slab(x,y+lip+18,0,p.w,3,6,0x0d1527);
        const count=Math.max(2,Math.floor(p.w/67));
        for(let i=0;i<count;i++){
          const bx=p.x+(i+.5)*p.w/count;
          slab(bx,y+lip+10,2,3,4,4,0x8c99a1);
          if(!train)slab(bx-16,y+lip+10,1,5,15,3,0x172234);
        }
        for(const dir of [-1,1]){
          const end=x+(p.w/2-16)*dir;
          slab(end,y+lip+3,4,29,3,3,p.kind==='glass'?0x99fffb:0xffc87b,lamps);
          slab(end+dir*12,y+lip+8,4,4,10,4,0xf7b162,lamps);
        }
        if(!thin&&(train||p.kind==='steel'||p.kind==='dock')){
          const base=y+(train?172:30);
          slab(x,base+13,-21,p.w,27,38,0x243247);
          slab(x,base+2,-5,p.w,5,11,0x4c6070);
          for(let u=p.x+50;u<p.x+p.w-12;u+=235){
            // Return the final brace into the bridge when the last bay
            // is short. The old upward tip could float over a jump gap.
            const col=Math.min(u,p.x+p.w-21);
            const dir=col+80>p.x+p.w?-1:1;
            slab(col,base+185,-34,30,344,35,0x182033);
            slab(col,base+182,-12,5,335,4,0x465161);
            slab(col+dir*33,base+50,-31,12,102,16,0x364459,mat,-.79*dir);
            slab(col,base+12,-1,38,9,5,0x633f27);
            slab(col,base+12,2,25,3,5,0xffb55d,lamps);
          }
        }
      }
      for(const [material,parts] of buckets){
        const batch=new T.InstancedMesh(cube,material,parts.length);
        parts.forEach(([matrix,color],i)=>{batch.setMatrixAt(i,matrix);if(material!==wet)batch.setColorAt(i,color)});
        batch.frustumCulled=false;scene.add(batch);
      }
    }
    function localLight(s,cam,on){
      const uni=wet.uniforms;
      uni.localCount.value=0;
      if(!on)return;
      let count=0;
      function source(x,y,w,r,g,b,gain,z=353){
        if(count>=8||x<view.left-210||x>view.right+210||gain<.01)return;
        // At the reflected height of a character the perspective shift of
        // a distant light should still meet the silhouette at ground level.
        sources[count].set(x+(x-cam-640)*(z-80)/depth,y,z,w);
        colors[count++].set(r*gain,g*gain,b*gain);
      }
      const p=s.p;
      if(p.hp>0){
        source(p.x-16*p.face,p.y-78,47,1,.085,.069,.76);
        if(p.action==='parry'||p.action==='bow')source(p.x+p.face*53,p.y-100,22,.14,.74,1,.87);
        if(p.action==='attack'&&p.progress>.17&&p.progress<.535){
          // Sample the same articulated wrist used for contact. The glint
          // crosses the wet deck with the steel, even on a high target.
          const pose=window.Ronin.contact(p);
          const u=Math.min(1,(p.progress-.17)/.105,(.535-p.progress)/.26);
          const extent=9+pose.projection*46;
          const x=pose.x+Math.cos(pose.angle)*extent;
          const y=pose.y+Math.sin(pose.angle)*extent;
          source(p.x+p.face*x,p.y+y,38+6*pose.projection,1,.68,.28,u*u*(3-2*u)*1.58);
        }
      }
      for(const e of s.enemies){
        if(e.hp<=0)continue;
        const flash=Math.max(0,1-(s.time-e.hitAt)*5);
        const gain=deckGain(e);
        const x=e.x,y=e.y-e.stats.height*.50;
        if(flash>0)source(x,y,41,.28,.69,1,flash*.89);
        const tint=deckHues[e.kind],radius=e.boss?52:33;
        if(tint==='ice')source(x,y,radius,.025,.69,1,gain);
        else if(tint==='red')source(x,y,radius,1,.043,.33,gain);
        else if(tint==='opal')source(x,y,radius,.52,.21,1,gain);
        else source(x,y,radius,1,.29,.026,gain);
      }
      for(const q of s.shots){
        if(count>=8)break;
        if(q.friendly)source(q.x,q.y,19,.1,.85,1,.96);
        else source(q.x,q.y,24,1,.26,.07,1.14);
      }
      for(const l of s.level.streetLamps)source(l.x,l.y-98,38,1,.42,.055,1.22);
      for(const l of RainArena.lamps(s))source(l.x,l.y,64,l.r,l.g,l.b,l.gain);
      const exit=s.level.exit;
      if(s.cleared&&!s.level.link)source(exit.x,exit.y-105,34,.13,1,.78,1.22);
      uni.localCount.value=count;
    }
    // Compiling alone leaves texture transfer, cube buffers and attribute
    // bindings for the first visible scene. Submit one clipped cold draw
    // while the cover is still up, then clear it before exposing the canvas.
    if(window.RainLevels?.length){
      rebuild(RainLevels[0]);
      renderer.compile(scene,camera);
      renderer.setScissor(0,0,2,2);
      renderer.setScissorTest(true);
      try{renderer.render(scene,camera)}
      finally{renderer.setScissorTest(false);renderer.clear()}
    }
    return {
      resize(w,h){renderer.setSize(w,h,false)},
      restored(){
        current=null;
        // The brush tile itself was also a 2D surface on the old GPU.
        metalPlate=null;
        patina.image=forgedSteel();patina.needsUpdate=true;
        wet.uniforms.plate.value.needsUpdate=true;
      },
      render(s,cam,t,rays,shift){
        if(current!==s.level)rebuild(s.level);
        if(camera.zoom!==view.z){
          camera.zoom=view.z;
          camera.updateProjectionMatrix();
        }
        camera.position.x=640+cam;camera.position.y=shift-75/view.z;
        wet.uniforms.time.value=t;wet.uniforms.district.value=s.index;wet.uniforms.study.value=Nocturne.active?1:0;
        wet.uniforms.rays.value=rays?1:0;
        wet.uniforms.joinX.value=s.level.link?.origin??0;
        wet.uniforms.power.value=gridPower(s);
        wet.uniforms.gateX.value=cam+640+(gateCenter(s,cam)-640)/view.z;
        localLight(s,cam,rays);
        renderer.render(scene,camera);
      }
    };
  }
  // A repeatable cold-rolled paint tile. Broad scumbled strokes run
  // under narrow scrapes, vertical rust and hand-seated hinge bolts.
  // The fallback painter samples the same canvas behind the traffic.
  let metalPlate;
  function forgedSteel(){
    if(metalPlate)return metalPlate;
    const a=document.createElement('canvas');a.width=a.height=256;
    const c=a.getContext('2d');c.scale(2,2);
    c.fillStyle='#717377';c.fillRect(0,0,128,128);
    for(let k=0;k<460;k++){
      const x=random(k+484)*128,y=random(k+919)*128;
      const length=k<84?8+random(k)*29:1.4+random(k)*10;
      const width=k<84?2+4*random(k+137):.37+random(k+492)*1.3;
      const slope=random(k+23)*3-1.8;
      c.fillStyle=['#271f3842','#a7c8db49','#df8e5529','#181e2e39'][k%4];
      for(let j=0;j<=(x+length>=128?1:0);j++){
        const u=x-j*128;
        c.beginPath();c.moveTo(u,y);c.lineTo(u+length*.53,y-width*.7);
        c.lineTo(u+length,y+slope);c.lineTo(u+length*.22,y+width*.36);c.fill();
      }
    }
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=i*32+12,y=j*32+14;
      c.fillStyle='#3e2a267a';c.fillRect(x-.75,y,2,4+9*random(i+5*j));
      for(const [dx,dy,r,tint] of [[0,.66,2.42,'#222032'],[0,-.39,1.66,'#9c7053'],[-.31,-.94,.94,'#ffe9af']]){
        c.fillStyle=tint;c.beginPath();c.arc(x+dx,y+dy,r,0,Math.PI*2);c.fill();
      }
    }
    return metalPlate=a;
  }
  let model,lost=false,retryDeck=0,interruptions=0;
  function paintedRoofs(error){
    lost=true;surface.style.visibility='hidden';
    // An interrupt can arrive before the context-lost message, or on a
    // device which never sends it. Draw the painted floor immediately
    // and space out any attempts to reconstruct the hardware layer.
    retryDeck=error?performance.now()+Math.min(30000,350*4**Math.min(4,interruptions++)):0;
    if(error&&interruptions===1)console.warn('Using the painted roof layer',error);
  }
  function restoreDeck(){
    try{
      model.restored();model.resize(bg.canvas.width,bg.canvas.height);
      lost=false;retryDeck=0;surface.style.visibility='';
    }catch(error){paintedRoofs(error)}
  }
  try{model=makeRenderer()}catch(error){paintedRoofs(error)}
  if(model){
    // THREE rebuilds its internal state before our restored handler.
    surface.addEventListener('webglcontextlost',e=>{e.preventDefault();paintedRoofs()});
    surface.addEventListener('webglcontextrestored',restoreDeck);
  }
  let cityLost=false;
  // A restored 2D surface has an identity transform. The independently
  // cached canvases may also have been discarded with the graphics device.
  // Forget only derived paint. Decoded WebPs and the simulation stay put.
  function invalidate(){
    epoch++;district=pendingTitle=-1;
    for(const key of Object.keys(cutouts))delete cutouts[key];
    lights.clear();ferryArt.length=0;metalPlate=null;
    window.RainPassage?.invalidate?.();
    window.RainMortalCity?.invalidate?.();
    window.RainGround?.kit?.sheets?.clear();
    if(!cityLost){
      bg.setTransform(bg.canvas.width/1280,0,0,bg.canvas.height/720,0,0);
      if(carriageSource)trimCarriage();
    }
  }
  bg.canvas.addEventListener('contextlost',()=>{cityLost=true});
  bg.canvas.addEventListener('contextrestored',()=>{cityLost=false;invalidate()});
  function resize(w=bg.canvas.width,h=bg.canvas.height){
    if(!(w>0&&h>0))return;
    if(bg.canvas.width!==w)bg.canvas.width=w;
    if(bg.canvas.height!==h)bg.canvas.height=h;
    bg.setTransform(w/1280,0,0,h/720,0,0);
    if(model&&!lost&&(surface.width!==w||surface.height!==h)){
      try{model.resize(w,h)}catch(error){paintedRoofs(error)}
    }
  }
  // Bow faces +x. Rasterise fittings, light pools and the broken reflection once per boat.
  const ferryArt=[];
  function paintFerry(fast){
    const atlas=document.createElement('canvas');
    atlas.width=320*3;atlas.height=144*3;
    const c=atlas.getContext('2d');
    c.scale(3,3);c.translate(190,70);
    const ink='#101829',steel='#435775',rim='#c7b598', lamp='#fff1ba';
    function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
    function shape(color,path){c.fillStyle=color;c.fill(new Path2D(path))}
    function cable(color,w,path){c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(path))}
    function light(x,y,r,color='#ff953b'){
      glow(c,x,y,r,color,.6);rect(lamp,x-.65,y-.65,1.3,1.3);
    }
    function saloon(x,y,n,pitch,h){
      rect(ink,x-1,y-1,n*pitch+1,h+2);
      for(let i=0;i<n;i++){
        const X=x+i*pitch;
        const seed=random(i+33+y);
        rect(seed<.11?steel:seed<.43?'#f49b54':'#ffdc8f',X,y,pitch-1.4,h);
        if(seed>.42)rect(lamp,X,y,pitch-1.4,1.3);
        if(seed>.26&&seed<.78){
          c.save();c.translate(X+pitch*.38,y+h);c.scale(seed>.55?-1:1,.74+seed*.29);
          shape('#533034','M-1.5 0L-1.1 -1.8L-.42 -2L-.9 -3.7L.36 -4.1L1 -3L.4 -2L1.2 -1.7L1.6 0Z');
          cable('#ffb96c',.45,'M.6 -3.7L1 -3.1L.7 -2.8');
          c.restore();
        }
        if(seed>.88)cable('#78442f',.43,'M'+(X+pitch*.38)+' '+y+'v'+h);
      }
      const wash=c.createLinearGradient(0,y-2,0,y+h+1);
      wash.addColorStop(0,'#ff8f3210');wash.addColorStop(.5,'#ffae4050');wash.addColorStop(1,'#ff914300');
      rect(wash,x-1,y-2,n*pitch+2,h+3);
    }
    if(!fast){
      // Twin masts, signal halyards, a dark funnel with gold bands and two open promenades.
      cable(ink,.6,'M-72 -12L-42 -45Q-16 -29 30 -54L74 -13M-42 -44L-29 -23M30 -50L22 -26');
      cable(ink,1.1,'M-42 -21V-46M30 -33V-55M24 -45H36M-47 -39H-37');
      shape(ink,'M-16 -24L-19 -43H-6L-3 -24Z');
      shape('#dd8c3e','M-17 -39H-7L-6 -30H-16Z');rect('#ffc16c',-11,-39,2,9);
      rect(ink,-17,-35,11,2.6);
      shape('#708296','M-64 -13V-19H-56V-26H18V-35H40L45 -25H52L60 -16V-12Z');
      saloon(19,-34,5,4.2,5);rect(rim,15,-36,29,1.3);
      saloon(-54,-24,19,5.65,5.1);saloon(-61,-16,21,5.8,5.3);
      for(const [X,Y,W] of [[-57,-26,113],[-65,-18,128],[-70,-10,141]]){
        rect(rim,X,Y,W,1.25);rect(steel,X,Y+1.25,W,1);
        for(let k=1;k<W;k+=12)rect('#778795',X+k,Y-3,.65,3.5);
        rect('#cbd1d1a6',X,Y-3,W,.6);
      }
      for(const X of [-47,-28,1]){
        shape('#ec9459','M'+X+' -29h14l-2 3h-9Z'); rect('#f4dcb0',X,-29,14,.7);
      }
      shape(ink,'M-76 -12Q-10 -7 77 -14L68 -1Q-6 1 -67 -1Z');
      shape('#24374c','M-70 -10L-48 -8L-14 -7L-41 -5L-1 -3L-65 -4ZM14 -7L69 -12L66 -7L53 -8L35 -5Z');
      shape('#493141','M-69 -6Q-12 -1 71 -6L69 -2Q-12 1 -67 -1Z');
      cable('#dfa36d',1.3,'M-76 -12Q-10 -7 77 -14');
      cable('#fff1ae',.53,'M-71 -11L-48 -10M-12 -10L16 -10M44 -12L76 -14');
      cable('#6f8499',.53,'M-72 -8Q-24 -3 54 -8M68 -12L71 -10L69 -6');
      // Brush marks under the funnels; strips of cold reflected sky
      // between the amber-lit lounges.
      shape('#aa5333','M-17 -32L-11 -32L-10 -25L-18 -26Z');
      cable('#ffdd83',.7,'M-18 -42L-7 -43M-17 -38L-15 -29M-62 -17H-43M33 -18H47');
      cable('#b0edff',.66,'M-53 -26L-33 -26M-30 -26H-22M18 -36H38M40 -22L45 -19M-69 -13H-61');
      shape(ink,'M-50 -29L-46 -34L-31 -34L-28 -30Z');
      shape('#b9805b','M-50 -30L-45 -33H-33L-31 -31Z');
      for(let i=-53;i<61;i+=7)rect(i%3===0?steel:'#edb477',i,-7,1.9,1.2);
      cable('#af5534',1.2,'M-69 -3Q-8 0 68 -3');
      for(const x of [-55,-33,-9,18,44,59]){
        c.save();c.translate(x,-10);
        for(const [r,v] of [[3.1,'#682c24'],[2.6,'#d46838'],[1.4,ink]]){
          c.fillStyle=v;c.beginPath();c.arc(0,0,r,0,6.284);c.fill()
        }
        cable('#ffebaf',.81,'M0 -2.9V-1.6 M-2.7 0H-1.3 M0 1.6V3 M1.4 0H2.8');
        c.restore()
      }
      for(let j=1;j<15;j++){
        const u=j/15,y=-45+32*u-41*u*u;
        c.save();c.translate(-42+72*u,y);shape(j%3?'#f6a84f':'#b32c32','M-1.7 0H1.7L0 3Z');c.restore();
      }
      light(-42,-45,7);light(30,-55,10);light(42,-31,11);light(-59,-17,8);
    }else{
      // Low swept wing bridge and continuous tinted glazing on the fast catamaran.
      shape('#6c89a4','M-65 -10L-48 -20H-22L-12 -26H21L45 -17L65 -11V-6H-64Z');
      shape(ink,'M-74 -13Q0 -8 75 -15L62 -1H-58Z');
      cable('#8ae3ff',1,'M-73 -13Q0 -8 74 -15');
      shape(ink,'M-22 -20L-10 -26H23L35 -20Z');
      rect(rim,-13,-27,35,1);rect(ink,1,-36,1.1,10);rect(rim,-4,-32,10,1);
      saloon(-10,-25,8,4.4,4);saloon(-47,-18,17,5.45,5);
      for(let k=-47;k<45;k+=7)rect('#7aadc7',k,-7,4,1.4);
      shape('#db5240','M-58 -14L-46 -24H-35L-47 -14Z');
      shape('#295069','M-68 -10L-10 -7L-49 -4ZM-8 -8L68 -13L61 -10L42 -10L56 -8L22 -8Z');
      cable('#fdc597',.82,'M-50 -17L-43 -23H-37M-11 -27H20M36 -20L49 -16');
      cable('#63f3f9',.61,'M-68 -11Q-12 -8 62 -13M-36 -20H-21M-2 -27H20');
      light(1,-36,8);light(28,-21,8);
    }
    // Downward hatching below the coaming, and a broken warm return
    // from lit windows onto the hull. These travel with the painted boat.
    c.save();c.globalCompositeOperation='source-atop';
    for(let i=0;i<29;i++){
      const x=-66+i*4.55,y=-7.6+.78*Math.cos(i*.46);
      const height=1+random(i+65)*4.5;
      cable(i%4===1?'#ff976879':'#151c34bd',.54+random(i+96)*.94,'M'+x+' '+y+'l-1.67 '+height);
    }
    shape('#14112872','M-70 -8L-49 -8L-54 -6L-32 -5L-24 -3L9 -5L-3 -1L-65 -1Z');
    cable('#819fad91',.72,'M-61 -21L-52 -24M-45 -17L-35 -19M-29 -15L-20 -17M34 -14L52 -16M43 -6L59 -9');
    glow(c,-26,fast?-13:-18,16,'#fa8b3e',.23);glow(c,33,-18,22,'#ffb450',.28);
    glow(c,63,-8,18,'#57c2ef',.24);glow(c,-69,-9,20,'#df3119',.27);
    c.restore();
    c.save();c.translate(-77,-56);brushWash(c,154,56,fast?960:725,true);c.restore();
    // Break up the waterline, retaining both ink and a sliver of lit foam.
    for(let i=0;i<42;i++){
      const x=random(682+i)*119-60,y=-1.8+random(64+i)*1.1;
      cable(i%3?'#ffae7159':'#90edffd9',.52,'M'+x+' '+y+'l'+(1+random(i+88)*4)+' -.42');
    }
    light(-69,-11,8,'#fd4231');light(71,-13,12,'#8edbff');
    // Rasterise the real windows and hull into the wake, leaving gutters
    // between atlas regions. Surface refraction uses this same ten-row pass.
    c.save();c.resetTransform();c.scale(1,-1);
    c.globalAlpha=.58;
    c.drawImage(atlas,344,110,450,100,345,-364,450,130);
    c.globalAlpha=1;c.globalCompositeOperation='destination-in';
    c.beginPath();c.rect(345,-364,450,130);c.clip();
    const fade=c.createLinearGradient(0,-364,0,-234);
    fade.addColorStop(0,'#0000');fade.addColorStop(.61,'#000a');fade.addColorStop(1,'#000f');
    c.fillStyle=fade;c.fillRect(345,-364,450,130);
    c.restore();
    for(let i=0;i<244;i++){
      const d=random(i+3)*43;
      const x=(random(i*17+11)-.5)*124, k=1-d/45;
      c.globalAlpha=k*(.23+.75*random(i+411));
      rect(i%4===0?'#ffe4ab':i%6===1?'#79c6ff':'#ffa352',x,8+d,1+random(i+107)*9,.45+random(i+241)*.95);
    }
    for(let i=0;i<104;i++){
      const d=random(i+13);
      c.globalAlpha=(1-d)*.87;
      rect(i%5===0?'#edfaff':'#88ceff',-65-d*101,62+(random(i+80)-.4)*(3+d*10),random(i+54)*15,.5+random(i+11)*.82);
    }
    c.globalAlpha=1; glow(c,100,38,18,'#7997ad',.44);
    return atlas;
  }
  function ferry(x,y,t,scale=1,dir=1,variant=0,right=1280){
    if(x<-205*scale||x>right+205*scale)return;
    const a=ferryArt[variant]||(ferryArt[variant]=paintFerry(variant));
    const phase=t*1.65+variant*3;
    bg.save();bg.translate(x,y);bg.scale(scale*dir,scale);
    const alpha=bg.globalAlpha;
    const bob=Math.sin(phase)*.67;
    if(wetLight){
      // Cold bow light and hot tail light remain at their own waterlines.
      bg.save();bg.globalCompositeOperation='lighter';
      for(let j=0;j<3;j++){
        const x=j===0?69:j===1?-66:17;
        bg.globalAlpha=alpha*(j===1?.57:.74)*(.87+.13*Math.sin(phase*2+j*3));
        const width=j===2?74:29;
        bg.drawImage(scintillation(j===0?'ice':j===1?'red':'gold'),x-width/2+Math.sin(phase*2.3+j)*2,2,width,60+12*Math.sin(phase+j));
      }
      bg.restore();
    }
    for(let i=0;i<10;i++){
      bg.globalAlpha=alpha*(.78+.2*Math.sin(phase*1.8+i*2));
      bg.drawImage(a,345,234+i*13,450,13,-75+(1+i*.51)*Math.sin(phase*2+i*4),1+i*5.3+bob,150,5.4);
    }
    const alive=window.Nocturne?.active;
    const puffs=alive?9:6;
    if(!variant)for(let i=0;i<puffs;i++){
      const u=(t*.39+i/puffs)%1,r=11+u*(alive?49:29);
      const lift=alive?u*(31+6*Math.sin(phase-u*5))-bob:0;
      bg.globalAlpha=alpha*(1-u)*(alive?.77:.58);
      bg.drawImage(a,816,270,108,108,-13-(alive?83:58)*u-r*.5,-44-12*u-r*.43-lift,r,r*.74);
    }
    bg.globalAlpha=alpha;
    bg.drawImage(a,291,9,558,207,-93,-67+bob,186,69);
    if(wetLight){
      glint(-69,-11+bob,13,'red',.82);
      glint(71,-13+bob,17,'ice',.78);
      glint(variant?1:30,(variant?-36:-55)+bob,16,'gold',.43+.36*Math.max(0,Math.cos(phase*1.46))**6);
      bg.save();bg.translate(71,-13+bob);bg.rotate(-1.39);
      bg.globalCompositeOperation='lighter';bg.globalAlpha=alpha*.57;
      bg.drawImage(beamArt('ice'),-13,0,26,124);bg.restore();
    }
    for(let i=0;i<2;i++){
      bg.globalAlpha=alpha*(i?.38:.78);
      bg.drawImage(a,30,375,414,45,-172+Math.sin(phase*2+i*4)*4, -6+Math.sin(phase+i*3)*1.3,138,12);
    }
    bg.globalAlpha=alpha*.86;
    bg.drawImage(a,320,385,118,25,49, -4+Math.sin(phase*3)*.87,31,6);
    if(alive){
      // Foam leaves the cutwater, then separates into two fading wakes.
      bg.strokeStyle='#c1e3ed';bg.lineWidth=.77;
      bg.beginPath();
      for(let j=0;j<22;j++){
        const u=wrap(t*.51+j/22,1);
        const xx=67-u*225,yy=1+bob+u*(j%2?5:13)+1.2*Math.sin(phase*4+j);
        bg.moveTo(xx,yy);bg.quadraticCurveTo(xx-4,yy+1.1,xx-9*(1-u),yy+.6);
      }
      bg.globalAlpha=alpha*.64;bg.stroke();
      // Soft flecks of the disappearing red navigation light caught in
      // spray, leading back to the dark cutout of the stern.
      bg.beginPath();bg.strokeStyle='#ff965c';bg.lineWidth=.76;
      for(let i=0;i<11;i++){
        const u=wrap(t*.65+i*.29,1),x=-63-43*u,y=1+bob+u*(3+i%3*2)+.97*Math.sin(i*3.5+phase);
        bg.moveTo(x,y);bg.lineTo(x-6*(1-u),y+.51);
      }
      bg.globalAlpha=alpha*.58;bg.stroke();
    }
    bg.restore();
  }

  // Coordinates are painted pixels on each panorama. Both lanes share the
  // suspension curve, so headlights remain on the road at every scroll depth.
  const bridges={
    strait:{line:[958,449.8,1070,451.5,1234,456.9,1380,462,1525,467,1586,471.5],size:1,n:14},
    quarter:{line:[942,366.8,1045,366.5,1150,368.2,1300,370.8,1422,374.7,1510,379.3],size:.78,n:13},
    harbor:{line:[790,437.2,890,436.9,1043,438.5,1140,439.9,1218,441.7],size:.71,n:11}
  };
  // Keep both traffic lanes on one backing surface. Too many distinct live
  // canvases can force a synchronous texture upload on the first approach.
  function trafficSheet(){
    return cutout('traffic',152,288,c=>{
      for(let i=0;i<4;i++){
        c.save();c.translate(0,i*72+2);
        c.beginPath();c.rect(0,0,152,68);c.clip();
        c.scale(4,4);c.translate(19,10);lamps(c,i>=2,i%2);c.restore();
      }
    },1);
  }
  function lamps(c,near,bus){
    const blue=near?'#a2e9ff':'#ffe8bf',red=near?'#ff6039':'#ff161c';
    const rear=bus?-8:-5;
    c.fillStyle='#16182a';c.beginPath();c.moveTo(rear,-.2);
    c.lineTo(rear,bus?-4.9:-2.9);c.lineTo(-3,bus?-4.9:-3.7);
    c.lineTo(2,bus?-4.9:-3.7);c.lineTo(3.7,-2.4);
    c.lineTo(5,-2.2);c.lineTo(5,-.25);c.fill();
    c.fillStyle=bus?'#de944c':'#477098';c.fillRect(rear,-2.6,11,.42);
    c.fillStyle=bus?'#986652':'#527690';c.fillRect(bus?rear:-3,bus?-5:-3.8,bus?10:5,.48);
    c.fillStyle='#0c1224';c.fillRect(rear+1,-.98,1.56,1.22);c.fillRect(2.6,-.98,1.57,1.22);
    c.fillStyle=bus?'#ffce79':'#7597bd';
    for(let x=rear+.75;x<3;x+=2)c.fillRect(x,bus?-4.22:-3.36,1.37,bus?1.48:.86);
    c.fillStyle=blue+'53';c.beginPath();c.moveTo(5,-2);c.lineTo(18,.65);c.lineTo(5,-.6);c.fill();
    glow(c,5,-1.4,near?8:5,blue,near?.84:.69);
    glow(c,rear,-1.46,near?5:8.6,red);
    c.fillStyle=near?'#fffdf1':'#fff5cb';c.fillRect(3.42,-2.4,near?2.98:1.68,near?1.97:1.33);
    c.fillStyle=near?'#ff4836':'#ff292b';c.fillRect(rear-1.1,-2.35,near?1.87:3.24,1.78);
    c.fillStyle=near?'#ffceb5':'#ff8770';c.fillRect(rear-.23,-2.13,1.4,.81);
    // Headlamp and tail-lamp skims in standing water on the asphalt.
    const pool=c.createLinearGradient(-14,0,18,0);
    pool.addColorStop(0,red+'00');pool.addColorStop(.22,red+'c8');
    pool.addColorStop(.44,red+'00');pool.addColorStop(.63,blue+'d9');
    pool.addColorStop(.74,blue+'89');pool.addColorStop(1,blue+'00');
    c.fillStyle=pool;c.fillRect(-14,.15,32,.79);c.fillRect(-11,1.23,28,.3);
    c.fillStyle=blue+'9a';c.fillRect(8,.38,8,.27);
    c.fillStyle=red;c.fillRect(rear-2,.63,2.45,.51);
  }
  const wrap=(x,m)=>((x%m)+m)%m;
  function traffic(road,t,dx,k){
    const {line,size,n}=road,cars=trafficSheet();
    const start=line[0],span=line[line.length-2]-start;
    bg.save();bg.translate(dx,0);bg.scale(k,721/809);
    for(let lane=0;lane<2;lane++){
      const dir=lane?1:-1, count=lane?n:n-1;
      bg.save();bg.scale(dir,1);
      for(let j=0;j<count;j++){
        const seed=37*lane+j*19+1;
        // Release cars in waves without ever changing their order or popping
        // vehicles into view midway across the suspension bridge.
        let u=wrap((j+.54*random(seed))/(count)+t*dir*(lane?52:44)*size/span,1);
        if(window.Nocturne?.active && road===bridges.strait){
          const phase=t*.33+lane*3;
          // Modest compression of the near stream. Stronger waves leave
          // passing buses almost bumper to bumper on the perspective bend.
          u+=.023*(Math.sin(u*12.566370614359172+phase)-Math.sin(phase));
        }
        const x=start+span*u;
        if(dx+k*x< -22||dx+k*x>1302)continue;
        let i=2;while(x>line[i])i+=2;
        const y=line[i-1]+(x-line[i-2])*(line[i+1]-line[i-1])/(line[i]-line[i-2]);
        const a=size*(1.13-.32*u)*(lane?1:.86);
        const bus=j===4||j===10;
        const index=2*lane+Number(bus);
        const top=index*72+2;
        const fade=Math.min(1,u*27,(1-u)*29);
        bg.globalAlpha=fade;
        bg.drawImage(cars,0,top,152,68,dir*x-19*a,y-a*(lane?9.15:12.6),38*a,17*a);
        if(wetLight){
          // Only the portion of open water under each bridge can catch
          // moving lights. Fade out before the piers and the market wall.
          const market=road===bridges.quarter,port=road===bridges.harbor;
          const bank=market?414:port?542:533;
          const lit=port?Math.min(1,(u-.13)*30,(.94-u)*28):market?Math.min(1,(.92-u)*14):1;
          if(lit>0){
            const amp=Math.sin(t*3.7+seed*1.4);
            const length=market?(70-33*u):(port?82:121)*(1-.24*u);
            const width=(bus?42:31)*a;
            bg.globalAlpha=lit*fade*(.44+amp*.08);
            bg.drawImage(scintillation(lane?'ice':'red'),dir*x+(lane?5:-5)*a-width/2+amp*2,bank+3*Math.sin(t*1.4+seed),width,length*(1+amp*.17));
          }
        }
      }
      bg.restore();
    }
    bg.restore();
  }
  // In panorama pixels. The outer launch passes behind the moored
  // steamer, quay wall and warehouses. Keep the near boat in open water.
  const harborMooring=new Path2D('M501 486L599 490L605 454L662 454L664 489L722 489L725 511L801 514L811 570L803 584L494 596L454 580L451 600H0V810H1942V0H501Z');
  function shipping(s,t,cam,dx,k){
    const zone=s.index;
    if(zone===0){
      // Long crossing visible from the first gap. Other lanes continue
      // behind the train instead of wrapping when the player changes course.
      ferry(wrap(545+31*t-cam*.074,1550)-135,492,t,.61,1,1);
      ferry(wrap(1280+31*t-cam*.074,1550)-135,497,t+3,.7,1,0);
      ferry(1490-wrap(807+22*t+cam*.095,1705),537,t,1.12,-1,0);
      // The ferry cat rides the saloon roof, as one always does.
      const deck=1490-wrap(807+22*t+cam*.095,1705);
      if(deck>-40&&deck<1320)stray('sit',deck+25,537-28.5+Math.sin(t*1.65)*.75,10,t,91,1,0);
    }else if(zone===1){
      // Occlude the route with the actual stepped shoreline of the market.
      bg.save();bg.translate(dx,0);bg.scale(k,721/809);
      bg.beginPath();bg.moveTo(496,406);bg.lineTo(1485,406);bg.lineTo(1465,444);
      bg.lineTo(1298,525);bg.lineTo(962,552);bg.lineTo(877,513);bg.lineTo(647,502);
      bg.lineTo(505,447);bg.closePath();bg.clip();
      const x=wrap(434+t*30,1320)+300;
      bg.globalAlpha=.9;ferry(x,489,t,.68,1,1,1485);
      bg.restore();
    }else if(zone===5||zone===6){
      const time=t+(zone===6?4.3:0);
      const far=wrap(660+time*27-cam*.106,1600)-160;
      if(far+130>dx+480*k){
        bg.save();
        if(far-130<dx+811*k){
          bg.translate(dx,0);bg.scale(k,k);bg.clip(harborMooring);
          bg.scale(1/k,1/k);bg.translate(-dx,0);
        }
        bg.globalAlpha=.87;ferry(far,501,t,.62,1,0);bg.restore();
      }
      // The crane legs touch the water at y=524. A boat at 501 must
      // disappear behind them, while the fast launch crosses in front.
      if(zone===5)pier(cam,t,RainLevels[5]);
      ferry(1410-wrap(521+time*35+cam*.097,1610),546,t,.62,-1,1);
    }
  }
  // The same light is seen through rain and in the moving sheen beneath it.
  // No readback or blur filter is needed, including in the offline build.
  let wetLight=true,lightTime=0;
  const spectrum={gold:'#ff9131',red:'#ff2940',ice:'#63d5ff',opal:'#8eabff'};
  function aureole(tone){
    return cutout('halo-'+tone,288,126,(c,paint)=>{
      const tint=spectrum[tone];c.translate(144,63);
      const haze=c.createRadialGradient(0,0,0,0,0,62);
      for(const [u,a] of [[0,'db'],[.18,'60'],[.4,'25'],[.81,'07'],[1,'00']])haze.addColorStop(u,tint+a);
      c.fillStyle=haze;c.fillRect(-64,-64,128,128);
      c.globalCompositeOperation='lighter';
      c.save();c.scale(2.35,.099);glow(c,0,0,59,tint,.4);c.restore();
      c.save();c.scale(1.95,.034);glow(c,0,0,44,'#fff0d2',.64);c.restore();
      c.save();c.scale(.065,.48);glow(c,0,0,53,tint,.5);c.restore();
      glow(c,0,0,11,'#ffe6ad',.57);
      glow(c,0,0,5,'#fff9dc',.84);
    },1.25);
  }
  function glint(x,y,r,tone,amount){
    if(amount<=.001)return;
    bg.save();bg.globalCompositeOperation='lighter';bg.globalAlpha=Math.min(1,amount)*bg.globalAlpha;
    bg.drawImage(aureole(tone),x-2.2857*r,y-r,r*4.5714,r*2);bg.restore();
  }
  function beamArt(tone){
    return cutout('beam-'+tone,204,512,(c,paint)=>{
      c.translate(102,0);
      const tint=tone==='gold'?'#ffca89':tone==='ice'?'#8cd8ff':'#b0bfff';
      const haze=c.createLinearGradient(0,0,0,512);
      for(const [d,a] of [[0,'ec'],[.12,'a7'],[.38,'5c'],[.69,'32'],[1,'00']])haze.addColorStop(d,tint+a);
      // A narrow hot centre, diffraction at the rim and long, feathery edges.
      for(let i=0;i<27;i++){
        const w=20+3*i;c.globalAlpha=.067*(1-(i/28)**2);
        paint(haze,'M-2 0L-'+w+' 512H'+w+'L2 0Z');
      }
      for(let i=0;i<31;i++){
        const at=random(i+291)*144-72;
        c.globalAlpha=random(i+112)*.12;
        paint(haze,'M0 0L'+at+' 512h'+(1+random(i+8)*6)+'Z');
      }
    },1);
  }
  function shaft(x,y,angle,length,width,color,alpha){
    const tone=color[1]==='f'||color[1]==='e'?'gold':color[1]==='a'?'opal':'ice';
    bg.save();bg.translate(x,y);bg.rotate(angle);
    bg.globalCompositeOperation='lighter';bg.globalAlpha=Math.min(1,alpha*(wetLight?1.24:.62));
    bg.drawImage(beamArt(tone),-width*1.5,0,3*width,length);
    if(wetLight&&length>260){
      // Droplets crossing a cone are oriented with rainfall in world space.
      const sin=Math.sin(angle),cos=Math.cos(angle);
      const dx=-1.4*cos+9*sin,dy=1.4*sin+9*cos;
      bg.beginPath();
      for(let i=0;i<22;i++){
        const v=wrap(random(i+460)+lightTime*(.48+.57*random(i+63))*Math.sign(cos),1);
        const px=(random(i+813)*2-1)*v*width*.86,py=v*length*.86;
        bg.moveTo(px,py);bg.lineTo(px+dx,py+dy);
      }
      bg.lineWidth=.83;bg.strokeStyle=color;bg.globalAlpha=.36*alpha;bg.stroke();
    }
    bg.restore();
    if(wetLight)glint(x,y,49,tone,alpha);
  }
  // A long, broken specular trail. Vertical concentration is strongest
  // near the source and the horizontal spread follows the length of the wave.
  function scintillation(tone){
    return cutout('sparkle-'+tone,128,292,c=>{
      const tint=spectrum[tone];
      c.translate(64,0);
      c.save();c.scale(.27,1);
      glow(c,0,78,173,tint,.33);c.restore();
      const salt=tone==='gold'?544:tone==='ice'?217:430;
      for(let j=0;j<520;j++){
        const f=random(j+salt),u=f*f*.53+.47*f;
        const x=(random(j+73)+random(j+13)-1)*(28+24*u);
        c.globalAlpha=(.21+.77*random(j+43))*(1-.76*u);
        c.fillStyle=j%5===0?'#fff0ba':(j%4?tint:(tone==='gold'?'#ffdd7d':tone==='red'?'#ff4d77':'#bffbff'));
        c.fillRect(x-8,u*283,2+(7+19*u)*random(j+9),.55+1.68*random(j+813));
      }
    },1);
  }
  // Source coordinates on the original panoramas. The river channel,
  // station tracks and indoor pond have different coastlines and wave scales.
  const foreshore={
    strait:{
      base:524,band:7,gloss:.6,
      pools:[[153,532,98,206,0],[308,530,66,251,1],[532,528,89,263,0],[584,528,50,128,0],[748,533,71,157,0],[862,538,108,191,0],[1027,531,68,211,2],[1222,523,82,275,2],[1247,523,62,230,2],[1384,536,69,161,1],[1526,528,97,236,2],[1672,528,88,234,0],[1768,524,81,265,0],[1902,528,47,191,1]],
      contour:'M0 533L868 532L1015 528H1942V809H0Z',
      flares:[[529,307,142,0],[675,386,54,0],[871,391,66,0],[1223,348,67,2],[1241,348,66,2],[1387,298,55,1],[1607,285,83,1],[1889,178,92,2]]
    },
    quarter:{
      base:407,band:4,gloss:.5,contour:'M437 429L980 414L1514 407L1420 457L1261 513L718 517L533 495Z',
      pools:[[551,423,81,92,0],[665,427,64,100,0],[758,422,51,105,0],[994,454,74,94,0],[1147,418,85,126,2],[1315,431,68,90,1],[1423,421,68,55,2]],
      flares:[[439,239,167,0],[674,311,88,0],[1137,294,64,2],[1430,318,45,2],[1728,184,129,1],[1001,451,72,0],[178,391,153,0]]
    },
    station:{
      base:575,band:6,gloss:.32,
      contour:'M0 719L492 604H795L925 579H987L1125 602H1374L1902 715V827H0Z',
      pools:[[256,657,75,165,0],[466,660,91,166,0],[656,626,74,200,0],[836,609,57,218,1],[945,585,103,230,0],[1284,633,72,189,0],[1498,640,156,202,0]],
      flares:[[211,568,112,0],[802,596,119,0],[1150,592,129,0],[1751,575,125,0],[660,433,56,1],[1225,435,73,1]]
    },
    glass:{
      base:594,band:5,gloss:.59,
      contour:'M0 709L180 680L487 605L1399 595L1686 617L1844 700L1902 719V827H0Z',
      pools:[[131,672,117,175,0],[413,607,71,240,0],[522,612,80,190,2],[844,595,67,227,0],[911,595,75,239,1],[1074,600,68,230,1],[1342,601,113,227,1],[1515,593,40,173,0],[1585,610,91,201,2],[1681,621,47,204,0],[1856,688,132,172,0]],
      flares:[[132,181,118,0],[34,375,151,0],[248,569,112,0],[407,570,74,0],[844,563,108,0],[1559,350,142,1],[1857,622,149,0]]
    },
    harbor:{
      base:531,band:6,gloss:.54,
      contour:'M0 601L773 596L828 562L838 534H1211L1259 555H1710L1942 564V809H0Z',
      pools:[[96,601,66,214,0],[221,598,88,251,0],[274,597,80,211,0],[437,603,96,224,0],[637,599,133,235,0],[851,556,96,172,1],[956,543,44,173,0],[1043,528,82,263,2],[1228,546,81,214,1],[1404,558,102,200,0],[1604,558,87,261,0],[1755,553,86,220,0],[1865,549,118,178,1]],
      flares:[[441,296,121,0],[644,514,151,0],[805,438,72,0],[1040,362,93,2],[1308,355,69,1],[1602,203,65,1],[1860,472,99,0]]
    }
  };
  const tones=['gold','ice','red'];
  function wetPlate(name){
    const img=images[name],shore=foreshore[name];
    return cutout('wet-'+name,img.width,img.height-shore.base,(c,paint)=>{
      c.translate(0,-shore.base);c.clip(new Path2D(shore.contour));
      const w=img.width,h=img.height;
      c.drawImage(img,0,0);
      c.globalCompositeOperation='multiply';
      c.drawImage(img,0,0);
      // Reflect the illuminated banks once, including the original colour
      // of every shop window, rather than reflecting a generic colour ramp.
      c.globalCompositeOperation='lighter';
      c.save();c.translate(0,shore.base*2);c.scale(1,-1);
      c.globalAlpha=.29;c.drawImage(img,0,0,w,h);
      c.restore();
      for(const [x,y,width,height,k] of shore.pools){
        c.globalAlpha=.81;
        c.drawImage(scintillation(tones[k]),x-width/2,y,width,height);
      }
    },.75);
  }
  function waterlight(name,dx,t,power){
    const shore=foreshore[name],img=images[name];
    const k=720/img.height,h=img.height-shore.base;
    bg.save();bg.translate(dx,0);bg.scale(k,721/img.height);
    bg.globalCompositeOperation='lighter';
    for(const [x,y,r,slot] of shore.flares){
      if(x*k+dx< -2*r||x*k+dx>1280+2*r)continue;
      glint(x,y,r,tones[slot],.3+.31*power+.095*Math.sin(t*1.61+x));
    }
    const a=wetPlate(name),ratio=a.height/h;
    const drift=name==='station'||name==='glass'?.38:1;
    const pulse=shore.gloss*(.82+.19*power);
    // Refract only the bright pass. Relocating strips of the original painting
    // directly would shear boats, plants, stone steps and railings at the bank.
    const band=shore.band+2;
    for(let y=0;y<h;y+=band){
      const depth=y/h,phase=t*(2.6+depth)+y*.27;
      const sway=(Math.sin(phase)*6+2.4*Math.cos(y*.41-t*3.2))*(.49+depth)*drift;
      const row=Math.min(band,h-y);
      bg.globalAlpha=pulse*(.85+.15*Math.cos(phase*2))*(1-.31*depth);
      bg.drawImage(a,0,y*ratio,a.width,row*ratio,sway,shore.base+y,img.width,row+.28);
    }
    bg.restore();
  }
  // The market mixes paper chōchin with suspended mosaic brass lamps. Rasterise
  // the glass and metalwork once; wind only moves the mount and loose tassel.
  const cutouts={};
  // Break up flat colour with the same cool wash and warm, short strokes
  // as the painted facades. Bake in object space so pigment never crawls
  // over moving sleeves, passengers or hulls. Leave glow masks untouched.
  const portraits=/^(patron|serve|reader|ticketClerk|gazette|windowWalker|commuter|family|wave$|quayside-|signalman|cup$|cat$|stamp$)/;
  const fittings=/^(last-ferry-false|dispatch$|grille$|lamp(true|false)|copper$|pennant$|gateArm$|han\d|crate$|platform$|sign$|tulipInn|lighthouse|mooring-|gantry$|car-join|lifering|paperFan|ironwork|station-wings|courier$|tree-|vine\d|koi\d)/;
  function brushWash(c,w,h,seed,portrait=false,tiled=false){
    c.save();
    c.globalCompositeOperation='source-atop';
    // Repeat the ink strokes, never a dark-to-light jump between two
    // neighbouring panels. A portrait, in contrast, has a single lit edge.
    const wash=c.createLinearGradient(0,h,tiled?0:w,0);
    wash.addColorStop(0,'#0f193944');wash.addColorStop(.47,'#290c2912');
    wash.addColorStop(.74,tiled?'#864e3110':'#ffb66510');wash.addColorStop(1,tiled?'#bf945a11':'#ffda8929');
    c.fillStyle=wash;c.fillRect(0,0,w,h);
    const span=portrait?1:1.55;
    const count=Math.min(portrait?84:340,Math.ceil(w*h/(portrait?89:540)));
    for(let row=0;row<4;row++){
      c.fillStyle=['#100f2144','#05142c34','#ffca7d29','#b6e8ff1d'][row];
      c.beginPath();
      for(let i=0;i<count;i++){
        const k=seed+row*1771+i*5;
        const x=random(k)*w,y=random(k+1)*h;
        const length=span*(1.7+6.1*random(k+2));
        const width=span*(.35+1.7*random(k+3));
        const rise=length*(random(k+4)*.79-(portrait?.84:.53));
        c.moveTo(x,y);
        c.lineTo(x+length*.7,y+rise*.7-width*.6);
        c.lineTo(x+length,y+rise);
        c.lineTo(x+length*.29,y+rise*.29+width*.5);
        c.closePath();
      }
      c.fill();
    }
    c.restore();
  }
  function cutout(key,w,h,draw,density=2){
    const cached=cutouts[key];
    if(cached){cached.lastSeen=epoch;return cached}
    const a=document.createElement('canvas'),c=a.getContext('2d',window.RainPaintOptions);
    a.width=w*density;a.height=h*density;c.scale(density,density);
    const paint=(color,path)=>{c.fillStyle=color;c.fill(new Path2D(path))};
    const edge=(color,width,path)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path))};
    c.save();draw(c,paint,edge);c.restore();
    const portrait=portraits.test(key);
    if(portrait||fittings.test(key)){
      const tiled=/^(platform$|ironwork$|grille$|han\d|mooring-)/.test(key);
      brushWash(c,w,h,w+7*h+key.length,portrait,tiled);
    }
    a.lastSeen=epoch;return cutouts[key]=a;
  }
  // A ferry inn's iron bracket, lacquer cartouche and stamped copper roof.
  function innBoard(){
    return cutout('tulipInn',156,230,(c,p,l)=>{
      const gold=c.createLinearGradient(50,20,124,80);
      ['#673023','#f5bd67','#7b4525','#ffcc7f','#aa6d35'].forEach((v,i)=>gold.addColorStop(i/4,v));
      const enamel=c.createLinearGradient(57,0,121,0);
      ['#0a152a','#124653','#162337','#17333c','#090c20'].forEach((v,i)=>enamel.addColorStop(i/4,v));
      p('#0a101d','M2 0H21V7H145L153 16L145 21H97Q43 13 19 82V103H2Z');
      l(gold,2,'M6 1V99M14 10H144L148 15L142 16H17V66Q42 16 89 18');
      l('#517477',3,'M20 20H48C38 35 28 34 30 26C32 22 42 27 35 28 M21 58Q33 47 22 37Z');
      for(const d of [-1,1]){
        c.save();c.translate(92+d*23,16);
        for(let j=0;j<5;j++){c.strokeStyle=j%2?'#d39555':'#100e1e';c.lineWidth=2.7;c.beginPath();c.ellipse(0,5*j,2.6,4.1,0,0,7);c.stroke()}
        c.restore()
      }
      c.translate(92,49);
      p('#100e1c','M-42 0L-34 16V112L-41 120L-28 136L0 148L28 136L41 120L34 112V16L42 0Z');
      p(enamel,'M-30 8H30V121L0 139L-30 121Z');
      l(gold,2.6,'M-32 12V122L0 140L32 122V12M-27 11V118L0 134L27 118V11');
      // Hand-bent neon over the older bronze rim. The two gaps at the
      // base leave a short shadow between the glass and the electrode.
      const rim='M-28 16V114L-8 128M8 128L28 114V16';
      l('#13c7df36',9,rim);l('#17cdd699',4,rim);l('#bcfaff',1.25,rim);
      l('#e49d60',2.5,'M-28 13V17M28 13V17M-10 127L-7 129M10 127L7 129');
      p('#531e27','M-52 -10Q-13 0 0 -26Q13 0 52 -10L39 8H-39Z');
      l(gold,2.7,'M-52 -10Q-13 0 0 -26Q13 0 52 -10L39 8H-39Z M-36 12H36M-36 118H36');
      for(let i=-4;i<=4;i++)l('#d57437',1.2,'M'+i*8+' -6L'+i*9+' 6');
      c.translate(0,52);
      for(let j=0;j<24;j++){c.rotate(Math.PI/12);l(j%3?'#548387':'#f7b86c',1.1,'M0 -19V-24')}
      p('#b71b34','M0 21C-14 11 -11 7 -19 -10L-8 -2L0 -21L8 -2L19 -10C12 4 16 9 0 21');
      glow(c,0,1,28,'#fd382f',.51);
      l('#ff533d9a',5,'M0 21C-14 11 -11 7 -19 -10L-8 -2L0 -21L8 -2L19 -10C12 4 16 9 0 21');
      l('#ffc573',1.8,'M0 21C-14 11 -11 7 -19 -10L-8 -2L0 -21L8 -2L19 -10C12 4 16 9 0 21M-8 -2L0 17L8 -2M0 21Q-3 29 3 41');
      p(gold,'M0 11Q-5 -4 0 -13Q5 -4 0 11M0 35Q-9 22 -22 19Q-14 34 0 35M1 31Q8 19 21 18Q16 27 1 31');
      for(let j=-2;j<=2;j++){
        c.save();c.translate(j*10,46);l('#dc9251',1.24,'M-5 0Q0 -9 5 0 M-5 5Q0 -4 5 5 M-5 10Q0 1 5 10');c.restore();
      }
      p('#b8773f','M0 68L-6 61L0 55L6 61Z');
      l('#dc8344',2,'M0 88V102M-2 105L-5 122M2 105L5 122M0 105V125');
      p('#a9232a','M0 96L6 103L0 109L-6 103Z');
    },2.5);
  }
  function windFan(){
    return cutout('paperFan',94,92,(c,p,l)=>{
      c.translate(47,54);
      p('#1d1420','M0 8L-44 -21Q0 -64 44 -21Z');
      for(let j=0;j<10;j++){
        c.save();c.rotate((j-4.5)*.201);
        p(j%2?'#b13b31':'#802338','M0 0L-5 -46L5 -46Z');
        p(j%2?'#17434c':'#236065','M-4 -39L4 -39L2 -27L-2 -27Z');
        l('#efb865',1.1,'M0 4L-5 -47H5M-4 -34L0 -37L4 -34 M-2 -25H2');
        c.restore();
      }
      l('#ffe0a0',1.6,'M-4 1H4M0 5V20M-2 21V31M2 21V31');
      p('#bd3929','M0 12L6 18L0 24L-6 18Z');
    });
  }
  function clockWings(){
    return cutout('station-wings',440,220,(c,p,l)=>{
      c.translate(220,110);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        p('#0a1523','M0 -82L13 -61L43 -48L63 -22L123 -42L206 -41L175 -20L166 -19L131 8L105 12L77 31L46 41L15 64L0 91Z');
        l('#ca8955',2.5,'M0 -72L13 -56L43 -43L60 -16L127 -36L196 -37L169 -24H120L69 -7M45 32L75 25L108 4L133 1L163 -16H113L66 0');
        for(let i=0;i<3;i++){
          c.save();c.translate(-24*i,14*i);
          p('#296067','M98 -19L134 -30L168 -31L157 -27L127 -26Z');
          l('#ffc985',1,'M127 -30L94 -20');c.restore()
        }
        l('#82552d',3,'M57 22Q94 -3 95 7Q92 18 87 8M3 74L25 49L41 45M28 -45Q29 -64 14 -72');
        c.restore();
      }
      for(let i=0;i<36;i++){
        c.rotate(Math.PI/18);p(i%2?'#986537':'#d3964b','M-4 -55L-3 -62H3L4 -55Z');
      }
      for(const [r,w,color] of [[54,6,'#65371d'],[55,2,'#f7bd75'],[49,7,'#153342'],[45,2,'#e9ab62']]){
        c.beginPath();c.arc(0,0,r,0,7);c.strokeStyle=color;c.lineWidth=w;c.stroke();
      }
      for(let j=0;j<12;j++){c.rotate(Math.PI/6);p('#ffc77c','M0 -52L2 -49L0 -46L-2 -49Z')}
    },2);
  }
  // The 160-unit lamp artwork hangs from the paper cap or the mosaic tripod.
  // Draw the cord in the same swinging frame, tucked just inside that fitting.
  function lampCord(mosaic,drop,size,width,color){
    const mount=drop-(mosaic?42:25)*size/160;
    bg.fillStyle=color;
    bg.fillRect(-width/2,-2,width,mount+3);
    // Cold sky and dark lacquer meet here. A thread of lamplight on
    // one edge of the cord keeps its short drop visible at dusk.
    bg.fillRect(-width,-1.45,width*2,3.7);
    bg.fillStyle='#d99859bd';
    bg.fillRect(-width*.39,0,width*.34,mount);
    bg.fillStyle='#efb16d';
    bg.fillRect(-width*.77,-.35,width*1.54,1.28);
  }
  function marketLamp(mosaic){
    return cutout('lamp'+mosaic,160,160,(c,paint,edge)=>{
      c.translate(80,80);
      glow(c,0,0,79,mosaic?'#ffaf534d':'#ff421a64');
      const brass=c.createLinearGradient(-13,0,13,0);
      ['#4d2017','#ac6533','#ffe497','#c57c36','#541e21'].forEach((color,i)=>brass.addColorStop(i/4,color));
      if(mosaic){
        edge('#181625',1.6,'M-13 -13L0 -42L13 -13M0 -42V-22');
        paint(brass,'M-2 -44H2L3 -40H-3Z');
        paint(brass,'M-14 -13L-8 -19L-3 -21L0 -29L3 -21L8 -19L14 -13ZM-14 12Q-10 18 -5 19L0 28L5 19Q10 18 14 12Z');
        c.save();c.beginPath();c.ellipse(0,0,21,17.5,0,0,2*Math.PI);c.clip();
        c.fillStyle='#4b292a';c.fillRect(-23,-18,46,36);
        for(let r=-5;r<=5;r++)for(let j=-4;j<=4;j++){
          const x=10*j+(r&1)*5,y=r*4.3;
          const hue=[['#ffbe50','#0ddadd','#ffa754','#f95c24'],['#fffac3','#ec7623','#336ca9','#ffdb72']][j&1][Math.abs(r)%4];
          c.save();c.translate(x,y);paint(hue,'M0 -4L4.4 0L0 4L-4.4 0Z');
          paint('#29233d50','M-4 0L-1 1L3.7 .2L0 3.8Z');
          edge('#fff3ba9a',.47,'M-3 -.5L0 -3.3L2 -1.7');c.restore();
        }
        glow(c,0,1,20,'#ff9f1944');c.restore();
        edge(brass,1.7,'M-14 -14H14M-14 14H14M-13 -12Q-29 0 -13 12M13 -12Q29 0 13 12');
        edge('#4a243260',1.8,'M-14 -11Q-22 -2 -14 10M13 -12Q22 -4 16 9');
        edge('#fff3beaf',1,'M-15 -9L-18 -4M-18 1L-17 4M17 6L15 9');
        glow(c,-6,0,9,'#fff6bd95');
      }else{
        const body=c.createRadialGradient(-3,0,1,0,0,22);
        ['#ffcf7a','#ff6f22','#f33b1f','#a10710','#3a1225'].forEach((color,i)=>body.addColorStop(i/4,color));
        paint(body,'M-11 -21Q-22 -16 -18 10Q-17 20 -11 22H11Q18 19 18 10Q22 -16 11 -21Z');
        for(let y=-17;y<22;y+=4.3){
          const half=18.3-y*y*.011;
          edge('#661020aa',.85,'M-'+half+' '+y+'q'+half+' 4 '+(half*2)+' 0');
          edge('#ffdd736e',.64,'M-'+(half-2)+' '+(y+1)+'q4 1.7 10 1.7');
        }
        paint('#1c1219','M-11 -25H11V-20H-11ZM-11 20H11V25H-11Z');
        paint(brass,'M-2 -29H2L4 -25H-4Z');
        edge(brass,1.5,'M-12 -21H12M-12 21H12M-9 -25H9M-9 25H9');
        paint('#660d18','M0 14C-1 6 -12 8 -10 -5L-6 -3L-5 -10L0 -5L5 -10L6 -3L10 -5C12 8 1 6 0 14Z');
        edge('#ffab55',1,'M-6 -3Q-3 2 0 9Q3 2 6 -3');
        edge('#fff5c46b',.85,'M-13 -12L-14 -6M-14 -2L-13 5M-10 13L-8 15M11 -16L14 -12');
      }
      c.fillStyle=brass;c.fillRect(-2,25,4,6);
    },3);
  }
  // The cable scrolls at 58% of the hooks' speed. Compare the two in
  // screen space so the whole ornament fades before it crosses a handle.
  function marketClearance(x,y,hooks,cam){
    let visibility=1;
    for(const h of hooks){
      const dx=Math.abs(x-(640+(h.x-cam-640)*view.z));
      if(dx>=118)continue;
      const dy=Math.abs(y-(h.y+view.shift)*view.z);
      visibility=Math.min(visibility,ease(Math.max((dx-66)/52,(dy-104)/56)));
    }
    return visibility;
  }
  function market(t,cam,runner,hooks,near){
    // Entering from the previous street uses negative camera positions.
    // Keep the left-hand suspended span and its flicker phase continuous.
    const first=Math.floor(cam*.58/920),x0=first*920-cam*.58;
    bg.save();bg.lineWidth=2;bg.strokeStyle='#08101f';
    for(let j=0;j<=2;j++){
      const start=x0+j*920;
      bg.beginPath();bg.moveTo(start,-1700);bg.lineTo(start,-64);bg.quadraticCurveTo(start+460,258,start+920,-64);bg.stroke();
      const sparse=(first+j)%3===1;
      for(const n of [2,5]){
        if(sparse)continue;
        const u=(n+.5)/8,x=start+920*u,y=-64+644*u*(1-u);
        if(x< -50||x>1330)continue;
        bg.save();bg.translate(x,y);bg.rotate(.12*Math.sin(t*1.32+n));
        bg.fillStyle='#141321';bg.fillRect(-1.2,-1,2.4,29);
        bg.fillStyle='#c78f57';bg.fillRect(-1,-1,.75,26);
        bg.drawImage(windFan(),-33,20,66,65);bg.restore()
      }
      for(let k=1;k<8;k++){
        if(sparse&&k%2)continue;
        const x=start+k*115;
        if(x< -80||x>1360)continue;
        const mosaic=!(k%2);
        const y=-64+644*k/8*(1-k/8);
        const drop=mosaic?55:37;
        const visibility=marketClearance(x,y+drop+near,hooks,cam);
        if(!visibility)continue;
        const wave=ease(1-Math.abs(runner-x-49)/244);
        bg.save();bg.globalAlpha*=visibility;
        bg.translate(x,y);bg.rotate(.089*Math.sin(t*1.54+k*.71)+.083*wave*Math.sin(t*3+k*.4));
        lampCord(mosaic,drop,160,2.5,'#0b1520');
        bg.translate(0,drop);
        if(wetLight){
          // Lanterns below the roofline pool a little light on the rain.
          const flicker=.91+.06*Math.cos(t*3+k)+.03*Math.sin(t*5+first+j);
          bg.save();bg.globalCompositeOperation='lighter';
          bg.globalAlpha*=(mosaic?.38:.24)*flicker;
          bg.drawImage(beamArt(mosaic?'gold':'opal'),-62,16,124,188);
          bg.restore();
        }
        bg.drawImage(marketLamp(mosaic),-80,-80,160,160);
        if(wave>.04)glint(0,0,25,mosaic?'gold':'red',wave*.57);
        bg.translate(0,29);bg.rotate(.2*Math.sin(t*2.45+k));
        bg.fillStyle=mosaic?'#aa5a27':'#c31723';bg.fillRect(-2.4,0,4.8,13);
        bg.fillStyle=mosaic?'#ffc872':'#fd8449';bg.fillRect(-1.5,0,1,12);bg.fillRect(-2.5,2,5,1.4);
        bg.restore();
      }
    }
    bg.restore();
  }
  // A chef in a tied hachimaki, customers in coats and a copper kettle.
  // All coordinates below are local to a 400 by 225 shopfront.
  // Tapered glazes rather than a single flat profile. All three figures
  // share the lamp above the stove; highlights face the cup or the pan.
  function patron(kind){
    return cutout('patron'+kind,94,119,(c,paint,edge)=>{
      c.translate(44,22);c.lineCap='round';c.lineJoin='round';
      const cloak=kind===1?'#22314a':kind===2?'#632439':'#462530';
      const fold=['#7c4442','#35516a','#963946'][kind];
      const trim=['#df975e','#c49e67','#f3ab69'][kind];
      paint('#100f1d','M-13 8Q-29 11 -24 44L-26 68Q3 73 20 68L17 53Q23 16 8 9L-6 8Z');
      paint(cloak,'M-14 10Q-25 12 -24 32L-21 54L-24 67L-10 69L1 69L19 67L14 54L16 31Q15 15 6 11Z');
      paint('#180f1c','M-14 21Q-24 50 -13 61H10L19 66L19 70H-24L-20 50Z');
      edge('#e98140',1.4,'M-24 26Q-24 12 -14 11M8 12Q16 15 16 34M-20 41L-17 31');
      paint(fold,'M-20 23Q-18 12 -8 13L8 15L14 26L2 19L-5 25L-10 21L-17 33L-14 19Z');
      paint('#0c1121b8','M-21 40L-14 26L-4 35L-8 33L-13 46L2 55L-15 50L-9 58L-19 54Z');
      edge(trim,1,'M-23 30L-20 21L-17 18M12 22L9 19M-20 52L-17 55');
      if(!kind){
        paint('#adb8ad','M-7 17L6 20L10 12L13 18L15 51H-2L-11 11H-8Z');
        paint('#5a5754','M-4 30L15 21L2 36L16 37L-3 43Z');
        paint('#fbdfa9','M-7 17L7 19L12 16L11 20L-3 26Z');
        edge('#fce3b4',.8,'M-6 23L-2 39M12 22L14 44M3 40L10 37');
      }else{
        paint('#171520','M-16 57L18 58Q36 58 33 70L26 96H19L18 71L-5 70Z');
        edge('#ad5133',2,'M10 58Q37 54 32 72');
        edge('#15101b',7,'M-17 14Q-7 18 12 14');
        paint('#080f20','M-4 62L24 62L29 66L21 67L26 72L20 85L18 72L4 70L-10 65Z');
        paint(fold,'M-21 50L-12 57L9 56L4 62L-13 63L-20 58Z');
        edge(trim,1,'M-22 53Q-15 61 3 58L13 56M28 61L31 65L28 79M19 87L23 83');
        edge('#3e2534',2.2,'M19 91L27 92M18 89L26 88');
      }
      paint('#120f1e','M-11 13L-15 1Q-17 -17 -5 -18Q6 -21 15 -12L12 -5L12 0L16 4L12 7L11 12L4 13L1 18Z');
      paint('#8b4a3a','M-10 14V-9H8L11 0L14 4L11 6L10 11H5L3 17Z');
      paint('#1d1820','M-9 10Q-20 -2 -12 -13Q-2 -23 10 -13L15 -10L10 -4L5 -7L3 1L0 -3L-3 2L-2 11Z');
      paint('#472631','M-4 0L2 2L4 8L10 9L5 13L1 13L6 15L-5 17Z');
      paint('#e69960','M5 -6L9 -6L12 1L14 4L10 4L9 9L5 7L3 3L7 3L10 1L5 1Z');
      paint('#ffdb90','M10 -3L12 2L14 4L11 3ZM6 2L9 2L7 4Z');
      paint('#cf7449','M-1 1Q-6 -3 -6 3L-4 7L-1 6L-4 4L-3 1Z');
      paint('#37263b','M-15 -6L-9 -13L-1 -15L-4 -11L5 -14L12 -10L7 -11L8 -9L1 -10L3 -7L-10 -3L-8 -8Z');
      edge('#b36c47',.8,'M-13 -6L-9 -12L-2 -14M6 -13L11 -10L9 -9M-4 7L-1 6');
      edge('#ffd691',1.25,'M-15 -6Q-12 -18 -4 -17Q6 -19 13 -11M12 6L10 10L5 11');
      edge('#92553c',.81,'M-13 -6Q-9 -15 0 -15M-12 -2Q-6 -10 0 -11M-10 -3Q-9 -8 2 -9M-3 -2Q-1 -7 4 -7M-1 -16Q10 -14 12 -10');
      edge('#eab678',.66,'M-13 -10L-9 -14L-7 -14M5 -15L10 -11M-6 1L-4 0L-2 2M-5 4L-4 6M8 5L10 4');
      if(!kind){
        paint('#e3bb8b','M-16 -5L10 -10L12 -6L-14 -2L-24 4L-19 -4L-28 -8Z');
        edge('#784235',1,'M-22 -6L-17 -3L-20 1M-14 -3L-4 -5L5 -6M-11 22L-7 42L-10 51H11');
        edge('#fff2c7',1.1,'M-25 -8L-19 -6M-13 -4L-1 -7L8 -8M-9 38L-7 45M-7 48L7 48');
      }
      if(kind===2){
        paint('#17141d','M-4 -8Q-14 -26 -21 -14Q-25 -6 -18 -3L-22 17L-21 32L-23 48L-18 42L-19 48L-12 39Q-6 31 -10 9Z');
        paint('#372035','M-17 -4Q-10 -3 -13 13L-17 32L-15 30L-20 43L-20 14Z');
        edge('#cc7443',1.1,'M-21 -10Q-20 -20 -12 -16M-20 6L-21 22M-15 33L-19 42M-4 6L-3 11');
        edge('#ffcb71',1.7,'M-20 -4L-13 -2M-5 10L-3 12L-2 10');
        edge('#8e4940',.82,'M-20 -7Q-21 -13 -16 -14M-18 -8L-16 -12L-12 -14M-20 4L-18 16L-19 22M-20 33L-19 36M-10 3L-13 19L-16 26');
        paint('#cc4335','M-19 -4L-12 -4L-13 0L-19 -1ZM-13 -2L-6 7L-10 5L-9 11Z');
        edge('#ffcf74',1.2,'M-26 -11L-21 -9L-20 -5M-22 -10L-18 -8M-16 -3L-14 -2');
        edge('#e78643',1,'M-9 52L-4 56L0 52L4 56L9 51M-10 59L-3 61L7 59M-16 57L-13 60');
      }
      if(kind===1){
        paint('#1b1821','M-10 -8L-1 3L4 7L11 6L8 12L-1 13L-9 7Z');
        paint('#98705c','M-5 -4L2 -7L-2 -3L-1 4L3 9L-3 6L-5 5L-7 2L-7 -4Z');
        paint('#544452','M0 7L6 10L11 9L8 13L3 14Z');
        edge('#ee8e49',1,'M1 8L7 10L10 7');
        edge('#986653',.8,'M-8 0L-5 8M-6 6L-2 11M0 9L3 12');
        edge('#e1b584',.72,'M-4 -1L-1 -4M-6 1L-2 4M3 8L6 11M8 11L9 9M-14 45L-9 55M-17 45L-12 54');
        paint('#111e33','M-14 28L-11 24L-11 36L-7 46L-8 54L-12 56L-18 47L-14 45Z');
        edge('#847667',.92,'M-17 40L-12 32M-17 43L-12 38M-16 46L-13 44');
      }
      edge('#201020',1.45,'M5 -1L10 -1M8 6L11 6');
      edge('#ffc580',.73,'M6 1L8 1M4 4L7 5');
      paint(kind===1?'#7e302f':'#5b2531','M-12 8L-2 14L8 12L14 17L1 21L-10 16Z');
      edge(trim,1.2,'M-10 10L-2 15L9 14L12 17M-5 18L1 20');
      edge('#ffd989',1,'M-12 -8Q-9 -12 -4 -11M10 -5L11 0L13 4M-12 21L-14 31');
      edge('#733934',1.2,'M-17 22L-22 33L-16 32M-18 46L-9 49L-15 51M-3 40L-10 55');
      paint(cloak,'M-9 17Q-14 20 -7 29L6 42Q11 46 17 40L18 32L10 23Z');
      paint(fold,'M-8 17L3 18L12 27L14 31L6 26L1 29L3 24L-4 26Z');
      paint('#150f20c9','M-8 26L3 33L10 30L4 35L14 39L9 43Z');
      edge('#e98642',1.5,'M-8 17Q0 12 12 27');
      edge('#ae714d',1,'M-6 29L4 28L-2 33L6 35M-4 19L1 20L6 24');
      edge(trim,.78,'M-7 21L-4 23L-3 19M-6 25L-2 26L0 22');
      edge('#060e1c',1.05,'M-9 20L-8 27L3 36L9 43L15 42M-15 44L-7 55L-2 53M8 -2L10 -2');
      edge(trim,.75,'M-9 19L-3 16L6 20M-6 30L1 37L6 38M-4 29L1 32M11 34L13 31');
    });
  }
  function serverHand(kind){
    return cutout('serve'+kind,64,62,(c,paint,edge)=>{
      c.translate(-4,0);
      paint(kind===1?'#1d2436':kind===2?'#502132':'#39252a','M6 40Q11 46 18 42L34 26L30 21L10 31Z');
      edge('#e98642',1.2,'M18 41L34 26M13 30L30 21');
      paint('#0c1225ab','M9 40L22 33L30 27L34 26L19 42L12 44Z');
      paint('#a66244','M15 31L24 26L20 32L12 36Z');
      edge('#c38354',1.7,'M22 26L29 32M24 25L31 30');
      edge('#f8c774',.86,'M16 30L24 26M21 38L27 33M26 24L32 28');
      paint('#bb6c41','M29 24L33 18L40 16L40 23L33 27Z');
      if(!kind){
        edge('#2f1921',3,'M29 9L45 51');
        edge('#e8a65b',.77,'M28 9L44 51');
        paint('#542730','M43 48L46 47Q54 57 49 58Q44 58 43 48Z');
        edge('#f2c877',.88,'M43 50L47 56');
      }
      edge('#ffce87',1.5,'M31 23L34 19L39 18M35 22L39 20');
      edge('#723839',1,'M34 24L39 22M32 25L36 25');
    });
  }
  // A facade stretches to span its platform, which can almost double in
  // width. Keep heads, cups and hands in street units. Each group pivots
  // about a physical anchor (the seat or the counter) in facade space.
  function resident(w,h,x,y,face,scale){
    bg.translate(x,y);
    bg.scale(face*scale*400/w,scale*225/h);
  }
  function teaGlass(){
    return cutout('cup',25,26,(c,paint,edge)=>{
      paint('#311726','M3 4H20Q14 11 18 17L16 21H7L6 17Q10 11 3 4Z');
      paint('#d15a27','M5 6H18L15 11L16 18H8L9 11Z');
      paint('#82202a','M6 7H16L14 12L16 17H10L11 11Z');
      edge('#ffcc81',1.2,'M4 4H20M7 18H17M6 22H18M7 7L9 13');
      edge('#fff3bd',1.4,'M6 4L11 4M16 6L15 9M8 16L9 18');
      paint('#bb7048','M3 16L5 12L12 11L13 14L10 18L6 18Z');
      edge('#ffc882',1,'M5 14L11 12M7 16L11 15');
    });
  }
  function serve(kind,x,y,t){
    const hand=serverHand(kind);
    bg.save();bg.translate(x,y);
    const breath=.008*Math.sin(2*t+kind);
    bg.translate(0,-67*breath);bg.scale(1,1+breath);
    if(!window.RainPier?.coat(bg,[3,5,4][kind],t,1,.025*Math.cos(t)))bg.drawImage(patron(kind),-44,-22,94,119);
    // The elbow pivots at the cuff. The glass stays upright until its
    // lip reaches the mouth; a short pause separates each sip.
    const sip=kind?ease((Math.sin(t*1.17)-.18)/.79):0;
    const bend=kind?-.07-.76*sip+.021*Math.sin(t*2.8):.31*Math.sin(t*3);
    bg.translate(12,36);bg.rotate(bend);
    bg.drawImage(hand,-8,-36,64,62);
    if(kind){
      const glass=teaGlass();
      bg.translate(23,-13);bg.rotate(-bend-.39*ease((sip-.69)/.31));
      bg.drawImage(glass,-6,-10,18,19);
    }
    bg.restore();
  }
  function teaKettle(){
    return cutout('copper',65,38,(c,paint,edge)=>{
      edge('#2a1d24',4,'M13 20C4 -6 57 -7 49 20');
      paint('#71301e','M10 18H51Q57 26 49 35H12Q5 32 10 18Z');
      paint('#df8035','M12 20H43L51 35H31L28 24Z');
      edge('#ffc473',2,'M7 20H54M16 32H46');
      glow(c,33,21,15,'#ffe8a34c');
    });
  }
  function teaHouse(x,y,w,h,t,index){
    if(y+h*.36>720)return;
    bg.save();bg.translate(x,y);bg.scale(w/400,h/225);
    const chef=185+8*Math.sin(t*.74+index*3);
    glow(bg,200,118,110,'#ff873665');
    bg.save();resident(w,h,chef,140,1,.57);
    serve(0,0,-40+Math.sin(t*3)*1.5,t+index);bg.restore();
    // The cloth drapes over the worker; the kettle rests behind the counter.
    bg.drawImage(images.facades,0,470,836,183,0,0,400,87.6);
    bg.drawImage(images.facades,0,470+158*470/225,836,470*67/225,0,158,400,67);
    const pot=teaKettle();
    bg.drawImage(pot,191,139,34,21);
    for(let j=0;j<4;j++){
      const u=wrap(t*.5+j*.25,1);
      glow(bg,206+u*9*Math.sin(t+j),144-u*49,7+u*13,'#fff3d8',.48*(1-u));
    }
    for(let j=0;j<2;j++){
      const seat=(index+j)%2?282:101;
      if(index%3===1&&j)continue;
      bg.save();resident(w,h,seat,157,seat>180?-1:1,.61);
      bg.rotate(.025*Math.sin(t*1.33+index+j*.74));
      serve(1+((j+index)%2),0,-67,t+j*2.6+index);bg.restore();
    }
    bg.restore();
  }
  // A brass ticket press behind a roll-up shutter. The clerk feeds a fresh
  // strip each time a seal brings the lights back to this part of the line.
  function dispatchBooth(){
    return cutout('dispatch',144,141,(c,paint,edge)=>{
      const grad=c.createLinearGradient(0,0,0,141);
      ['#2f2530','#954530','#af5629','#683229','#1e1b2b'].forEach((v,i)=>grad.addColorStop(i/4,v));
      c.fillStyle=grad;c.fillRect(0,0,144,141);
      const steel='#142237',brass='#dda05e';
      for(let x=1;x<144;x+=7){
        c.fillStyle='#2f131e35';c.fillRect(x,0,1.1,136);
      }
      // Colour-coded ledgers and a wall of cubbyholes.
      for(let row=0;row<3;row++){
        const y=15+row*21;
        for(let j=0;j<12;j++){
          const x=6+j*7;
          c.fillStyle=['#622638','#454645','#267372','#685a52'][Math.floor(4*random(row+j*7))];
          c.fillRect(x,y,6,17);
          c.fillStyle=brass;c.fillRect(x+1,y+3,4,2);c.fillRect(x+1,y+12,4,1);
        }
        c.fillStyle='#432833';c.fillRect(2,y+17,100,4);
        c.fillStyle='#d38140';c.fillRect(2,y+17,94,1.5);
      }
      c.drawImage(dialFace(),103,13,28,28);
      edge('#451c1f',1.3,'M117 27L125 31M117 27L117 18');
      c.fillStyle='#232637';c.fillRect(0,77,144,18);
      paint('#381d24','M12 85L24 47L85 36L104 86Z');
      for(let n=0;n<4;n++){
        const x=22+13*n;
        c.fillStyle=n===2?'#6d3040':'#63523c';c.fillRect(x,58-n*2,11,22+n*2);
        c.fillStyle='#c88044';c.fillRect(x,61-n*2,11,1.5);
      }
      // Counter, rolls of tickets, a task light and pages awaiting a stamp.
      c.fillStyle='#251727';c.fillRect(0,87,144,51);
      c.fillStyle='#996446';c.fillRect(0,90,144,5);
      for(let i=0;i<11;i++){
        c.fillStyle=i%2?'#9e392c':'#524341';c.fillRect(4+i*13,103,9,29);
        c.fillStyle=brass;c.fillRect(5+i*13,109,7,4);
      }
      paint('#e6b77b','M27 90L57 85L76 88L98 84L115 92L77 94Z');
      edge('#a5502c',1.1,'M78 89V94M40 89L56 88M90 89H102');
      edge(steel,4,'M127 87V51L108 35');
      paint('#21766a','M87 43Q102 20 115 35L121 43Z');
      edge('#ffc670',1.45,'M88 44H120M126 50L126 79');
      glow(c,105,48,41,'#ffbe4dc7');glow(c,89,89,31,'#ffbb4073');
      c.fillStyle='#fff2b3';c.fillRect(94,43,20,2);
      edge(steel,6,'M0 0H144V141H0ZM14 1V138M134 1V138');
      edge('#9c603b',1.4,'M13 8V89M0 97H142M135 9V138');
    });
  }
  function clerk(){
    return cutout('ticketClerk',80,88,(c,paint,edge)=>{
      // A station jacket, striped cravat, brass visor and half spectacles.
      c.lineJoin='round';
      paint('#0d1121','M19 88Q13 51 41 51L56 47Q75 58 76 88Z');
      paint('#134545','M22 86Q20 55 43 53L57 51L69 60L73 86Z');
      paint('#27716a','M23 71L28 59L46 54L55 75L43 65L34 67L25 80M65 57L70 61L72 79L67 72Z');
      paint('#0a2a34','M32 63L36 58L41 66L39 72L55 83L40 80L26 86Z');
      paint('#d4c794','M39 55L52 62L58 54L64 86L51 85Z');
      paint('#9d2b28','M49 61H56L54 66L61 79L56 84L51 68Z');
      edge('#ffbd63',1.1,'M54 71L57 70M56 77L59 76M66 58L69 63M70 68L71 72M33 59L39 56');
      edge('#0d1827',2.1,'M51 81L32 65L38 64L33 59M60 56L68 65L65 69L69 74L65 84');
      edge('#80ae90',1,'M47 76L36 66L39 64L36 59M63 59L66 64L64 70L68 74');
      paint('#1b1522','M32 43Q25 33 35 23Q42 18 57 25L63 40L68 44L64 47L60 56H55L54 61L39 55Z');
      paint('#ab5239','M40 48L39 31L52 26L61 31L62 40L66 44L62 46L59 54L55 53L54 60L43 57Z');
      paint('#ffc171','M60 36L62 41L66 44L60 44L59 49L55 46L53 42L55 38Z');
      paint('#572236','M43 53L48 50L56 53L51 55L53 59L38 55L40 49L48 44Z');
      paint('#b9977e','M39 48L34 43Q28 30 36 25L46 23L59 28L62 34L52 32L44 35L42 44Z');
      paint('#4e4752','M31 32L39 35L37 39L41 37L39 46L35 39L35 43Z');
      paint('#e7b983','M52 47L59 46L64 49L60 49L56 51L50 51Z');
      edge('#2d1524',1.7,'M42 38L53 42L62 41M49 38L58 38L60 40M54 51L60 50');
      edge('#ffe3a4',1.2,'M44 37L50 35M53 42L56 46L61 45L61 41L51 42M59 36L61 39M38 38L40 36M40 42L43 39M55 48L59 47');
      paint('#121925','M27 32L31 24Q48 12 61 22L65 30L76 36L68 40L49 34Z');
      paint('#116263','M29 31L34 25Q48 14 60 23L64 30L53 27L41 30Z');
      paint('#bb7532','M52 22L59 24L56 30L53 28Z');
      edge('#ffc766',1.45,'M31 28L36 24L46 20M33 32Q44 28 59 32L71 36M55 23L57 24');
    });
  }
  function clerkArm(){
    return cutout('stamp',83,54,(c,paint,edge)=>{
      paint('#12545a','M2 21Q4 11 15 12L29 31L57 20L59 32L27 45Q11 41 2 21Z');
      edge('#8ba979',1.6,'M7 12Q16 10 30 30L55 21M47 24L53 34');
      paint('#db8750','M53 21L60 15L68 17L74 27L67 30L56 29Z');
      paint('#752630','M60 13Q64 1 72 11L68 24V32H73V37H59V32H64V20Z');
      edge('#ffc854',1.3,'M60 13Q64 1 72 11M58 34H73');
    });
  }
  function emptyStool(){
    return cutout('vacant-stool',72,58,(c,p,l)=>{
      const seat='M5 43Q36 35 68 43L63 53Q34 58 9 52Z';
      p('#331a25','M15 50L7 8Q29 -2 57 7L55 52Z');l('#171329',3,'M15 50L7 8Q29 -2 57 7L55 52Z');
      p('#903238','M12 10Q29 3 53 9L48 34Q30 32 17 36Z');l('#e4a155',1.65,'M14 11Q26 4 52 11L48 34Q31 31 18 35Z');
      l('#34162b',.97,'M19 12L42 32M31 9L49 26M17 25L35 9M26 33L48 14');
      p('#7b3e2c',seat);l('#130f20',2,seat);
      l('#f2bf5b',1.4,'M8 45Q38 41 66 45M11 49Q37 53 62 49');
      for(const x of [19,32,45])for(const y of [13,25]){
        c.fillStyle='#ecae58';c.fillRect(x,y,2,2.4);
      }
    });
  }
  function dispatch(x,y,w,h,t,power,route=-1){
    const lift=ease((power-.04)/.34);
    if(lift<.01||y+64*h/225>=720)return;
    bg.save();bg.translate(x,y);bg.scale(w/400,h/225);bg.translate(239,65);
    bg.beginPath();bg.rect(0,0,144,141);bg.clip();
    bg.drawImage(dispatchBooth(),0,0,144,141);
    if(route===0){
      // Late edition under a dead station clock. The watchman looks
      // over the fold when footsteps are close enough to hear.
      bg.save();bg.beginPath();bg.rect(14,3,112,84);bg.clip();
      bg.translate(56,50-9*power);bg.rotate(.068*Math.cos(t*.87));
      bg.scale(.72,.72);readPaper(0,0,t);bg.restore();
    }else if(route===3){
      // The Collector has kept the old seat. Nobody is sitting in it.
      bg.drawImage(emptyStool(),22,41,58,46);
      bg.drawImage(ledger(1),67,68,33,24);
      glint(91,81,11,'gold',.16+.7*power);
    }else if(route===5){
      bg.save();bg.translate(60,55);bg.scale(1.13,1.12);
      salute(0,0,.7+.61*power+.071*Math.sin(t*2));bg.restore();
      bg.drawImage(ticketSkiff(1),62,12,94,52,83,75,29,16);
      glint(99,78,10,'gold',.21+.55*power);
    }else{
      const arm=clerkArm();
      const phase=t*.62%1;
      const stamp=ease((phase-.37)/.17)*(1-ease((phase-.59)/.36));
      bg.save();resident(w,h,85,91,1,.62);bg.translate(-91,-87);
      bg.drawImage(clerk(),0,0,80,88);
      if(route===1){
        // Night Dispatch's blue seal is the same ink on the torn slips.
        bg.save();bg.translate(39,47);bg.rotate(.11);
        bg.drawImage(ledger(0),-42,14,50,37);
        bg.fillStyle='#2963a2';bg.fillRect(-13,27,13,14);bg.restore();
      }
      bg.translate(32,65);bg.rotate(-.30*(1-stamp));
      bg.drawImage(arm,-7,-15,83,54);bg.restore();
      if(phase>.57){bg.fillStyle=route===1?'#316cc0':'#b53e2b';bg.fillRect(84,90,6,2.7)}
    }
    const remain=141*(1-lift);
    if(remain>.5){
      const k=836/400;
      bg.drawImage(images.facades,836+239*k,470+(206-remain)*k,144*k,remain*k,0,0,144,remain);
      bg.fillStyle='#111629';bg.fillRect(0,remain-5,144,5);
      bg.fillStyle='#cf9962';bg.fillRect(0,remain-2,144,1.6);
    }
    bg.restore();
  }
  function reader(){
    return cutout('reader',94,122,(c,paint,edge)=>{
      c.translate(43,26);c.lineJoin='round';c.lineCap='round';
      paint('#111223','M-33 75Q-38 22 -17 15L6 11Q28 20 25 73L-10 70Z');
      paint('#143344','M-31 76Q-36 28 -15 15L6 13L17 23L24 72Z');
      paint('#071b2c','M-23 23L-15 30L-22 32L-14 37L-19 43L-8 52L4 59L-31 61L-25 53L-29 50Z');
      paint('#3c6b70','M-20 21L-11 18L2 28L-3 31L-11 27L-9 35Z');
      paint('#346779','M-13 44Q-10 34 4 44L23 60L21 69H-14Z');
      paint('#1e4150','M-10 44L4 53L-2 49L9 49L22 61L12 67L5 60L-9 56Z');
      edge('#92ab96',2,'M-25 58Q-27 25 -11 17M-26 44L-11 49L6 56M-12 18L4 32');
      edge('#bc8244',1.4,'M-22 24L-18 18L-10 17M-18 22L-5 32L-7 36M-29 50L-28 42M-21 61L-7 64');
      edge('#6c93a5',.93,'M-25 28L-8 43M-16 23L-12 29M-20 22L-6 33M-30 59L-28 65');
      // A curled white forelock, tortoiseshell spectacles and a short
      // split beard. Keep the lens highlight away from the eyebrow.
      paint('#171623','M-13 16L-11 10Q-17 5 -18 -4Q-19 -19 -4 -20Q13 -22 17 -12L16 -8L12 -7L13 1L17 7L13 9L12 14L14 19L8 19L9 23L-2 18L-7 20Z');
      paint('#8c3d38','M-11 15L-6 -9L9 -12L12 0L15 7L12 8L11 13L7 16L-6 14L-5 18Z');
      paint('#d9743f','M-3 -8L10 -10L12 1L15 7L10 8L8 12L1 9L-3 6Z');
      paint('#f4aa58','M5 -7L10 -9L10 -4L8 -5L1 -4ZM4 2L9 3L6 8L2 6ZM11 0L15 7L11 6Z');
      paint('#ffdc9e','M8 -9L10 -8L11 -4M10 3L13 5L13 6L10 5Z');
      paint('#4d4048','M-16 -2Q-17 -16 -6 -18Q10 -22 15 -12Q14 -6 7 -10L8 -12L-1 -8L-4 2L-10 7L-9 13L-14 8L-14 3Z');
      paint('#a1a5a2','M-14 -7Q-14 -17 -1 -18Q11 -20 15 -12L12 -10L9 -14L-1 -10L-7 -5L-6 0L-9 -3L-13 3L-12 -5Z');
      paint('#495368','M-13 -8Q-4 -18 9 -16Q0 -16 -6 -11L-12 -5L-8 -11ZM-2 -9L-7 -4L-5 0L-2 -4Z');
      edge('#ffd489',1.25,'M-16 -6Q-13 -18 -4 -18M-10 -11Q-4 -19 7 -17M4 -13Q12 -17 14 -11M-10 3L-12 5');
      edge('#eee5bd',.72,'M-13 -4Q-8 -14 0 -15M-15 -3L-9 -13M-9 -5Q-3 -12 4 -12');
      paint('#db794c','M-4 1Q-11 -5 -9 3Q-9 7 -5 7Z');
      edge('#673239',1.3,'M-7 4L-8 1L-6 2M-8 10L-7 14M-3 13L-3 16');
      paint('#373240','M-3 0L0 5L5 9L12 8L14 12L9 12L9 14L13 13L12 18L9 17L7 21L-3 14Z');
      paint('#a69889','M-3 2L1 10L5 12L3 14L10 17L7 19L0 14L1 16L-4 10Z');
      paint('#dac79a','M5 8L11 7L14 11L11 10L8 12L2 11ZM8 14L12 14L11 17L7 16Z');
      edge('#f4c882',.85,'M-2 5L1 11M-3 9L3 15M2 14L6 17M6 10L11 9');
      edge('#241929',1.8,'M4 -2L8 -2L11 0M6 1L9 1M-7 -1L5 3L12 3');
      edge('#f5bd63',1,'M-7 -1L5 3M4 3Q4 9 9 7L11 4M9 12L12 12');
      edge('#fff3ce',1.55,'M5 3L8 3M11 3L12 3M-8 1L-7 0M11 14L12 15');
      edge('#c97945',2.4,'M-10 18Q-9 10 2 23L6 29M-11 20L-19 17');
      paint('#872c32','M-14 14L-6 15L1 20L15 20L10 26L2 28L-9 21Z');
      edge('#f8a861',1.25,'M-13 15L1 23L11 22M-12 20L2 29L5 35');
      paint('#601c2b','M-14 18L-8 21L2 24L8 24L5 29L2 27L6 33L-2 28Z');
      edge('#e8b972',.97,'M-11 16L-6 19L-9 21M-6 20L-2 22L-4 24M-1 22L3 23L1 26M5 22L10 22L7 25');
      paint('#234354','M-23 36L-13 27L-8 32L1 47L12 39L18 43L17 49L-4 59L-19 46Z');
      paint('#487482','M-20 32L-14 28L-10 30L-12 31L-6 39L-11 36L-15 40Z');
      edge('#b5885c',1.8,'M9 42L13 50M6 44L10 52M-17 44L-8 48L-11 50');
      edge('#ddbd7a',.97,'M-18 31L-14 29L-10 32M11 40L15 44M-6 57L0 55');
      paint('#cd8356','M12 40L15 37L21 38L25 43L16 47Z');
      paint('#111522','M-30 60L20 58Q39 57 35 73L34 87Q46 87 43 95L21 95L14 72L-27 70Z');
      paint('#293950','M-26 61L18 59L27 62L33 67L29 74L23 72L18 68L9 69L3 64Z');
      edge('#967155',1.2,'M-25 64L-8 66L13 64M21 60L29 62L32 67M34 88L41 91M22 81L34 79');
    });
  }
  function gazette(){
    return cutout('gazette',78,63,(c,paint,edge)=>{
      paint('#745444','M1 13L39 17L77 5L66 51L32 60L7 58Z');
      paint('#ecd19b','M1 9L38 13L77 1L66 48L32 58L8 55Z');
      paint('#ae875a','M38 13L77 1L66 48L32 58Z');
      edge('#7d4539',2.3,'M5 14L33 16M43 16L70 8');
      paint('#626358','M8 21L22 21L22 38L10 37Z');
      for(let j=0;j<6;j++){
        edge('#5d4a42',1.3,'M41 '+(21+5*j)+'l24 -7');
        edge('#584340',1.3,'M25 '+(21+4*j)+'h7');
      }
      paint('#fff2b4','M4 11L37 14L29 16L18 14L9 15ZM35 52L61 43L65 40L64 47L33 56Z');
      edge('#736759',.9,'M11 24L20 31L18 36L13 33M12 44H26M12 48H23M43 13L71 5');
      edge('#57392e',.95,'M38 16L33 55M7 51L28 55M69 14L65 31');
      paint('#a65e45','M4 48L12 42L17 42L16 47L8 55L2 52ZM63 38L68 35L71 40L66 45Z');
      edge('#ffcf93',1.7,'M6 48L12 44L16 44M9 49L14 47M64 39L67 37');
    });
  }
  function readPaper(x,y,t){
    bg.save();bg.translate(x,y);
    if(!window.RainPier?.coat(bg,1,t,1,.072+.095*Math.sin(t*1.25)))bg.drawImage(reader(),-43,-26,94,122);
    bg.translate(18,35);bg.rotate(-.05+.084*Math.sin(t*1.25));
    bg.drawImage(gazette(),-8,-28,53,43);
    const beat=wrap(t,8.3);
    if(beat<.94){
      // The page rolls across the fold inside the thumb grips. Keep the
      // binding attached while the leading corner passes over the type.
      const page=cutout('folding-page',29,33,(c,p,l)=>{
        p('#e2b883','M0 4L26 0L23 23L0 31Z');
        p('#fff1c5','M0 4L19 1L21 7L15 21L0 26Z');
        l('#7f5145',1.1,'M3 8L19 5M4 11L11 10M3 14L11 13M3 17L10 16M4 21L14 19');
        p('#ba8057','M13 10L20 9L17 15L12 17Z');
        l('#ebd29b',.86,'M2 6L25 1L23 8');
      });
      const u=ease(beat/.94),curl=Math.sin(u*Math.PI);
      bg.save();bg.translate(17,-23);bg.globalAlpha=Math.min(1,curl*4);
      bg.transform(.81*Math.cos(Math.PI*u),-.36*curl,-.12,.9+.1*curl,0,0);
      bg.drawImage(page,0,0,29,33);bg.restore();
    }
    bg.restore();
  }
  function windowPatina(){
    return cutout('windowRain',78,87,(c,paint,edge)=>{
      paint('#c6e3ff12','M0 45L33 2H47L0 63ZM22 87L77 14V31L36 87Z');
      paint('#c7def611','M10 2L2 25V2ZM61 83L78 37V70Z');
      for(let i=0;i<44;i++){
        const x=random(177+i)*78,y=random(104+i)*87;
        edge(i%5?'#d3f3ff42':'#ffe0ba60',i%3?.73:1.08,'M'+x+' '+y+'l-.25 '+(.6+random(i+30)*3.3));
      }
    });
  }
  function flatWindow(x,y,w,h,index,t,power){
    if(index%3===1||y+h*.21>710)return;
    const pane=index%3===2?2:1;
    const offset=pane===1?165:291;
    bg.save();bg.translate(x,y);bg.scale(w/400,h/225);bg.translate(offset,49);
    bg.beginPath();bg.rect(2,4,74,82);bg.clip();
    glow(bg,33,49,56,'#ffc9527a',.65+power*.35);
    bg.save();resident(w,h,39,39,pane===1?1:-1,.52);
    if(pane===1)readPaper(0,0,t);
    else serve(2,0,Math.cos(t*.75),t);
    bg.restore();
    // Velvet curtains on either side gather as the office lights return.
    const length=18-12*power;
    for(const dir of [-1,1]){
      bg.save();bg.translate(38+38*dir,0);bg.scale(-dir,1);
      bg.fillStyle='#571e2d';bg.beginPath();bg.moveTo(0,0);bg.lineTo(length+6,0);
      bg.quadraticCurveTo(length-1,52,length,94);bg.lineTo(0,94);bg.fill();
      bg.beginPath();bg.moveTo(2,1);bg.lineTo(length-3,1);
      bg.quadraticCurveTo(length-8,39,length-4,89);bg.lineTo(1,90);
      bg.quadraticCurveTo(5,44,2,1);bg.fillStyle='#290e26';bg.fill();
      bg.beginPath();bg.moveTo(length+3,1);bg.quadraticCurveTo(length-4,40,length-2,88);
      bg.strokeStyle='#b65033';bg.lineWidth=2.7;bg.stroke();
      bg.strokeStyle='#efa757';bg.lineWidth=.69;bg.stroke();
      bg.restore();
    }
    // Street reflections and rain rest on the glass in front of the reader.
    const patina=windowPatina();
    bg.drawImage(patina,0,0,78,87);
    bg.restore();
    // Original mullions stay in front of the animated residents.
    bg.save();bg.translate(x,y);bg.scale(w/400,h/225);
    const k=836/400;
    for(const n of [23,54])bg.drawImage(images.facades,836+(offset+n)*k,49*k,3*k,87*k,offset+n,49,3,87);
    bg.drawImage(images.facades,836+offset*k,67*k,78*k,4*k,offset,67,78,4);
    bg.drawImage(images.facades,836+offset*k,111*k,78*k,3*k,offset,111,78,3);
    bg.restore();
  }
  function laundryCat(){
    return cutout('cat',58,42,(c,paint,edge)=>{
      paint('#201726','M15 39Q7 38 13 21L19 14L15 1L23 7L30 6L37 1L35 16L31 21L38 38Z');
      paint('#523445','M17 14L17 4L22 11L25 9L30 10L35 4L34 15L30 19L26 16L21 19Z');
      paint('#c6956f','M22 17L26 19L31 16L29 21L33 33L29 37L23 22Z');
      paint('#452c3d','M18 17L24 22L23 30L20 25L19 33L14 33L12 31L15 24Z');
      paint('#161529','M23 9L27 8L25 13ZM14 25L17 24L18 29ZM20 33L25 34L26 38L21 37Z');
      edge('#b8704d',1,'M16 5L17 10M35 5L34 10M16 19L13 23M23 33L21 35L22 37');
      edge('#f2d49f',.65,'M23 18L18 17M23 19L17 20M30 18L36 16M31 19L36 19M29 36H34');
      paint('#ffb981','M25 16L28 16L27 18Z');
      edge('#e9a755',1.4,'M11 29Q12 19 19 14L15 1L23 7M30 6L37 1L35 16');
      edge('#ffe178',2.2,'M20 13L24 14M29 14L33 13');
    });
  }
  function washerDrum(){
    return cutout('drum',36,36,(c,paint,edge)=>{
      c.translate(18,18);c.beginPath();c.arc(0,0,17,0,2*Math.PI);c.fillStyle='#121925';c.fill();
      paint('#297689','M-15 0Q-8 13 2 1L13 -9C24 12 -11 28 -15 0Z');
      paint('#bf3e32','M8 -13C7 -2 -4 7 -15 -1Q-8 -20 8 -13Z');
      edge('#ffe3b1',1.4,'M-14 -8Q-8 -14 -3 -15M0 -13L4 -14M10 6L-2 9');
      edge('#9baccc',2,'M-2 -5Q-9 2 -14 -3M-11 8Q-4 15 3 14');
      paint('#631b33','M-13 -5L-7 -9L-5 -8L-10 -3L-4 -5L1 -9L4 -9L-1 -3L-6 0L-12 -1Z');
      paint('#25858a','M-4 9L2 6L10 -4L10 2L6 4L9 3L5 8Z');
      paint('#1218318a','M5 13L8 7L11 6L12 -5L14 2L11 10Z');
      edge('#82b4ad',.66,'M-11 9L-7 9L-3 11M3 5L6 4L8 -1');
      edge('#fa9261',.74,'M-9 -7L-5 -11L1 -11M-13 -2L-7 0');
      c.save();c.translate(-18,-18);brushWash(c,36,36,123,true);c.restore();
    });
  }
  function washerPort(){
    return cutout('port',42,42,(c,paint,edge)=>{
      for(const [r,color,w] of [[18,'#10182a',3.1],[18.5,'#88614f',1.35],[16.2,'#231226',1.6]]){
        c.beginPath();c.arc(21,21,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=w;c.stroke();
      }
      const lens=c.createRadialGradient(14,10,5,21,21,18);
      lens.addColorStop(0,'#ffefda28');lens.addColorStop(.56,'#15162722');lens.addColorStop(1,'#101524b0');
      c.fillStyle=lens;c.beginPath();c.arc(21,21,17,0,Math.PI*2);c.fill();
      paint('#ffe6b832','M6 15Q10 5 18 6L10 17L7 22Z');
      edge('#ffd3a4b3',1.1,'M4 14L8 7L17 3M22 3L27 4M10 10L13 8');
      edge('#6f899bca',1,'M17 39L28 38L34 34');
      for(let i=0;i<17;i++){
        const x=10+random(i+475)*20,y=11+random(i+342)*21;
        c.fillStyle=i%5?'#ceeaff66':'#ffeaadbb';c.fillRect(x,y,.65,.6+random(i+246));
      }
    });
  }
  function nightWash(x,y,w,h,t,index){
    bg.save();bg.translate(x,y);bg.scale(w/400,h/225);
    const drum=washerDrum();
    const port=washerPort();
    for(let i=0;i<6;i++){
      const k=75+45.6*i;
      if((i+index)%3!==2){
        bg.save();bg.translate(k,136);bg.rotate(t*(i%2?2.4:-2)+index+i*.75);
        bg.drawImage(drum,-18,-18,36,36);bg.restore();
        bg.drawImage(port,k-21,115,42,42);
        glow(bg,k,134,14,'#eeeaff2b');
        bg.fillStyle='#60f9ec';bg.fillRect(k+8,107,4,1.8);
      }
      bg.fillStyle='#ebceac8c';bg.fillRect(k-7,126,5,.77);
    }
    glow(bg,167,94,83,'#ffcd6642');
    // The woman waits during the spin cycle, tea in hand.
    bg.save();resident(w,h,index%2?260:125,143,index%2?-1:1,.6);
    bg.translate(0,-68);
    bg.fillStyle='#251722';bg.fillRect(-26,67,49,6);bg.fillRect(-21,73,5,38);bg.fillRect(13,73,5,38);
    bg.fillStyle='#88513d';bg.fillRect(-26,68,49,1.5);bg.fillRect(-16,85,30,3);
    bg.fillStyle='#ffbd7d';bg.fillRect(-25,67,7,1.3);
    if(index%3===1)readPaper(0,0,t);
    else serve(2,0,0,t);
    bg.restore();
    const cat=laundryCat();
    const catX=index%2?117:226;
    bg.save();resident(w,h,catX+26,161,1,.78);
    bg.drawImage(cat,-26,-34+Math.sin(t*2)*.7,51,36);
    if(Math.sin(t*2.2)<-.979){
      bg.fillStyle='#201726';bg.fillRect(-9,-25,14,6);
    }
    bg.translate(8,-4);
    bg.rotate(.43*Math.sin(t*2.62));
    bg.beginPath();bg.moveTo(-3,2);bg.quadraticCurveTo(17,3,15,-11);bg.quadraticCurveTo(13,-18,20,-17);
    bg.lineWidth=5;bg.lineCap='round';bg.strokeStyle='#241625';bg.stroke();
    bg.translate(-.85,-1.4);bg.beginPath();bg.moveTo(3,2);bg.quadraticCurveTo(16,3,15,-11);bg.quadraticCurveTo(13,-18,20,-17);
    bg.lineWidth=.87;bg.strokeStyle='#915844';bg.stroke();bg.restore();
    bg.drawImage(images.facades,0,334,836,29,0,160,400,14);
    bg.restore();
  }
  // The lamps just inside the facades light the glass and cast short
  // broken copies on the wet strip of pavement below the building fronts.
  function paperGlow(){
    return cutout('rice-paper',96,96,c=>{
      glow(c,48,48,47,'#fc391a',.62);
      c.translate(48,48);c.scale(.61,1.12);glow(c,0,0,27,'#ff6f24',.65);
      c.scale(.6,1.84);glow(c,0,0,12,'#ffcd48',.79);
    },1.25);
  }
  const shopLights=[
    [[116,40,0,69],[284,40,0,69]],
    [[91,96,0,38],[216,82,0,29],[328,95,0,35]],
    [[53,60,2,59],[351,60,2,59],[382,86,2,41],[118,98,0,33],[300,98,0,30]],
    [[69,47,0,42],[308,47,0,45]]
  ];
  function storefront(section,x,y,w,h,t,power){
    if(y>696)return;
    bg.save();bg.translate(x,y);bg.scale(w/400,h/225);
    bg.globalCompositeOperation='lighter';
    const floor=section===0?176:section===2||section===3?208:-1;
    for(const [u,v,slot,r] of shopLights[section]){
      if(y+h*v/225>720+r)continue;
      const warm=tones[slot],phase=t*1.63+x*.03+u;
      const pulse=.84+.05*Math.cos(phase)+.11*power;
      const radius=section===0?r*.89:r;
      bg.globalAlpha=pulse*(slot===2?.59:.35);
      if(slot===2)bg.drawImage(paperGlow(),u-radius,v-radius,radius*2,radius*2);
      else bg.drawImage(aureole(warm),u-radius*1.25,v-radius,radius*2.5,radius*2);
      if(floor<0||y+h*floor/225>720)continue;
      bg.globalAlpha=pulse*.73;
      const ripple=2.7*Math.sin(phase*2.2);
      bg.drawImage(scintillation(warm),u-r*.5+ripple,floor,r,section===0?37:15);
    }
    if(section===0||section===2){
      const shop=section===2;
      const min=shop?75:28,max=shop?328:372;
      const width=max-min;
      const beam=beamArt('gold');
      const start=shop?97:41,span=shop?105:151;
      for(let j=0;j<2;j++){
        const u=min+width*(j?.76:.24);
        const sweep=Math.sin(j*4+x+t)*9;
        bg.globalAlpha=(.33+.1*power)*(shop?1:.74);
        bg.drawImage(beam,u-94+sweep,start,188,span);
      }
    }
    bg.restore();
  }
  // A few extra silhouettes move behind the original lit carriage glazing.
  const carriagePanes=[[120,15],[147,14],[181,89],[284,78],[377,68],[460,68],[545,15],[571,14],[605,71],[692,54]];
  function glazing(){
    // The opposite bank passes over the passengers, skewing into rainy glass.
    return cutout('carriage-sky',1130,40,(c,paint)=>{
      c.setTransform(1.45,0,-.61,1.45,22,0);
      c.drawImage(images.strait,0,328,1942,202,-38,0,1195,40);
      c.globalCompositeOperation='lighter';
      for(let j=0;j<7;j++){
        const xx=40+random(j+418)*1050;
        const hue=j%2?'#ffc278':'#8bdfff',beam=c.createLinearGradient(xx-47,0,xx+47,0);
        beam.addColorStop(0,hue+'00');beam.addColorStop(.46,hue+'7f');beam.addColorStop(1,hue+'00');
        c.fillStyle=beam;c.fillRect(xx-47,0,94,42);
        c.fillStyle=hue+'88';c.fillRect(xx-17,0,3,42);c.fillRect(xx-9,0,8,42);
      }
      c.setTransform(1.45,0,0,1.45,0,0);
      for(let j=0;j<310;j++){
        const i=random(j+55)*1128,v=random(j+119)*40;
        c.fillStyle='#a7e3e9bd';c.fillRect(i,v,.72,.74+3*random(j+334));
      }
    },1.45);
  }
  // Right-hand half of each window after the dividing bar. The animated
  // riders sit behind that bar, at the same scale as the painted riders.
  const seats=[[212,270],[408,445],[639,676],[720,746]];
  function riders(x,y,w,h,t,index,pan){
    bg.save();bg.translate(x,y);bg.scale(w/800,h/184);
    for(let j=0;j<3;j++){
      const p=(j+index)%3;
      if((index+j)%5===3)continue;
      // The door posts belong to the outside skin. Keep heads and moving
      // shoulders behind the same individual panes as their reflections.
      const [left,right]=seats[j===2?2+(index&1):j];
      bg.save();bg.beginPath();bg.rect(left+1,62,right-left-2,36);bg.clip();
      bg.translate((left+right)/2,98);bg.scale((p===2?-1:1)*400*h/(184*w),.5);
      bg.rotate(Math.sin(t*1.6+j*5)*.06);
      bg.globalAlpha*=.76;
      bg.translate(0,p===1?-31:-38);
      if(!window.RainPier?.coat(bg,p===2?4:5,t+j))bg.drawImage(patron(p===2?2:1),-44,-22,94,119);
      bg.restore();
    }
    if(wetLight){
      const sheen=glazing();
      const offset=wrap(t*52+pan*.33+index*147,1130);
      bg.globalCompositeOperation='lighter';bg.globalAlpha=.26;
      for(const [x,w] of carriagePanes){
        const src=wrap(x+offset,1130),split=Math.min(1130-src,w);
        bg.drawImage(sheen,src*1.45,0,split*1.45,58,x,61,split,37);
        if(split<w)bg.drawImage(sheen,0,0,(w-split)*1.45,58,x+split,61,w-split,37);
      }
    }
    bg.restore();
  }
  // The little quarantine islet facing the first gap. The warm beam sweeps
  // behind the ferry lane; the foot of the lighthouse stays fixed at sea level.
  function lighthouse(){
    return cutout('lighthouse',246,234,(c,paint,edge)=>{
      c.translate(122,211);
      const rock='#111e35',gold='#fee9ac';
      function shade(x,w,stops){
        const grad=c.createLinearGradient(x,0,x+w,0);
        stops.forEach((color,i)=>grad.addColorStop(i/(stops.length-1),color));return grad;
      }
      const walls=shade(-34,64,['#37506a','#956f53','#d89759','#ffd994','#e7ad61','#a66849','#293750']);
      const zinc=shade(-31,65,['#0c1526','#24334c','#24384c','#768b94','#394155','#1e2f45','#0e1b30']);
      function band(y,w,h,color){
        c.fillStyle=color;c.fillRect(-w*.5,y,w,h);
      }
      function panes(n,y,pitch,h,w){
        for(let i=0;i<n;i++){
          const x=(i-(n-1)/2)*pitch;
          const intensity=random(i+11*y);
          c.save();c.translate(x,y);
          if(h>10){
            paint('#482f36','M-5 1L-4 -2L-1 -4L2 -4L5 0V4H-5Z');
            edge('#edaa60',.84,'M-5 1L-4 -2L-1 -4L2 -4L5 0');
            paint('#ffb052','M-2 0Q0 -4 2 0Z');
          }
          c.restore();
          c.fillStyle=rock;c.fillRect(x-w*.5-1,y-1,w+2,h+2);
          const room=c.createLinearGradient(x,y,x-.5,y+h);
          room.addColorStop(0,intensity>.33?'#e38139':'#884534');
          room.addColorStop(.48,intensity>.67?gold:intensity>.25?'#ffb652':'#c47238');
          room.addColorStop(1,intensity>.33?'#e27434':'#60302e');
          c.fillStyle=room;c.fillRect(x-w*.5,y,w,h);
          c.fillStyle='#4f3338';c.fillRect(x-w*.5,y+h*.41,w,.84);
          if(h>10)c.fillRect(x+.27,y,.63,h);
          c.fillStyle='#ffe3ac';c.fillRect(x-w*.5-1,y+h+1,w+2,.8);
          c.fillStyle='#1e1930';c.fillRect(x-w*.5-1,y+h+1.8,w+2,1);
          glow(c,x,y+h*.52,Math.max(w,h)*1.66,'#ff8e25',.23+.44*intensity);
        }
      }
      // Curving stone sea wall, red-tile ferry landing and light-keeper's gallery.
      paint(rock,'M-119 -4L-106 -9L-83 -11L-83 -25H-68V-34H74V-26H96V-11L116 -6L122 -1H-116Z');
      paint('#785048','M-82 -27L-64 -43L41 -44L79 -31L73 -25L-56 -25Z');
      edge('#ee9e67',1.5,'M-80 -28L-64 -43H47L74 -32');
      // Slate facets; interrupted, tapering highlights catch the rain.
      paint('#422635','M-82 -27L-65 -41L-37 -43L-46 -35L-25 -39L-18 -30Z');
      paint('#382538','M22 -37L43 -42L78 -29L36 -30Z');
      for(let i=-7;i<=7;i++){
        c.save();c.translate(i*9,-43);
        const tilt=i*.19;
        c.transform(1,0,tilt*.76,1,0,0);
        edge('#371c2c',1.18,'M0 1L1 12M-4 4H4M-4 9H5');
        edge(i%3?'#d38b5c':'#92b6ce',.88,'M1 2L2 4M1 6L2 8M2 10L2 11');
        c.restore();
      }
      band(-33,157,4,rock);band(-32,156,.81,'#d3aa74');
      band(-31,154,12,'#6b5047');panes(15,-30,10,7,4);
      paint('#372f34','M-106 -10L-64 -24H60L91 -13L114 -10L108 -4H-105Z');
      paint('#dfa978','M-97 -11L-62 -22L47 -22L88 -11L84 -6L-81 -8Z');
      band(-17,101,12,shade(-51,101,['#362a36','#744435','#ad6441','#604047','#1e2339']));
      edge('#813b24',1,'M-90 -10L-61 -18H50L82 -9M-80 -9L-57 -15H48L76 -9');
      edge('#d79356',2,'M-115 -6L-75 -3L82 -4L114 -7');
      panes(11,-16,10,7,4.5);
      for(const x of [-93,-72,69,86]){
        c.fillStyle=rock;c.fillRect(x,-36,1.35,25);
        glow(c,x,-35,12,'#ff7c12',.83);c.fillStyle=gold;c.fillRect(x-1.2,-37,2.4,2.6);
      }
      paint(walls,'M-32 -28L-27 -97H27L30 -27Z');
      paint('#17203a9e','M-32 -28L-27 -96L-5 -92L-11 -33L-4 -25Z');
      paint('#4823337b','M-29 -92L26 -93L20 -83L-13 -74L-19 -56L-30 -52Z');
      paint('#161a37ab','M-28 -67H22L24 -63L-10 -59L-23 -40L-31 -32Z');
      paint('#292038b4','M-31 -38L28 -39L16 -31L-6 -28L-23 -20L-42 -21Z');
      for(let j=0;j<13;j++){
        const y=-91+j*5;
        for(let i=0;i<7;i++){
          const x=-26+i*7.65+(j%2)*1.68;
          c.save();c.translate(x,y);c.rotate(.1*(random(j*16+i)-.5));
          paint(random(i+j*19)<.5?'#1a203736':'#ffe9ac29','M.4 1L7 0L6.4 3L4 4H0Z');
          edge('#231b3252',.7,'M0 4H6L7 1');
          if(random(i+33*j)>.39)edge('#ffce8d73',.7,'M1 1L5.5 .5');
          c.restore();
        }
      }
      edge('#111830ad',1.5,'M-26 -87L-29 -63L-30 -36M27 -82L29 -49L29 -33');
      edge('#b8d5d2',.92,'M-26 -88L-27 -80M-28 -60L-30 -44M28 -58L29 -50');
      for(const y of [-84,-57]){
        panes(3,y,15,13,6);
        band(y-4,54,1.42,'#f8bc72');band(y+16,57,3,'#271f32');
        band(y+15,59,.88,'#d78e51');
        for(const x of [-24,-10,9,23]){
          edge('#31263a',1.5,'M'+x+' '+(y+19)+'l2 4l1 -4');
        }
      }
      // Narrow arcade, balcony and ribbed onion roof.
      band(-96,65,7,rock);band(-94,64,2,'#de9a54');
      band(-124,53,28,walls);panes(5,-119,10,19,6.2);
      for(let j=-31;j<=32;j+=4){c.fillStyle=rock;c.fillRect(j,-104,1.4,9)}
      band(-105,65,1.4,rock);band(-102,64,.75,'#ffb757');
      band(-127,63,5,rock);band(-125,62,1,'#ffc169');
      paint(zinc,'M-32 -126C-29 -138 -11 -136 -12 -152H12C12 -136 29 -138 32 -126Z');
      paint('#0f132ad6','M-32 -126L-25 -133L-13 -140L-11 -151H-4L-2 -140L-9 -137L-12 -130Z');
      paint('#9fd3da7c','M0 -151L10 -151L8 -142L13 -137L5 -137L8 -131L2 -127L4 -142Z');
      edge('#ffda87',1.2,'M-31 -127L-26 -132L-18 -136M19 -135L28 -130L30 -127M-11 -150H10');
      for(const x of [-26,-18,-8,4,14,24]){
        edge('#9fadbb',1,'M'+x+' -127Q'+(x*.28)+' -142 '+(x*.25)+' -151');
      }
      band(-154,28,4,rock);band(-165,21,11,walls);panes(3,-164,7,9,4.5);
      paint('#1d2c41','M-16 -165L-12 -168Q0 -183 12 -168L16 -165Z');
      edge('#ffb558',1,'M-12 -166H12M-10 -170Q0 -182 10 -170M0 -177V-183');
      band(-146,29,1.4,'#d1e2e2');
      // Uneven masonry and a few wet eaves catch light in the darker stone.
      for(let j=0;j<530;j++){
        const v=random(j+926);
        const y=-5-random(j+331)*88, span=y>-24?84:25;
        c.fillStyle=v>.5?'#020d2540':'#ffdf9430';
        c.fillRect((2*random(j+522)-1)*span,y,v*4+.45,.7);
      }
      for(let j=-2;j<=2;j++){
        c.save();c.translate(j*10,-87);edge('#3e2d2e',.87,'M-5 0Q0 -7 5 0M-5 27Q0 20 5 27');
        paint('#714139','M0 21L-2 18L0 15L2 18Z');c.restore()
      }
      edge('#402431',1.35,'M-25 -92V-35 M-22 -92V-35M26 -92V-35M24 -92V-35M-25 -65H26M-25 -38H26');
      // Rubble and wet rails interrupt the long straight waterline.
      for(let j=0;j<43;j++){
        c.save();c.translate(-106+j*5,random(j+19)*2-4.5);
        c.rotate((random(j+633)-.5)*.35);
        paint(j%4?'#151b30':'#322233','M-5 0L-2 -3L1 -2L4 -4L7 -1L5 3L-3 2Z');
        edge(j%3?'#4c4d5e':'#996749',.92,'M-4 -1L-2 -3L2 -2');
        c.restore();
      }
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        paint('#162236','M59 -17L82 -18L92 -14L108 -10L102 -7L63 -8Z');
        edge('#cba171',.8,'M56 -17L76 -17L93 -12M63 -11L79 -12L86 -10');
        edge('#161c30',1.24,'M72 -15V-22L88 -17V-12M80 -20V-15');
        edge('#d39156',.7,'M72 -22L88 -17');
        glow(c,56,-22,16,'#ff8c22',.53);glow(c,69,-13,18,'#ff9346',.3);
        c.restore();
      }
      glow(c,2,-38,27,'#ff903d',.29);glow(c,-12,-66,22,'#fa9327',.24);
      glow(c,0,-159,30,'#ffb234',.61);glow(c,6,-159,10,'#fff1bf',.8);
      glow(c,0,-112,29,'#ffad24',.24);
    },2);
  }
  function isletRipple(){
    return cutout('isletRipple',178,30,(c)=>{
      for(let j=0;j<138;j++){
        const x=random(j+19)*165,y=random(j+983)*30;
        c.globalAlpha=(1-y/34)*(.19+.79*random(j+451));
        c.fillStyle=j%7?'#ffb054':'#ffe39f';c.fillRect(x,y,2+random(j+314)*10,1.6);
      }
    });
  }
  function straitBeacon(dx,t){
    const x=844+dx*1.2,y=487;
    bg.save();bg.translate(x,y);bg.scale(.83,.83);
    const phase=Math.sin(t*.59+1.2);
    bg.save();bg.translate(0,-159);bg.scale(phase,1);
    bg.rotate(-1.51);bg.globalCompositeOperation='lighter';bg.globalAlpha=wetLight?.82:.51;
    bg.drawImage(beamArt('gold'),-59,0,118,360);bg.restore();
    bg.save();bg.globalAlpha*=.93;bg.drawImage(lighthouse(),-122,-211,246,234);bg.restore();
    const flash=(1-phase*phase)**15;
    glow(bg,0,-160,33,'#ffe396',.22+.74*flash);
    if(wetLight){
      glint(0,-160,41+31*flash,'gold',.61+.38*flash);
      bg.save();bg.globalCompositeOperation='lighter';bg.globalAlpha=.44+.56*flash;
      bg.drawImage(scintillation('gold'),phase*44-47+Math.cos(3*t)*2,5,94,128+74*flash);
      bg.restore();
    }
    const trace=isletRipple();
    for(let j=0;j<4;j++){
      bg.globalAlpha=1-.18*j;
      bg.drawImage(trace,-88+Math.sin(t*3+j)*7,j*21,178,22);
    }
    bg.restore();
  }
  // Discard the unused top and bottom margins after decoding. The body
  // remains at native pixel density, but uploading the entire original sheet
  // alongside all the water and glass layers can stall the first rail shot.
  let carriageSource;
  function trimCarriage(){
    carriageSource??=images.railcar;
    const strip=document.createElement('canvas');
    strip.width=2172;strip.height=500;
    strip.getContext('2d').drawImage(carriageSource,0,133,2172,500,0,0,2172,500);
    images.railcar=strip;
    // Keep the fine metal ribs from sparkling when the train passes at a
    // distance. Each two-to-one reduction averages four source texels once.
    function reduced(src){
      const plate=document.createElement('canvas');
      plate.width=src.width/2;plate.height=src.height/2;
      plate.getContext('2d').drawImage(src,0,0,plate.width,plate.height);
      return plate;
    }
    images.carriage=reduced(strip);
    images.distantCarriage=reduced(images.carriage);
  }
  function bellows(){
    // Folded rubber with narrow wet ridges, joining the glazing at both
    // carriage ends. The coupler hangs below the diaphragm.
    return cutout('car-join',48,148,(c,paint,edge)=>{
      paint('#060d18','M0 9L7 3H40L48 8V118H0Z');
      const folds=c.createLinearGradient(0,3,0,118);
      for(const [i,v] of [[0,'#587687'],[.09,'#242d3b'],[.43,'#152135'],[.92,'#303745'],[1,'#0b1423']])folds.addColorStop(i,v);
      c.fillStyle=folds;
      for(let j=0;j<9;j++){
        const x=j*5+3;
        c.fillRect(x,5,3.6,112);
        c.fillStyle='#8799a8';c.fillRect(x,7,2.6,2);c.fillStyle=folds;
      }
      edge('#050d18',6,'M2 118Q15 158 45 116M0 125H48');
      edge('#9a7345',1.5,'M2 115Q15 154 45 115M2 123H47');
      edge('#516573',1.1,'M3 105H46M3 108H46');
    });
  }
  // Slow cross-town service. The same cab is used at either end, never
  // between cars. Body-only carriages preserve the bogies and dark bellows.
  function railcar(x,y,w,h,t,part,count,index,power=0,cam=0){
    bg.save();bg.translate(x,y);
    if(part)bg.drawImage(bellows(),-w*.029,h*.118,w*.053,h*.798);
    if(part===count-1&&part>0){bg.translate(w,0);bg.scale(-1,1)}
    const pixels=h*bg.canvas.height/720*(h===168?view.z:1);
    const car=pixels<=112?images.distantCarriage:pixels<=255?images.carriage:images.railcar;
    if(!part||part===count-1){
      bg.drawImage(car,0,0,w,h);
      if(power>.001)addLight(cabinGlow(),0,0,w,h,.49*power);
      riders(0,0,w,h,t,index,cam-x);
      if(wetLight){
        const tail=part>0;
        bg.save();bg.scale(w/800,h/184);
        glint(48,108,57,tail?'red':'gold',.69+.14*power);
        glint(50,35,22,tail?'red':'ice',.46);
        if(!tail){
          shaft(37,108,1.46,397,45,'#ffdb93',.62);
        }
        bg.restore();
      }
    }else{
      const cab=car.width*277/2172;
      bg.drawImage(car,cab,0,car.width-cab,car.height,0,0,w,h);
      if(power>.001)addLight(cabinGlow(),-w*277/1895,0,w*2172/1895,h,.49*power);
      riders(-w*277/1895,0,w*2172/1895,h,t,index,cam-x);
    }
    bg.restore();
  }
  const commuterCoats=['#253149','#541f2d','#1d4047','#282239'];
  function commuter(kind,far=false){
    return cutout('commuter'+kind+(far?'R':''),68,79,(c,paint,edge)=>{
      c.translate(34,10);c.lineJoin='round';
      const ink='#0b1424', lit='#db8152';
      const coat=commuterCoats[kind];
      paint(ink,'M-6 -1C-5 -12 6 -11 6 -2L7 1L5 2L5 6H2V10H-5Z');
      paint('#996050','M2 -3L6 -4L7 1L5 5L3 5Z');
      paint('#c17650','M3 -5L5 -5L6 -2L4 -1L5 1L3 2L1 0ZM-3 -1L-1 -1L0 2L-2 2Z');
      edge('#2b1928',.9,'M2 -2L5 -2M4 3L6 3');
      edge('#ffcd7a',.65,'M-5 -4Q-1 -12 5 -5M6 1L5 5');
      paint(coat,'M-3 6L5 8Q12 9 10 23L14 41L-12 40L-10 17Q-11 8 -3 6Z');
      paint(ink,'M-8 12L0 11L4 28L10 38L-10 40L-8 20Z');
      paint('#5875956e','M-10 16L-7 9L1 9L4 15L0 13L-3 20L-7 18L-9 24Z');
      paint('#0b1323ad','M1 12L7 19L4 16L8 30L12 36L6 39L2 32L4 26Z');
      edge('#c09061',.78,'M-6 9L-1 16M9 17L6 12M-8 24L-4 31L-7 29M-8 37L3 37L9 36');
      edge('#ffc575',.7,'M4 -2L6 -2M5 3L4 5L2 5');
      if(kind===1){
        paint('#1a1929','M-6 -4L-13 -6L-9 2L-16 20L-7 27L0 8Z');
        paint(coat,'M-7 21L8 24L12 34L19 47L-14 47Z');
        paint('#2a182a','M-8 21L-2 29L-6 42L0 38L7 46L-12 46ZM5 33L10 33L13 41Z');
        paint('#983934','M3 25L7 25L8 33L5 29L8 41L4 37L5 41L-1 31Z');
        edge('#aa6340',.87,'M-10 -3L-7 -2L-10 9L-9 12M-5 1L-8 5M-13 13L-14 17M-8 42L1 44L12 43');
        edge('#ebac58',.88,'M-6 -3L-9 1M-6 41L-3 43L0 41M4 42L6 44L8 42M2 22L6 21');
        edge(lit,.9,'M6 9Q11 11 9 22M11 33L19 47');
        edge('#f49652',2,'M-6 7L3 9L7 8');
      }else if(kind===3){
        paint('#4b2d2b','M-8 9L-18 11L-21 28L-11 31Z');
        paint('#2e2230','M-17 13L-10 13L-14 28L-19 27Z');
        paint('#874634','M-16 15L-10 14L-12 19L-18 17Z');
        edge('#d88746',1,'M-16 19L-14 22L-12 20M-20 24L-14 26M-9 12L-7 10M-13 30L-19 28');
        edge('#548197',1.6,'M-4 -5Q-2 -8 3 -6M-5 -4L-5 2L-2 3');
        edge('#efae6a',1.5,'M-4 0L-2 -1L-1 1M0 2L-1 4');
        edge('#ffc678',1.6,'M-18 12L-8 10');
        edge('#5b342f',2.7,'M-10 13L6 25');
        edge(lit,1,'M7 9L9 14L13 36');
      }else{
        if(kind===2){
          paint('#223f4a','M-7 -2Q-8 -8 -2 -9L4 -8L7 -5L8 -3L-6 0Z');
          edge('#a05b46',2,'M-7 -2L7 -5');
          edge('#b4b392',.82,'M-7 -5Q-4 -10 1 -8M-6 -1L6 -4M-3 -6L-4 -3M-1 -6V-4');
          edge('#e38349',2,'M-7 8L-13 20L-13 27M-4 8L-10 18');
        }else{
          paint(ink,'M-10 -4L-8 -9L6 -8L7 -5L12 -4L10 -2L-8 -2Z');
          paint('#3c4a60','M-8 -5L-5 -8L6 -7L5 -5Z');
          edge(lit,1,'M-9 -4L11 -4M-9 11L-5 9L-2 10');
          edge('#ecd496',1.4,'M2 -7L5 -6L4 -4M-7 12L-4 11M2 2H1V0H4L5 1');
          edge('#415771',1.4,'M-2 11L3 21L2 26L9 35M7 13L8 23');
          edge('#aa7958',1,'M4 20L5 20M5 24H6M4 27H5M8 27H9M2 32H8M-5 7L0 8');
        }
        edge(lit,1,'M6 10L8 14L13 40');
      }
      if(kind>=2){
        edge('#edbd70',1.2,'M-6 9L9 12M-2 9L4 20');
      }
      // Far-lane travellers face the other way. Distinct crown and collar
      // shapes prevent two identical profiles meeting in the same spot.
      if(far){
        if(kind===0){
          paint('#422538','M-9 -5L-8 -8L3 -9L8 -7L10 -4L-3 -2Z');
          paint('#90353b','M-6 -8L0 -9L4 -5L-5 -5Z');
          paint('#803640','M-10 5L2 8L8 5L7 11L2 15L-5 13L-12 18Z');
          edge('#d89954',1.1,'M-8 -4L11 -5M-6 7L2 10L7 8M-10 11L0 13');
          edge('#ffd587',.8,'M-8 -8H-4M6 8L3 11M-10 15L-8 12');
        }else if(kind===1){
          paint('#102b38','M-20 -1Q-13 -9 -7 -8L1 -6L-2 8L-13 16Z');
          paint('#326163','M-10 -6L0 -4L-5 8L-10 11L-16 3Z');
          paint('#42777c','M-8 7L0 8L7 4L9 9L3 14L-6 12Z');
          edge('#d29664',1.4,'M-17 -2L-12 9M-14 -6L-9 6M-3 9L2 11L8 7');
          edge('#ffe49d',.7,'M-16 -3L-11 -7M1 -4L-2 5');
        }else if(kind===2){
          paint('#301b23','M-12 -3L-7 -8L0 -10L8 -7L12 -2L3 -2L-5 -1Z');
          paint('#91502d','M-8 -4L-4 -8L2 -9L7 -6L8 -4Z');
          edge('#ffcf76',1.1,'M-8 -4L11 -3M-2 -9H2');
          edge('#a6b8ac',2.5,'M-6 6L0 10L8 9M-10 12L-12 21L-15 24');
          edge('#487884',1,'M-7 7L-2 11L7 11');
        }else{
          paint('#14162a','M-11 5L-14 -1Q-11 -10 0 -8L3 -5L0 2L-2 7Z');
          edge('#9b572c',2,'M-12 -1L-7 1L-8 5M-2 -6L-5 -1L-4 3');
          edge('#edb768',.93,'M-11 -5L-8 -7M-5 -4L3 -6');
          paint('#315065','M-7 4L1 7L7 4L9 9L2 11L-5 10L-13 15Z');
          edge('#b7b79c',1,'M-7 6L-1 9L6 7M9 12V23');
        }
      }
    });
  }
  function valise(){
    return cutout('valise',24,22,(c,paint,edge)=>{
      c.translate(2,-28);
      edge('#241424',2.5,'M5 35L6 31L10 30L13 32L14 35');
      edge('#daa453',.9,'M6 34L8 30L12 32L13 35');
      paint('#2e2230','M-1 34H20V47H-1Z');
      paint('#572e2f','M0 35H19L16 37H10L6 40H0Z');
      paint('#271c2a','M2 38H18V42L13 41L9 43L3 41Z');
      paint('#ac754c','M11 39L15 40L13 44L10 43Z');
      edge('#db8152',1,'M-1 37H20V46M3 34V46M16 34V46');
      edge('#ffd490',.74,'M7 37H10V39H8M0 35H4M17 35H19M11 39L14 40M0 43V46H2');
    });
  }
  function coatSleeve(kind){
    return cutout('commuter-arm'+kind,26,30,(c,paint,edge)=>{
      c.translate(11,-9);
      const coat=commuterCoats[kind];
      paint('#0e1423','M-5 10L-10 13L-5 29L7 34L11 32L3 23L1 15Z');
      paint(coat,'M-5 11L-9 13L-4 28L7 33L10 31L2 24L0 16Z');
      paint('#7099ab51','M-8 16L-6 13L-4 14L-2 21L-4 19L-3 24L-7 21Z');
      edge('#8b6050',.9,'M-8 16L-3 28L6 32M-4 21L-2 20M4 27L2 29');
      paint('#c67d56','M7 31L10 29L13 33L11 36L8 34Z');
      edge('#eac082',.73,'M6 31L8 28M11 31L12 34M-6 13L-4 12L-2 14M-4 25L-1 22');
    });
  }
  function farSleeve(){
    return cutout('commuterBack',19,32,(c,paint,edge)=>{
      paint('#0d1020','M2 2L8 1L10 13L16 23L11 27L3 18L1 13Z');
      paint('#774538','M11 26L15 23L18 27L17 30L13 29Z');
      edge('#906044',.84,'M8 3L10 12L15 22M10 24L14 22M16 25L17 27');
    });
  }
  function shoeShadow(){
    return cutout('shoeShade',44,8,(c,paint)=>{
      paint('#0c0c1e69','M1 5L14 1L30 1L44 4L35 7L17 6L20 7Z');
      paint('#070917ac','M8 3L14 2L23 3L34 2L38 4L30 5L23 4L12 5Z');
      paint('#efac573d','M28 5L41 4L33 6H28Z');
    });
  }
  // Small commuters carry the pose on a knee and ankle. The heel moves
  // at the inverse ground speed through stance even on a smaller figure.
  const pantLeg=new Path2D('M-4 -4L3 -3L4 5L3 10L4 14L-3 16L-4 9L-3 7Z');
  const shin=new Path2D('M-3 -1L4 -2L3 8L4 11L2 13L-4 12L-3 8L-4 5Z');
  const shoe=new Path2D('M-4 -1L1 -2L5 0L9 1L9 3H-4Z');
  function platformStep(q,hip,near){
    // The straightest leg measures 28 units. Keep the hip inside this
    // envelope through heel strike and use the folded leg for clearance.
    const t=q<.52?0:(q-.52)/.48;
    // Match the stance velocity at both ends of the swing. Squared lift
    // keeps the heel still vertically when it meets or leaves the paving.
    const heel=q<.52?10-20*q/.52:-10+20*ease(t)-20*.48/.52*t*(1-t)*(1-2*t);
    const arc=Math.sin(Math.PI*t);
    const rise=-3-hip-arc*arc*5;
    const bend=Math.acos(Math.min(1,Math.hypot(heel,rise)/28));
    const axis=Math.atan2(-heel,rise);
    bg.save();bg.translate(-.9,hip);bg.rotate(axis-bend);
    bg.fillStyle=near?'#192136':'#0b1120';bg.fill(pantLeg);
    if(near){
      bg.fillStyle='#526071';bg.fillRect(1,-1,1,9);
      bg.fillStyle='#b17952';bg.fillRect(2,10,.8,3);
    }
    bg.translate(0,14);bg.rotate(2*bend);
    bg.fillStyle=near?'#172137':'#0b1120';bg.fill(shin);
    if(near){
      bg.fillStyle='#464654';bg.fillRect(-2,6,5,.9);
      bg.fillStyle='#85553c';bg.fillRect(2,1,1,8);
    }
    const pitch=(.27+.18*ease(t))*arc*Math.sin(t*2*Math.PI);
    bg.translate(0,14);bg.rotate(-axis-bend+pitch);
    bg.fillStyle=near?'#211b26':'#080d1c';bg.fill(shoe);
    if(near){bg.fillStyle='#b37b52';bg.fillRect(3,1.5,4,1)}
    bg.restore();
  }
  // Every clock on the line stopped at 02:17. Replace just the painted dial,
  // keeping its bronze frame and the exact vanishing point of each mural.
  const clockRestarts=new WeakMap();
  function dialFace(){
    return cutout('clock-dial',88,88,(c,paint,edge)=>{
      c.translate(44,44);
      const ivory=c.createRadialGradient(0,-4,1,0,0,43);
      ['#fff5c4','#ffde8d','#f9c76b','#b36b33'].forEach((v,i)=>ivory.addColorStop(i/3,v));
      c.fillStyle=ivory;c.beginPath();c.arc(0,0,42,0,6.284);c.fill();
      const serif='#491d15';
      c.strokeStyle=serif;c.lineWidth=1.6;c.stroke();
      c.beginPath();c.arc(0,0,25,0,6.284);c.lineWidth=.65;c.stroke();
      c.fillStyle=serif;c.textAlign='center';c.textBaseline='middle';c.font='bold 11px Georgia,serif';
      const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
      for(let i=0;i<60;i++){
        const x=i%5?1:1.7;
        c.fillRect(-x/2,-41,x,i%5?1.5:3);
        if(i%5===0)c.fillText(numerals[i/5],0,-31,15);
        c.rotate(Math.PI/30);
      }
      for(let n=0;n<12;n++){
        c.rotate(Math.PI/6);edge('#97572c',.85,'M-6 -22L0 -18L6 -22M0 -23V-21M-3 -13L0 -15L3 -13');
      }
      edge('#df874c',.7,'M-3 -9L0 -14L3 -9L0 -4ZM-3 9L0 14L3 9L0 4Z');
      paint('#fff8e36b','M-32 -15Q-27 -32 -10 -35L-24 -16Z');
    },2.5);
  }
  // Rainwater runs down the glass behind the clockwork. The curves for
  // each pane are authored in source pixels to follow camera parallax.
  const paneRain=Array.from({length:180},(_,i)=>({
    u:random(i+3277),v:random(i+114),speed:.104+random(i+29)*.28,
    scale:.51+random(i+642)*1.07,phase:i*5.838
  }));
  function moonwash(){
    return cutout('moonwash',410,748,(c,paint)=>{
      const fill=c.createLinearGradient(0,0,0,748);
      for(const [k,a] of [[0,'00'],[.085,'63'],[.23,'9a'],[.58,'66'],[1,'00']])fill.addColorStop(k,'#96ceff'+a);
      // A broad penumbra, broken into slats by the steel roof.
      for(let i=0;i<40;i++){
        const u=(i-19.5)*2.08;
        c.globalAlpha=.03*(1+Math.cos((i/20-1)*Math.PI));
        paint(fill,'M'+(176+u)+' 0L'+(225+u)+' 0L'+(278+3.05*u)+' 748L'+(146+3.05*u)+' 748Z');
      }
      for(let j=0;j<9;j++){
        const u=random(247+j)*56-26;
        c.globalAlpha=.17*random(678+j);
        paint(fill,'M'+(198+u)+' 0h5L'+(204+u*5)+' 748h-23Z');
      }
    },.88);
  }
  function vaultedHall(zone,t,dx,power){
    const garden=zone===4,station=zone===2;
    const angle=Math.sin(t*.31)*.033;
    bg.save();bg.translate(dx,0);bg.scale(720/827,721/827);
    // The winter garden projects moonlight from high on its right. A warm
    // patch below the left canopy comes from the restaurant, behind the iron.
    if(garden){
      bg.save();bg.translate(1338,138);bg.rotate(.793+angle*.5);
      bg.globalCompositeOperation='lighter';bg.globalAlpha=.52;
      glow(bg,0,0,151,'#8fd4ff82');
      bg.drawImage(moonwash(),-205,0,410,813);bg.restore();
      shaft(440,294,-.54,472,96,'#ffe48c',.19+.05*power);
    }else{
      for(const side of [-1,1]){
        const x=952+side*603;
        shaft(x,72,side*.68+angle,858,116,station?'#98d5ff':'#ffac72',.39+.09*power);
        if(!station)shaft(x,72,side*.852+angle,810,36,'#fff1ba',.26);
      }
    }
    // Long rivulets slow down intermittently and catch light as one batch.
    // Keep the hands and the dark meeting rails free of new highlights.
    bg.save();bg.globalCompositeOperation='lighter';
    for(let pass=0;pass<2;pass++){
      bg.beginPath();
      for(let j=pass;j<paneRain.length;j+=2){
        const a=paneRain[j],side=j%4<2?1:-1;
        const u=a.u*2-1,theta=t*1.72+a.phase;
        const q=wrap(a.v+t*a.speed+.019*Math.cos(theta),1);
        const x=garden?1212+u*392:949+u*335;
        if(dx+x*.87< -20||dx+x*.87>1300)continue;
        const y0=garden?55+175*u*u:303+84*u*u;
        const y=y0+q*((garden?545:505)-y0);
        const len=(5+a.scale*15)*Math.sin(q*Math.PI);
        const d=side*Math.cos(theta*.59)*1.46;
        bg.moveTo(x-d*.44,y-len);
        bg.quadraticCurveTo(x+d,y-len*.5,x,y);
        bg.lineTo(x+.63,y-.71);
      }
      bg.strokeStyle=pass?'#c4ecff55':'#4894f157';
      bg.lineWidth=pass?.79:1.39;bg.stroke();
    }
    bg.restore();bg.restore();
  }
  function districtClock(s,dx){
    const station=s.index===2||s.index===3;
    const plate=images[skies[s.index]];
    const x=dx+(station?953.3:1604)*720/plate.height;
    const y=(station?222.7:356)*721/plate.height;
    if(x>1350||x< -70)return;
    const powered=s.index===6?s.restoreTime>1.6:s.gridPower>.6;
    if(powered&&!clockRestarts.has(s))clockRestarts.set(s,s.time);
    const elapsed=powered?Math.max(0,s.time-clockRestarts.get(s)):0;
    bg.save();bg.translate(x,y);
    const k=(station?1:.43)*720/plate.height;
    bg.scale(k,k);
    glow(bg,0,0,79,'#ffac3f',.21+.46*gridPower(s));
    if(s.index===2)bg.drawImage(clockWings(),-195,-97.5,390,195);
    if(s.index===3){
      const rim=cutout('customsDial',154,160,(c,p,l)=>{
        c.translate(77,80);
        const patina=c.createLinearGradient(-50,-22,56,34);
        ['#672932','#b27145','#ffcb7e','#623629','#df9f59'].forEach((v,i)=>patina.addColorStop(i/4,v));
        p('#280f20','M0 -74L52 -45L64 12L36 52L0 75L-36 52L-64 12L-52 -45Z');
        l(patina,3,'M0 -74L52 -45L64 12L36 52L0 75L-36 52L-64 12L-52 -45Z');
        for(let i=0;i<8;i++){
          c.rotate(Math.PI/4);p(patina,'M-9 -48Q0 -54 0 -60Q0 -54 9 -48L0 -45Z');
        }
        c.beginPath();c.arc(0,0,45,0,7);c.strokeStyle=patina;c.lineWidth=4;c.stroke();
      });bg.drawImage(rim,-77,-80,154,160);
    }
    bg.drawImage(dialFace(),-44,-44,88,88);
    bg.save();bg.rotate(Math.PI*2*(2+17/60+elapsed/3600)/12);
    bg.fillStyle='#341414';bg.fillRect(-1.8,-20,3.6,27);
    bg.rotate(Math.PI*.25);bg.fillRect(-15,-15,4.5,4.5);bg.restore();
    bg.save();bg.rotate(Math.PI*(17+elapsed/60)/30);
    bg.fillStyle='#341414';bg.fillRect(-1.3,-34,2.6,40);bg.restore();
    bg.rotate(Math.PI*elapsed/30);
    bg.fillStyle='#9d331a';bg.fillRect(-.81,-34,1.62,44);
    bg.fillStyle='#522218';bg.beginPath();bg.arc(0,0,3,0,6.284);bg.fill();
    bg.fillStyle='#ffd581';bg.fillRect(-.8,-.8,1.6,1.6);
    bg.restore();
  }
  function platformFrieze(){
    return cutout('platform',470,106,(c,paint,edge)=>{
      const metal='#111a2b';
      const grade=c.createLinearGradient(0,0,0,106);
      grade.addColorStop(0,'#536277');grade.addColorStop(.14,'#18263a');grade.addColorStop(.42,'#0d182a');grade.addColorStop(1,'#030d1d');
      c.fillStyle=grade;c.fillRect(0,0,470,106);
      c.fillStyle='#b48661';c.fillRect(0,2,470,1.6);c.fillRect(0,15,470,2);
      c.fillStyle='#3b4655';c.fillRect(0,23,470,1.7);c.fillRect(0,72,470,3.4);
      for(let i=0;i<455;i+=47){
        c.fillStyle=metal;c.fillRect(i,27,10,52);
        edge('#303e4c',3,'M'+i+' 65l47 -38M'+i+' 27l47 38');
        edge('#926957',1,'M'+i+' 28l45 37');
        c.fillStyle='#c8b488';c.fillRect(i,12,26,1);
      }
      for(let i=0;i<455;i+=235){
        glow(c,i+110,31,56,'#ff982948');
        c.fillStyle='#5d3928';c.fillRect(i+75,27,67,9);
        c.fillStyle='#ffca81';c.fillRect(i+79,29,58,3);
      }
    });
  }
  function stationSign(label='NIGHT   EXPRESS'){
    return cutout('sign'+(label==='NIGHT   EXPRESS'?'':label),296,175,(c,paint,edge)=>{
      const ink='#131e31',brass='#ac7550';
      for(const x of [42,254]){
        c.fillStyle=ink;c.fillRect(x-4,37,8,138);c.fillRect(x-7,139,14,36);
        c.fillStyle=brass;c.fillRect(x+1,47,1.6,105);c.fillRect(x-6,141,12,2);
        edge(ink,3,'M'+x+' 76q20 1 20 -14M'+x+' 76q-20 1 -20 -14');
        glow(c,x,30,36,'#ffb14d80');glow(c,x,32,14,'#ffad4b');
        c.fillStyle='#ffe3a6';c.fillRect(x-4,24,8,14);
        c.fillStyle=ink;c.fillRect(x-6,21,12,3);
      }
      paint(ink,'M25 37H273L267 64H31Z');
      edge(brass,1.2,'M28 40H270L264 61H34Z');
      c.fillStyle='#ffd397';c.font='bold 14px Georgia, serif';c.textAlign='center';
      c.fillText(label,148,56);
      edge(brass,2,'M39 48H54M39 52H56M241 48H256M239 52H256');
    });
  }
  // Two streams on the remote platform. Spacing keeps passengers walking
  // the same way from collapsing into a single silhouette.
  const passengerLane=[137,379,934,1241,36,219,368,665,861,1100,1204,1326].map((start,j)=>{
    const near=j>=4;
    return {start,near,dir:near?1:-1,speed:near?38:31,offset:random(j+83),
      scale:(near?.93:.75)+random(j+129)*.12,y:(near?604:598)+random(j)*3};
  });
  function switchyard(cam,t,dx,power){
    const shift=cam*.26;
    const train=1280-wrap(359+t*192+shift,3100);
    const y=512;
    bg.save();bg.globalAlpha=.82;
    for(let j=0;j<4;j++){
      const x=train+j*352;
      if(x< -356||x>(j?1290:1438))continue;
      railcar(x,y,353,84,t,j,4,j,power);
      if(!j)glow(bg,x+18,y+50,57,'#ffdc8d',.6);
    }
    bg.globalAlpha=1;
    bg.fillStyle='#070d1b';bg.fillRect(0,718,1280,220);
    for(let x=-wrap(cam*.39,470);x<1280;x+=470)bg.drawImage(platformFrieze(),x,598,471,122);
    for(let x=920-wrap(cam*.39,2763);x<1540;x+=2763)bg.drawImage(stationSign(),x-148,423,296,175);
    commuters(cam,t);
    bg.restore();
  }
  function commuters(cam,t,embankment=false,opacity=1){
    // Step phase tracks actual travel including each passenger's subtle
    // changes in pace. Camera panning cannot change their gait.
    for(let j=0;j<(embankment?7:passengerLane.length);j++){
      const {start,near,dir,speed,offset}=passengerLane[j];
      const scale=passengerLane[j].scale*(embankment?.74:1);
      const y=embankment?403+(near?8:2)+random(j)*3:passengerLane[j].y;
      const travel=t*speed+10*Math.sin(t*.34+offset*Math.PI*2);
      const x=wrap(start-cam*(embankment?1:.39)+dir*travel,1510)-80;
      if(x< -36||x>1310)continue;
      const phase=wrap(travel*.52/(20*scale)+offset,1);
      const hip=-29+.82*Math.cos(phase*4*Math.PI);
      bg.save();bg.globalAlpha=opacity*(near?1:.87)*(embankment?.71:1);bg.translate(x,y);bg.scale(scale*dir,scale);
      bg.drawImage(shoeShadow(),-21,-2,44,8);
      platformStep(phase,hip,false);platformStep((phase+.5)%1,hip,true);
      bg.translate(-.9,hip);bg.rotate(.035+.019*Math.sin(phase*2*Math.PI));
      const kind=j%4,angle=phase*2*Math.PI;
      // At phase zero the near heel is behind the hip. Negative rotation
      // brings the near cuff forward while the far sleeve trails the body.
      const swing=kind<2?-.16*Math.cos(angle-.08)-.02:-.32*Math.cos(angle-.14);
      bg.save();bg.translate(5,-19);bg.rotate(.43*Math.cos(angle-.13)-.04);
      bg.drawImage(farSleeve(),-5,-2,19,32);bg.restore();
      if(window.RainPier?.loaded)RainPier.torso(bg,[5,2,3,4][kind],-5,-19,44,.02,.032*Math.cos(angle));
      else bg.drawImage(commuter(kind,!near),-34,-42,68,79);
      // Arm and step oppose one another. The case lags the shoulder
      // and stays upright as it swings about the hand.
      bg.translate(-5,-19);bg.rotate(swing);
      if(kind<2){
        bg.save();bg.translate(15,19);bg.rotate(-swing-.062*Math.sin(angle-.49));
        bg.drawImage(valise(),-12,-4,24,22);bg.restore();
      }
      bg.drawImage(coatSleeve(kind),-6,-4,26,30);bg.restore();
    }
  }
  // The Collector uses the old customs hall. Smoky red lamps catch the woven
  // brass on his house pennants, with a dark iron gallery behind the fight.
  function pennant(){
    return cutout('pennant',136,295,(c,paint,edge)=>{
      c.translate(68,0);
      const cloth=c.createLinearGradient(-49,0,49,0);
      ['#311222','#841929','#4e0b25','#a82d38','#7b1928','#3a1024','#832132','#2e0c1d'].forEach((v,i)=>cloth.addColorStop(i/7,v));
      const trim=c.createLinearGradient(-43,-10,39,0);
      ['#5e3c2d','#df9e55','#895533','#eecc80','#b77130','#714029'].forEach((v,i)=>trim.addColorStop(i/5,v));
      paint(cloth,'M-47 25H47V229L0 272L-47 229Z');
      edge(trim,2,'M-43 28V227L0 264L43 227V27M-38 28V224L0 258L38 224V28');
      for(const dir of [-1,1]){
        c.save();c.scale(dir,1);
        edge(trim,2,'M0 94L28 70V41L8 42L8 55H16V49M-1 194L28 218V194L18 185V205M36 223L29 224L28 217M3 255L3 234L13 223V212');
        paint(trim,'M11 82L26 85L24 76L36 78L37 97ZM4 192Q19 182 28 169L31 190Q24 183 20 189Q12 188 4 192Z');
        c.restore();
      }
      c.strokeStyle=trim;c.lineWidth=5;c.beginPath();c.arc(0,141,31,0,Math.PI*2);c.stroke();
      c.lineWidth=1.5;c.beginPath();c.arc(0,141,37,0,Math.PI*2);c.stroke();
      // One silhouette repeated on the Collector's coat.
      paint(trim,'M-24 119Q-19 145 -6 147Q-17 152 -14 166Q-7 149 12 147L24 150L16 143Q7 144 0 143Q16 133 15 115Q5 129 -5 133L-13 118L-14 130Z');
      edge('#7c3630',1.35,'M-18 128L-9 142 M-4 142Q4 138 11 125');
      edge(trim,1.68,'M-9 152L-20 158M-4 152L-13 163');
      for(let j=0;j<280;j++){
        c.fillStyle=j%2?'#ffd3841f':'#22071022';c.fillRect(79*random(j)-39,39+181*random(j+331),random(j+76)*7+1,.75);
      }
      c.fillStyle='#0d182a';c.fillRect(-61,20,122,10);c.fillRect(-41,0,4,20);c.fillRect(37,0,4,20);
      c.fillStyle=trim;c.fillRect(-63,23,126,2);
      for(const i of [-1,1]){
        c.fillRect(i*55,17,6,16);
        edge(trim,1.2,'M'+(i*45)+' 229v22');
        c.fillRect(i*45-2,247,4,16);
      }
      glow(c,-14,46,51,'#ff9f3530');
    });
  }
  function arcadeGrille(){
    return cutout('grille',248,235,(c,paint,edge)=>{
      const bar='#10192b',brass='#94603d';
      const tiles=c.createLinearGradient(0,108,0,235);
      tiles.addColorStop(0,'#49383c');tiles.addColorStop(.31,'#1f2435');tiles.addColorStop(1,'#050c19');
      c.fillStyle=tiles;c.fillRect(0,105,248,140);
      for(let y=112;y<235;y+=10)for(let x=(y%20===2?-20:0);x<248;x+=40){
        c.fillStyle=random(x+y)>.5?'#12132633':'#b9845a1f';c.fillRect(x,y,38,9);
      }
      c.fillStyle=bar;c.fillRect(0,42,248,6);
      c.fillStyle='#80504c';c.fillRect(0,102,248,2);c.fillRect(0,106,248,1);
      for(let x=0;x<238;x+=31){
        c.fillStyle=bar;c.fillRect(x,31,4,79);
        edge(bar,2,'M'+x+' 89q16 -58 32 0M'+x+' 28l2 -6l2 6l-2 7Z');
      }
      for(const x of [0,124]){
        c.save();c.translate(x,9);
        c.fillStyle='#060f24';c.fillRect(8,38,14,58);c.fillRect(4,13,22,5);
        paint(bar,'M-2 20L15 6L32 20L26 20L24 43H6L4 20Z');
        edge(brass,1,'M-2 20L15 6L32 20M8 43H22M15 0V6');
        c.fillStyle='#ff9448';c.fillRect(8,22,14,17);
        c.fillStyle=bar;c.fillRect(14,20,2,22);
        glow(c,15,29,37,'#ff632cbd');
        paint('#0c1222','M-2 108H31V114H27V210H4V114H-2Z');
        edge('#675149',2,'M1 108H30M9 115V201M13 115V201');
        paint('#3d2d35','M35 208V133Q75 83 115 133V208Z');
        paint('#1a192b','M39 208V135Q75 92 111 135V208Z');
        edge(brass,1.7,'M35 208V133Q75 83 115 133V208');
        for(let j=0;j<5;j++){
          const y=139-Math.sin((j+.25)*.2*Math.PI)*18;
          c.fillStyle=j%3===1?'#93503c':'#432735';c.fillRect(43+j*13,y,10,76);
          c.fillStyle='#241c29';c.fillRect(46+j*13,y,2,76);
        }
        glow(c,77,154,56,'#f4762b69');
        edge('#171a2b',4,'M41 145H110M41 163H110M41 181H110M75 125V201');
        c.restore();
      }
    });
  }
  // The Collector's dial hangs above his own terrace. It should arrive
  // with the arena rather than follow us through every filing gallery.
  function tollAnchor(s,cam){
    return -190+((s.level.arenaX??0)-cam)*.48;
  }
  function tollhouse(cam,t,dx){
    const grille=arcadeGrille();
    bg.fillStyle='#66122b26';bg.fillRect(0,-1700,1280,3200);
    bg.fillStyle='#0a0c1c';bg.fillRect(0,718,1280,220);
    for(let x=-wrap(cam*.27,248);x<1280;x+=248)bg.drawImage(grille,x,485,249,235);
    const clock=831+dx;
    for(let i=-1;i<=1;i+=2){
      if(clock+337*i< -90||clock+337*i>1370)continue;
      bg.fillStyle='#141222';bg.fillRect(clock+337*i-2,-1700,4,1700);
      bg.save();bg.translate(clock+337*i,-17);bg.rotate(.021*Math.sin(t*1.32+i));
      bg.drawImage(pennant(),-68,0,136,295);
      bg.restore();
    }
  }
  // In the winter garden, hanging wisteria winds around the steel ribs.
  // Branches move more slowly than the rain of petals beneath them.
  function wisteria(index){
    // A chapter can be entered with a negative camera position, before
    // the previous arcade is gone. Reuse the existing three painted vines.
    if(index<0)index+=3;
    return cutout('vine'+index,405,220,(c,paint,edge)=>{
      const seed=index*513;
      edge('#101b24',16,'M-15 3C59 -1 109 67 204 29S355 19 420 -33');
      edge('#365455',2,'M0 7C59 3 124 66 200 30S354 23 404 -28');
      for(let j=0;j<15;j++){
        const p=j*23+seed,x=20+j*23+11*random(p),y=30+16*Math.sin(j*.41)-j*2;
        c.save();c.translate(x,y);
        edge('#1d362c',2.5,'M4 -35Q-5 -18 2 8L0 58');
        for(let i=0;i<18;i++){
          c.save();c.translate(16*random(p+i)-8,random(p+i+91)*47-33);
          c.rotate((i%2?-1:1)*random(p+i)*2.83);
          const col=['#487142','#335b3e','#226157','#163630','#113231','#628953'][i%6];
          paint(col,'M0 0Q-7 15 1 29Q12 18 0 0Z');
          edge('#abe79554',.85,'M0 0Q3 12 1 27M1 18L-3 12');
          c.restore();
        }
        const n=16+Math.floor(20*random(88+p));
        for(let i=n;i>0;i--){
          const u=i/n;
          const a=random(i+31+p);
          const l=.52+a*.53;
          c.save();c.translate((1.22-u)*24*(random(p+i*17)-.5),u*n*4.56+1);
          c.rotate((i%2?1:-1)*(.43+a*.53));c.scale(l*(1.85-u*.89),l*(1.72-u*.78));
          const shade=.5+.5*Math.sin(p*.47);
          paint('#242045b0','M-7 0Q-6 12 2 13Q9 11 6 3Q1 0 -7 0Z');
          paint(shade>.64?'#b275a2':shade>.27?'#856bb0':'#645589','M0 -3Q-9 -5 -7 4Q-6 9 0 9Q9 9 7 2Q5 -3 0 -3Z');
          paint(i%3?'#b797d7':'#dbacca','M-6 1Q-5 6 0 5Q6 2 6 5Q2 13 -4 8Z');
          edge('#f8c9de',.78,'M-4 5Q-2 8 2 6');
          c.restore();
        }
        c.restore();
      }
    });
  }
  function garden(cam,t,near=0){
    bg.save();
    const drift=cam*.32;
    for(let i=Math.floor(drift/696);i*696-drift<1450;i++){
      const x=696*i-drift;
      // The vines frame the top of the lens and thin out as it climbs: their
      // cut upper edge is never left hanging in the open sky.
      if(near>90)break;
      bg.save();bg.globalAlpha=1-Math.max(0,near)/90;bg.translate(x+84,-19-near*.5);
      bg.rotate(.024*Math.sin(t*.98+2.31*i));
      const duo=i%2===0;
      bg.scale(duo?1:-.76,duo?.96:.82);
      bg.drawImage(wisteria(i%3),-155,0,405,220);bg.restore();
    }
    for(let i=0;i<47;i++){
      const x=wrap(t*35+random(i+54)*1600-cam*.64,1550)-155;
      const y=(t*(26+random(i+110)*25)+random(i)*850)%850-70;
      const angle=t*1.45+i*2.2;
      bg.fillStyle=i%3?'#fba4a2a0':'#f2b3fba0';
      bg.beginPath();bg.ellipse(x+Math.cos(angle*.72)*22,y,4.6,.8+Math.abs(Math.cos(angle))*1.7,angle,0,Math.PI*2);bg.fill();
    }
    bg.restore();
  }
  // Living arrangements, not a repeated texture on the street. Tabletop
  // maples and pines sit on a brass shelf in front of a painted glass arcade.
  // The child's three-point flower, reinterpreted as leaded glass.
  // The silhouette echoes the embroidery, with no text in the window.
  function tulipPanel(c,p,l){
    c.save();c.translate(0,-77);c.scale(1,.415);
    const shade=c.createRadialGradient(0,0,3,0,0,195);
    shade.addColorStop(0,'#071737f5');shade.addColorStop(.67,'#012347ce');shade.addColorStop(1,'#0b213400');
    c.fillStyle=shade;c.fillRect(-195,-195,390,390);c.restore();
    c.lineCap='round';c.lineJoin='round';
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      const trail='M4 -34Q37 -29 56 -47T106 -55C131 -64 137 -84 118 -85C95 -86 110 -63 117 -75M60 -47Q78 -46 91 -31Q96 -23 106 -29M131 -68Q154 -69 173 -97';
      l('#17142a',7,trail);l('#cea36a',2.5,trail);
      p('#0a3648','M-1 -26Q10 -64 66 -64Q42 -45 32 -34L19 -30Z');
      p('#1e7971','M5 -31Q19 -58 57 -61Q29 -51 5 -31Z');
      l('#fee397',1.82,'M1 -31Q20 -61 66 -64L34 -37M9 -30L36 -44');
      p('#158e8a','M87 -45Q93 -22 132 -26Q104 -48 87 -45Z M111 -51Q153 -45 169 -80Q142 -60 111 -51Z');
      l('#eed697',1.4,'M88 -44L126 -27M129 -51L154 -65 M120 -34Q105 -42 92 -43');
      c.restore();
    }
    for(const [x,y,r,tilt] of [[-77,-67,.6,-.28],[79,-68,.57,.34],[0,-57,.92,-.03]]){
      c.save();c.translate(x,y);c.rotate(tilt);c.scale(r,r);
      glow(c,0,-27,61,x?'#34d7d4':'#ff5726',.39);
      l('#170f23',7,'M0 -3Q-1 16 3 28');l('#e7b164',3,'M0 -3Q-1 16 3 28');
      const bud='M0 2C-34 -3 -30 -43 -41 -57Q-17 -50 -13 -41L0 -64 12 -43Q25 -51 39 -55C27 -30 32 -6 0 2Z';
      p(x?'#ed973f':'#ce162b',bud);
      p(x?'#ffe383':'#ff6140','M-34 -51Q-19 -43 -5 -15L0 -1C-20 -8 -22 -29 -34 -51Z M7 -41L0 -53 -5 -31Z');
      p(x?'#e16536':'#720b33','M-14 -42L-5 -39L0 -60 14 -41Q0 -24 0 -6Q-3 -29 -14 -42Z M6 -1L18 -19 20 -40 35 -51Q22 -6 6 -1Z');
      l('#100d21',5,bud);l('#ffcf74',2,bud);
      l('#461432',4,'M-17 -43Q-3 -31 0 2Q0 -22 16 -45');
      l('#ffe5a0',1.82,'M-15 -39L-3 -19 0 -1 7 -28 15 -42 M-29 -42L-19 -24 M22 -28L28 -45');
      l('#702235',1.1,'M-26 -45L-18 -37L-15 -22L-5 -8 M12 -12L15 -28L28 -47M-6 -40L0 -54L6 -44');
      l('#ffefd8',1.12,'M-11 -35L-6 -26M-21 -23L-14 -12M18 -23L14 -16M-30 -49L-25 -44M16 -40L29 -47');
      p('#fff7cd','M1 -48L6 -36 0 -28 -5 -36Z');c.restore();
    }
  }
  function litTulip(w,h,t,near){
    bg.save();bg.scale(w/420,h/230);
    for(let i=0;i<3;i++){
      const x=210+(i-1)*77,y=i===1?84:92;
      const strength=.21+.79*ease((near-i*.11)/.73);
      const light=strength*(.83+.14*Math.cos(t*1.78-i));
      glow(bg,x,y,i===1?60:34,i===1?'#ff281e':'#ff9638',light*.68);
      glint(x,y,i===1?25:12,'gold',light);
      if(near>.48)glint(x+Math.sin(2*t+i)*12,y-6-Math.cos(2*t+i)*11,8,'gold',light*ease((near-.48)/.46));
    }
    bg.restore();
  }
  function arboretumTile(pine){
    return cutout('tree-'+pine,420,230,(c,paint,edge)=>{
      c.fillStyle='#07162a';c.fillRect(0,0,420,230);
      const room=c.createLinearGradient(0,0,0,208);
      room.addColorStop(0,'#142438');room.addColorStop(.27,pine?'#bc6041':'#249aac');
      room.addColorStop(.57,pine?'#f4b964':'#99e1c5');room.addColorStop(1,'#1a3045');
      c.fillStyle=room;c.fillRect(5,9,410,190);
      c.save();c.globalAlpha=.38;
      const panel=images.glass;
      c.drawImage(panel,panel.width*.31,panel.height*.203,panel.width*.531,panel.height*.558,6,11,408,190);
      c.restore();
      for(let y=36;y<200;y+=31){
        c.fillStyle='#091e333d';c.fillRect(6,y,408,1.2);
      }
      for(let x=34;x<417;x+=32){
        c.fillStyle='#07142b91';c.fillRect(x,10,3,197);
        c.fillStyle='#fef9de4c';c.fillRect(x+3,10,1,197);
      }
      for(let i=0;i<26;i++){
        const u=random(i+80)*493;
        paint('#fffbe912','M'+u+' 17l-68 136l9 -5l78 -131Z');
      }
      // Crown of bent iron and scalloped muntins cut into the overhead light.
      paint('#0b1828','M0 10H420V99Q408 57 373 60Q363 36 340 44Q219 8 80 44Q56 37 47 60Q12 57 0 99Z');
      edge('#b68753',1.5,'M5 94Q14 61 49 64Q57 42 81 48Q219 13 338 48Q364 42 371 64Q406 61 415 94M0 10H420');
      for(let sign of [-1,1]){
        c.save();c.translate(210,0);c.scale(sign,1);
        edge('#76503a',2.4,'M0 24Q101 -1 181 46M1 11L119 31M217 42L151 19Q149 39 162 36Q168 26 160 27');
        for(let i=0;i<11;i++){
          const u=i*12;
          edge('#b58b5a',.72,'M'+u+' '+(18+u*u*.00065)+'l-9 6l9 5l9 -5Z');
        }
        c.restore();
      }
      const post=c.createLinearGradient(-12,0,12,0);
      ['#060f21','#241d24','#9b714f','#45353a','#101829','#705642','#08172a'].forEach((v,i)=>post.addColorStop(i/6,v));
      for(let x of [13,407]){
        c.save();c.translate(x,0);c.fillStyle=post;c.fillRect(-11,8,22,201);c.fillRect(-19,36,38,25);c.fillRect(-18,164,36,35);
        c.fillStyle='#bb7848';c.fillRect(-18,48,36,3);c.fillRect(-17,165,34,1.7);
        for(let j=64;j<165;j+=12)edge('#bd714580',1.35,'M-10 '+j+'l10 6l10 -6l-10 -6Z');
        c.restore();
      }
      c.fillStyle='#091623';c.fillRect(0,193,420,37);
      c.fillStyle='#6f5240';c.fillRect(0,194,420,3);c.fillRect(0,219,420,1.7);
      for(let i=-1;i<16;i++){
        const x=i*29;
        edge('#233040',3,'M'+x+' 199l14 18l14 -18ZM'+x+' 217l14 -18l14 18Z');
        c.fillStyle='#916444';c.fillRect(x-2,204,4,6);
      }
      const lit=pine?'#ff954c':'#ffca79';
      // Oiled timber legs and a low stone tray perched on two feet.
      c.translate(210,174);
      for(const x of [-62,62]){
        c.fillStyle='#0a1421';c.fillRect(x-8,1,16,19);c.fillRect(x-14,15,28,4);
        c.fillStyle='#c79962';c.fillRect(x-7,5,12,2);
      }
      paint('#162035','M-97 -9H97L86 7H-86Z');
      edge('#99684e',3,'M-96 -3H96M-87 6H87');
      paint('#192537','M-76 -19Q-39 -33 -22 -31Q7 -40 35 -24L66 -19L79 -16H-84Z');
      paint('#275958','M-66 -20L-53 -25L-32 -26L-24 -34L15 -31L34 -22L44 -22L49 -16L-78 -16Z');
      const pot=c.createLinearGradient(-71,-14,77,-8);
      ['#0a1b29','#214656','#387b7c','#163848','#0b162e'].forEach((v,i)=>pot.addColorStop(i/4,v));
      paint(pot,'M-90 -21H90L74 -8H-77Z');
      edge('#c79559',1.4,'M-91 -19H91M-75 -8H75');
      edge('#141425',1.35,'M-88 -17H88M-74 -6H74M-84 4H84');
      edge('#d4be83',.74,'M-67 -18H-43M-36 -18H-31M9 -18H35M43 -18H78');
      for(let i=0;i<11;i++){
        const x=i*14-70;
        edge('#7fc9c28a',.9,'M'+x+' -14l6 -2l6 2l-6 3Z');
      }
      c.save();
      if(pine==='letter'){
        tulipPanel(c,paint,edge);c.restore();return;
      }
      if(pine)c.scale(-1,1);
      paint('#241c25','M-43 -25Q-32 -37 -7 -45C19 -54 -48 -60 -11 -83Q3 -90 37 -89Q51 -99 18 -114L33 -114C86 -77 -22 -89 -7 -69C-2 -59 43 -57 17 -38L50 -23Q7 -31 2 -26Q-28 -32 -29 -28Z');
      edge('#845141',2,'M-27 -34Q26 -50 -10 -60Q-32 -77 1 -82L36 -88M-12 -35Q42 -50 -2 -57');
      edge('#251d24',6,'M3 -45C14 -48 39 -45 68 -73L97 -79M-14 -71Q-38 -86 -80 -82Q-101 -87 -107 -92M30 -88Q-1 -97 -5 -112');
      edge('#201822',2,'M39 -58L42 -76L47 -84M53 -62L97 -58L125 -69M-48 -82L-70 -99M-36 -79L-58 -65L-103 -62M17 -96L-11 -93L-24 -104M36 -99L77 -97L93 -107');
      // Gnarled sapwood follows the branch turns; thin dry highlights
      // catch the garden lights at both ends of the trunk.
      paint('#724135','M-37 -26L-22 -35L-6 -42L-10 -36L9 -36L-7 -31L-10 -27L-21 -29Z M6 -44L9 -53L-5 -60L13 -56L15 -51Z');
      paint('#552830','M17 -38L34 -29L12 -33L5 -36L24 -53L40 -54L22 -45Z M-14 -64L-9 -75L-4 -78L-12 -68L-8 -61Z');
      edge('#e19a63',1.04,'M-35 -29L-24 -35L-19 -36M-16 -37L-6 -40M2 -54L-7 -58M17 -40L29 -33M34 -48L52 -58');
      edge('#daa261',.89,'M-20 -79L-36 -81M-44 -80L-53 -81M13 -81L19 -82M-17 -75L-9 -81M-15 -66L-4 -58');
      edge('#0d1524',1.8,'M-41 -25L-19 -28L-10 -26L-3 -31L11 -29L18 -26L37 -26M-10 -46L-3 -49M-6 -71L-2 -65');
      for(let k=0;k<44;k++){
        const x=random(k+359)*104-52,y=-22-random(k+317)*(10-Math.abs(x)*.12);
        edge(k%3?'#607a53':'#bbbe73',1.41,'M'+x+' '+y+'l-2 -1l4 -1');
      }
      const colors=pine?['#203833','#286259','#44704d','#86a052','#15383b']:['#602230','#9c2632','#c53529','#ff723d','#671a2d'];
      const clumps=pine?[[92,-74,45,17],[-92,-77,43,23],[-113,-55,25,11],[-48,-93,35,15],[58,-96,49,13],[16,-113,50,21]]:[[98,-81,52,27],[116,-62,23,19],[-107,-72,50,26],[-70,-93,37,19],[70,-94,29,14],[8,-106,60,29]];
      // Separate the two cultivars at silhouette scale. Dagger-like
      // acer leaves sit against little sprays of paired needles.
      const leaf=new Path2D(pine?'M-6 2L-8 -2L-4 0L-5 -4L-.5 -1L2 -4L2 -1L8 -3L4 0L9 .5L2 2L0 4Z':
        'M-5 3L-8 -2L-4 -1L-4 -5L-.5 -2L2 -7L3 -2L6 -4L5 0L9 1L4 3L3 6L.4 3Z');
      for(const [x,y,w,h] of clumps){
        c.beginPath();c.ellipse(x,y,w*.74,h*.72,-.1,0,Math.PI*2);c.fillStyle=colors[0];c.fill();
        for(let j=0;j<88;j++){
          const v=random(j*2+x)*6.28,u=Math.sqrt(random(j*14+y));
          const px=x+w*u*Math.cos(v),py=y+h*u*Math.sin(v);
          const top=py<y-2;
          const tone=top?[1,2,2,3,2][j%5]:[0,1,4,1,2][j%5];
          c.save();c.translate(px,py);c.rotate((pine?.61:1.6)*(random(j+y)-.5));
          c.scale(.52+random(j+x)*.76,.49+random(j+105)*.6);
          c.strokeStyle='#081226b0';c.lineWidth=1.35;c.stroke(leaf);
          c.fillStyle=colors[tone];c.fill(leaf);
          if(top&&j%3===1)edge(pine?'#cfdd8e9c':'#ffac77b3',.95,pine?'M-3 0L2 -2M1 1L6 0':'M0 2L2 -5M0 2L-3 -1');
          c.restore();
        }
        for(let i=0;i<13;i++){
          const px=x+(random(i+x+280)-.5)*w*1.5,py=y-(random(i+18))*.92*h;
          c.fillStyle=pine?'#ede9a55a':'#ffd16a98';c.fillRect(px,py,1+random(i+763)*3,1.9);
        }
      }
      c.restore();
      for(const x of [-154,154]){
        c.save();c.translate(x,17);
        paint('#1a1a25','M-23 1H23L20 -6H13V-19H19V-41H29L14 -53L3 -56L0 -66L-3 -56L-13 -53L-29 -41H-19V-19H-12V-6H-20Z');
        paint('#4e3838','M-23 -44L-11 -51L0 -54L-4 -46ZM4 -53L12 -50L19 -44L4 -45ZM-9 -9L-10 -17L8 -17L-3 -13L-2 -8Z');
        edge('#c28b5e',1.13,'M-25 -43L-12 -52L-2 -55M0 -61V-55M3 -51L12 -44M-15 -17L-12 -13V-8M10 -15V-8');
        edge('#e4ad68',.73,'M-14 -45L-4 -53M-6 -45L-1 -53M15 -47L11 -49');
        c.fillStyle='#ffaf58';c.fillRect(-14,-39,28,17);
        glow(c,0,-31,47,lit,.87);
        edge('#301925',2.35,'M-10 -40V-20M-1 -40V-20M8 -40V-20M-16 -28H19');
        edge('#d09459',1.35,'M-27 -42H27M-21 -18H21M-20 -6H20');
        edge('#ffeebe',.94,'M-13 -38H10M-12 -30V-35M-9 -29H5M8 -39L11 -36');
        edge('#5cb1be',.92,'M17 -36V-26M-21 -4H-11M-8 -4H3M17 -47L27 -42');
        c.restore();
      }
    },1.5);
  }
  function conservatory(p,power,t,cam){
    const n=Math.max(1,Math.round(p.w/427));
    const pw=p.w/n,y=p.y+28,h=Math.min(145+pw*.258,Math.max(210,730-y));
    if(y+h<720){
      bg.drawImage(images.facades,836,0,836,160,p.x,y+h,p.w,117);
      bg.fillStyle='#0a14277d';bg.fillRect(p.x,y+h,p.w,720-y-h);
    }
    for(let j=0;j<n;j++){
      const x=p.x+j*pw;if(x+pw<view.left-5||x>view.right+5)continue;
      const pine=(j+Number(p.kind==='glass'))%2===1;
      bg.drawImage(arboretumTile(pine),x,y,pw+.5,h);
      for(const u of [.133,.866]){
        const warm=.37+.25*power+.071*Math.sin(t*7+x+31*u);
        glow(bg,x+pw*u,y+h*.695,48,'#ffae4a',warm);
      }
    }
    bg.globalAlpha=.43-.17*power;
    bg.fillStyle='#0a1833';bg.fillRect(p.x,y,p.w,h);bg.globalAlpha=1;
  }
  // The walkable glass overhangs a long aquarium. All motion is under the lip
  // of the walkway, including the pale reflection of each fish on the glass.
  function koiBody(kind){
    return cutout('koi'+kind,146,78,(c,paint,edge)=>{
      c.translate(82,37);
      const skin=c.createLinearGradient(0,-24,0,26);
      const blue=kind===1;
      const shades=blue?['#ffdfae','#7499aa','#356480','#172f4b']:['#ffe4a1','#fff6db','#c1b3a2','#5a7277'];
      shades.forEach((v,i)=>skin.addColorStop(i/3,v));
      const fin=blue?'#9be2ff8c':'#ffcc9977';
      paint(fin,'M31 3Q-14 58 17 5M-49 -5Q-82 -28 -36 -12M-31 9Q-61 38 -19 17Z');
      edge('#ffdba97f',1.3,'M-33 12L-44 23M-21 12L-37 22M-24 -14Q4 -39 18 -15');
      paint(skin,'M-65 -4C-29 -6 -12 -32 25 -20C43 -14 51 -9 52 -3Q57 1 51 4Q24 29 -14 18Q-47 3 -65 4Z');
      const patch=blue?'#ffb839':'#f34b27';
      if(kind!==2){
        paint(patch,'M35 -15Q23 -12 18 -19C8 -13 10 -4 21 -2Q24 7 30 -2L37 -3L43 -10ZM-45 -7Q-37 -4 -34 2L-24 4C-23 -3 -18 5 -15 -10L-22 -15Z');
        paint('#2a202d','M-6 -19Q-19 -8 -12 -2L-8 -1L-3 6Q7 2 4 -4L11 -10L6 -21Z');
      }else{
        paint('#ff8031','M43 -11Q23 -1 18 -13Q10 -13 4 -18Q21 -24 43 -11ZM-29 -12Q-38 -3 -21 -6L-15 8Q-3 12 -1 -2L6 -14L-3 -20Z');
      }
      edge('#fff0bb',1.5,'M-41 -10Q-6 -25 13 -22M25 -19Q38 -13 44 -8M48 4Q55 9 59 15');
      for(let i=0;i<103;i++){
        const x=random(i+16)*69-39,y=(random(i+19)*2-1)*Math.min(17,(x+68)*.27);
        edge(i%3?'#ffebcc45':'#3616264d',1.2,'M'+x+' '+y+'q-4 0 -1 3');
      }
      paint(fin,'M25 5Q-8 12 -4 31Q13 40 29 14Z');
      edge('#ffecbdab',1.4,'M25 5Q1 10 -4 27M27 7L1 29M28 9L9 28M30 -15Q22 -9 29 7');
      paint('#1d1424','M37 -5A4 4 0 1 0 45 -5A4 4 0 1 0 37 -5');
      c.fillStyle='#fffbd4';c.fillRect(42,-7,1.7,1.9);
    });
  }
  function poolPane(){
    return cutout('pool',468,234,(c,paint,edge)=>{
      const sea=c.createLinearGradient(0,0,0,234);
      ['#10243b','#09637c','#139ba0','#0a5264','#092638','#09172e'].forEach((v,i)=>sea.addColorStop(i/5,v));
      c.fillStyle=sea;c.fillRect(0,0,468,234);
      for(let i=0;i<30;i++){
        const p=random(i+157)*720-90;
        paint('#99ffff0d','M'+p+' 0l-120 190l49 35l110 -225Z');
      }
      for(let i=0;i<101;i++){
        c.save();c.translate(random(i+277)*500-17,245);c.rotate((random(i+8)-.5)*.93);c.scale(.37+random(i)*.78,random(i+13)*.94+.24);
        paint(i%3?'#083a41':'#0b4946','M0 0Q2 -58 35 -142C9 -67 -22 -64 0 0Z');c.restore();
      }
      for(let i=0;i<60;i++){
        const X=random(i+104)*471,Y=random(i+191)*172+36;
        c.fillStyle=i%3?'#02213554':'#7ee0d666';
        c.save();c.translate(X,Y);c.scale(.45+random(i),.5);
        paint(c.fillStyle,'M10 0Q1 -7 -5 -2L-14 -6L-12 5L-5 2Q1 8 10 0Z');c.restore();
      }
      for(let j=0;j<681;j++){
        const u=464*random(j+482),v=36+174*random(j+243);
        c.fillStyle=j%4?'#93cfcc59':'#1b293c64';c.fillRect(u,v,1,.8+random(j)*2.7);
      }
      for(let j=0;j<82;j++){
        const u=468*random(j+915),v=198+random(j)*28;
        c.fillStyle=['#04182b','#0d3f4c','#162a3e','#40625b'][j%4];
        c.beginPath();c.ellipse(u,v,4+random(j+77)*11,4+random(j+733)*7,.28,0,Math.PI*2);c.fill();
        edge('#62bab95c',.9,'M'+(u-6)+' '+(v-5)+'q4 -7 11 0');
      }
      glow(c,189,82,121,'#90fff524');glow(c,320,70,90,'#90fff526');
      for(let j=0;j<145;j++){
        const u=random(j)*492;
        edge('#adfff878',.48+random(j+10),'M'+u+' '+(21+random(j+18)*33)+'q7 2 15 0');
      }
    });
  }
  function poolArch(){
    return cutout('aquariumArch',468,234,(c,paint,edge)=>{
      const ink='#0b1425',rim='#bd8d52';
      c.fillStyle=ink;c.fillRect(0,0,468,15);c.fillRect(0,219,468,15);
      for(let j=0;j<2;j++){
        c.save();c.translate(j*234,0);
        c.fillStyle=ink;c.fillRect(0,11,12,213);c.fillRect(222,11,12,213);
        paint('#142337','M0 75V12H234V75C207 9 27 9 0 75Z');
        edge(rim,1.6,'M10 220V73C32 18 202 18 224 73V220M7 36L117 12L227 36M0 12H234M0 221H234');
        edge('#5db2a890',3,'M13 212V74C37 21 197 21 221 74V212');
        for(const i of [14,221]){
          c.fillStyle='#506168';c.fillRect(i-5,59,10,5);c.fillRect(i-5,201,10,6);
          c.fillStyle='#fbc778';c.fillRect(i-2,60,4,2);
          glow(c,i,61,15,'#ffb36675');
        }
        const trim=c.createLinearGradient(-13,0,13,0);
        ['#2e252e','#604235','#b5895b','#372b36','#987053','#281d26'].forEach((v,i)=>trim.addColorStop(i/5,v));
        for(const side of [0,234]){
          c.save();c.translate(side,0);c.fillStyle=trim;c.fillRect(-9,12,18,211);
          c.fillRect(-17,66,34,8);c.fillRect(-17,195,34,8);
          for(let u=77;u<195;u+=11)edge('#966449',1.2,'M-8 '+u+'l16 9M-8 '+(u+9)+'l16 -9');
          c.fillStyle='#faaf53';c.fillRect(-16,68,32,1.7);
          glow(c,0,68,26,'#ff892777');c.restore();
        }
        edge('#382d2c',2.3,'M12 71C32 12 201 12 223 71');
        edge('#d7ae6f',.65,'M14 65C42 10 198 10 222 65');
        for(let i=0;i<19;i++){
          c.save();c.translate(117,76);c.scale(1,.42);c.rotate(.145*i-1.31);
          c.fillStyle='#caa765';c.fillRect(-1,-121,2,23);c.restore();
        }
        c.save();c.translate(117,18);c.scale(.68,.68);
        paint('#756049','M-18 0L0 -20L18 0L0 20Z');
        edge('#f5b766',1.5,'M-18 0L0 -20L18 0L0 20ZM-12 0H12M0 13V-14');
        paint('#61adae','M-7 0L0 -8L7 0L0 8Z');c.restore();
        glow(c,119,26,49,'#9ff9fe45');
        c.restore();
      }
    });
  }
  function poolTail(){
    return cutout('koiTail',61,60,(c,paint,edge)=>{
      paint('#ffac45c2','M56 26Q22 18 2 2Q2 21 21 30Q1 35 7 56Q33 47 56 33Z');
      edge('#ffebb8b5',1.5,'M55 27Q24 21 5 5M54 29L21 30M53 31L9 53M32 25L10 16M41 34L18 45');
    });
  }
  // Past the halfway lamp the tank is fed by the deeper channel.
  // A transparent bell beats out of phase with the trailing oral arms.
  function medusaBell(warm){
    return cutout('bell-'+warm,176,149,(c,paint,edge)=>{
      const rim=warm?'#ffd3f0':'#adffff',ink=warm?'#ed63ba':'#3bc7ee';
      c.translate(88,99);glow(c,0,-18,77,ink+'70');
      const g=c.createRadialGradient(-14,-39,1,0,-23,59);
      g.addColorStop(0,'#eeeffacc');g.addColorStop(.52,ink+'73');g.addColorStop(.79,ink+'bd');g.addColorStop(1,rim);
      paint(g,'M-59 -2C-53 -92 53 -92 59 -2Q55 7 49 1Q41 12 36 1Q20 15 12 5Q1 18 -9 6Q-23 15 -33 5Q-42 10 -48 1Q-57 9 -59 -2Z');
      edge(rim,1.75,'M-59 -2C-53 -92 53 -92 59 -2M-52 -6Q-6 -23 51 -5');
      for(let j=-3;j<=3;j++){
        edge(rim+'b4',.95,'M0 -67Q'+j*21+' -54 '+j*17+' -6');
      }
      for(let j=0;j<54;j++){
        const u=random(j+155)*93-48,v=-5-random(j+37)*Math.sqrt(1-(u/50)**2)*44;
        c.fillStyle=j%2?rim+'7c':'#f5fcff7e';c.fillRect(u,v,1.4,2.1);
      }
      paint(ink+'91','M-56 0Q0 -17 56 0Q0 18 -56 0Z');
      edge(rim,2,'M-56 0Q0 -17 56 0Q0 18 -56 0Z');
      for(let j=0;j<5;j++){
        c.save();c.translate(j*17-34,0);c.rotate(j*.3-.6);
        paint(rim+'9e','M0 -8Q-13 -25 -4 -9Q-5 -22 3 -16L5 -7L5 15Q-10 27 -5 8Z');
        glow(c,0,-3,16,rim+'85');c.restore();
      }
    },1.5);
  }
  function medusaVeil(warm){
    return cutout('veil-'+warm,96,121,(c,paint,edge)=>{
      c.translate(48,0);
      for(let i=0;i<9;i++){
        const a=(i-4)*8,len=77+random(i)*41;
        c.save();c.translate(a,0);c.scale(.63+random(i+8),len/119);
        if(i%2)paint(warm?'#f397e875':'#75daff79','M0 0C-22 33 17 27 -3 58Q17 78 -10 112Q21 94 4 62C23 51 -8 29 7 0Z');
        edge(warm?'#ffbee191':'#b2fafa9f',i%3?.98:1.86,'M0 0C-18 26 16 39 0 58Q13 80 -11 117');
        c.restore();
      }
    });
  }
  function jellyfish(x,y,size,t,warm){
    const trail=Math.sin(t-.73),beat=Math.sin(t)*.5+.5;
    bg.save();bg.translate(x+8*trail,y+6*Math.cos(t));bg.rotate(.19*trail);
    bg.scale(size,size);
    const veil=medusaVeil(warm);
    bg.save();bg.rotate(-.13*trail);bg.scale(.89,.9+.18*beat);
    bg.drawImage(veil,-48,-6,96,121);bg.restore();
    bg.save();bg.rotate(.21*Math.sin(t-.43));bg.scale(-.74,.57+.12*beat);
    bg.drawImage(veil,-48,-6,96,121);bg.restore();
    bg.scale(1-.22*beat,.87+.18*beat);bg.drawImage(medusaBell(warm),-88,-99,176,149);
    bg.restore();
  }
  // Broken sunbeams from rippling water cast three braided sheets of
  // highlights onto a tank. All intersections are drawn once in the atlas.
  function poolLight(){
    return cutout('pool-rays',540,235,(c,paint)=>{
      const g=c.createLinearGradient(0,0,0,230);
      g.addColorStop(0,'#adffebcd');g.addColorStop(.52,'#6cebd841');g.addColorStop(1,'#6cebd800');
      for(let i=0;i<38;i++){
        const x=random(i+317)*555+13;
        const w=4+random(i+747)*38;
        c.globalAlpha=.1+.28*random(i+238);
        paint(g,'M'+x+' 10l-128 220h'+w+'L'+(x+w*.42)+' 10Z');
      }
      const ray=c.createLinearGradient(0,0,0,65);
      ray.addColorStop(0,'#61e7f15c');ray.addColorStop(.57,'#b7feedbb');ray.addColorStop(1,'#6cebd800');
      c.strokeStyle=ray;
      for(let j=0;j<7;j++){
        const y=11+7*j;
        for(let i=-1;i<13;i++){
          const x=49*i-17*j%49;
          const amp=3+8*random(817+i*41+j);
          c.beginPath();c.moveTo(x,y);
          c.bezierCurveTo(x+14,y+amp,x+32,y-amp,x+49,y);
          c.globalAlpha=.4+random(406+j*3+i)*.43;c.lineWidth=1.1+random(i*8+j)*1.5;c.stroke();
        }
      }
    },1.25);
  }
  function aquarium(x,y,w,h,t,deep){
    bg.save();bg.translate(x,y);
    const pane=poolPane();
    const arch=poolArch();
    const count=Math.max(1,Math.round(w/460)),pw=w/count;
    const ph=Math.min(720-y+22,Math.max(h,256));
    if(y+ph<720){
      bg.drawImage(images.facades,836,470,836,172,0,ph,w,140);
      bg.fillStyle='#05132996';bg.fillRect(0,ph,w,140);
    }
    for(let j=0;j<count;j++)bg.drawImage(pane,j*pw,0,pw+1,ph);
    const tail=poolTail();
    bg.beginPath();bg.rect(1,0,w-2,ph);bg.clip();
    if(deep){
      bg.fillStyle='#2205477a';bg.fillRect(0,0,w,ph);
      for(let j=0;j<count*4;j++){
        const shift=random(j+452);
        const f=(1.95+.71*shift)*t+j*1.7;
        const u=pw*(.144+.5*Math.floor(j/2)+.194*(j%2))+Math.sin(t*.39+j*31)*pw*.054;
        const v=ph*(j%2===1?.62:.43)+Math.sin(t*.83+j*2.5)*18;
        const r=Math.min(1.02,pw/431,ph/223)*(j%2===1?.45+.18*shift:.77+.1*shift);
        jellyfish(u,v,r,f,(j%3)!==0);
      }
    }else for(let j=0;j<count*3+1;j++){
      const kind=j%3,dir=kind===1?-1:1;
      const size=(kind===0?.75:kind===1?.55:.4)*Math.min(1.27,pw/380);
      const f=t*(2.71+random(j+5))+.6*j;
      const spacing=(w+236)/(count+Number(kind===0));
      const u=wrap(dir*t*(29+kind*14)+Math.floor(j/3)*spacing+196*kind+x*.18,w+236)-118;
      const v=ph*(.397+.188*kind)+9*Math.cos(f*.41);
      bg.save();bg.translate(u,v);bg.scale(size*dir,size);
      bg.rotate(.052*Math.sin(f));
      bg.drawImage(koiBody(kind),-82,-37,146,78);
      bg.translate(-62,0);bg.rotate(Math.sin(f)*.38);bg.drawImage(tail,-56,-30,61,60);
      bg.restore();
    }
    bg.strokeStyle='#b8fcf7af';bg.lineWidth=1;bg.beginPath();
    for(let j=0;j<count*24;j++){
      const u=(j*.52+t*(.17+random(j)*.25))%1;
      const bx=random(j+510)*w+Math.sin(8*u+j)*7,by=ph*(1-u),r=1+2.2*random(j+634);
      bg.moveTo(bx+r,by);bg.arc(bx,by,r,0,Math.PI*2);
    }
    bg.stroke();
    if(wetLight){
      const field=poolLight();
      bg.save();bg.globalCompositeOperation='lighter';
      for(let j=0;j<count;j++){
        const phase=t+j*7+x*.16;
        const start=j*pw;
        const lens=18*Math.sin(phase*.87);
        bg.globalAlpha=.51+.12*Math.sin(phase*1.42);
        bg.drawImage(field,start-.06*pw+lens,-5+Math.sin(phase*1.74)*4,1.14*pw,ph);
        bg.globalAlpha=.38;
        bg.drawImage(field,start-.06*pw-lens,3+Math.sin(phase*2.05)*3,1.14*pw,ph*.73);
      }
      bg.restore();
    }
    for(let j=0;j<count;j++)bg.drawImage(arch,j*pw,0,pw+.6,ph);
    bg.restore();
  }
  // The jetty is left open so the passenger ferries can be seen through the
  // piles. The staff ladder and the old cork rings hang below the combat line.
  function mooringStyle(style){
    return cutout('mooring-'+style,236,232,(c,paint,edge)=>{
      const ink='#091120',rust='#99634b',ochre='#efc171';
      paint(ink,'M0 0H236V18H196L157 48H80L27 21H0Z');
      edge('#3f4f60',2,'M0 16H234M38 20L81 44H155L186 20');
      for(let j=1;j<8;j++){
        const u=j*29;
        c.fillStyle='#1e2533';c.fillRect(u-9,4,26,10);
        c.fillStyle='#957556';c.fillRect(u+5,5,2,2);
      }
      // Bundled cables cross behind the mooring ropes.
      for(let j=0;j<3;j++){
        const path='M6 '+(14+6*j)+'q136 '+(110+14*j)+' 223 '+(j?17:-4);
        edge(ink,j?5:9,path);edge('#40566a',.95,path);
      }
      if(style===0){
        c.translate(59,-1);
        for(let j=0;j<11;j++){
          const y=j*20;
          c.fillStyle=ink;c.fillRect(21,y,51,9);
          c.fillStyle='#35465a';c.fillRect(21,y+2,51,3);
          c.fillStyle=rust;c.fillRect(25,y+3,19,3);
        }
        for(const x of [21,65]){
          c.fillStyle=ink;c.fillRect(x,0,11,213);
          c.fillStyle='#3a4855';c.fillRect(x+2,0,5,211);
          c.fillStyle=rust;c.fillRect(x+2,2,2,48);
          c.fillStyle=ochre;c.fillRect(x+2,2,1.25,27);
          for(let j=0;j<3;j++){
            c.fillStyle='#0d1825';c.fillRect(x-3,44+j*64,17,9);
            c.fillStyle='#774636';c.fillRect(x-2,45+j*64,16,2);
          }
        }
      }else{
        const path=style===1?'M5 18Q84 195 231 42':'M5 20Q131 54 231 17';
        edge(ink,9,path);edge('#5c433a',5,path);edge('#af8257',1.25,path);
        c.setLineDash([2,5]);edge('#27202a',3,path);c.setLineDash([]);
        if(style===1){
          // Hand-braided landing net sagging from two timber cleats.
          const net='M33 35Q100 167 219 35C165 101 130 236 91 157Q82 132 33 35Z';
          c.save();c.clip(new Path2D(net));
          paint('#09192383',net);
          for(let j=-5;j<29;j++){
            edge('#9b6d5289',1.6,'M'+(j*9)+' 0q96 128 82 226M'+(j*9)+' 0q-56 132 -49 226');
          }
          c.restore();edge('#31242a',3,net);
          for(let i=0;i<8;i++){
            const u=i/8;
            const x=33+134*u+52*u*u,y=35+264*u*(1-u);
            c.save();c.translate(x,y);c.rotate(.5-u);
            c.fillStyle='#833e2e';c.fillRect(-6,-4,13,9);
            c.fillStyle=i%2?'#deb679':'#e07e41';c.fillRect(-5,-4,11,4);
            c.restore();
          }
        }
      }
      glow(c,121,43,48,'#ff99404d');
    },1.5);
  }
  function lifeRing(){
    return cutout('lifering',128,164,(c,paint,edge)=>{
      c.translate(64,102);
      edge('#0c1723',6,'M-30 -31L-1 -100L31 -31');
      edge('#93614c',1.7,'M-31 -31L-1 -100L29 -31');
      const stroke=(r,w,col,a=0,b=6.284)=>{
        c.beginPath();c.arc(0,0,r,a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke();
      };
      stroke(39,28,'#0b1422');
      stroke(39,21,'#832b26');
      stroke(40,18,'#c4442e');
      stroke(40,14,'#e2532e',-2.84,-.16);
      stroke(51,2,'#571e26');
      for(let i=0;i<4;i++){
        c.save();c.rotate(i*Math.PI/2+.57);
        stroke(39,21,'#ead09c',-.24,.24);
        stroke(40,18,'#c2b8a2',-.21,.21);
        stroke(33,6,'#7f6962',-.21,.21);
        edge('#594432',4.1,'M42 -9L53 -13Q65 -1 55 11L43 8');
        edge('#c89c6d',1,'M42 -11L53 -14Q65 -2 55 10L43 8');
        c.restore();
      }
      stroke(48,2,'#ffdfa7',-2.92,-.24);
      stroke(30,1,'#fe8651',.49,2.71);
      for(let i=0;i<106;i++){
        const a=random(i+22)*6.28,y=32+random(i+43)*13;
        c.fillStyle=i%3?'#3d1a275f':'#fffec14e';
        c.fillRect(Math.cos(a)*y,Math.sin(a)*y,1.4,1.5+random(i)*2);
      }
    });
  }
  function berth(p,cam,t,slot){
    const seed=slot<0?Math.floor(p.x/225):slot*3;
    let j=0;
    for(let u=p.x+50;u+235<p.x+p.w-12;u+=235,j++){
      if(u+244<view.left||u>view.right)continue;
      const type=(seed+j)%5;
      bg.drawImage(mooringStyle(Math.min(type,2)),u,p.y+50,236,232);
      if(type===2){
        bg.save();bg.translate(u+112,p.y+57);
        bg.rotate(-.024+.057*Math.cos(t*1.42+seed+j));
        bg.drawImage(lifeRing(),-50,0,100,129);bg.restore();
      }
    }
  }
  // The boom, ropes and load share the same sheave position.
  function gantry(){
    return cutout('gantry',558,555,(c,paint,edge)=>{
      const steel='#0c192d',rust='#915146',brass='#f4ba72',night='#23324a';
      function lattice(x,y,x2,y2,w){
        const ln=Math.hypot(x2-x,y2-y),n=Math.max(1,Math.round(ln/33));
        c.save();c.translate(x,y);c.rotate(Math.atan2(y2-y,x2-x));
        const flange=c.createLinearGradient(0,-w/2,0,w/2);
        flange.addColorStop(0,'#0b1224');flange.addColorStop(.34,'#1d3247');flange.addColorStop(1,'#0c1529');
        c.fillStyle=flange;c.fillRect(0,-w/2,ln,w);
        const side=c.createLinearGradient(0,0,ln,0);
        ['#291d31','#7e4642','#af6953','#324454','#945343','#472537'].forEach((q,i)=>side.addColorStop(i/5,q));
        for(let i=0;i<n;i++){
          const u=i*ln/n;
          const diagonal='M'+u+' '+(-w/2)+'l'+(ln/n)+' '+w+'M'+u+' '+(w/2)+'l'+(ln/n)+' '+(-w);
          edge('#100f23',5,diagonal);edge(side,2.6,diagonal);
          c.fillStyle=i%3?'#241826':'#412737';c.fillRect(u+ln/n*.5-2,-2,4,4);
          c.fillStyle='#c09264';c.fillRect(u+1,-w/2+1,2.3,2.3);
          c.fillStyle='#9fb2be';c.fillRect(u+ln/n*.5-1,-1.4,1.5,1.3);
        }
        c.fillStyle=steel;c.fillRect(0,-w/2-3,ln,5);c.fillRect(0,w/2-2,ln,5);
        c.fillStyle=side;c.fillRect(0,-w/2-2,ln,2.7);c.fillRect(0,w/2,ln,1.8);
        for(let i=0;i<n;i++){
          const at=i*ln/n;
          c.fillStyle=i%3?'#c89870':'#829caa';c.fillRect(at+2,-w/2-2,ln/n*(.39+random(i+43)*.52),1.05);
          c.fillStyle='#041124d4';c.fillRect(at+7,w/2-1,3+random(i+78)*10,1.5);
          c.fillStyle='#9e684cb5';c.fillRect(at+ln/n-4,w/2,2.7,2);
        }
        c.restore();
      }
      // Two truss legs rest on a low stone jetty.
      lattice(99,438,143,179,28);lattice(229,438,179,178,28);
      lattice(114,370,204,320,10);lattice(132,312,204,372,10);
      lattice(134,266,184,227,10);lattice(135,222,196,268,10);
      lattice(91,374,220,374,14);
      edge(night,6,'M80 437L128 155L155 33L181 154L252 444');
      for(const x of [81,212]){
        c.fillStyle=steel;c.fillRect(x,408,38,38);
        c.fillStyle=rust;c.fillRect(x,418,38,5);
      }
      paint(steel,'M20 435H284L301 453L264 468H46L17 454Z');
      edge('#b57649',2,'M22 438H285M24 444H288');
      for(let i=0;i<8;i++){
        c.fillStyle='#624338';c.fillRect(47+i*27,444,17,6);
        c.fillStyle='#ffc58a';c.fillRect(47+i*27,444,17,1.6);
        c.fillStyle=i%3?'#23304a':'#372438';c.fillRect(46+i*27,452,25,8);
        c.fillStyle='#906048';c.fillRect(47+i*27,453,8,1.4);
        c.fillStyle='#546475';c.fillRect(66+i*27,453,2,6);
      }
      edge('#536178',2,'M36 463H274M150 368H198M96 391L91 404M229 390L236 407');
      edge('#0a1427',3,'M45 438V414H79M257 439V416H282V438M64 415V438');
      edge('#ab6145',1.2,'M45 414H78M260 416H281M163 449H169');
      // The truss foundation reaches the water, with broken light below.
      for(const x of [46,113,182,241]){
        c.fillStyle='#071626';c.fillRect(x,465,24,50);
        c.fillStyle='#243245';c.fillRect(x,465,5,47);
        c.fillStyle='#563c35';c.fillRect(x,469,20,4);
        c.fillStyle='#b3633884';c.fillRect(x,474,14,1);
        c.fillStyle='#954431';c.fillRect(x,484,24,6);
        c.fillStyle='#d19469';c.fillRect(x+2,484,6,5);
        c.fillStyle='#070f22';c.fillRect(x-3,497,31,4);
        c.fillStyle='#304663';c.fillRect(x+3,497,15,1.3);
        for(let j=0;j<19;j++){
          const u=x-26+random(j+x)*57;
          c.fillStyle=j%4?'#141c2db3':'#dc8a4664';c.fillRect(u,509+random(j+421)*38,12+random(j+13)*31,.9+random(j)*2);
        }
      }
      edge('#101a2d',7,'M110 468L184 512M182 469L110 510M47 469L109 512M198 468L259 511');
      edge('#855246',1.7,'M110 464L184 508M182 466L110 507');
      // Tower-head, backstay, long high lattice jib and operator's house.
      edge(steel,3,'M34 185L155 33L428 104M89 179L155 36L310 125M173 180L155 33');
      edge('#b36a51',.8,'M34 183L155 31L428 103M155 35L310 124');
      lattice(130,175,152,33,13);lattice(184,168,158,33,13);
      lattice(28,183,494,92,23);
      // Inspection walkway and a chain of maintenance lamps along the boom.
      edge('#101829',2,'M264 121L490 76M265 132L491 87M421 90L423 103M487 78L490 94');
      edge('#935448',.85,'M264 120L489 75M267 131L478 89');
      for(let j=0;j<8;j++){
        const x=265+j*30,y=121-j*5.96;
        edge(steel,2,'M'+x+' '+y+'l3 15');
        if(j%2===0){
          glow(c,x+3,y+15,8,'#f9843674');
          c.fillStyle='#ffc783';c.fillRect(x+2,y+14,2.4,2);
        }
      }
      paint('#151929','M17 162L91 158L95 214H20Z');
      edge(rust,3,'M20 168L89 163L91 212H27');
      for(let x=26;x<80;x+=9)edge('#334259',3,'M'+x+' 170v41');
      paint(steel,'M82 182H265V217H76Z');
      edge(rust,2,'M80 185H263M76 214H263M82 200H195');
      for(let x=85;x<197;x+=17)edge('#ae684a',1.1,'M'+x+' 188v21');
      const cabin=c.createLinearGradient(184,135,234,212);
      ['#dc9256','#aa513c','#622437','#2d1e31'].forEach((v,i)=>cabin.addColorStop(i/3,v));
      paint(cabin,'M184 138H253L267 202H183Z');
      edge('#191b2d',6,'M175 136H263L258 143H179Z');
      edge('#e1a663',1.4,'M181 135H258');
      paint('#192538','M193 149H252L256 177H193Z');
      for(let i=0;i<3;i++){
        c.fillStyle=i===1?'#ffb95e':'#f08b4e';c.fillRect(197+i*19,151,15,22);
      }
      c.save();c.beginPath();c.rect(196,150,57,24);c.clip();
      c.globalAlpha=.86;c.drawImage(patron(1),201,149,41,52);
      paint('#e2eeff40','M198 168L209 150H213L200 174H195ZM234 169L245 150H250L237 174H233Z');
      c.restore();
      glow(c,222,158,32,'#ff812858');
      edge(steel,3,'M214 150V174M233 150V174');
      edge('#d98a52',.92,'M215 150V171M234 150V171M247 177L252 198');
      paint('#703337','M188 175H237L242 198H188Z');
      edge('#be7550',1.4,'M189 198V178H237M193 183L216 182M231 179L234 197');
      for(let x=193;x<211;x+=4)edge('#3c2533',1.6,'M'+x+' 186v10');
      paint(steel,'M243 181L252 184L254 196L245 193Z');
      edge('#733332',5,'M175 140H261M178 204H266');
      edge(brass,1.4,'M174 136H261M186 176H259M193 193H251');
      for(let i=0;i<7;i++)edge(steel,6,'M'+(187+10*i)+' 211l7 -7');
      c.strokeStyle='#221827';c.lineWidth=2.3;
      for(let i=0;i<16;i++)edge('#573239',.9,'M131 '+(223+i*9)+'h14');
      edge(steel,2,'M130 220V369M145 220V369');
      for(const [x,y] of [[155,24],[28,162],[490,79]]){
        glow(c,x,y,20,'#fd3033');c.fillStyle='#ffcf91';c.fillRect(x-2,y-1,5,3);
      }
      for(const x of [120,245]){
        glow(c,x,213,32,'#ffb258bf');c.fillStyle=brass;c.fillRect(x-6,212,13,3);
      }
      for(let j=0;j<179;j++){c.fillStyle=j%3?'#0610204d':'#d5875b32';c.fillRect(84+random(j)*168,188+random(j+366)*16,1+random(j+267)*6,1)}
    });
  }
  function sheave(){
    return cutout('gantry-wheel',35,39,(c,paint,edge)=>{
      paint('#0c1223','M2 6L31 1L34 12L27 16L24 36H11L8 19L3 18Z');
      paint('#753f38','M4 8L29 3L30 10L6 15Z');
      edge('#d48e58',1.4,'M4 7L28 3M10 20L12 32M23 19L21 30');
      for(const [x,y,r] of [[9,11,5],[25,8,5],[17.5,26,7]]){
        c.fillStyle='#a85b42';c.beginPath();c.arc(x,y,r,0,6.284);c.fill();
        c.fillStyle='#18182e';c.beginPath();c.arc(x,y,r-.96,0,6.284);c.fill();
        c.fillStyle='#d19b68';c.fillRect(x-1.2,y-1.4,2.5,2.5);
      }
      edge('#627184',1.4,'M4 14L13 13M17 11L23 11M12 35L22 35');
    });
  }
  function freight(){
    return cutout('crate',160,130,(c,paint,edge)=>{
      c.translate(80,0);
      edge('#171626',3,'M-54 49L-5 9L5 9L54 49M-49 49L5 9');
      paint('#3c2731','M-13 0H13L7 16H-7Z');
      edge('#b77b45',2,'M-8 4H8M-6 9H5');
      paint('#733336','M-64 45L52 40L68 47V110L-64 105Z');
      paint('#3e2636','M52 40L68 47V110L52 107Z');
      edge('#cc7853',2,'M-63 46L52 41L66 47M-63 103L52 105V42');
      for(let j=-57;j<51;j+=8)edge('#461c2c',3,'M'+j+' 50v49');
      edge('#172138',5,'M-52 43L-52 106M40 40V109');
      edge('#d69a64',1,'M-49 44V104M43 41V108');
      paint('#283843','M-47 48L36 46V99L-47 98Z');
      edge('#c09363',1.5,'M-47 48L36 46V99L-47 98ZM-43 51L-43 95H32');
      paint('#cb9e66','M-6 54L-3 59V82Q8 79 11 71L6 70L17 65L17 79L13 75Q7 87 -6 91Q-21 85 -25 74L-29 78V65L-19 70L-22 72Q-17 81 -8 82V59Z');
      edge('#d9aa75',3,'M-17 63H6');
      c.beginPath();c.arc(-5.5,57,4,0,7);c.strokeStyle='#d9aa75';c.stroke();
      paint('#172638','M-67 42L52 38L70 46L52 43L-66 48Z');
      glow(c,43,45,17,'#ff973b85');c.fillStyle='#ffd891';c.fillRect(40,45,8,2);
    });
  }
  function pier(cam,t,level){
    const n=(level.link?.start??level.width)-1280;
    for(let j=0;j<2;j++){
      const left=j!==1,offset=j===0?.117:.401;
      const size=j===1?.86:.69;
      const x=590+(offset*n-cam)*.43+(left?173:-164);
      if(x<(left?-2:-560)||x>(left?1842:1282))continue;
      bg.save();bg.translate(x,564-511*size);bg.scale(left?-size:size,size);
      bg.drawImage(gantry(),0,0,558,555);
      const phase=t*.37+j*2.3;
      const cx=435+34*Math.sin(phase),cy=92+(183-92)*(494-cx)/(494-28);
      const hook=148+54*(.5+.5*Math.sin(phase*1.62));
      bg.drawImage(sheave(),cx-17.5,cy-13,35,39);
      bg.save();bg.translate(cx,cy+17);
      bg.rotate(.024*Math.sin(phase*3));
      bg.fillStyle='#131829';bg.fillRect(-4,0,2,hook);bg.fillRect(5,0,2,hook);
      bg.fillStyle='#b4835a7f';bg.fillRect(-4,3,.68,hook-6);
      bg.drawImage(freight(),-80,hook-2,160,130);bg.restore();
      glow(bg,155,24,28,'#ff2a22',.07+.92*Math.max(0,Math.sin(t*2+j))**8);
      bg.restore();
    }
  }
  // Near and far birds share the same ink. The inner wing rises from
  // the socket while the flight feathers follow on a delayed beat.
  function ternPart(part){
    return cutout('tern-'+part,42,30,(c,p,l)=>{
      c.translate(24,16);
      if(part==='body'){
        p('#0f192b','M-19 -3L-14 -4L-9 -3Q-2 -6 2 -7Q4 -13 8 -10L10 -8L14 -7L9 -6Q8 0 2 1L-10 -1L-17 1L-14 -2Z');
        p('#9095a5','M-17 -3L-9 -2L-3 -5L4 -7L2 -2L-9 -1L-15 0L-12 -2Z');
        p('#ebdcc0','M-8 -2L0 -6L3 -7Q5 -12 8 -9L9 -7L7 -4L6 -2L1 0Z');
        p('#a6b9c4','M-4 -2L5 -8L3 -4L6 -4L1 0Z');
        l('#fff1cc',1.1,'M-10 -3L1 -6M3 -8L6 -10L8 -9');
        l('#613b33',1,'M6 -8L7 -8');p('#e6a052','M9 -8L14 -7L9 -6Z');
      }else if(part==='fold'){
        p('#142038','M2 -6L-3 -8L-15 -5L-19 -7L-17 -3L-12 -1L-1 -1L3 -4Z');
        p('#65778c','M1 -5L-4 -7L-14 -4L-9 -2L-2 -3Z');
        l('#c2d8db',1,'M-13 -5L-4 -7L0 -6M-8 -3L-10 -4M-5 -3L-7 -4');
      }else if(part==='arm'){
        p('#152137','M3 -1L1 -4L-7 -10L-10 -9L-12 -5L-7 -2L-8 0L-2 1Z');
        p('#bcc3c3','M2 -1L0 -4L-7 -9L-10 -6L-7 -6L-7 -4L-4 -4L-4 -2Z');
        l('#ffe6b2',1,'M-8 -9L-5 -8L1 -3');
      }else{
        p('#101b30','M2 1L-1 -1Q-7 -4 -16 -3L-12 -1L-14 0L-9 1L-11 2L-7 3L-8 4L-4 5L-6 6L0 6Z');
        p('#8397a6','M1 0Q-7 -3 -12 -2L-8 -1L-4 2L-6 2L-3 3L-5 4L-1 5Z');
        l('#e6e2c8',.8,'M-14 -2L-6 -2L0 0');
      }
    });
  }
  function tern(age,id,perched){
    const beat=age*15+id*.72;
    const soar=perched?0:ease((Math.cos(age*3.3+id*1.7)+.44)*.78)*ease((age-.45)/.35);
    const flap=Math.sin(beat)*(1-.87*soar);
    const fold=Math.sin(beat-.79)*(1-.87*soar);
    const piece=k=>bg.drawImage(ternPart(k),-24,-16,42,30);
    function wing(far){
      bg.save();bg.translate(-1,-4);
      if(far){bg.globalAlpha*=.72;bg.scale(-.76,.82)}
      bg.rotate(-.37+.63*flap+soar*.1);
      piece('arm');bg.translate(-8,-8);bg.rotate(.16+.44*fold);
      piece('tips');bg.restore();
    }
    if(!perched)wing(true);
    piece('body');
    if(perched){
      bg.save();bg.rotate(.026*Math.sin(age*3.4+id));piece('fold');bg.restore();
      bg.strokeStyle='#c4824b';bg.lineWidth=1.05;
      bg.beginPath();bg.moveTo(-3,0);bg.lineTo(-4,3);bg.lineTo(-1,3);
      bg.moveTo(1,1);bg.lineTo(2,3);bg.lineTo(5,3);bg.stroke();
    }else wing(false);
  }
  // Project points in the bird's local frame. The forward axis follows
  // its path, the two wing spars bank around it and the primary feathers
  // lag the elbows. Front and rear therefore have different silhouettes.
  function wheelingTern(age,id,heading,bank,pitch,launch=1){
    const c=bg,{cos,sin,abs,PI}=Math,d=cos(heading),z=sin(heading),
      lean=cos(bank),tilt=sin(bank),h=cos(pitch),v=sin(pitch);
    const soar=ease((cos(age*3.3+id*1.7)+.44)*.78)*ease((age-.45)/.35);
    const beat=age*15+id*.72;
    const flap=(1-.86*soar)*launch,ink='#0b1930',warm='#fff2d5',steel='#8195b1';
    function pt(f,w=0,y=0){
      const side=w*lean-y*tilt,drop=y*lean+w*tilt;
      const a=f*h-drop*v,dep=z*a+d*side,k=1+dep*.0048;
      return [(a*d-z*side)*k,-4+(drop*h+f*v+.182*dep)*k];
    }
    function fill(col,stroke,...pts){
      c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
      for(let j=1;j<pts.length;j++)c.lineTo(pts[j][0],pts[j][1]);
      c.closePath();c.fillStyle=col;c.fill();
      if(stroke){c.strokeStyle=ink;c.lineWidth=stroke;c.stroke()}
    }
    function dot(pos,x,y,color,border=0){
      c.fillStyle=color;c.beginPath();c.ellipse(pos[0],pos[1],x,y,0,0,2*PI);c.fill();
      if(border){c.lineWidth=border;c.strokeStyle=ink;c.stroke()}
    }
    function spread(s){
      const a=-.29-.81*flap*sin(beat)+s*.11*tilt,b=-.08-.89*flap*sin(beat-.76);
      const w=s*(3.2+10.2*cos(a)),u=-1+10.2*sin(a);
      const span=13.4*cos(b),drop=13.4*sin(b);
      const elbow=pt(1,w,u),fold=pt(-6,w*.88,u+1.5);
      const wrist=pt(2,w+s*3,u+.16*drop);
      const end=(q,f,k=0)=>pt(f,w+s*q*span,u+q*drop+k);
      const root=pt(2,s*2,-1.5),base=pt(-5,s*2,.25);
      const underside=s*tilt-d*.28*sin(a)>.17;
      fill(underside?'#a2aebe':'#e9e4d8',1.15,base,root,pt(3.7,w*.54,u*.62),wrist,end(.55,-.6),end(1,-5),end(.65,-5.2),end(.79,-7.9),end(.37,-6.2),end(.49,-9.2),end(.19,-7),fold,pt(-5.5,w*.53,u*.51+1));
      fill('#293650',0,wrist,end(.55,-.7),end(1,-5),end(.61,-5),end(.8,-7.5),end(.4,-6),end(.47,-9),fold,elbow);
      fill(steel,0,base,fold,elbow,pt(-1,s*3,-1.2));
      fill(warm,0,root,pt(3.6,w*.57,u*.62),wrist,end(.63,-1.4),elbow,pt(1,w*.5,u*.51));
      fill('#d8d8cd',0,elbow,end(.36,-1),end(.61,-4.4));
    }
    function tail(){
      fill('#a3afbb',1.15,pt(-4,2),pt(-16,5,-.8),pt(-13,0,.4),pt(-16,-5,-.8),pt(-4,-2));
      fill('#f8f3de',0,pt(-5,-1,-1),pt(-14,-4,-1),pt(-10,0),pt(-14,4,-1))
    }
    function head(){
      const size=1+.1*z;
      dot(pt(7,0,-3.5),4.5*size,4*size,warm,1.1);
      if(z<-.7)return;
      dot(pt(6.4,0,-2.8),3.2,3.2,'#d0cabe');
      for(let i=-1;i<=1;i+=2)if(i*d>-.19){
        dot(pt(8.7,2.55*i,-4.3),.86,.91,ink)
      }
      fill('#e8932d',.66,pt(9,-1.65,-2.8),pt(9,1.65,-2.8),pt(15,0,-2.65),pt(10,0,-1.2))
    }
    const near=d>0?1:-1;
    c.save();c.lineJoin=c.lineCap='round';
    if(z>=0)tail();else head();
    spread(-near);
    const r=5.1+3.4*d*d;
    dot(pt(-.5),r,4.6,'#ebe4cf',1.15);
    dot(pt(-1,0,-1.6),r*.86,2.75,'#96aabc');
    if(z<0)tail();
    if(z>=0)head();
    spread(near);
    if(z>.5)head();
    if(launch<1)for(const s of [-1,1]){
       const knee=pt(-3,s*2,2),foot=pt(-4-(7*launch),s*2,8-6*launch);
       c.strokeStyle='#eb943c';c.lineWidth=1.1;c.beginPath();c.moveTo(...knee);c.lineTo(...foot);c.stroke()
    }
    c.restore();
  }


  function gulls(t,cam,zone){
    // Banks of birds lean into the wind rather than orbiting the player.
    const base=wrap(184+t*(zone===0?34:46)-cam*.072,1930)-290;
    if(base< -222||base>1310)return;
    bg.save();
    for(let i=0;i<7;i++){
      const x=base+i*32+8*Math.cos(.88*t+i*.73);
      const y=(zone===0?115:214)+31*Math.sin(.35*t+i*.17)+random(i+867)*46;
      if(x< -22||x>1302)continue;
      const size=.36+random(i+49)*.23;
      bg.save();bg.globalAlpha=.5+.24*random(i+41);
      bg.translate(x,y);bg.scale(size,size);
      wheelingTern(t*.56+3,i,.52+.21*Math.sin(t*.37+i),.32*Math.sin(t*1.08+i),.13*Math.cos(t*.92+i));bg.restore();
    }
    bg.restore();
  }
  // A few gulls ride the wind in slow circles over open water.
  function wheel(zone,t,dx){
    if(zone>1&&zone<5)return;
    const tt=stillAir?4.4:t,cx=(zone===1?1010:zone===0?930:820)+dx*.22,cy=zone===1?300:zone===0?150:255;
    if(cx<-160||cx>1440)return;
    for(let i=0;i<3;i++){
      const a=tt*(.33+.04*i)+i*2.2,rx=96+26*i,x=cx+rx*Math.cos(a),y=cy+(24+7*i)*Math.sin(a)+8*i;
      const size=(.5+.1*i)*(1+.16*Math.sin(a));
      bg.save();bg.globalAlpha=.58+.1*i;bg.translate(x,y);bg.scale(size,size);
      wheelingTern(tt*.5+i,i+11,a+Math.PI*.5,.57+.11*Math.cos(a*2),.085*Math.cos(a));bg.restore();
    }
  }
  // The Ferryman's landing is a pair of riveted maritime torii. Draw the two
  // halves from one painting; the caps, ironwork and carved crescents mirror.
  function gateArm(){
    return cutout('gateArm',672,544,(c,paint,edge)=>{
      const ink='#080f22',iron='#25243a',gold='#ce9254',glint='#ffe8aa',red='#9a3028';
      c.translate(672,0);
      const beam=c.createLinearGradient(-566,0,-486,0);
      ['#1a1628','#713035','#a13a33','#762929','#4d2030','#27182a','#421d31','#17172c'].forEach((v,i)=>beam.addColorStop(i/7,v));
      const bronze=c.createLinearGradient(-585,0,-475,0);
      ['#20182b','#6c3d2d','#c2834d','#674132','#432331','#d59756','#693a32','#1c1a2c'].forEach((v,i)=>bronze.addColorStop(i/7,v));
      // Carved outer column, iron feet and rope rings.
      paint(ink,'M-605 540L-596 452L-587 421L-566 73H-493L-502 418L-481 457L-479 540Z');
      paint(beam,'M-585 436L-562 96H-496L-506 434Z');
      edge('#e1894e',2.5,'M-561 118L-583 419M-497 134L-505 413');
      for(let j=0;j<370;j++){
        const p=random(j+438),x=-561+p*53;
        c.fillStyle=j%3?'#0e101e46':'#ffd18829';
        c.fillRect(x,111+random(j)*312,.4+random(j+82)*2,4+random(j+216)*29);
      }
      paint(ink,'M-602 524V449H-586L-579 361H-496L-499 449H-480V524Z');
      for(const y of [142,176,327,353,432,455]){
        c.fillStyle=bronze;c.fillRect(-587,y,97,15);
        edge(gold,1,'M-587 '+y+'h97');
        c.fillStyle='#241727';c.fillRect(-584,y+5,91,6);
        for(let x=-578;x< -489;x+=19){c.fillStyle=gold;c.fillRect(x,y+6,3,3)}
      }
      for(let i=0;i<9;i++){
        edge(i%2?'#ac7641':'#623823',4,'M-578 '+(307+i*2.2)+'l79 -7');
      }
      for(let i=0;i<7;i++){
        edge(bronze,6,'M'+(-581+i*13)+' 148l3 23');
        edge(bronze,4,'M'+(-572+i*11)+' 361l-6 69');
      }
      // Large corbels are stepped into the tie beam.
      paint(ink,'M-644 119L-459 120L-292 139C-388 143 -478 222 -503 274L-546 232L-593 179L-641 168Z');
      edge('#905032',5,'M-509 247Q-445 157 -341 146M-570 188L-642 154');
      edge(gold,1.5,'M-509 250Q-445 160 -341 151M-572 193L-640 158');
      const scroll='M-498 218Q-429 153 -370 150L-460 157Q-493 157 -489 176C-484 195 -458 169 -472 166Q-480 164 -479 175M-499 217L-499 157L-470 155';
      edge(bronze,4,scroll);edge('#cf8951',1,scroll);
      // Swept tiled eaves and gutter.
      paint(ink,'M-671 23Q-591 68 -481 66L0 83V147L-357 143L-499 130L-626 107Z');
      paint(iron,'M-663 36Q-577 77 -464 70L0 87V107L-440 98L-645 73Z');
      for(let j=0;j<68;j++){
        const x=-644+j*9.6,u=j/67,y=83-38*(1-u)**10;
        edge(j%3===0?'#425366':'#303949',4,'M'+x+' '+y+'l-5 18');
      }
      const gutter='M-664 39Q-574 97 -361 91L0 98';
      edge('#0f1324',10,gutter);edge('#94724d',3,gutter);edge('#f1d49a',.7,gutter);
      paint('#622433','M-628 82Q-559 111 -316 107H0V128L-398 124L-620 105Z');
      edge('#cf7046',2,'M-636 89Q-530 113 -313 110H0');
      edge('#a88159',1.4,'M-644 104Q-544 122 -310 126L0 131');
      for(let i=0;i<19;i++){
        const x=-584+i*31;
        const y=128-(x/584)**8*21;
        c.fillStyle='#201623';c.fillRect(x,y-10,14,20);
        c.fillStyle=gold;c.fillRect(x+3,y-8,8,2);c.fillRect(x+1,y+5,12,1.5);
      }
      paint('#261b2b','M-664 140H0V164H-663L-655 152Z');
      edge('#a16e48',2,'M-660 144H0M-660 158H0');
      for(let j=0;j<5;j++){
        const x=-596+115*j;
        c.fillStyle=ink;c.fillRect(x,135,10,33);
        c.fillStyle=gold;c.fillRect(x+2,140,6,2);c.fillRect(x+2,161,6,2);
      }
      // Patinated brass chains in a catenary, with small iron weights.
      edge(ink,4,'M-488 165Q-279 247 -49 168');
      for(let i=1;i<50;i++){
        const x=-488+8.78*i,u=i/50,y=165+164*u*(1-u)+3*u;
        c.strokeStyle=i%2?'#9b744d':'#503336';c.lineWidth=1.5;
        c.beginPath();c.ellipse(x,y,5,i%2?2.7:1,Math.atan(.37*(1-2*u)),0,Math.PI*2);c.stroke();
      }
      for(let i=0;i<3;i++){
        const x=-273+i*116,y=i===0?207:198-i*i*5;
        edge(gold,1.2,'M'+x+' '+y+'v12');
        c.fillStyle=bronze;c.fillRect(x-2,y+10,5,8);
      }
      // Amber slit lights on the iron arched skirts.
      for(const x of [-596,-525,-394,-189]){
        c.fillStyle=gold;c.fillRect(x,147,22,4);
        glow(c,x+11,150,28,'#ff723394');
      }
      // Half of the central ferry seal; the pair carries a split wave crest.
      paint(ink,'M0 79Q-31 116 -87 128L-66 146L-54 188L0 208Z');
      edge(gold,3,'M0 89Q-31 120 -77 129L-60 143L-50 183L0 201');
      c.strokeStyle=gold;
      for(const r of [42,37]){
        c.beginPath();c.lineWidth=r===42?3:1;c.arc(0,147,r,Math.PI*.5,Math.PI*1.5);c.stroke();
      }
      // Hammered gold reflecting a cool blue horizon.
      const leaf=c.createLinearGradient(-31,123,0,176);
      ['#9e592c','#ffd883','#ce7036','#743223'].forEach((v,i)=>leaf.addColorStop(i/3,v));
      paint(leaf,'M0 174Q-23 158 -31 132Q-18 131 -7 145L0 119Z');
      paint('#274553','M-81 131L-134 112Q-159 110 -188 120L-138 126Q-116 143 -88 141L-101 150Q-71 151 -62 140Z');
      edge(bronze,2.6,'M-62 140Q-80 156 -115 148L-99 143Q-133 138 -142 127L-192 120Q-153 100 -110 117L-82 126');
      edge('#eead63',1.5,'M-81 135Q-113 119 -150 118');
      const redSilk=c.createLinearGradient(-550,120,-530,327);
      redSilk.addColorStop(0,'#7c1627');redSilk.addColorStop(.64,'#aa2e32');redSilk.addColorStop(1,'#491428');
      paint(redSilk,'M-550 166H-511L-517 327L-536 308L-560 335Z');
      edge('#cb8c4d',1.8,'M-548 168L-557 328L-536 302L-520 321L-514 169');
      paint('#dd9755','M-536 277Q-552 247 -549 219L-539 233L-532 197L-529 234L-519 224Q-521 249 -536 277Z');
      edge('#edd294',1.2,'M0 179L-19 155Q-10 157 -6 164L-8 140L0 154');
      glow(c,0,151,54,'#e94e2840');
    },1.5);
  }
  function gateCenter(s,cam){
    return 640+((s.level.arenaX??s.level.width-1280)-cam)*.76;
  }
  function ferryGate(s,cam,t){
    const x=gateCenter(s,cam);
    const delta=x-640;
    // Sky behind the gate and colder colour reflected on the breakwater.
    const cloud=cutout('cloud',640,360,(c)=>{
      const storm=c.createLinearGradient(0,0,0,360);
      storm.addColorStop(0,'#000c23ac');storm.addColorStop(.37,'#0c373e59');
      storm.addColorStop(.6,'#63133348');storm.addColorStop(1,'#01193882');
      c.fillStyle=storm;c.fillRect(0,0,640,360);
      glow(c,310,168,195,'#e18d7f40');
    },1);
    bg.globalAlpha=1-.93*gridPower(s);bg.drawImage(cloud,0,-(boroughs.near(view.rise||0)),1280,720);bg.globalAlpha=1;
    const arm=gateArm();
    const lantern=marketLamp(false);
    for(const dir of [1,-1]){
      if(x>1280&&dir<0)continue;
      bg.save();bg.translate(x,0);bg.scale(dir,1);
      bg.drawImage(arm,-672,0,672.25,544);
      for(let j=0;j<2;j++){
        const a=j?-454:-617,l=j?57:92;
        bg.save();bg.translate(a,164);
        bg.rotate(.057*Math.sin(t*1.92+dir*1.1+j));
        const size=j?172:231;
        lampCord(false,l,size,4,'#0a1121');
        bg.drawImage(lantern,-.5*size,l-size*.5,size,size);
        glow(bg,0,l,size*.36,'#ff2825',.28+.07*Math.sin(t*3.28+j));
        bg.restore();
      }
      bg.restore();
    }
    if(delta<400)glow(bg,x,144,78,'#ffc564',(.08+.07*Math.sin(t*1.5))*ease((400-delta)/110));
    ignition(s,t,x);
  }
  // Under the west arch a child and her mother have waited at the rail.
  // The child's coat bears the same three-leaf flower as the gate.
  function quayFamily(){
    return cutout('family',235,183,(c,paint,edge)=>{
      const gold='#efb86b',rim='#ffc879',navy='#101c34';
      // Glazed booth and the timber landing above the tide line.
      const booth=c.createLinearGradient(0,0,0,146);
      ['#10172c','#825545','#e38d48','#573b32','#0c1526'].forEach((v,i)=>booth.addColorStop(i/4,v));
      c.fillStyle=booth;c.fillRect(5,3,119,131);
      c.fillStyle='#271f27';c.fillRect(15,0,9,133);c.fillRect(129,1,6,136);
      for(let x=34;x<125;x+=20){
        c.fillStyle='#462a2f';c.fillRect(x,0,2,100);
        c.fillStyle='#ffdc8a7c';c.fillRect(x+2,0,1,77);
      }
      paint(navy,'M10 80H128V135H5ZM0 0H143V10L113 28H29Z');
      edge('#79524a',2,'M17 27H121M19 85H119M17 78H121M35 34H109M126 101V23');
      edge('#ffdea2',1,'M27 26H113M20 78H122M19 84H117');
      c.fillStyle='#7e523c';c.fillRect(119,20,7,106);
      // Mooring bollard and handrail behind the waiting passengers.
      paint('#111629','M9 119H233V138H3ZM202 102H224V108H221V120H208V108H202Z');
      edge('#975238',2.5,'M21 120H227M202 102H224M25 129H222');
      for(let x=39;x<231;x+=39){
        c.fillStyle=navy;c.fillRect(x,86,4,34);
        c.fillStyle='#a57555';c.fillRect(x+3,85,1,31);
      }
      edge(navy,5,'M5 89H202');edge(gold,1.35,'M5 87H202');
      for(let x=9;x<225;x+=64){
        c.fillStyle='#0c1728';c.fillRect(x,137,13,48);
        c.fillStyle='#364051';c.fillRect(x,137,2.5,44);
        edge('#10182a',6,'M'+x+' 138l35 32');
      }
      // A turquoise raincoat, tied-up hair and a canvas bag.
      c.save();c.translate(85,119);
      paint('#162439','M-11 -35H11L10 -7L18 -4L18 0H0L-2 -23L-6 -4L-1 -1L-20 0L-17 -7Z');
      edge('#ab7160',1.4,'M9 -22L10 -7L16 -4M-21 -1H-5M0 -2H18');
      const coat=c.createLinearGradient(-20,0,15,0);
      ['#0c2135','#193852','#206377','#498585','#204555'].forEach((v,i)=>coat.addColorStop(i/4,v));
      paint(coat,'M-18 -24Q-12 -40 -12 -61Q-15 -75 -6 -78L7 -78Q18 -71 12 -57L18 -27L7 -24L3 -34L3 -24Z');
      paint('#10273aab','M-11 -63L-4 -55L-5 -45L0 -42L-7 -44L-11 -31L-17 -24L-12 -49ZM8 -53L12 -44L14 -31L10 -37L6 -29Z');
      edge('#110e20',2.1,'M-18 -24Q-12 -40 -12 -61Q-15 -75 -6 -78L7 -78Q18 -71 12 -57L18 -27L7 -24L3 -34L3 -24Z');
      edge('#13223a',1.9,'M-12 -57L10 -54M-7 -77L3 -60L5 -37M-11 -46L-14 -31');
      edge('#9ec9bb',1,'M-13 -68Q-9 -80 1 -77M12 -65L11 -58L17 -33M-14 -26H2');
      paint('#964735','M-21 -41L-5 -40L-5 -25L-19 -27Z');
      edge('#191622',2.2,'M-21 -41L-5 -40L-5 -25L-19 -27Z');
      edge('#e59655',1.3,'M-20 -37L-12 -33L-6 -36M-14 -33H-11V-30H-14Z');
      edge('#ffe3a5',1,'M-9 -26H-4M0 -28L3 -41M7 -39L9 -47');
      edge('#e28d4a',1.5,'M4 -73L-13 -41L-18 -37H-5M-17 -29H-6');
      paint('#d79566','M-4 -80L-8 -93L5 -98L10 -93L10 -88L13 -85L10 -84L8 -79H4V-75H-5Z');
      edge('#211520',1.7,'M10 -94L10 -88L13 -85L10 -84L8 -79H4V-75');
      paint('#784439','M-5 -91L1 -85L7 -80L-1 -82L4 -76L-5 -78Z');
      paint('#2b202b','M-12 -79Q-15 -90 -9 -98Q-1 -105 11 -96L13 -90L8 -92L2 -96L-3 -89Q-8 -91 -5 -83ZM-10 -89C-25 -84 -27 -103 -17 -105Q-7 -106 -6 -98Z');
      edge('#faae69',1.1,'M-23 -97Q-19 -109 -9 -102M-9 -98Q4 -106 12 -94M10 -88L13 -85L10 -84L8 -79H4');
      edge('#512132',1.35,'M6 -88L9 -89');
      edge('#2a1926',1.3,'M3 -91L9 -91M6 -82L10 -82M1 -87L-1 -91L-3 -90L-1 -86');
      edge('#b87850',1.25,'M8 -97L1 -99L-4 -96M-20 -101L-15 -103M-11 -95L-15 -90M-6 -84L-8 -92');
      edge('#ffdf84',1.6,'M1 -87L2 -84L0 -82L-1 -84L1 -87');
      paint('#b44a30','M-11 -79L6 -77L10 -81L12 -74L4 -70L-9 -74L-15 -71L-24 -73Z');
      edge('#ff9461',1.1,'M-10 -78L7 -75L11 -79');
      paint('#256574','M-4 -69Q-4 -78 3 -74L13 -55L32 -49L31 -42L7 -48Q-2 -54 -4 -69Z');
      edge('#122237',2,'M-4 -69Q-4 -78 3 -74L13 -55L32 -49L31 -42L7 -48Q-2 -54 -4 -69Z');
      paint('#173749','M-2 -65L7 -58L8 -54L27 -45L9 -49L5 -52Z');
      edge('#d4ad6f',1.3,'M22 -51L20 -45M25 -51L24 -45M3 -61L6 -65L6 -61M7 -58L12 -56');
      edge('#8dc1af',1.45,'M-1 -74L3 -72L14 -55L30 -48');
      c.restore();
      // The small passenger's knotted crimson bow, gold mac and red boots.
      c.save();c.translate(134,119);
      paint('#1c253b','M-9 -24H10L8 -5H1L-1 -16L-5 -5H-12Z');
      paint('#922b2a','M-12 -9H-5L-4 -5L-1 -2V0H-13ZM1 -10H9L10 -5L15 -3V0H1Z');
      edge('#f4a454',1.2,'M-12 -1H-1M2 -1H14');
      const oilskin=c.createLinearGradient(-14,0,12,0);
      ['#b06024','#fec348','#e28523','#bf5323','#fbba46'].forEach((v,i)=>oilskin.addColorStop(i/4,v));
      paint(oilskin,'M-14 -17L-10 -36Q-12 -46 -3 -48L6 -46L10 -40L15 -18L3 -17L1 -24L-1 -17Z');
      edge('#29182a',1.75,'M-14 -17L-10 -36Q-12 -46 -3 -48L6 -46L10 -40L15 -18L3 -17L1 -24L-1 -17Z');
      paint('#ba5728','M-13 -19L-12 -25L-4 -34L-8 -20L-5 -18ZM10 -37L11 -22L6 -31Z');
      edge('#ffe296',1.1,'M-6 -20H-2M4 -20H11M10 -31L11 -25');
      edge('#ffdf73',1.35,'M-13 -20L-10 -42M8 -44L13 -25M-6 -35L-7 -22');
      paint('#d38451','M-8 -48L-8 -60L6 -62L10 -56L13 -53L10 -52L8 -48H3V-44L-4 -45Z');
      edge('#1d1322',1.5,'M9 -59L10 -56L13 -53L10 -52L8 -48H3V-44L-4 -45M5 -54L8 -55M7 -50H11');
      paint('#ffaf68','M-1 -53L2 -55L6 -52L4 -49L1 -49Z');
      paint('#391f28','M-8 -42C-13 -46 -15 -56 -10 -62Q-3 -70 7 -63L12 -56L6 -56L5 -59L3 -55L-3 -54L-1 -48Z');
      edge('#ffb668',1.1,'M-12 -55Q-8 -69 4 -64L11 -58M9 -57L13 -53L8 -48L5 -48');
      edge('#ae593e',1,'M-9 -59L-4 -63L-2 -63M-9 -55L-7 -51M1 -62L5 -59L8 -58');
      paint('#a42b32','M-12 -60L-20 -65L-19 -57L-14 -57L-17 -51L-8 -54Z');
      edge('#ffa050',1,'M-19 -64L-13 -60L-10 -59');
      paint('#ffbb50','M-11 -49Q-19 -46 -13 -39L-5 -36L2 -41L7 -46Q-2 -40 -11 -49Z');
      edge('#6d382c',1.7,'M-11 -49Q-19 -46 -13 -39L-5 -36L2 -41L7 -46Q-2 -40 -11 -49Z');
      edge('#ffe194',1.24,'M-14 -46L-11 -42L-6 -40');
      paint('#bc322a','M-5 -28L-8 -35L-5 -33L-4 -37L-2 -33L1 -35L-1 -29L-4 -27L-4 -22Z');
      c.restore();
      paint('#ffc188','M114 72L121 68L128 72L125 74L121 73L117 76Z');
      // Salt, rivets and handrail.
      for(let j=0;j<108;j++){
        c.fillStyle=j%4?'#8359426b':'#e68d5366';
        c.fillRect(23+random(j+66)*209,120+random(j+85)*15,random(j+11)*6,1.2);
      }
      for(let x=39;x<231;x+=24){
        c.fillStyle='#74513b';c.fillRect(x,131,3,3);
      }
      edge('#1a1c31',5,'M21 111H176L204 121');
      edge(rim,1,'M20 108H177L204 119');
      c.fillStyle=navy;c.fillRect(75,108,3,13);c.fillRect(101,108,3,13);c.fillRect(169,108,3,13);
    });
  }
  function wavingSleeve(sailor=false){
    return cutout(sailor?'signalmanWave':'wave',48,64,(c,paint,edge)=>{
      c.translate(18,51);
      const arm='M-4 -13Q0 -24 7 -24Q14 -21 12 -13L5 2Q-1 7 -5 2Z';
      paint(sailor?'#1b5372':'#dc8e28',arm);
      edge('#181321',1.8,arm);
      paint(sailor?'#103048':'#a94924','M7 -13L12 -15L5 1L2 2L5 -9L1 -5Z');
      edge(sailor?'#90b3bb':'#ffdc78',1.35,'M-5 2L-4 -13L2 -21M5 0L11 -12');
      edge(sailor?'#deba8b':'#794132',1.35,'M1 -15L9 -11M3 -19L12 -13');
      const hand='M3 -21L3 -28Q4 -31 6 -28L7 -26L8 -33Q10 -36 11 -34L12 -28L14 -32Q16 -34 17 -31L15 -24L10 -18Z';
      paint(sailor?'#d5865d':'#ffbf82',hand);
      edge('#492332',1.23,hand);
      edge('#ffe495',1.1,'M4 -22L5 -28L7 -26L10 -33M13 -29L16 -32');
      edge('#a45b3b',.82,'M5 -26L7 -23L11 -23M12 -28L11 -25');
      edge(sailor?'#ffce73':'#fff2a4',.93,'M3 -20L10 -17M-2 -9L-2 -4');
    });
  }
  function lastFerry(windows){
    return cutout('last-ferry-'+windows,564,177,(c,paint,edge)=>{
      const ink='#101b30',rail='#484556',ivory='#e2ccb4',gold='#f4b461';
      c.translate(6,0);
      if(!windows){
        // Smoke stack, signal cables and enclosed wooden wheelhouse.
        edge(ink,1.5,'M16 104L70 26L236 72M70 26L405 56L454 9L524 95M449 26L512 93');
        edge('#b68c71',.78,'M17 103L70 25L236 71M454 9L522 95');
        edge(ink,3,'M69 24V103M454 8V116M442 22H467M56 34H83');
        paint(ink,'M177 70L157 11L198 8L216 69Z');
        paint('#b36732','M164 28L201 23L211 52L174 55Z');
        edge('#eaa758',2.2,'M163 27L199 23M174 52L210 49');
        edge(ink,6,'M168 38L205 34M156 11L199 8');
        paint('#aaa39c','M70 110V64H124V54H298V48H341V29H419L426 54H443L449 77H483L491 111Z');
        paint('#462838','M340 50V28H420L426 50Z');
        paint(ink,'M334 27L340 23H427V29H334ZM153 54V44H158V55Z');
        edge(gold,1.6,'M337 28H426M341 49H419M67 63H125');
        edge(rail,4,'M54 108L55 80H478L481 105M98 77V54H445');
        edge(ink,3,'M54 77H469M86 53H452');
        // Weather decks, rubbing strake, gold crest and side fenders.
        const hull=c.createLinearGradient(0,85,0,144);
        ['#f0c7a4','#ba9a80','#424759','#121d34','#4d2837','#331c2a'].forEach((v,i)=>hull.addColorStop(i/5,v));
        paint(hull,'M3 86Q95 103 263 102Q437 103 549 89C537 102 532 129 496 138Q217 145 62 137Q21 123 3 86Z');
        edge(gold,2,'M3 86Q227 119 548 89');
        edge('#172237',4.5,'M12 97Q210 126 540 102');
        edge('#823e37',3,'M31 119Q215 149 519 126');
        // Broken ribs of wash, scuffed facing and rust below the cleats.
        paint('#7e6e6438','M8 92L108 106L77 107L124 112L41 108L59 121L24 111Z');
        paint('#4a6e884d','M521 103L431 112L476 111L453 117L512 111L498 125Z');
        edge('#f0cea3ad',1.4,'M9 91L32 95L56 98M156 103L204 105M244 106L300 106M449 102L486 98L542 94');
        edge('#161b2cbd',1.2,'M32 115Q219 143 517 123M62 137Q246 144 496 138M145 109L144 133M310 112V136M390 111L394 134');
        for(let row=0;row<2;row++)for(let j=0;j<64;j++){
          const x=55+6.88*j,y=110+row*16-(x-276)**2*.00019;
          c.fillStyle='#100c23';c.fillRect(x,y,1.35,1.72);
          c.fillStyle='#d5b7a099';c.fillRect(x,y,.97,.72);
          if(random(j+13*row)>.72){
            c.fillStyle='#ae653535';c.fillRect(x,y+1,1.7,3+random(j+21)*5);
          }
        }
        edge('#101625',1.9,'M169 25L184 52M199 16L211 53M173 52L194 53');
        paint('#30203973','M163 15L181 13L198 59H179Z');
        edge('#ffbd74',2,'M168 15L171 23M176 45L179 51M335 26L372 25M385 25L419 26');
        edge('#88d8dc',1.6,'M56 78H89M98 78H121M392 78H433M444 78H475');
        for(let x=63;x<496;x+=18){
          const y=119-(x-276)**2*.00017;
          c.fillStyle=ink;c.fillRect(x,y,6,5);
          c.fillStyle='#d3864a';c.fillRect(x+1,y+1,3,2);
        }
        for(const x of [47,108,422,491]){
          c.fillStyle=ink;c.fillRect(x,95,8,38);
          edge('#515363',1.6,'M'+x+' 95v36');
        }
        paint('#ed995a','M274 135L257 124L255 113L266 121L275 110L284 121L294 113L292 124L276 134Z');
        edge('#ffdc8c',1,'M258 118L274 131L291 117M275 113V130');
      }
      // The right and left banks switch on at slightly different times.
      const row=(start,y,count,w,h)=>{
        const g=c.createLinearGradient(0,y,0,y+h);
        g.addColorStop(0,windows?'#ffc678':'#305975');g.addColorStop(.41,windows?'#ffefb2':'#447a84');g.addColorStop(1,windows?'#e67e3b':'#26415b');
        for(let j=0;j<count;j++){
          const x=start+j*w;
          if(!windows){c.fillStyle=ink;c.fillRect(x,y-1,w-1,h+2)}
          c.fillStyle=g;c.fillRect(x+2,y,w-5,h);
          c.fillStyle=windows?'#ffdb8c':'#87a7a7';c.fillRect(x+3,y+1,w-7,1.4);
          if(y>40&&random(x)>.17){
            // A passenger in profile. Keep the velvet coats dark when lit.
            c.save();c.translate(x+w/2,y+h+1);
            c.scale(random(x*2)<.5?-.83:.83,.46+random(x+35)*.41);
            const coat=['#303456','#743739','#154651','#533541'][j%4];
            paint(coat,'M-6 0L-5 -5L-2 -7L-3 -10Q-5 -16 0 -16L4 -14L5 -9L3 -9L2 -6L5 -4L6 0Z');
            paint('#9d5b47','M-1 -10L1 -15L3 -13L5 -9L3 -7L1 -7Z');
            if(j%5===0)paint('#202646','M-6 -13L-3 -18L3 -18L8 -13Z');
            if(j%5===2)paint('#3f2734','M-2 -15Q-11 -17 -7 -11L-3 -10L-6 -4L1 -9Z');
            if(j%5===1)edge('#e29460',1.8,'M-2 -7L3 -6');
            edge(windows?'#e9874c':'#5580a2',1,'M1 -6L4 -5L5 -2');
            c.restore();
          }
        }
      };
      row(346,32,5,15,13);row(109,58,20,16,15);row(65,80,26,16,16);
      if(!windows){
        for(const [x,y,w] of [[285,53,168],[87,77,384],[61,99,431]]){
          c.fillStyle='#192338';c.fillRect(x,y,w,4);
          c.fillStyle=ivory;c.fillRect(x,y,w,1.3);
          for(let j=0;j<w;j+=22){
            c.fillStyle='#bdb19f';c.fillRect(x+j,y-8,1.2,9);
          }
          edge('#484e55',1.2,'M'+x+' '+(y-7)+'h'+w);
        }
        for(const x of [120,231,283]){
          paint('#864038','M'+x+' 44h47l-6 8h-35Z');
          c.fillStyle=ivory;c.fillRect(x,43,47,2);
        }
        for(let j=0;j<430;j++){
          c.fillStyle=j%4?'#12233854':'#af786442';
          c.fillRect(121+random(j)*250,108+random(j+782)*21,1+random(j+52)*6,1.35);
        }
        for(const x of [81,158,379,461]){
          c.save();c.translate(x,103);
          edge(ink,1.8,'M-8 0L0 -8L8 0');
          for(const [r,color] of [[10,ink],[8.8,'#c3522c'],[4.2,'#1c2940']]){
            c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
          }
          edge('#ffd79b',3.1,'M0 -9V-4M-9 0H-4M0 4V9M4 0H9');
          edge('#ffdd98',.93,'M-8 -4L-5 -7L-2 -8M5 -7L7 -5L8 -4');
          c.restore();
        }
      }
      for(const [x,y] of [[70,24],[454,8],[439,50],[14,91],[526,95],[277,120]]){
        glow(c,x,y,windows?25:13,windows?'#ffae46':'#80dff8',.69);
        c.fillStyle=windows?'#fff3a2':'#fef5d6';c.fillRect(x-1.5,y-1.6,3,3);
      }
      if(windows){
        for(let x=73;x<487;x+=85)glow(c,x,80,77,'#ffa7424b');
        for(let j=0;j<304;j++){
          const u=random(j+420),x=42+u*457;
          c.fillStyle=j%4?'#ea903b77':'#fff6c6c7';
          c.fillRect(x,142+random(j+571)*34,3+random(j)*17,.75+random(j+644)*1.6);
        }
      }
    },1.65);
  }
  // The sailor at the stern answers the little girl's greeting.
  function signalman(){
    return cutout('signalman',36,52,(c,paint,edge)=>{
      c.translate(18,5);
      paint('#0e2239','M-8 40L-7 19L-3 10L5 11Q11 16 10 26L13 42Z');
      paint('#155271','M-4 13L5 11Q11 13 8 27L4 36L-4 37L-7 26Z');
      edge('#eeb76b',1.6,'M-7 18L5 13M-3 35L-3 20M-9 32L6 31');
      paint('#d5865d','M-6 4H3L4 11H1L-2 15L-7 13L-7 10L-9 9Z');
      paint('#2d2131','M-3 6L-2 10L0 8L1 11L6 9L6 4Z');
      edge('#2a1826',1,'M-7 7H-4M-5 11L-2 12');
      edge('#5294a3',1.5,'M1 17L5 22L6 26M-6 23L-4 26');
      edge('#dbbd87',1.1,'M-1 15L3 20L7 14M0 23H1M0 26H1');
      paint('#e6e6d5','M-7 5L-9 2Q-7 -4 5 -3Q9 -2 8 2L5 6Z');
      edge('#ffb752',1.4,'M-10 6L6 5M-7 3L6 2');
      edge('#243246',1.6,'M-11 7L-4 6');
      c.fillStyle='#e4c29d';c.fillRect(-16,30,34,2);
      c.fillStyle='#26344a';c.fillRect(-14,32,3,10);c.fillRect(11,32,3,10);
    },2.5);
  }
  function salute(x,y,age){
    bg.save();bg.translate(x,y);
    bg.save();bg.translate(0,-8);
    if(!window.RainPier?.coat(bg,2,age,.61,0,false))bg.drawImage(signalman(),-18,-13,36,52);
    bg.restore();
    bg.translate(-3,1);
    bg.rotate(-1.9+ease((age-.81)/.46)*(1.24+.29*Math.cos(age*7.6)));
    bg.scale(-.62,.62);
    bg.drawImage(wavingSleeve(true),-18,-51,48,64);bg.restore();
  }
  // The three names on the recovered tickets are visible only on that route.
  // Their landing is behind the stern. Its departure uncovers them in order.
  const jacketColors=[
    ['#25324a','#327778','#77b292','#ffce6e'],
    ['#173150','#406497','#7ba6b3','#ffd36e'],
    ['#3e2136','#933f44','#e27955','#ffba68']
  ];
  function lastPassenger(kind){
    return cutout('quayside-'+kind,72,128,(c,paint,edge)=>{
      const [dark,cloth,hem,glint]=jacketColors[kind];
      const coat=c.createLinearGradient(-18,0,19,0);
      [dark,cloth,hem,cloth,dark].forEach((v,i)=>coat.addColorStop(i/4,v));
      c.translate(36,125);
      paint('#112039','M-14 -37L12 -34L12 -9L21 -5L21 0H2L0 -25L-6 -6L-1 -3V0H-19L-16 -9Z');
      edge('#ab6a43',1.4,'M-15 -2H-5M1 -2H18M10 -15V-8L16 -5');
      const coatShape=kind?'M-20 -26Q-12 -38 -15 -74Q-16 -89 -6 -92L9 -92L17 -80L12 -59L18 -32L10 -29L3 -40L3 -28Z':
        'M-27 -13Q-14 -39 -18 -76Q-15 -90 -4 -92L7 -90L16 -74L16 -48L23 -18L12 -15L3 -21L-3 -13Z';
      paint(coat,coatShape);edge('#111524',2.6,coatShape);
      paint('#16142966','M-11 -79L-3 -62L-9 -54L-2 -52L-6 -42L-6 -28L-17 -31L-12 -52Z');
      edge('#ffdd8c',1.4,kind?'M-15 -33L-2 -35L3 -42M10 -34L15 -36':'M-21 -19L-6 -19L0 -29M9 -23L18 -24');
      edge('#152038',1.6,'M-7 -62L-1 -56L-6 -57M6 -44L11 -61L9 -51');
      edge(glint,1.37,'M-15 -82L-11 -88L-5 -90M10 -90L16 -76L14 -65M-12 -44L-6 -35');
      paint('#d48860','M-7 -94V-111L5 -114L11 -110L10 -104L15 -100L12 -99L10 -94L5 -95L3 -86Z');
      edge('#1b1623',1.9,'M11 -110L10 -104L15 -100L12 -99L10 -94L5 -95L3 -86');
      edge('#6a382f',1.42,'M7 -97H12M3 -106L7 -109L10 -108M2 -103L-1 -105L-1 -101L2 -99');
      edge('#ffd481',1.4,'M10 -108L11 -103L15 -100L12 -99L11 -95L6 -94');
      edge('#441e2a',2,'M5 -104L10 -105');
      if(!kind){
        // A shawl with a gold selvedge, walking stick and small spectacles.
        paint('#90322c','M-23 -64L-15 -86L-15 -101C-14 -126 16 -124 12 -109L6 -110L1 -103L-1 -89L10 -87L0 -75L-10 -80Z');
        paint('#5b2430','M-20 -71L-13 -85L-12 -100L-7 -95L-8 -84L-3 -92L-3 -84L3 -81L-9 -81Z');
        edge('#291426',2,'M-23 -64L-15 -86L-15 -101C-14 -126 16 -124 12 -109L6 -110L1 -103L-1 -89L10 -87L0 -75L-10 -80Z');
        edge('#f6985b',1.4,'M-14 -97L-12 -106M-19 -74L-13 -78L-8 -78M-4 -91L-7 -85');
        edge('#f69a51',2.4,'M-20 -71L-12 -89L-11 -103Q-10 -121 8 -115M9 -111L6 -110L-3 -102L-4 -88L6 -86');
        for(let i=0;i<5;i++)edge('#eabe7b',1.4,'M'+(-16+i*4)+' '+(-78+i)+'l3 -3');
        edge('#fff1ac',1.15,'M11 -105L11 -101Q7 -98 5 -104L-2 -104');
        edge('#926242',3,'M20 -56Q28 -59 28 -52L26 -1');
        edge('#f5c870',1.1,'M20 -57Q29 -60 29 -52V-29');
      }else if(kind===1){
        // A young traveller wearing a knitted hat and a school satchel.
        paint('#241b31','M-12 -99L-10 -110L7 -113L9 -108L3 -102L1 -105L-1 -98L-5 -95Z');
        paint('#d69031','M-16 -105Q-15 -122 2 -121L12 -111L14 -107L-14 -101Z');
        edge('#24162a',2,'M-16 -105Q-15 -122 2 -121L12 -111L14 -107L-14 -101Z');
        for(let i=0;i<6;i++)edge('#8a4932',1.3,'M'+(-13+i*3.8)+' '+(-109-i*.77)+'l1 5');
        paint('#8c2f30','M-8 -94L1 -92L8 -93L11 -86L-8 -88Z');
        edge('#ffdc93',1.4,'M-6 -94L3 -91L7 -92');
        edge('#ffe599',2,'M-15 -108L11 -113M-14 -104L13 -109');
        paint('#15314e','M-23 -85L-7 -83L-9 -49H-25L-29 -53Z');
        edge('#b2774b',3,'M-10 -82H-24L-28 -66H-16M5 -86L-11 -70L-19 -69');
        edge('#f1c75b',1.2,'M-23 -76V-68H-20V-76M-5 -92L6 -89');
      }else{
        // A retired conductor with a silver beard and double rows of buttons.
        paint('#d3b38c','M-10 -107L0 -107L3 -98L13 -99L12 -92L7 -87L-4 -92L-9 -98Z');
        edge('#60413e',2.5,'M2 -96L6 -98L14 -97');
        edge('#69483b',1.4,'M-8 -102L-2 -95M0 -95L3 -91M5 -95L7 -93M7 -89L10 -91');
        paint('#17273d','M-14 -103L-19 -116Q-3 -125 12 -118L14 -110L24 -109L16 -106L7 -107Z');
        paint('#475067','M-16 -115Q-3 -122 8 -117L-4 -114L-12 -111Z');
        edge('#db9757',1.7,'M8 -115L10 -117L12 -113L10 -111Z');
        paint('#391b2b','M-9 -89L0 -83L4 -70L-14 -83M8 -85L14 -89L12 -80L6 -75Z');
        edge('#f3b45f',2,'M-15 -109L12 -113M8 -120L8 -116M14 -110L22 -109');
        edge('#ffc35f',1.4,'M-10 -87L2 -68L13 -86M4 -66V-40M-15 -34L16 -37');
        for(let i=0;i<4;i++){
          c.fillStyle=i%2?glint:hem;c.fillRect(-2,-68+7*i,2.5,3);c.fillRect(7,-68+7*i,2.5,3);
        }
      }
    });
  }
  function ticketSkiff(kind){
    return cutout('ticket-boat-'+kind,80,80,(c,paint,edge)=>{
      const [dark,cloth,hem]=jacketColors[kind];c.translate(19,24);
      const sleeve='M-5 0Q-4 -9 3 -6L13 14L30 8L35 17L10 26Q7 26 -5 0Z';
      paint(cloth,sleeve);edge('#141629',2.3,sleeve);
      paint(dark,'M0 6L11 17L19 16L16 20L27 18L11 25Z');
      edge(hem,2,'M-5 1Q-6 -9 2 -6L14 14L30 8M23 12L27 18');
      edge('#f2a55a',1.5,'M27 9L31 17');
      paint('#f9b576','M31 10L42 6L47 9L42 14H34Z');
      edge('#61302c',1.5,'M31 10L42 6L47 9L42 14H34M36 12H42');
      glow(c,35,2,23,'#ffbd6c66');
      paint('#ffdfa7','M13 -6L25 -2L34 -15L43 -2L55 -8L48 8H23Z');
      edge('#7f4028',2.1,'M13 -6L25 -2L34 -15L43 -2L55 -8L48 8H23Z');
      paint('#fffae5','M13 -6L38 1L23 8ZM34 -15L43 -2L34 1Z');
      paint('#dba164','M25 -2L34 -15L34 1L23 8L29 0Z');
      edge('#fff8df',1.35,'M14 -6L36 1L54 -8M26 -3L34 -14L42 -2M22 8H48');
      edge('#a76551',1.28,'M23 8L36 1L47 8M35 1L34 -11M33 5H39');
    });
  }
  function unlisted(age,t,landing,fit){
    const fill=ease((age-.86)/.61);
    if(!fill)return;
    bg.save();bg.translate(321,landing);bg.scale(fit,fit);bg.translate(0,-657);
    bg.globalAlpha=fill;
    bg.fillStyle='#192034';bg.fillRect(7,658,228,19);
    bg.fillStyle='#9b6b4d';bg.fillRect(7,658,228,3);
    bg.fillStyle='#edb96f';bg.fillRect(7,661,228,1);
    for(const x of [40,106,183]){
      bg.fillStyle='#0a1a28';bg.fillRect(x-8,673,18,54);
      bg.fillStyle='#304152';bg.fillRect(x-8,678,3,45);
    }
    for(let i=0;i<3;i++){
      const k=i===0?.84:i===1?.67:.91;
      const lift=ease((age-1.38-i*.32)/.46);
      bg.save();bg.translate(52+56*i,657);
      bg.scale(k,k);bg.globalAlpha=fill*(.56+.44*lift);
      glow(bg,0,-62,69,'#ffb55764');
      if(!window.RainPier?.standing(bg,[5,4,3][i],t+i))bg.drawImage(lastPassenger(i),-36,-125,72,128);
      bg.translate(-6,-76+Math.sin(t*2+i));
      bg.rotate(.66-.97*lift+.036*Math.sin(t*3+i));
      bg.drawImage(ticketSkiff(i),-19,-24,80,80);bg.restore();
    }
    bg.fillStyle='#122032';bg.fillRect(9,637,222,4);
    bg.fillStyle='#e2995e';bg.fillRect(11,636,221,1.3);
    for(const x of [17,84,149,219]){
      bg.fillStyle='#162036';bg.fillRect(x,637,4,22);bg.fillStyle='#996444';bg.fillRect(x,637,1.1,19);
    }
    bg.restore();
  }
  function farewell(s,cam,t){
    const root=s.level.arenaX-cam;
    if(root>1270)return;
    const age=Math.max(0,s.restoreTime??0);
    const warm=ease((age-.24)/.85),go=Math.max(0,age-.68);
    // At the Ferry Gate the combat camera lowers the overhead bridge
    // by 72px. Frame the waiting faces and paper boats in the first two
    // open bays, with room for the cap of the tallest passenger.
    const underside=(s.level.exit.y+view.shift+55)*view.z;
    const landing=698;
    const fit=Math.max(.54,Math.min(.82,(landing-underside-5)/114));
    const ship=Math.min(1,fit*1.13);
    // The ferry gathers way over a little less than three seconds. During the
    // fight it stays dark, moored underneath the deck and outside the lane.
    const x=304+160*(go-(1-Math.exp(-2.55*go))/2.55);
    const y=landing+4-142*ship+1.55*Math.cos(1.6*t);
    bg.save();bg.translate(root,0);
    if(s.manifestCount===3)unlisted(age,t,landing,fit);
    bg.globalAlpha=.54+.46*warm;
    if(root+x<1300){
      bg.save();bg.translate(x,y);bg.scale(ship,ship);bg.translate(-x,-y);
      bg.drawImage(lastFerry(false),x,y,564,177);
      if(warm>0){
        const light=lastFerry(true);
        bg.globalAlpha=warm;
        bg.drawImage(light,0,0,light.width,234,x,y,564,142);
        for(let i=0;i<5;i++){
          bg.globalAlpha=warm*(.75+.23*Math.cos(t*5+i*1.47));
          const ripple=(4+i*2.4)*Math.sin(t*4+i*2.3);
          bg.drawImage(light,0,234+i*11,light.width,11,x+ripple,y+142+i*7,564,7);
        }
        glow(bg,x+373,y+63,106,'#ffaa3454',warm);
        if(wetLight){
          glint(x+460,y+9,36,'gold',.82*warm);
          glint(x+539,y+92,36,'ice',.9*warm);
          glint(x+20,y+92,27,'red',.8*warm);
          shaft(x+539,y+92,-1.38+.015*Math.sin(t*2),283,21,'#8bd4ee',.73*warm);
          bg.save();bg.globalCompositeOperation='lighter';bg.globalAlpha=.87*warm;
          bg.drawImage(scintillation('ice'),x+495+Math.sin(t*4.13)*5,y+133,53,92);
          bg.drawImage(scintillation('red'),x+15+Math.cos(t*2.8)*6,y+126,57,64);
          bg.restore();
        }
        bg.globalAlpha=.32*warm;
        for(let i=0;i<5;i++){
          const u=wrap(t*.49+i/5,1);
          glow(bg,x+183-116*u,y+12-28*u,14+20*u,'#dfdddb',1-u);
        }
        bg.fillStyle='#d8eff8';bg.beginPath();
        for(let i=0;i<52;i++){
          const u=wrap(t*1.86+random(i+403),1);
          bg.rect(x+45-u*144,y+139+random(i+813)*(4+u*10),2+random(i+127)*15,1+random(i+541)*1.9);
        }
        bg.fill();
      }
      bg.globalAlpha=.56+.44*warm;
      salute(x+56,y+71,age);
      bg.restore();
    }
    const rise=ease((age-.43)/.42);
    bg.globalAlpha=.76+.24*warm;
    bg.translate(80,landing);bg.scale(fit,fit);bg.translate(-50,-661);
    bg.drawImage(quayFamily(),50,542,235,183);
    bg.save();bg.translate(188,620+1.1*Math.sin(t*2));
    bg.rotate(1.85*(1-rise)+rise*(.57+.32*Math.sin(age*8.2)));
    bg.drawImage(wavingSleeve(),-18,-51,48,64);bg.restore();
    glow(bg,172,620,87,'#ffaa3954',warm);
    const scarf=cutout('scarf',55,26,(c,paint,edge)=>{
      paint('#ab4033','M54 9C35 4 34 17 20 12L0 11L6 18Q19 15 23 19Q43 22 54 12Z');
      edge('#f6ad63',1.4,'M52 9C35 6 34 19 20 13L4 13M15 14L16 20');
    });
    bg.save();bg.translate(126,584);bg.rotate(.14*Math.sin(t*3));bg.drawImage(scarf,-40,-7,41,19);bg.restore();
    bg.restore();
  }
  // Shore coordinates are in the painted plates, independent of street length.
  const grid={
    strait:{
      origin:1234,
      nodes:[[528,318,99],[531,243,45],[811,414,78],[690,455,67],[333,492,58],[1710,400,67],[1606,277,55],[1395,305,49],[1789,480,61],[1040,511,59],[258,411,93]],
      suspension:[[957,449,1116,430,1221,349],[1246,348,1347,448,1521,456],[1533,455,1555,469,1593,472]],
      piers:[[1221,1246,348,523],[1519,1533,456,504]],
      water:[[421,543],[239,543],[569,542],[812,542],[1234,536],[1519,534],[1708,536],[1885,545]]
    },
    quarter:{
      origin:1148,
      nodes:[[440,244,89],[685,309,66],[1326,560,70],[563,401,39],[222,269,62],[1872,231,52],[1762,362,54],[301,574,107],[1692,689,130],[423,612,87],[1540,606,58]],
      suspension:[[946,363,1042,352,1137,292],[1160,291,1278,359,1413,319],[1431,317,1466,356,1505,374]],
      piers:[[1137,1159,293,402],[1413,1431,319,399]],
      water:[[667,427],[524,425],[814,419],[1148,414],[1319,410]]
    },
    harbor:{
      origin:1042,
      nodes:[[442,301,82],[709,365,46],[1340,298,67],[1602,349,87],[1702,427,65],[295,478,63],[641,552,68],[1404,515,68],[944,523,47],[1121,515,41],[103,522,79],[1851,521,74]],
      suspension:[[795,436,937,425,1032,361],[1052,360,1132,421,1216,436]],
      piers:[[1032,1052,361,478]],
      water:[[650,593],[343,601],[1126,542],[923,542],[1044,537],[1409,554],[1580,558],[1754,567]]
    },
    station:{
      origin:951,
      nodes:[[951,219,85],[249,409,68],[82,352,75],[1652,398,69],[1807,340,72],[756,396,69],[191,315,60],[1702,314,57],[492,443,68],[1424,442,68],[1353,506,39]]
    },
    glass:{
      origin:965,
      nodes:[[220,116,101],[317,413,88],[500,475,58],[665,502,55],[962,439,73],[1223,477,66],[1593,385,94],[1658,497,65],[1693,539,40],[1327,174,73],[234,310,64],[223,551,53]]
    }
  };
  function ease(x){
    x=Math.max(0,Math.min(1,x));
    return x*x*(3-2*x);
  }
  function paintGrid(name){
    const a=images[name],plan=grid[name];
    return cutout('grid-'+name,a.width,a.height,(c,paint,edge)=>{
      // Repeated multiplication is a portable bright pass, including on
      // file:// where canvas readback is unavailable. No per-frame filters.
      c.drawImage(a,0,0);
      c.globalCompositeOperation='multiply';
      for(let j=0;j<3;j++)c.drawImage(a,0,0);
      c.globalCompositeOperation='lighter';
      for(const [x,y,r] of plan.nodes)glow(c,x,y,r,'#ff8b2b',.53);
      illuminateDistrict(c,name);
      if(plan.suspension){
        for(const [x0,y0,cx,cy,x1,y1] of plan.suspension){
          const count=Math.round((x1-x0)/10);
          const line='M'+x0+' '+y0+'Q'+cx+' '+cy+' '+x1+' '+y1;
          edge('#ff642826',5,line);edge('#f79254',1.35,line);
          for(let j=0;j<=count;j++){
            const u=j/count,v=1-u;
            const x=v*v*x0+2*u*v*cx+u*u*x1,y=v*v*y0+2*u*v*cy+u*u*y1;
            glow(c,x,y,6,'#ff7328',.77);
            c.fillStyle='#ffefa6';c.fillRect(x-1.1,y-1.3,2.3,2.7);
            if(j%2===1){
              const road=bridges[name].line;
              let i=2;while(i+2<road.length&&x>road[i])i+=2;
              const deck=road[i-1]+(x-road[i-2])*(road[i+1]-road[i-1])/(road[i]-road[i-2]);
              if(deck>y+9)edge('#fc934eaa',.92,'M'+x+' '+y+'V'+(deck-5));
            }
          }
        }
        for(const [left,right,y,base] of plan.piers){
          const span=right-left;
          for(const x of [left,right]){
            c.fillStyle='#ffb260';c.fillRect(x-1.5,y,3,base-y);
            c.fillStyle='#ff801c36';c.fillRect(x-5,y,10,base-y);
            glow(c,x,y,17,'#ff9634',.87);
            c.fillStyle='#fff2c5';c.fillRect(x-2,y-2.5,4,5);
          }
          c.fillStyle='#ffe698';c.fillRect(left,y+span*.64,span,2);
          glow(c,left+span*.5,y+span,span*2.3,'#ff6731',.39);
        }
      }
      if(name==='station'){
        // The two garlands sag progressively less as they approach the
        // departure clock. A second circuit follows the line to the platforms.
        for(const dir of [-1,1]){
          c.save();c.translate(951,0);c.scale(dir,1);
          const anchors=[[120,529],[329,484],[466,428],[598,392],[746,327],[841,265]];
          for(let j=1;j<anchors.length;j++){
            const [ax,ay]=anchors[j-1],[bx,by]=anchors[j];
            const n=Math.round((bx-ax)/14);
            for(let i=0;i<n;i++){
              const v=i/n;
              const x=ax+(bx-ax)*v,y=ay+(by-ay)*v+v*(1-v)*28;
              glow(c,x,y,13,'#ffaa39',.94);
              c.fillStyle='#ffebad';c.fillRect(x-1.5,y-1.5,3,3);
            }
          }
          c.restore();
        }
        c.strokeStyle='#ffb852';c.lineWidth=2;
        c.beginPath();c.arc(952,221,48,0,2*Math.PI);c.stroke();
        glow(c,952,221,106,'#ff9a202b');
      }
      if(name==='glass'){
        for(const x of [28,314,398,502,573,619,822,971,1440,1513,1650,1716]){
          const y=x<395?399:x<600?474:565;
          glow(c,x,y,38,'#84fbff',.64);
        }
        glow(c,1337,138,115,'#7db8e1',.67);
      }
    },.75);
  }
  // Illuminate a continuous central strip and two soft moving shoulders.
  // Steady states need a single blit, with no per-pixel processing.
  function feed(image,w,h,origin,radius,feather,strength){
    const k=image.width/w;
    const paint=(a,b,gain)=>{
      a=Math.max(0,a);b=Math.min(w,b);
      if(a>=b||gain<=0)return;
      bg.globalAlpha=gain;
      bg.drawImage(image,a*k,0,(b-a)*k,image.height,a,0,b-a,h);
    };
    const limit=Math.max(origin,w-origin);
    if(radius>=limit){paint(0,w,strength);return}
    paint(origin-radius,origin+radius,strength);
    for(let i=0;i<7;i++){
      const x=radius+feather*i/7,y=x+feather/7;
      const a=strength*ease(1-(i+.5)/7);
      paint(origin+x,origin+y,a);paint(origin-y,origin-x,a);
    }
  }
  function gridPower(s){
    return ease(((s.gridPower??.1)-.1)/.9);
  }
  function current(s,dx,t){
    const watts=gridPower(s);
    if(watts<.001)return;
    const name=skies[s.index],plan=grid[name],image=images[name];
    const width=image.width,height=image.height;
    const k=720/height;
    const ending=s.index===6&&s.restoreTime>=0;
    const reach=ending?ease((s.restoreTime-.46)/2.02):watts;
    const radius=reach*Math.max(plan.origin,width-plan.origin);
    bg.save();bg.translate(dx,0);bg.scale(k,721/height);
    bg.globalCompositeOperation='lighter';
    const strength=ending?.74*ease((s.restoreTime-.44)/.59):.52*ease(watts*2.95);
    feed(paintGrid(name),width,height,plan.origin,radius,179,strength);
    if(plan.water){
      const ripples=cutout('waterlight',84,193,c=>{
        for(let i=0;i<173;i++){
          const u=random(i+9273),x=34+(random(i+1196)-.5)*(24+u*32);
          c.globalAlpha=.14+.8*(1-u)*random(i+116);
          c.fillStyle=i%3===0?'#ffd982':'#ff762c';c.fillRect(x,u*190,random(i+42)*13+4,1+random(i+98)*2);
        }
      });
      for(const [x,y] of plan.water){
        if(dx+k*x< -50||dx+k*x>1330)continue;
        const value=strength*ease((radius-Math.abs(x-plan.origin)+118)/146);
        if(value<.014)continue;
        bg.globalAlpha=value*(.8+.19*Math.cos(t*2+x));
        bg.drawImage(ripples,x-43+5*Math.sin(t*2.31+x),y+3*Math.sin(t*2+x),84,187);
      }
    }
    bg.restore();
  }
  function gateCircuit(){
    return cutout('gateCircuit',1280,466,(c,paint,edge)=>{
      c.translate(640,0);
      for(const dir of [1,-1]){
        c.save();c.scale(dir,1);
        // Warm light follows the inlay and the mooring chain under the arch.
        edge('#ffc176',2,'M0 88Q-30 119 -77 129L-60 143L-50 183L0 201');
        edge('#f5893554',6,'M0 88Q-30 119 -77 129L-60 143L-50 183L0 201');
        c.strokeStyle='#ff9e50';c.lineWidth=1.7;c.beginPath();c.arc(0,147,37,Math.PI*.5,Math.PI*1.5);c.stroke();
        paint('#ffc867','M0 174Q-23 158 -31 132Q-18 131 -7 145L0 119Z');
        edge('#fff0c5',1.3,'M0 179L-19 155Q-10 157 -6 164L-8 140L0 154');
        edge('#e385485f',3,'M-664 39Q-574 97 -361 91L0 98');
        edge('#ffb363',1.35,'M-664 39Q-574 97 -361 91L0 98');
        edge('#be633b',1.6,'M-636 89Q-530 113 -313 110H-66');
        edge('#ffbd58',1.25,'M-644 104Q-544 122 -310 126L-83 131');
        edge('#ed9044',2,'M-660 158H-65');
        for(let i=0;i<17;i++){
          const x=-584+i*31,y=128-(x/584)**8*21;
          c.fillStyle='#fff4ae';c.fillRect(x+1,y+5,12,2.5);
          glow(c,x+7,y+6,14,'#fe621d97');
        }
        for(let i=2;i<49;i+=2){
          const x=-488+8.78*i,u=i/50,y=165+164*u*(1-u)+3*u;
          c.fillStyle='#ffee9a';c.fillRect(x-1.5,y-1.5,3,3);
          glow(c,x,y,11,'#ff8b33ec');
        }
        edge('#feb353',1.6,'M-509 247Q-445 157 -341 146M-570 188L-642 154');
        edge('#ff9740',2.2,'M-515 178L-518 314M-572 201L-579 313');
        for(const y of [142,176,327,353,432,455]){
          c.fillStyle='#de873c';c.fillRect(-587,y,97,1.5);
          for(let x=-578;x< -489;x+=19){
            glow(c,x+1.5,y+7,13,'#ff753d');
            c.fillStyle='#fff394';c.fillRect(x,y+6,3,3);
          }
        }
        glow(c,-541,350,138,'#ff712239');glow(c,-535,194,110,'#ff733858');
        glow(c,-451,217,76,'#ff602985');glow(c,-617,256,84,'#ff59236e');
        c.restore();
      }
      glow(c,0,147,125,'#ff772b64');glow(c,0,147,48,'#ff85368c');
    },1.25);
  }
  function tideLights(){
    return cutout('surf',252,151,(c)=>{
      for(let i=0;i<1060;i++){
        const x=2*random(i+638)-1,y=147*random(i+311);
        c.globalAlpha=(1-.6*y/151)*(1-x*x)*random(i+86);
        c.fillStyle=i%3?'#ff8d33':'#fffba6';
        c.fillRect(117+103*x,y,19*random(i+68)+1,.6+1.25*random(i+32));
      }
    });
  }
  function ignition(s,t,x){
    const at=s.restoreTime;
    if(!(at>0))return;
    const route=ease((at-.09)/1.06),charge=ease(at/.26);
    bg.save();bg.translate(x,0);bg.globalCompositeOperation='lighter';
    const bloom=Math.exp(-((at-.32)**2)/.034);
    glow(bg,0,149,180,'#ff9236',.58*bloom);
    glow(bg,0,149,54,'#ffdb79',bloom*.47);
    bg.save();bg.translate(-640,0);
    feed(gateCircuit(),1280,466,640,640*route,70,.78*charge);
    bg.restore();
    for(const dir of [-1,1]){
      const u=ease((at-.21)/.78),px=(49+439*u)*dir;
      const py=168+158*u*(1-u)-3*u;
      if(u>0&&u<1)glow(bg,px,py,36,'#ffd276',Math.sin(u*Math.PI));
      const v=ease((at-.8)/.56);
      if(v>0&&v<1)glow(bg,dir*535,178+279*v,94,'#ff8c42',Math.sin(v*Math.PI)*.82);
    }
    // Chopped highlights collected below the walking deck. A shadowed strip
    // between the water and the pier keeps the playable surface legible.
    const light=ease((at-1.06)/1.06);
    for(let side=-1;side<=1;side++){
      const x1=side*510;
      glow(bg,x1,598,144,'#ff812d',light*.16);
      bg.globalAlpha=light*(.54+.08*Math.sin(2.83*t+side));
      for(let i=0;i<6;i++){
        const v=7*Math.sin(t*2.44+i*1.37+side*1.93);
        bg.drawImage(tideLights(),0,i*50,504,50,x1-136+v,550+i*32,266,32);
      }
    }
    bg.restore();
  }
  // Lit offices follow the painted skyline. Each tuple is one bank of
  // windows, in pixels rather than simulation coordinates.
  const windowBanks={
    harbor:[[1119,340,2,4],[1171,315,2,5],[1203,344,2,3],[1265,305,3,4],[1287,308,2,5],[1377,300,2,6],[1416,243,3,8],[1446,215,4,11],[1471,232,2,9],[1493,274,2,6],[1519,305,3,6],[1569,275,2,6],[1612,227,2,10],[1440,407,3,4],[406,344,3,4],[325,345,4,4],[233,338,4,5],[477,391,3,3],[515,408,3,3],[468,415,3,3]],
    strait:[[1349,365,2,6],[1380,319,2,5],[1426,251,3,9],[1465,332,3,6],[1506,273,2,7],[1560,316,3,6],[1646,274,3,8],[1697,317,2,4],[1791,240,3,9],[1830,227,3,9],[1876,196,5,13],[387,412,3,3],[205,375,3,3],[610,456,3,3],[875,450,3,3],[170,405,3,3]],
    quarter:[[299,341,3,4],[226,302,3,4],[333,385,3,3],[478,341,4,5],[510,380,4,3],[638,355,4,3],[1349,304,3,4],[1384,281,2,5],[1481,240,3,7],[1563,236,3,7],[1657,210,3,8],[1786,221,3,6],[1865,162,3,10]],
    glass:[[756,470,2,3],[786,476,3,4],[1260,457,3,5],[1285,390,2,9],[1387,393,3,6],[1446,375,2,6],[1486,387,2,6],[1639,315,3,7],[1698,356,2,4]]
  };
  function illuminateDistrict(c,name){
    if(!windowBanks[name])return;
    for(const [x,y,cols,rows] of windowBanks[name]){
      const hue=x%4?'#ffad57':'#48ceff';
      glow(c,x+cols*3,y+rows*4,12+7*cols,hue,.39);
      for(let i=0;i<cols*rows;i++){
        if(random(i*39+x)<.31)continue;
        const u=x+(i%cols)*6.6,v=y+Math.floor(i/cols)*8;
        c.fillStyle=i%4===1?'#ffebc3':hue;c.fillRect(u,v,2.8,3.8);
      }
    }
  }
  function gridSurge(s,t,dx){
    const u=s.restoreTime;
    if(!(u>.41))return;
    const k=720/809;
    bg.save();bg.translate(dx,0);bg.scale(k,721/809);
    const active=ease((u-.49)/.84);
    // Two old searchlights find the clear sky as its cable comes back on.
    const warmth=ease((u-.8)/1.42);
    for(const side of [-1,1]){
      const beam=side<0?934:1267,base=side<0?517:510;
      shaft(beam,base,Math.PI+side*(.16+warmth*.57+.12*Math.sin(t*.61)),580,46,'#fbb46a',.47*warmth);
    }
    bg.globalCompositeOperation='lighter';
    const first=Math.exp(-((u-.79)**2)/.064);
    if(first>.005){
      glow(bg,1042,371,133,'#ff993e',first*.31);
      glow(bg,1042,367,46,'#ffd891',first*.46);
    }
    if(active>0&&active<1){
      for(const [x0,y0,cx,cy,x1,y1] of grid.harbor.suspension){
        const a=x0<900?1-active:active,b=1-a;
        const x=b*b*x0+2*a*b*cx+a*a*x1,y=b*b*y0+2*a*b*cy+a*a*y1;
        glow(bg,x,y,45,'#ffb74e',Math.sin(active*Math.PI)*.56);
        glow(bg,x,y,15,'#ffe892',Math.sin(active*Math.PI));
      }
    }
    bg.restore();
  }
  // Static ink glazing, sampled at each building's exact height. Only the
  // opacity follows the power. Stretch two identical columns horizontally
  // instead of shading a screen-sized gradient as each block slides in.
  function storefrontWash(y){
    return cutout('wash-'+y,2,720-y,c=>{
      const ink=c.createLinearGradient(0,-26,0,689-y);
      ink.addColorStop(0,'#04163341');ink.addColorStop(1,'#051128a0');
      c.fillStyle=ink;c.fillRect(0,0,2,720-y);
    },1);
  }
  // Windows are relit behind the people, never painted over their faces.
  function interior(section){
    return cutout('window'+section,400,225,(c)=>{
      const sx=(section%2)*836,sy=Math.floor(section/2)*470;
      c.drawImage(images.facades,sx,sy,836,470,0,0,400,225);
      c.globalCompositeOperation='multiply';
      for(let j=0;j<3;j++)c.drawImage(images.facades,sx,sy,836,470,0,0,400,225);
      c.globalCompositeOperation='lighter';
      if(section===0){
        glow(c,122,45,85,'#6bdeff89');glow(c,295,45,83,'#8dd9ff88');
      }else if(section===1){
        for(const px of [69,195,323]){
          glow(c,px,81,84,'#ff812858');glow(c,px+13,91,37,'#ffa64d86');
        }
      }else if(section===2){
        glow(c,55,50,48,'#ff4020a2');glow(c,349,56,48,'#ff5411af');
        glow(c,240,144,92,'#ffc93d4b');
      }else glow(c,307,47,95,'#ffcd77aa');
    },1.5);
  }
  function cabinGlow(){
    return cutout('cabin',800,184,(c)=>{
      for(const x of [224,326,414,505,640,729]){
        glow(c,x,78,44,'#ff92348f');
        c.fillStyle='#ffe49d87';c.fillRect(x-31,63,62,2);
      }
    },1.25);
  }
  function addLight(image,x,y,w,h,power){
    bg.save();bg.globalCompositeOperation='lighter';
    bg.globalAlpha=power;bg.drawImage(image,x,y,w,h);bg.restore();
  }
  // Moving, non-interactive silhouettes sit on the far side of the walkway.
  const rainPoints=Array.from({length:84},(_,i)=>({
    u:random(i+787),depth:random(i+46),phase:random(i+118),speed:.88+.46*random(i)
  }));
  function details(s,cam,t,dx,near=0,sink=0){
    const zone=s.index;
    if(wetLight&&(zone===0||zone===1||zone===5||zone===6)){
      // Rain strikes are fixed to the same shore projection as the water.
      // Distant ripples are flatter, small and dimmer. Batch in one path.
      const market=zone===1,far=zone>4;
      const plate=images[skies[zone]],k=720/plate.height;
      bg.save();bg.translate(dx,sink);bg.scale(k,k);
      bg.strokeStyle=market?'#f4bd7482':'#c1e8f06a';bg.lineWidth=.78;bg.beginPath();
      for(const point of rainPoints){
        const phase=wrap(point.phase+t*point.speed,1);
        if(phase>.74)continue;
        const x=market?596+point.u*663:point.u*1942;
        if(dx+k*x< -16||dx+k*x>1296)continue;
        const depth=point.depth;
        const y=market?439+depth*50:far?(x<827?616:565)+depth*176:541+depth*235;
        const r=(2+phase*13)*(depth*.86+.58)*(market?.47:1);
        bg.moveTo(x-r,y);
        bg.bezierCurveTo(x-r*.5,y-1.2*phase,x+r*.7,y-1.4*phase,x+r,y);
        if(phase<.45){bg.moveTo(x-r*.7,y+1.37);bg.lineTo(x+r*.42,y+1.37)}
      }
      bg.stroke();bg.restore();
    }
    bg.save();bg.translate(0,near);
    if(zone===1)market(stillAir?4.1:t,cam,(s.p?.x??0)-cam,s.level.hooks||[],near);
    if(zone===2)switchyard(cam,t,dx,gridPower(s));
    if(zone===3)tollhouse(cam,t,tollAnchor(s,cam));
    if(zone===2||zone===3)trackWatch(s,cam,stillAir?2.1:t);
    bg.restore();
    if(zone===4)garden(cam,t,near);
  }
  // Keep the station dial in the gap between the two rail anchors. Its gold
  // rim should never merge with the gold handle when boarding either end.
  function skylineTravel(s,cam){
    // Boss cameras can lean past either street edge during a duel.
    const turn=Math.max(0,Math.min(1,cam/Math.max(1,(s.level.link?.start??s.level.width)-1280)));
    // Frame the first grapple between the lit greeting and the beacon.
    // A long street passes its first shore before the second one opens.
    const cut=boroughs.second[s.index]?.cut;
    if(s.index===0)return .16+.5*Math.min(1,turn/cut);
    if(cut)return Math.min(1,turn/(cut+.035));
    return s.index===3?1-turn:turn;
  }
  // Landmarks are measured on the source panoramas, not in level units.
  // Probe the dome, drum and minarets separately. A chimney at the edge of
  // the view is too small to cue the score, even when it happens to be lit.
  function mosque(x,y,w,h,spire,towers,gain=1){
    const probes=[[x,y+h*.23,.22],[x-w*.28,y+h*.5,.13],[x+w*.28,y+h*.5,.13],[x,y+h*.8,.12]];
    for(const tower of towers){
      const weight=.20/towers.length;
      probes.push([tower,spire+10,weight],[tower,y+h*.52,weight]);
    }
    return {x,y,w,h,spire,probes,gain};
  }
  const mosques={
    strait:[mosque(765,354,76,46,310,[670,698,847,871])],
    quarter:[mosque(682,278,66,47,249,[578,590,626,750,771]),
      mosque(261,231,53,39,193,[198,213,307,327],.69),
      mosque(1327,495,79,88,454,[1260],.82)],
    station:[mosque(770,365,91,61,356,[702,720,845,879],.79)],
    glass:[mosque(980,409,62,44,397,[920,930,1049,1071],.82)],
    harbor:[mosque(706,331,60,36,303,[619,655,746,771])]
  };
  const exposed=new Float32Array(16);
  // The tie-offs are surveyed on each painting, not the generated
  // skyline probes used by the score. Hang short mahyas above the dome.
  const spans={
    strait:[698,315,849,337,'STAY WIRED'],
    quarter:[626,243,751,261,'GO DARK'],
    harbor:[659,297,746,306,'RESET']
  };
  // Small filament alphabet. Dots have a hot core and a separate halo,
  // so the name stays legible even on the brighter harbour sunset.
  const filaments={
    ' ':[0,0,0,0,0,0,0],T:[31,4,4,4,4,4,4],Y:[17,17,10,4,4,4,4],
    W:[17,17,17,21,21,27,17],I:[31,4,4,4,4,4,31],D:[30,17,17,17,17,17,30],
    G:[14,17,16,23,17,17,14],O:[14,17,17,17,17,17,14],K:[17,18,20,24,20,18,17],
    S:[15,16,16,14,1,1,30],E:[31,16,16,30,16,16,31],
    L:[16,16,16,16,16,16,31],A:[14,17,17,31,17,17,17],
    M:[17,27,21,21,17,17,17],H:[17,17,17,31,17,17,17],
    U:[17,17,17,17,17,17,14],Z:[31,1,2,4,8,16,31],
    R:[30,17,17,30,20,18,17],N:[17,25,25,21,19,19,17]
  };
  function mahyaArt(name){
    const [a,b,x,y,text]=spans[name];
    const w=x-a,h=y-b;
    return cutout('mahya-'+name,w+20,59,(c,p,l)=>{
      c.translate(10,10);
      // Two copper catenaries. The upper one takes the weight; the
      // lower cord dampens the paper lanterns in the crosswind.
      const tie=u=>h*u+14*u*(1-u);
      const row=h*.5+9,pitch=name==='harbor'?1.96:2.03;
      const first=w*.5-(text.length*7-3)*pitch*.5;
      const cable='M0 0Q'+w*.5+' '+(h*.5+7)+' '+w+' '+h;
      l('#18172ae0',1.43,cable);l('#e9b47e95',.54,cable);
      for(let i=0;i<text.length;i++){
        if(text[i]===' ')continue;
        const ax=first+(7*i+2)*pitch;
        const eye=tie(ax/w);
        l('#211725e8',.83,'M'+ax+' '+eye+'V'+row);
        l('#ffc275ba',.5,'M'+(ax+.45)+' '+eye+'V'+row);
        c.fillStyle='#efa96d';c.fillRect(ax-1,eye-.71,2,1.42);
      }
      l('#3c2338c4',.78,'M'+first+' '+row+'h'+(text.length*7-3)*pitch);
      const lamp=(u,v,hot)=>{
        c.fillStyle=hot?'#fff2c9':'#bdfbff';
        c.beginPath();c.arc(u,v,hot?.89:.71,0,Math.PI*2);c.fill();
      };
      const spanY=row+3*pitch;
      // Shaded behind each lit letter, never a rectangular title panel.
      for(let i=0;i<text.length;i++){
        if(text[i]===' ')continue;
        const x=first+7*i*pitch;
        glow(c,x+2*pitch,spanY,17,'#2c1629',.72);
        glow(c,x+2*pitch,spanY,11,'#d35723',.55);
      }
      for(let i=0;i<text.length;i++){
        if(text[i]===' ')continue;
        const pattern=filaments[text[i]];
        for(let j=0;j<7;j++)for(let k=0;k<5;k++)if(pattern[j]&(16>>k)){
          const x=first+(7*i+k)*pitch,y=row+j*pitch;
          glow(c,x,y,2.56,'#ffa33c',.68);lamp(x,y,true);
        }
      }
      for(const side of [-1,1]){
        const extent=first-7;
        const cord=side===1?h:0;
        const count=Math.ceil(extent/4);
        const end=spanY-2;
        c.save();c.translate(side===1?w:0,0);c.scale(-side,1);
        l('#321e2bd9',.63,'M0 '+cord+'Q'+extent*.32+' '+(end-1)+' '+extent+' '+end);
        for(let j=0;j<count;j++){
          const u=j/count,dx=extent*(.64*u*(1-u)+u*u),dy=cord*(1-u)**2+2*u*(1-u)*(end-1)+end*u*u;
          glow(c,dx,dy,3.8,'#46d6ff',.56);lamp(dx,dy,false);
        }
        for(const [dx,dy] of [[0,-2],[-2,0],[0,2],[2,0]])lamp(extent+dx,end+dy,true);
        glow(c,0,cord,6,'#ffab46',.7);lamp(0,cord,true);
        c.restore();
      }
    },3);
  }
  function mahya(name,dx,scale,t,power){
    const span=spans[name];if(!span)return;
    const [a,b,x,y]=span;
    if(dx+x*scale<0||dx+a*scale>1280)return;
    bg.save();bg.globalAlpha=.88+.095*power+.021*Math.sin(t*1.79);
    bg.drawImage(mahyaArt(name),dx+(a-10)*scale,(b-10)*scale,(x-a+20)*scale,59*scale);
    if(wetLight){
      // Borrowed amber on the dome's wet cap. The harbour's waterline
      // is hidden by the moored boat, so only the open shores reflect it.
      const center=dx+(a+x)*.5*scale;
      glint(center,((b+y)*.5+34)*scale,20*scale,'gold',.23);
      if(name!=='harbor'){
        const water=(name==='strait'?537:418)*scale;
        bg.globalCompositeOperation='lighter';bg.globalAlpha=.21+.04*Math.sin(t*1.9);
        bg.drawImage(scintillation('gold'),center-37*scale,water,74*scale,89*scale);
      }
    }
    bg.restore();
  }
  function sightline(s,cam,dx,k,m){
    const samples=m.probes,xc=dx+m.x*k,yc=m.y*k;
    if(xc<0||xc>1280)return 0;
    const left=xc-136,right=xc+136,near=yc-77,far=yc+95;
    exposed.fill(1);
    function screen(x,y,w,h,opacity=1){
      if(x>right||x+w<left||y>far||y+h<near)return;
      for(let i=0;i<samples.length;i++){
        const a=dx+samples[i][0]*k-x,b=samples[i][1]*k-y;
        const cover=Math.max(0,Math.min(1,.5+Math.min(a,w-a,b,h-b)/18));
        exposed[i]=Math.min(exposed[i],1-opacity*cover);
      }
    }
    const lift=s.p?.frameLift||0,z=s.p?.frameScale||1;
    function world(x,y,w,h,opacity){
      screen(640+(x-cam-640)*z,(y+lift)*z,w*z,h*z,opacity);
    }
    for(const b of s.level.platforms){
      const d=(b.y+lift-75/z)*(b.thin?.051:.087);
      world(b.x,b.y-d,b.w,b.thin?34+d:b.kind==='train'?168+d:b.kind==='steel'||b.kind==='dock'?57+d:720);
    }
    for(const a of s.rides||[]){
      if(a.goneUntil)continue;
      const h=a.kind==='tram'?158:a.kind==='skiff'?64:a.kind==='winch'?68:38;
      world(a.x,a.y,a.w,h);
      if(a.kind==='winch')world(a.x+a.w*.5-30,a.y-211,95,211,.7);
    }
    for(const q of s.cargo||[]){
      if(q.openAt==null)world(q.x-74,q.y+21,148,103,.88);
    }
    for(const a of s.level.streetLamps||[])world(a.x-21,a.y-210,42,75,.96);
    for(const a of s.level.hooks||[]){
      if(a.track==null||s.nearHook===a&&!s.nearRail)world(a.x-25,a.y-78,50,94,.74);
    }
    if(s.p)world(s.p.x-37,s.p.y-150,74,151,.9);
    for(const e of s.enemies||[]){
      if(e.hp<=0)continue;
      const r=e.stats.r,h=e.stats.height;
      world(e.x-r,e.y-h,r*2,h,.9);
    }
    if(s.index<2){
      for(let i=0;i<6;i++){
        const x=(i===0?-185:1600+i*713)-cam*.46;
        if(x>right||x<left-545)continue;
        const w=i===0?424:263+random(i)*245;
        const y=i===0?79:Math.max(735-w*1.5,64+random(i*66)*295);
        // The façade image includes a transparent border on both sides.
        screen(x+w*.215,y+w*.27,w*.56,w*1.21,.9);
        screen(x+w*.334,y+w*.17,w*.3,w*.143,.84);
      }
    }
    if(s.index===5){
      // The crane cabins on the last pier pass in front of the old city.
      const shift=cam*.36;
      for(let i=Math.floor((shift-561)/1310);i*1310-shift<1635;i++){
        const left=i%2!==0,x=i*1310-shift+(left?325:0);
        if((left&&x<0)||(!left&&x< -560))continue;
        screen(x+(left?-193:49),left?253:216,left?145:169,110,.87);
      }
    }
    if(s.index===6){
      const gate=gateCenter(s,cam);
      screen(gate-590,94,105,422);screen(gate+485,94,105,422);
      screen(gate-488,178,69,93,.9);screen(gate+419,178,69,93,.9);
    }
    let amount=0;
    for(let i=0;i<samples.length;i++)amount+=exposed[i]*samples[i][2];
    return Math.min(1,Math.max(0,(amount-.40)/.54))*m.gain*
      Math.max(0,Math.min(1,(xc-88)/249,(1192-xc)/245));
  }
  function landmark(s,cam=0){
    if(!s?.level)return 0;
    if(s.level.link&&cam>s.level.link.origin-4400){
      cam-=s.level.link.origin;
      if(cam<-2980)return 0;
      s=nextView(s);
    }
    const mark=[null,.375,null,.28,.55,null,.11,null,null,.62][s.index];
    if(!mark)return 0;
    const q=skylineTravel(s,cam);
    const frame=s.index<7?seaFrame(s.index,q):null;
    const x=frame?frame.dx+mark*frame.w:mark*1640-360*q;
    const cut=boroughs.second[s.index]?.cut,turn=cam/Math.max(1,(s.level.link?.start??s.level.width)-1280);
    return ease(Math.max(0,Math.min(1,(640-Math.abs(x-640))/410)))*(cut?ease((cut+.03-turn)/.05):1);
  }
  // A narrow opening in the rain clouds behind the old neighbourhoods.
  // Geometry is in the same source pixels as the panorama. Cut the light out
  // around the lead roofs, spires and iron glazing, not over the masonry.
  const dawn={
    strait:{x:764,y:357,w:29,h:22,pearl:'#a6d9ff',amber:'#ff9d63',
      spires:[[673,309,344],[698,312,346],[848,335,369],[871,337,370]],
      cut:'M575 386L607 379L634 379L658 387L687 388L715 397L723 373L730 385L742 380L792 383L803 385L806 373L815 392L842 405L861 416L903 433L1000 439V462H575Z'},
    quarter:{x:683,y:280,w:25,h:19,pearl:'#aaccff',amber:'#ff9757',
      spires:[[579,247,275],[592,255,280],[626,242,269],[750,261,283],[770,256,280]],
      cut:'M486 286L504 281L520 298L546 282L564 307L591 317L636 311L651 297L656 303L708 301L716 294L722 309L741 315L757 323L787 330L842 339L895 350V390H486Z'},
    station:{x:770,y:373,w:22,h:19,pearl:'#99d8ff',amber:'#ffc094',
      spires:[[702,346,367],[720,333,360],[847,341,369],[880,346,377]],
      cut:'M559 407H711L738 393L749 388H793L821 417L829 436H883L930 458V486H559Z M601 400Q649 310 766 289L809 278V230H573Z',
      glass:'M664 285V470M745 286V456M827 285V478M908 298V470M664 407H942M671 348H942M721 311H942'},
    glass:{x:981,y:411,w:23,h:16,pearl:'#72e4ff',amber:'#f8b688',
      spires:[[921,379,401],[929,374,399],[1052,390,415],[1073,399,420]],
      cut:'M840 308H916Q887 379 893 473L943 441L959 426H1006L1035 454L1072 473L1126 449H1180V499H840Z',
      glass:'M1016 311Q1005 406 1007 481M1119 300Q1107 383 1111 498M900 328L1143 311'},
    harbor:{x:708,y:332,w:23,h:16,pearl:'#f6c4c7',amber:'#ff9f54',
      spires:[[620,296,324],[659,295,322],[746,305,333],[772,301,329]],
      cut:'M531 346H589L610 361L645 358L662 362L684 346H733L748 363L772 374L811 378L875 375V404H531Z'}
  };
  // Reusable low-frequency, billowed light. Made once, not sampled from the
  // image, so even a local file opened directly in Safari needs no readback.
  function cloudBank(){
    return cutout('cirrus',146,57,c=>{
      const image=c.createImageData(146,57);
      const field=new Float32Array(64*64);
      for(let i=0;i<field.length;i++)field[i]=random(i+61);
      function haze(x,y){
        const a=x|0,b=y|0,i=(a+b*64)&4095,k=ease(x-a),j=ease(y-b);
        return (1-j)*(field[i]*(1-k)+k*field[(i+1)&4095])+j*(field[(i+64)&4095]*(1-k)+k*field[(i+65)&4095]);
      }
      let i=0;
      for(let y=0;y<57;y++)for(let x=0;x<146;x++){
        const a=x/12,b=y/5+1.15*Math.sin(x*.035),n=haze(a,b)*.52+haze(a*2,b*2)*.3+haze(a*4,b*4)*.18;
        const u=(x-73)/72,v=(y-37)/36;
        const edge=ease(1-u*u)*ease(Math.min(1-v*v, (56-y)/19));
        image.data[i++]=image.data[i++]=image.data[i++]=255;
        image.data[i++]=255*edge*(.45+.55*ease(n*2.8-.96));
      }
      c.putImageData(image,0,0);
    },1);
  }
  function lightBank(name){
    const {x,y,w,h,pearl,amber,spires,cut,glass}=dawn[name];
    return cutout('dawn-'+name,438,171,(c,paint,edge)=>{
      c.translate(219-x,109-y);
      c.globalCompositeOperation='lighter';
      c.save();c.translate(x+32,y-22);c.scale(1,.57);
      glow(c,0,0,169,pearl,.51);c.restore();
      c.save();c.translate(x-12,y+6);c.scale(1,.37);
      glow(c,0,0,185,amber,.75);c.restore();
      c.globalCompositeOperation='destination-in';
      c.drawImage(cloudBank(),x-219,y-109,438,171);
      c.globalCompositeOperation='destination-out';paint('#000',cut);
      c.beginPath();c.ellipse(x,y+h,w,h,0,Math.PI,2*Math.PI);c.fill();
      c.fillRect(x-w,y+h,w*2,27);
      for(const [sx,top,rim] of spires){
        paint('#000','M'+sx+' '+top+'l4 '+(rim-top)+' 1.5 55h-11l1.5 -55Z');
      }
      if(glass)edge('#000',name==='station'?4:5,glass);
      c.globalCompositeOperation='lighter';
      // Thin lead rims and a warm bloom on the galleries.
      c.strokeStyle=pearl+'a8';c.lineWidth=.86;c.beginPath();
      c.ellipse(x,y+h,w-.6,h-.3,0,Math.PI*1.52,Math.PI*1.91);c.stroke();
      glow(c,x,y+h+6,24,'#ff8c38',.24);
      for(const [sx,top,rim] of spires){
        glow(c,sx,rim+14,13,'#ff9c48',.45);
        edge('#ffe3b990',.9,'M'+(sx-3)+' '+rim+'h6');
      }
    },1);
  }
  function backlight(name,dx,t,power){
    const {x,y}=dawn[name],k=720/images[name].height;
    bg.save();bg.translate(dx,0);bg.scale(k,721/images[name].height);
    bg.globalCompositeOperation='lighter';
    bg.globalAlpha=.39+.043*power+.032*Math.sin(t*.34);
    bg.drawImage(lightBank(name),x-219,y-109);bg.restore();
  }
  // Positions are in the original panorama or house coordinate systems.
  // Each figure rounds the edge of the room. Head leads the shoulders;
  // the near sleeve passes over the lapel as the far hand drops behind it.
  function windowWalker(yaw=0,step=0,variant=0){
    const c=bg,{sin,cos,abs}=Math,ink='#1c1423',orange='#e39350';
    const front=sin(yaw),dir=cos(yaw),head=cos(yaw+.32*front*front);
    if(window.RainPier?.loaded){
      c.save();c.translate(0,-32+.8*cos(step*2));c.scale((dir<0?-1:1)*(1-.17*abs(front)),1);
      RainPier.coat(c,variant?2:3,step*.43,.51,.049*front);
      c.restore();return;
    }
    const spread=7.3+4.3*abs(front);
    const coat=variant?'#243141':'#582930';
    function shape(color,...v){
      c.beginPath();c.moveTo(v[0],v[1]);
      for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
      c.closePath();c.fillStyle=color;c.fill()
    }
    function line(a,b,x,y,w,color){
      c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.strokeStyle=color;c.lineWidth=w;c.stroke()
    }
    function arm(side){
      const d=side*dir,f=side*front;
      const x=-f*10,y=-21+1.4*d,
          ex=x+dir*(Math.sin(step)*side*5-2)-f*2,ey=y+11,
          hand=ex+dir*(4+Math.sin(step)*side*6),hy=ey+10;
      line(x,y,ex,ey,9,ink);line(ex,ey,hand,hy,7,ink);
      line(x+1.2,y-1.2,ex+1,ey,3,d>0?coat:'#372133');
      line(ex+1,ey,hand+1,hy,2.5,'#4c2731');
      line(x+1,y-3,x+3,y,1.3,orange);line(ex,ey+1,hand-1,hy-2,1,'#a45437')
    }
    c.save();c.lineCap=c.lineJoin='round';
    arm(dir<0?1:-1);
    shape(ink,-spread,9,-spread-1,-17,-spread,-23,-3,-28,-3,-33,4,-33,5,-27,spread,-23,spread+1,11);
    shape(coat,-spread+1,-21,-3,-26,spread-1,-22,spread,1,dir*3,-4,-spread+2,4);
    const q=dir*(spread-3);
    if(front>=0){
      shape('#b76337',-5,-25,4,-24,q,-15);
      line(q,-17,dir*6,4,1.5,ink);
      for(let j=0;j<3;j++)line(q,-14+j*4,q+.7,-14+j*4,1.1,orange)
    }else line(0,-20,-dir*1.5,-1,1,ink);
    line(-6,-24,-1,-21,3,'#802c29');line(-4,-25,6,-24,1.6,orange);
    c.save();c.translate(head*1.9,-38+cos(step)*.42);
    c.fillStyle=ink;c.beginPath();c.ellipse(0,-1,8.2,10,0,0,Math.PI*2);c.fill();
    if(variant){line(-head*5,-9,-head*7,-12,7,ink);line(-head*5,-12,-head*6,-13,1,orange)}
    const w=2+4*(1-Math.abs(head)),nx=6.3*head;
    if(front>-.87){
      shape('#995236',nx-w,-4,nx+w,-3,nx+w*.94,4,nx,7,nx-w,3);
      shape('#ce7d3c',nx,-2,10.6*head,1,nx,2);
      line(nx-w*.78,-1,nx-.45,-1.4,1.4,ink);
      line(nx+.63,-1,nx+w*.78,-1.6,1.35,ink)
    }
    line(-5,-7,0,-10,1.1,'#b06139');line(1,-10,6,-6,1.2,'#e48647');
    c.restore();arm(dir<0?-1:1);c.restore()
  }

  function courierHull(){
    return cutout('courier',94,36,(c,paint,edge)=>{
      paint('#0b1426','M8 15L4 4H8L15 14L45 16L50 10L59 9L61 12Q76 10 81 22Q77 30 52 26L43 21L12 17L9 22H7Z');
      paint('#294662','M14 14L46 15L50 10L59 9L62 12L69 12L42 18Z');
      paint('#86adb9','M70 14Q76 15 79 20H71ZM62 14H68L69 20H62Z');
      paint('#dda15f','M46 20L71 23L63 24L53 24Z');
      edge('#09131f',1.7,'M54 10V6M53 25L50 31M69 26L67 31M44 31H74L78 29');
      edge('#9ba7a7',.66,'M11 14L43 16M51 10L59 10M63 12H70L74 14');
      c.fillStyle='#ffe2a4';c.fillRect(76,23,3,1.2);
    });
  }
  function courier(t,dx){
    const x=wrap(1000+t*54+dx*.48,2100)-94;
    if(x< -52||x>1332)return;
    const y=128+19*Math.sin(t*.48)+4*Math.cos(1.7*t);
    const hull=courierHull();
    bg.save();bg.translate(x,y);bg.scale(.81,.81);bg.rotate(.043+.02*Math.cos(t));
    bg.globalAlpha=.85;bg.drawImage(hull,-54,-17,94,36);
    const blade=9+34*Math.abs(Math.sin(t*15.2));
    bg.fillStyle='#0d1b2c';bg.fillRect(-blade,-12,blade*2,1.8);
    bg.fillStyle='#87a4ab';bg.fillRect(blade-6,-12,6,.78);
    bg.globalAlpha=.47;bg.fillRect(-45,-11,90,.76);
    bg.translate(-44,-2);bg.rotate(t*22);bg.fillRect(-6,-.72,12,1.44);
    bg.globalAlpha=.82;bg.fillStyle=wrap(t,1.4)<.17?'#ff806a':'#a83738';bg.fillRect(-1.3,-1.3,2.6,2.6);
    bg.restore();
  }
  function teaSigns(){
    return cutout('teaSigns',136,72,(c,paint,edge)=>{
      c.font='bold 14px Georgia';c.textAlign='center';
      for(let j=0;j<3;j++){
        const face=c.createLinearGradient(0,0,136,8);
        const enamel=j===1?['#0d1b2b','#17535a','#1c3941','#102034']:['#2e1422','#6a2431','#561f2c','#361326'];
        enamel.forEach((tone,k)=>face.addColorStop(k/3,tone));
        c.fillStyle=face;c.fillRect(0,0,136,24);
        paint('#ffdd9b13','M30 0H66L57 24H19ZM71 0H73L62 24H60Z');
        edge('#180e1b',1.5,'M1 1H135V23H1ZM33 2V22');
        edge('#ba8056',.85,'M3 8L7 3H31M3 16L7 21H29M35 3H127L133 9M36 21H126L133 15M32 5V19');
        edge('#edd495',.8,'M6 11L8 13L6 15L4 13ZM129 11L131 13L129 15L127 13ZM7 3H16M118 21H125');
        c.fillStyle='#120d20';c.fillText(j===1?'MOON TEA':'TULIP INN',79,18);
        c.fillStyle=j===1?'#c1f9df':'#ffe0a7';c.fillText(j===1?'MOON TEA':'TULIP INN',78,17);
        if(j===1)paint('#a7ded8','M22 4Q13 11 25 18Q10 20 12 10Q13 5 22 4');
        else edge('#ffbf79',1.5,'M18 19V14Q12 13 11 6L16 10L18 5L20 10L25 6Q24 13 18 14');
        c.translate(0,24);
      }
    });
  }
  function houseLife(x,y,w,t,i){
    if(x+w*.63<0||x+w*.30>1280)return;
    bg.save();bg.translate(x,y);bg.scale(w/448,w/448);
    // Clip each pedestrian to the amber panes, leaving the posts intact.
    for(let j=0;j<2;j++){
      const clock=t+i*2.8+j*4.7,u=.5+.69*Math.sin(clock*(j?.69:.54));
      if(u<-.19||u>1.19)continue;
      const sy=j?284:156,ax=j?177:180;
      bg.save();bg.beginPath();bg.rect(ax,sy,23,50);bg.rect(207,sy,24,50);bg.clip();
      const angle=clock*(j?.69:.54);
      const yaw=Math.atan2(Math.sin(angle)*.42,Math.cos(angle));
      bg.translate(ax+53*u,sy+49+Math.sin(clock*5));
      bg.scale(.83,.83);bg.globalAlpha=.81;
      windowWalker(yaw,clock*5,j);bg.restore();
    }
    // Twin printed slides behind a brass shop fascia. Roll the sheet
    // vertically instead of flipping the words or pulsing the light.
    const roll=teaSigns();
    const cycle=wrap(t*.26+i*.51,2),r=Math.max(0,(cycle%1-.86)/.14);
    bg.globalAlpha=.96;bg.fillStyle='#171220';bg.fillRect(138,478,143,26);
    bg.fillStyle='#b68858';bg.fillRect(139,479,141,24);
    bg.drawImage(roll,0,48*(Math.floor(cycle)+r*r*(3-2*r)),272,48,141,481,137,20);
    bg.restore();
  }
  // Quiet weather on the near houses: chimney smoke leaning with the rain,
  // breathing paper lanterns, gutter drips and a cat keeping dry by the mast.
  const stillAir=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function houseAir(x,y,w,t,i){
    if(x+w<-60||x>1340)return;
    const k=w/448,tt=stillAir?7.3+i:t;
    bg.save();bg.translate(x,y);bg.scale(k,k);
    for(let j=0;j<6;j++){
      const u=wrap(tt*.085+j/6+i*.37,1),lean=u*u*74+9*Math.sin(tt*.6+j*2.1+i)*u;
      glow(bg,330-lean,60-u*104,7+u*30,'#a3b4cd',.52*Math.min(1,u*7)*(1-u)*(1-u));
    }
    bg.globalCompositeOperation='lighter';
    for(let j=0;j<3;j++){
      const f=.5+.5*Math.sin(tt*2.3+j*1.7+i)*Math.sin(tt*.71+j+i*2.3);
      glow(bg,j?292+j:284,j===0?158:j===1?295:420,30,'#ff7436',.1+.13*f);
    }
    bg.globalCompositeOperation='source-over';
    if(!stillAir){
      bg.strokeStyle='#c4dbff';bg.lineWidth=1.1;bg.lineCap='round';
      for(let j=0;j<3;j++){
        const u=wrap(t*(.8+.13*j)+j*.37+i*.21,1.7);
        if(u>=1)continue;
        const dx=j===0?86:j===1?121:118,dy=(j===0?141:j===1?263:390)+u*u*58;
        bg.globalAlpha=.5*(1-u);bg.beginPath();bg.moveTo(dx,dy);bg.lineTo(dx,dy+3+5*u);bg.stroke();
      }
      bg.globalAlpha=1;
    }
    // Tea left to cool on a lit sill.
    for(let j=0;j<2;j++){
      const u=wrap(tt*.31+j*.5+i*.3,1);
      glow(bg,(i%3===1?196:216)+3*Math.sin(tt*.8+j*2.4+u*3),(i%3===0?336.5:209.5)-12-u*20,3+u*7,'#d6e4f2',.34*Math.min(1,u*5)*(1-u));
    }
    
    bg.drawImage(teaGlass(),(i%3===1?196:216)-5.5,(i%3===0?336.5:209.5)-11.4,11,11.4);
    // The house cats: one by the mast, one behind a lit pane, one on
    // the cooler box or the awning.
    if(i%2===0)stray('sit',305,72.6,28,tt,i,0,0);
    const floor=i%3;
    stray('sit',floor===0?250:floor===1?154:259,floor===0?209.5:floor===1?336.5:463.5,21,tt,i+11,floor!==1,floor===2);
    if(i%2)stray('peer',304,205,19,tt,i+23,0,1);
    else stray(i%4?'wash':'loaf',297,348,18,tt,i+31,1,1);
    if(i===1)stray('pair',300,72.6,26,tt,i+41,1,0);
    // Bayram pennants from the aerial to the mast lamp, and washing
    // somebody forgot on the rack: both lean with the gusts.
    const gust=Math.sin(tt*.9+i)*(.55+.45*Math.sin(tt*.23+i*1.7));
    bg.strokeStyle='#0b0f1ccc';bg.lineWidth=.8;bg.beginPath();bg.moveTo(254,34);bg.quadraticCurveTo(292,52+2*gust,331,42);bg.stroke();
    for(let j=0;j<5;j++){
      const u=(j+.8)/6.2,fx=254+77*u,fy=34+8*u+2*18*u*(1-u)+2*gust*u*(1-u)*2;
      const lean=3.2*gust+1.4*Math.sin(tt*4.1+j*1.9+i);
      bg.fillStyle=j%3===0?'#c9352f':j%3===1?'#d9b47a':'#9fd0e6';
      bg.beginPath();bg.moveTo(fx-3,fy);bg.lineTo(fx+3,fy);bg.lineTo(fx+lean,fy+8.5);bg.closePath();bg.fill();
    }
    if(i%2===0){
      bg.strokeStyle='#8296b8';bg.lineWidth=2.6;bg.beginPath();bg.moveTo(347,321);bg.lineTo(418,321);bg.moveTo(347,344);bg.lineTo(384,321);bg.stroke();
      bg.strokeStyle='#10141f';bg.lineWidth=1.6;bg.beginPath();bg.moveTo(347,321.6);bg.lineTo(418,321.6);bg.moveTo(347,344.6);bg.lineTo(384,321.6);bg.stroke();
      for(let j=0;j<3;j++){
        const lx=366+j*17,lean=4*gust+1.2*Math.sin(tt*3.3+j*2.3+i),hgt=j===1?24:17;
        bg.fillStyle=j===0?'#c8d3e4':j===1?'#8c3b3a':'#5e86a6';
        bg.beginPath();bg.moveTo(lx-5,322.5);bg.lineTo(lx+5,322.5);bg.lineTo(lx+5+lean,322.5+hgt);bg.lineTo(lx-5+lean*.8,322.5+hgt+1.5*Math.sin(tt*2.9+j));bg.closePath();bg.fill();
      }
    }
    bg.restore();
  }
  // Street cats of the old city: ink-black, a thin cold rim, eyes that
  // catch a lamp. One cached sprite per pose; only tail and eyes move.
  const strayEyes={sit:[13.2,9.2,16.5,9.2],loaf:[10.3,18.8,13.5,18.8],walk:[6.9,14.3,9.9,14.3],hang:[7.7,22.3,10.9,22.3],
    wash:[12.6,12.4,15.6,12.9],arch:[6.4,17.2,9.4,17.2],peer:[5.7,25.4,8.9,25.4],pair:[6.2,9.2,9.5,9.2,30.2,13.4,27.6,13.4]};
  const strayKeys={sit:'stray3-sit',loaf:'stray3-loaf',walk:'stray3-walk',hang:'stray3-hang',wash:'stray3-wash',arch:'stray3-arch',peer:'stray3-peer',pair:'stray3-pair'};
  function strayArt(pose){
    return cutout(strayKeys[pose],44,30,(c,paint,edge)=>{
      // body, ears, head x, head y, head radius, stroked limbs
      const sit=['M13.6 28C12.6 24 13 18.6 15 15.2C16.6 12.6 19.6 12.4 21.6 14C25 16.6 28.2 20 28.8 24C29 26 28.6 27.2 28 28Z','M10.6 8.4L10.5 2.2L14.4 5.6ZM15.6 5.4L19.1 2.2L19.6 8.2Z',15,9.5,4.6];
      const parts={
        sit,
        loaf:['M10 28C8.6 22.6 13 17.8 19 18.2C23 16.6 30 17 33.4 20C36 22.4 35.8 26 35 28Z','M7.8 17.4L8 12L11.4 15.2ZM12.4 15L15.4 12L16 17.2Z',12,19,4.4,'M34 27Q39.5 27.4 38.4 23.6'],
        walk:['M10 17C13 14.2 19 15.6 24 15.2C28 14 32.6 15 33.4 18C34.4 20.6 33 22 30 22L12 22C9 21.6 8.6 19 10 17Z','M4.6 13L4.8 7.8L8 11ZM9 10.8L12 7.8L12.4 12.8Z',8.6,14.6,4,'M12 21L10.4 27.6M15 21L17.2 27.6M28.4 21L26.6 27.6M31 21L33.2 27.6'],
        hang:['M9 28C9 23.4 13 20.4 18 21.4C24 20 33 21 35.6 24.4C36.6 26 36.4 27.2 36 28Z','M5.4 21L5.6 15.8L9 19ZM9.8 18.8L12.8 15.8L13.4 20.8Z',9.4,22.6,4.2,'M4.6 27.3H10'],
        wash:['M13.6 28C12.6 24 13.4 19.6 15.4 17C17.4 14.6 20.6 14.6 22.6 16.4C25.6 18.6 28.2 21 28.8 24.4C29 26 28.6 27.2 28 28Z','M10 11.6L10.4 5.6L13.8 9ZM15 9.2L18.8 6.4L18.8 12Z',14.6,13,4.5],
        arch:['M9.6 21C9.4 12.6 16 8.4 22 8.4C28.6 8.4 33.6 12.6 33.6 21L31.2 21.6C30.6 17.6 27 15.6 22 15.6C17 15.6 13 17.4 12.4 21.6Z','M4.4 15.6L4.4 10.4L7.6 13.4ZM8.6 13.2L11.6 10.4L12.2 15.2Z',8.2,17.2,3.9,'M10.8 20.6L10.2 27.6M13.4 20L14.6 27.6M30.2 20L29.6 27.6M32.6 20.6L33.6 27.6'],
        peer:['M8 28C7.6 23 11 18.8 15.4 19.4C17.6 21.6 22 21.8 26 20.4C31 19.2 35.6 22 36.4 25.6C36.6 27 36.4 27.6 36 28Z','M3.4 23.6L3.6 18.4L7 21.6ZM7.8 21.4L10.8 18.4L11.4 23.4Z',7.4,25.2,4,'M4.6 27.6V29.2M9.4 27.6V29.2']
      };
      const ink='#070a14';
      const figure=p=>{
        for(let pass=0;pass<2;pass++){
          // First a cold rim, then the ink body nudged down-right so the
          // rim survives only on the side the rain light comes from.
          c.save();if(pass)c.translate(.45,.5);
          const tone=pass?ink:'#a9c6ee8c';
          c.fillStyle=tone;c.strokeStyle=tone;c.lineCap='round';
          if(!pass){c.lineWidth=1.1;c.stroke(new Path2D(p[0]));c.stroke(new Path2D(p[1]))}
          else{c.fill(new Path2D(p[0]));c.fill(new Path2D(p[1]))}
          c.beginPath();c.arc(p[2],p[3],p[4]+(pass?0:.55),0,7);c.fill();
          if(p[5]){c.lineWidth=pass?1.9:2.9;c.stroke(new Path2D(p[5]))}
          c.restore();
        }
      };
      if(pose==='pair'){
        // An old tom and a half-grown one keeping each other warm.
        c.save();c.translate(-7,0);figure(sit);c.restore();
        c.save();c.translate(43.6,5.6);c.scale(-.8,.8);figure(sit);c.restore();
      }else figure(parts[pose]);
    },4);
  }
  // Local coordinates: (x,y) is where the paws meet the ledge.
  function stray(pose,x,y,size,t,id,flip,green){
    const k=size/30,tt=stillAir?3.1+id:t;
    bg.save();bg.translate(x,y);bg.scale(flip?-k:k,k);
    const sway=Math.sin(tt*1.25+id*1.9)*(.45+.55*Math.sin(tt*.21+id*3.1));
    bg.strokeStyle='#070a14';bg.lineWidth=1.9;bg.lineCap='round';bg.beginPath();
    if(pose==='sit'){bg.moveTo(5,-.9);bg.quadraticCurveTo(12,-1.4+2*sway,12+2.6*sway,-8+1.6*Math.abs(sway))}
    else if(pose==='walk'){bg.moveTo(11,-10);bg.quadraticCurveTo(17,-12,16+3*sway,-20)}
    else if(pose==='hang'||pose==='peer'){bg.moveTo(13,-1.4);bg.quadraticCurveTo(15+2.4*sway,7,14+5*sway,14)}
    else if(pose==='arch'){bg.moveTo(11,-13);bg.quadraticCurveTo(16,-17,14+2.5*sway,-25)}
    else if(pose==='pair'){bg.moveTo(-3,-.9);bg.quadraticCurveTo(3,-1.4+2*sway,4+2*sway,-7);bg.moveTo(-2,-.9);bg.quadraticCurveTo(-8,-1.2-1.5*sway,-9,-.9)}
    else if(pose==='wash'){
      // The paw comes up to the mouth in short strokes, then rests.
      const lick=Math.sin(tt*.5+id)>-.2?Math.sin(tt*6.5):-1;
      bg.moveTo(5,-.9);bg.quadraticCurveTo(11,-1.4,13,-2.6);
      bg.moveTo(-7.4,-8);bg.lineTo(-9.6,-11.6-1.5*lick);
    }
    bg.stroke();
    bg.drawImage(strayArt(pose),-22,-28,44,30);
    // A slow blink, and now and then the head turns a little.
    if(wrap(tt*.23+id*.37,1)>.07){
      const e=strayEyes[pose],look=Math.sin(tt*.31+id*2.3)>.55?.7:0;
      bg.fillStyle=green?'#a6ee8e':'#ffc45c';
      for(let j=0;j<e.length;j+=2)bg.fillRect(e[j]-22-look,e[j+1]-28,1.35,1.15);
    }
    // An ear flicks off a raindrop.
    const flick=wrap(tt*.37+id*.61,1);
    if(flick<.09&&!stillAir){
      const e=strayEyes[pose],f=Math.sin(flick/.09*Math.PI),ex=e[0]-22,ey=e[1]-28;
      bg.fillStyle='#070a14';bg.beginPath();bg.moveTo(ex-2.4,ey-1.4);bg.lineTo(ex-2.6-2.2*f,ey-6.8+1.2*f);bg.lineTo(ex+1.2,ey-3.6);bg.closePath();bg.fill();
    }
    bg.restore();
  }
  // Hand-placed on the painted plates, in plate pixels:
  // pose, x, y, height on screen, mirrored, green eyes.
  const strayPosts=[
    [['sit',312,527,11,0,0],['pair',660,527,11,0,1],['loaf',1020,527,10,1,1],['wash',1380,525,11,0,0],['sit',1690,522,11,1,0]],
    [['sit',806,591,15,0,0],['sit',1195,598,13,1,1],['loaf',212,571,16,0,0],['wash',1790,489,14,1,0],['sit',146,447,18,0,1],['pair',1662,671,15,1,0]],
    [['sit',84,596,17,0,0],['loaf',30,198,15,0,1],['walk',470,542,12,0,0],['sit',1772,596,17,1,1],['loaf',1500,542,12,1,0],['hang',1085,229,14,1,0]],
    [['arch',1380,545,13,0,1],['walk',1560,542,12,1,0],['hang',826,229,14,0,1],['loaf',1872,198,15,1,1],['pair',1484,545,13,1,0]],
    [['sit',682,568,17,0,0],['loaf',255,600,16,1,1],['wash',1622,572,16,1,1],['peer',548,568,15,0,0],['walk',1215,563,15,0,1]],
    [['sit',300,584,15,0,0],['loaf',232,518,13,1,1],['walk',1760,438,12,1,1],['pair',1310,544,13,0,0],['peer',96,585,14,0,1]],
    [['sit',424,584,15,1,1],['hang',168,585,14,0,0],['walk',1852,438,12,0,0],['wash',1478,544,13,1,1],['arch',258,518,13,0,0]]
  ];
  const strayPerches=[[120,583],[372,583],[1420,543],[1242,543]];
  const farLamps={station:[703,372,718,362,845,365,880,378],glass:[920,396,935,401,1050,401,1075,406]};
  let catKeep=-1e9,catReach=0,catFloor=0;
  function strays(s,t,dx){
    const zone=s.index,name=skies[zone],plate=images[name],k=720/plate.height,list=strayPosts[zone];
    const tt=stillAir?5.2:t;
    const lamps=farLamps[name];
    if(lamps){
      // Balcony lamps on the far minarets, seen through the wet glass.
      bg.globalCompositeOperation='lighter';
      for(let i=0;i<8;i+=2){
        const x=dx+lamps[i]*k;if(x<-12||x>1292)continue;
        glow(bg,x,lamps[i+1]*k,5.5,'#ffd08a',.2+.16*Math.sin(tt*1.7+i*2.1)*Math.sin(tt*.43+i));
      }
      if(name==='station'&&!stillAir){
        // A far tram draws a spark from the wire now and then.
        for(let i=0;i<2;i++){
          const u=wrap(t*.19+i*.47+zone*.3,1);if(u>.13)continue;
          const x=dx+(i?1532:405)*k;if(x<-20||x>1300)continue;
          const f=Math.sin(u/.13*Math.PI)*(.62+.38*Math.sin(u*150));
          glow(bg,x,533*k,10+6*f,'#d8f0ff',.85*f);glow(bg,x,533*k,34,'#6fb4ff',.24*f);glow(bg,x+3,539*k,7,'#fff1c8',.5*f*f);
        }
      }
      bg.globalCompositeOperation='source-over';
    }
    if(zone===4){
      // A tulip glass left on the planter wall, still steaming.
      const x=dx+792*k,y=568*k;
      if(x>-30&&x<1310){
        for(let j=0;j<3;j++){
          const u=wrap(tt*.33+j/3,1);
          glow(bg,x+4*Math.sin(tt*.9+j*2+u*3),y-9-u*22,3+u*7,'#cfe2f5',.34*Math.min(1,u*5)*(1-u));
        }
        glow(bg,x,y-5,9,'#ff9a4a',.22);bg.drawImage(teaGlass(),x-7,y-14.6,14,14.6);
      }
    }
    if(zone===1){
      // The chestnut seller under the striped awning keeps his pan hot.
      const x=dx+428*k,y=590*k;
      if(x>-40&&x<1320){
        bg.fillStyle='#0a0e1a';bg.fillRect(x-8,y-7,16,6);bg.fillRect(x-9,y-9,18,2.2);bg.fillRect(x+6,y-22,1.4,14);bg.fillRect(x-7.4,y-22,1.4,14);
        bg.beginPath();bg.arc(x-5,y,2.6,0,7);bg.arc(x+5,y,2.6,0,7);bg.fill();
        bg.fillStyle='#8c2f2c';bg.beginPath();bg.moveTo(x-11,y-21);bg.lineTo(x+11,y-21);bg.lineTo(x+9,y-25);bg.lineTo(x-9,y-25);bg.closePath();bg.fill();
        bg.globalCompositeOperation='lighter';glow(bg,x,y-10,9,'#ff8a3c',.5+.12*Math.sin(tt*2.1)*Math.sin(tt*.7));bg.globalCompositeOperation='source-over';
        for(let j=0;j<5;j++){
          const u=wrap(tt*.21+j/5,1);
          glow(bg,x+u*u*26+5*Math.sin(tt*.8+j*2.2+u*3),y-24-u*50,4+u*15,'#d3e1f2',.55*Math.min(1,u*6)*(1-u)*(1-u));
        }
      }
    }
    if(zone>4){
      // Gulls sit out the rain on the bollards; a bucket waits by the cat.
      for(let i=0;i<4;i++){
        const x=dx+strayPerches[i][0]*k;if(x<-20||x>1300)continue;
        bg.save();bg.translate(x,strayPerches[i][1]*k-4.5);bg.scale(i&1?-.42:.42,.42);
        bg.rotate(.05*Math.sin(tt*.7+i*2));tern(0,i+3,true);bg.restore();
      }
      const bx=dx+(zone===5?322:402)*k,by=584*k;
      if(bx>-20&&bx<1300){
        bg.fillStyle='#0b1222';bg.beginPath();bg.moveTo(bx-4,by-8);bg.lineTo(bx+4,by-8);bg.lineTo(bx+3,by);bg.lineTo(bx-3,by);bg.closePath();bg.fill();
        bg.strokeStyle='#8fb0d870';bg.lineWidth=.8;bg.beginPath();bg.moveTo(bx-4,by-8);bg.lineTo(bx+4,by-8);
        bg.moveTo(bx-4,by-8);bg.quadraticCurveTo(bx,by-14,bx+4,by-8);bg.stroke();
      }
    }
    for(let i=0;i<list.length;i++){
      const a=list[i];let px=a[1];
      // One cat paces the conservatory rail, turning at either end.
      const flip=a[4];
      if(zone===4&&a[0]==='walk'&&!stillAir&&window.RainCats?.passing){
        const center=dx+1215*k;
        if(center+165*k>-40&&center-165*k<1320)
          window.RainCats.passing(bg,center,a[2]*k,t,a[3]/43,i+zone*7,165*k,.022*Math.PI,-Math.PI/2,2,a[5]);
        continue;
      }
      const x=dx+px*k;if(x<-40||x>1320)continue;
      // The covered passage keeps one cat of its own: scenery cats on the
      // ground near it fade out, the ones up on ledges stay.
      if(catKeep>-1e8&&a[2]*k>catFloor-210){
        const d=Math.abs(x-catKeep)-catReach;
        if(d<=0)continue;
        if(d<150){bg.globalAlpha=d/150*d/150;stray(a[0],x,a[2]*k,a[3],t,i+zone*7,flip,a[5]);bg.globalAlpha=1;continue}
      }
      stray(a[0],x,a[2]*k,a[3],t,i+zone*7,flip,a[5]);
    }
  }
  // Low mist between the far shore and the near houses, in two slow sheets.
  function mistSheet(){
    return cutout('mist',512,150,c=>{
      for(let n=0;n<16;n++){
        const cx=random(n+311)*512,cy=44+random(n+402)*62,r=42+random(n+517)*40;
        for(const o of [-512,0,512]){
          c.save();c.translate(cx+o,cy);c.scale(2.3,1);
          const g=c.createRadialGradient(0,0,0,0,0,r);
          g.addColorStop(0,'#a4bddf24');g.addColorStop(1,'#a4bddf00');
          c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
        }
      }
    },1);
  }
  function mist(cam,t,k=1,from=0){
    const sheet=mistSheet(),tt=stillAir?0:t;
    for(let j=from;j<2;j++){
      const o=-wrap(tt*(j?13:-8)+cam*(j?.3:.2)+j*377,1024);
      bg.globalAlpha=(j?.5:.58)*k;
      for(let xx=o;xx<1280;xx+=1024)bg.drawImage(sheet,xx,j?452:388,1024,j?236:206);
    }
    bg.globalAlpha=1;
  }
  // One painted shore per viewpoint. Heights specified at the actual
  // waterline of each plate. The landmarks drift faster on the near bank.
  const horizon=[.72,.662,.65,.66,.708,.673,.599];
  const sights=[null,null,['maiden',1170,150],['ortakoy',700,262],null,null,['maiden',1260,252]];

  // A little hand-painted shore boat with two different cargos. The rope,
  // oil lamp and occupants share the same rocking frame as the gunwale.
  function coastBoat(cover){
    return cutout('caique-'+cover,324,152,(c,p,l)=>{
      const trim=c.createLinearGradient(18,40,304,128);
      ['#794930','#ffcf86','#a97246','#f8c583','#935933'].forEach((a,j)=>trim.addColorStop(j/4,a));
      const hull=c.createLinearGradient(143,91,143,145);
      ['#571936','#983932','#32192c','#131729'].forEach((a,j)=>hull.addColorStop(j/3,a));
      const ink='#111322';
      if(cover){
        for(let x of [52,111,158]){
          l(ink,8,'M'+x+' 60V132');l(trim,2,'M'+(x-1)+' 60V120');
        }
        p('#163344','M31 63L59 36Q103 19 155 37L183 63L180 74H32Z');
        p('#2e6768','M33 61L60 37L84 31L74 55L86 40L94 29L123 29L145 60L86 57Z');
        l(trim,2,'M30 62Q116 52 184 63M26 67Q105 59 189 67M38 56L60 36L97 27L137 31L164 41L183 60');
        for(let j=0;j<7;j++){
          const x=j*21+36;
          l(trim,2.4,'M'+x+' 69q8 13 18 0');
          l('#d1895c',1,'M'+x+' 70v13');
        }
        p('#a45233','M98 30L105 22L105 15L110 14L110 22L116 30Z');
        glow(c,110,89,60,'#ffbd6a70');
      }else{
        l(ink,6,'M59 117L55 24M40 38H86');
        l(trim,2,'M57 117L53 24M42 37H87');
        l(ink,1.5,'M27 100L56 24L190 111');
        for(let j=0;j<6;j++){
          const x=j*19+65;
          l('#261c2d',5,'M'+x+' 110l-10 -34');
          l('#965c3a',2,'M'+x+' 110l-10 -34');
          l('#9d7651',1,'M'+(x-8)+' 77l11 20l11 -14M'+(x-4)+' 86l19 17');
        }
        c.drawImage(marketLamp(true),42,20,91,91);
        glow(c,86,70,36,'#ffb13d8a');
      }
      // Rails are burnished only on the top where they catch the lamp.
      const a='M9 81Q31 106 131 111Q252 117 284 75L306 58L317 50L306 78Q284 133 252 145L80 145Q29 139 9 81Z';
      p(hull,a);l(ink,4,a);
      l(trim,4,'M8 79Q40 107 134 110Q260 116 282 76L317 49M27 105Q64 126 178 126Q261 126 299 79');
      l('#cc8048',1.5,'M35 114C65 134 208 129 244 121M78 136H239M268 103L307 66M54 129L88 140H170');
      for(let j=0;j<10;j++){
        const x=66+j*18;
        l('#f09e58',1.3,'M'+x+' 132l4 4l4 -4M'+x+' 139h9');
      }
      p('#2f4953','M96 108L114 106L109 127L100 125L102 117ZM195 111L219 108L211 132L193 130Z');
      l('#f5d88e',2,'M95 108H114M196 112L219 108');
      l(ink,3,'M258 106L255 25L240 33L276 36M181 104L255 25L294 78');
      l(trim,1.5,'M256 102L254 25M236 33L277 35');
      c.drawImage(marketLamp(false),210,6,130,130);
      l(ink,1.8,'M275 34V52');
      brushWash(c,324,152,cover?221:981,true);
    });
  }
  const birdLeft=new WeakMap();
  function shoreCall(s,cam,t,y){
    const route=s.index,covered=route===1||route===5;
    const dir=covered?-1:1,k=route===0?.62:route===1?.54:route===5?.84:.76;
    const x=wrap([990,725,0,0,0,1102,444][route]+dir*t*18-cam*.238,1900)-228;
    if(x< -185||x>1460)return;
    const close=ease(1-Math.abs(x-((s.p?.x??0)-cam))/388);
    const a=coastBoat(covered);
    bg.save();bg.translate(x,y+Math.sin(t*1.42)*1.5);bg.scale(k*dir,k);
    bg.rotate(.013*Math.sin(t*.88));
    if(wetLight){
      for(let i=0;i<8;i++){
        bg.globalAlpha=.31-.028*i;
        bg.drawImage(a,0,a.height*(.87-.10*i),a.width,a.height*.099,
          -160+Math.sin(t*2+i*3)*5,1+6*i,324,6.1);
      }
      bg.globalAlpha=.66;bg.drawImage(scintillation('gold'),94,-3,39,55);
    }
    bg.globalAlpha=.94;
    if(covered){
      bg.save();bg.translate(-70,-56);bg.scale(.46,.46);serve(1,0,0,t);bg.restore();
    }
    salute(35,-58,.44+close*.78+.14*Math.sin(t*4.2));
    bg.drawImage(a,-162,-144,324,152);
    if(!covered){
      if(!stillAir&&close>.3&&!birdLeft.has(s))birdLeft.set(s,t);
      const fly=stillAir?0:Math.max(0,t-(birdLeft.get(s)??t));
      if(fly<5.5){
        bg.save();bg.translate(-107+fly*(71+22*fly),-124-Math.pow(fly,.81)*92);
        bg.globalAlpha*=ease(5.5-fly);bg.scale(.95,.95);
        if(fly<=.01)tern(t,3,true);
        else wheelingTern(fly,3,.46+.34*Math.sin(fly*3),-.42*Math.sin(fly*4),-.48+.23*ease(fly),ease(fly*3));bg.restore();
      }
    }
    glow(bg,113,-72,54,'#ff9a4a',.16+.42*close);
    glint(113,-72,13,'gold',close*.6);
    bg.restore();
  }
  // Each saved passenger folds one paper offering with a lit wick. On the
  // last approach to the gate they catch the crossing light in sequence.
  function wishes(s,cam,t){
    const n=Math.min(13,(s.journey?.rescued||0)+2);
    const icy=s.index===4;
    for(let i=0;i<n;i++){
      const x=wrap(1650*random(i+311)+t*(8+random(i)*17)-cam*(.17+.16*random(i*3)),1650)-120;
      if(x< -38||x>1318)continue;
      const y=(icy?472:441)+random(i+123)*83+Math.sin(t*2+i*5)*2.5;
      const light=ease(1-Math.abs(x-((s.p?.x??0)-cam))/393);
      bg.save();bg.translate(x,y);bg.rotate(.092*Math.sin(t*1.4+i));bg.scale(.71,.71);
      bg.drawImage(ticketSkiff(i%3),31*2,6*2,47*2,26*2,-23,-26,47,26);
      glow(bg,0,-20,45,icy?'#deb9ff':'#ff9a4a',.27+.38*light);
      glint(0,-22,7,'gold',.46+.39*light);
      bg.drawImage(scintillation(icy?'ice':'gold'),-11,1,22,43);bg.restore();
    }
  }
  function brassSignal(customs){
    return cutout('sea-beacon-'+customs,112,220,(c,p,l)=>{
      const ink='#091323',patina=c.createLinearGradient(14,17,78,173);
      ['#574332','#d49357','#56322c','#b48562','#372a2f'].forEach((q,j)=>patina.addColorStop(j/4,q));
      p(ink,'M47 45L58 37L67 45V65L84 71L94 94V170L63 202H48L20 175V89L31 71L47 64Z');
      l(patina,3,'M45 66L28 75L23 98V170L48 197H62L90 171V93L79 74L64 66M53 59H62M47 53H67');
      l('#fccc8e',1.5,'M78 77L69 74M27 93L33 78L41 74M26 161V134M76 179L63 192');
      const shield='M29 89L43 72H68L84 89V169L69 184H44L29 170Z';
      p(customs?'#491c30':'#153043',shield);l('#85543e',1.6,shield);
      for(let j=0;j<2;j++){
        c.save();c.translate(56,109+j*41);
        c.fillStyle=ink;c.beginPath();c.arc(0,0,18,0,Math.PI*2);c.fill();
        c.lineWidth=2;c.strokeStyle='#b4835d';c.stroke();
        p(j?'#253742':'#501d28','M-12 -5L0 -14L13 -7L11 8L0 13L-13 4Z');
        l('#64737b',1,'M-10 3L8 -6M-5 8L10 2');
        p(patina,'M-21 -9L-14 -20L0 -23L13 -20L21 -8L10 -13L-8 -13Z');
        l('#ffce85',1.4,'M-17 -14Q-8 -24 7 -20');
        c.restore();
      }
      p(patina,'M54 200H60V217H54Z');
      brushWash(c,112,220,533,true);
    });
  }
  function trackWatch(s,cam,t){
    const customs=s.index===3,par=customs?.39:.31;
    const offset=cam*par;
    const train=1280-wrap(359+t*192+cam*.26,3100);
    // A slack messenger wire crosses the street and carries every lamp.
    const span=customs?1840:1292,rope=x=>{const u=wrap(x+offset-185+span*.5,span)/span;return 4+118*u*(1-u)};
    for(const [d,w,tone] of [[0,5,'#070d1b'],[-1.2,1.1,'#7a6a62'],[9,2.4,'#0a1322']]){
      bg.strokeStyle=tone;bg.lineWidth=w;bg.beginPath();for(let x=-20;x<=1300;x+=44)bg.lineTo(x,rope(x)+d*(d>5?1+.4*Math.sin((x+offset)*.013):1));bg.stroke();
    }
    for(let j=0;j<8;j++){
      const x=185+j*(customs?1840:1292)-offset;
      if(x< -100||x>1390)continue;
      const near=ease(1-Math.abs(x-((s.p?.x??0)-cam))/406);
      const active=customs?gridPower(s)>.56:train<x&&x<train+1480;
      const h=customs?58+30*random(j):48+10*random(j),pin=rope(x);
      bg.save();bg.translate(x,pin);bg.rotate((near*.022+.018)*Math.sin(1.6*t+j));bg.translate(0,h-pin);
      const k=customs?.75:.58;bg.scale(k,k);
      const reach=(h-pin)/k;
      bg.fillStyle='#101725';bg.fillRect(-4,-reach,8,reach+46);bg.fillRect(-19,-reach-7,38,13);bg.fillRect(-13,-reach+4,26,9);
      bg.fillStyle='#a2704c';bg.fillRect(-2.6,-reach+8,1.5,reach+36);bg.fillRect(-17,-reach-6,34,1.6);
      bg.fillStyle='#45d8d0';bg.fillRect(9,-reach-1,5,2);
      bg.drawImage(brassSignal(customs),-56,0,112,220);
      const y=active?150:109;
      glow(bg,0,y,54,active?'#46fada':'#ff3829',.68+.24*near);
      glint(0,y,19,active?'ice':'red',.85);
      bg.fillStyle=active?'#aaffdd':'#ffc1ae';
      bg.beginPath();bg.ellipse(0,y,6,6,0,0,Math.PI*2);bg.fill();
      if(customs){
        shaft(0,216,.36*Math.sin(t*.55+j*2),222,43,'#ffab66',.16+.11*near);
        glint(0,215,8,'gold',.67);
      }else if(active)ironRain(0,216,t,j+314,1);
      bg.restore();
    }
  }
  // Foreground clocks and tram masts move independently of the far bank.
  // Keep water level stable while the view follows the coast. On Rain Street
  // Galata leaves the frame when the express enters Telegraph Row.
  const coastSurvey=[
    [1.02,1.12,1.79,1], [1.19,1.05,1.52,1], [1.42,1.12,1.44,.97],
    [1.23,1.03,1.32,.94], [1.32,1.09,1.48,.99], [1.65,1.22,1.53,1], [1.43,1.06,1.21,1]
  ];
  function seaFrame(i,travel){
    const a=coastSurvey[i];
    const q=i===0?Math.max(0,(travel-.16)/.84):i===3?1-travel:travel;
    const k=i===0?.21:.48;
    let z=a[0]+(a[1]-a[0])*ease(q/k)+(a[2]-a[1])*ease((q-k)/(i===0?.36:1-k));
    let along=i===0?.12+.88*ease(q/.57):i===3?1-q:q;
    // The last mile is a glide above the warehouses on the eastern shore.
    if(i===0&&q>.57)z+=.10*ease((q-.57)/.43);
    const w=1640*z,H=(i===0?720:810)*z;
    const dx=-(w-1280)*a[3]*along;
    const y=(i===0?480:i===6?388:410)+Math.min(53,(z-1)*86);
    return {dx,H,y,w,z,top:y-horizon[i]*H};
  }
  function shoreView(s,cam,t){
    const i=s.index,img=images['coast'+i],travel=skylineTravel(s,cam),rise=view.rise||0;
    const frame=seaFrame(i,travel),sink=boroughs.seaDrop(rise);
    const {dx,H,w,z}=frame,y=frame.y+sink,top=frame.top+sink,power=gridPower(s);
    const reach=(s.level.link?.start??s.level.width)-1280,look=boroughs.looks[i];
    // Sky, towers and traffic pass behind the cut line of the hills.
    if(images['sky-'+i])boroughs.sky(i,cam,t,rise);
    else{
      // The original uncut painting includes the exact horizon, even
      // while its independent moving cloud layer is still in flight.
      sky(i);
      const base=images['shore'+i];
      bg.fillStyle=look.wash;bg.fillRect(0,0,1280,720);
      bg.drawImage(base,dx,top,w,H);
      if(top>0)bg.drawImage(base,0,0,base.width,1,dx,0,w,top+1);
    }
    const strike=boroughs.far(i,cam,reach,t,y,rise,travel);
    if(wetLight)boroughs.veil(i,cam,t,0,rise);
    // Keep the water's lighting attached to the moving shore.
    const shore=(img,dx,top,w,H,gain)=>{
      bg.globalAlpha=gain;bg.drawImage(img,dx,top,w,H);
      if(top+H<720)bg.drawImage(img,0,img.height*.8,img.width,img.height*.2,dx,top+H-1,w,721-top-H);
      if(wetLight){
        bg.globalAlpha=.45*gain;
        for(let j=0;j<24;j++){
          const q=j*j*.41,span=1+j*.82;
          bg.drawImage(img,0,(y+q-top)*img.height/H,img.width,span*img.height/H,
            dx+Math.sin(t*(1.3+j*.037)+j*2.1)*(.6+j*.12),y+q,w,span);
        }
      }
      bg.globalAlpha=1;
    };
    // The next district rises out of the fog that takes the last one.
    const next=boroughs.second[i],turn=Math.max(0,Math.min(1,cam/Math.max(1,reach)));
    const over=next?ease((turn-next.cut+.035)/.07):0;
    if(over<1){shore(img,dx,top,w,H,1);boroughs.windows(i,t,dx,top,w,H)}
    if(over>0){
      const im=images[next.art],u=ease((turn-next.cut)/(1-next.cut))*.5+(turn-next.cut)/(1-next.cut)*.5;
      const zz=next.zoom[0]+(next.zoom[1]-next.zoom[0])*Math.max(0,u),hh=810*zz,ww=hh*im.width/im.height;
      shore(im,-(ww-1280)*Math.max(0,Math.min(1,u)),y-next.line*hh,ww,hh,over);
    }
    // Ink only over land and water: the sky keeps its own colour.
    const ink=cutout('shoreInk-'+i,8,256,c=>{
      const g=c.createLinearGradient(0,0,0,256);
      g.addColorStop(0,look.wash+'00');g.addColorStop(.34,look.wash+'70');g.addColorStop(.6,look.wash+'48');g.addColorStop(1,look.wash+'a8');
      c.fillStyle=g;c.fillRect(0,0,8,256);
    },1);
    bg.globalAlpha=1-.4*power;bg.drawImage(ink,0,y-330,1280,330+Math.max(330,720-y));bg.globalAlpha=1;
    if(over<.5)boroughs.bridgeRoad(i,t,dx,top,w,H);
    if(over>0&&over<1)boroughs.fogbank(i,cam,t,y,over,mistSheet());
    if(strike>.02){
      // Wet roofs answer the cloud, faintly and from above.
      bg.save();bg.globalCompositeOperation='lighter';bg.globalAlpha=.16*strike;
      bg.drawImage(cutout('stormWash-'+i,8,128,c=>{
        const g=c.createLinearGradient(0,0,0,128);
        g.addColorStop(0,look.bolt+'00');g.addColorStop(.3,look.bolt);g.addColorStop(1,look.bolt+'00');
        c.fillStyle=g;c.fillRect(0,0,8,128);
      },1),0,y-300,1280,520);bg.restore();
    }
    if(i===1&&over<1){
      bg.save();bg.globalAlpha=1-over;bg.translate(dx+395*w/1254,y-228*z);bg.scale(1.33*z,1.1*z);
      bg.drawImage(mahyaArt('strait'),-10,-10,171,59);bg.restore();
    }
    bg.save();bg.translate(0,sink*.8);
    if(i!==2&&i!==4)gulls(t,cam,i);
    if(i!==2&&i!==4)courier(t,-360*turn);
    wheel(i,t,-360*turn);bg.restore();
    boroughs.drones(i,cam,t,rise);
    boroughs.surfaceFog(i,cam,t,y,mistSheet());
    const marks=sights[i];
    if(marks){
      const [kind,start,h]=marks,x=start-490*(i===3?1-turn:turn),foot=y+(i===6?92:i===2?46:62);
      boroughs.monument('near-'+kind,i,x,foot,h,t,mistSheet());
      if(kind==='maiden')glow(bg,x+h*.015,foot-h*.64,24,'#ffab49',.5+.25*Math.sin(t*2.4));
    }
    if(i===5){
      // The sweep of the keeper's beam crosses the last basin once.
      const x=710+(.742*((s.level.link?.start??s.level.width)-1280)-cam)*.29;
      if(x> -389&&x<1669){bg.save();bg.translate(0,sink);straitBeacon((x-844)/1.2,stillAir?4.3:t);bg.restore()}
    }
    ferry(wrap(620+24*t-cam*.055,1680)-195,y+100,t,.81,1,0);
    ferry(1470-wrap(196+16*t+cam*.033,1740),y+61,t+3,.49,-1,1);
    const tt=stillAir?4.3:t;
    if(i===0||i===1||i===5||i===6)shoreCall(s,cam,tt,y+(i===6?110:i===1?100:122));
    if(i===4||i===6)wishes(s,cam,tt);
    return -360*travel;
  }
  // The Sunken Empire: paint the plates once, then animate only foreground
  // silhouettes, water, lights, rolling stock, and drifting petals.
  const empireTints=['#ffc77e','#ffa65a','#f799dd','#62ffef','#9ac9ff','#ff8039','#ffc557'];
  function empirePlate(i){
    const k=i-7,im=empireImage(k);
    return im.painted?im:images[['shore0','shore4','shore1','glass','station','harbor','shore6'][k]];
  }
  // Frame the railway lightly enough for the painted station to read through.
  // Empty service arches alternate with two illuminated stations. The
  // tunnel is the left-hand mouth painted on the Yenikapi plate itself.
  function serviceBore(){
    const art=empirePlate(11);
    return cutout('service-mouth'+!!art.painted,940,670,(c,p,l)=>{
      c.drawImage(art,0,90,367,622,0,0,470,670);
      c.save();c.translate(940,0);c.scale(-1,1);
      c.drawImage(art,0,90,367,622,0,0,470,670);c.restore();
      const shade=c.createLinearGradient(0,0,940,0);
      ['#06152a57','#07182c91','#080d1aba','#080d17a4','#05172b54'].forEach((a,k)=>shade.addColorStop(k/4,a));
      c.fillStyle=shade;c.fillRect(0,0,940,670);
      for(let d of [0,1]){
        c.save();c.translate(d?940:0,0);c.scale(d?-1:1,1);
        c.drawImage(images.facades,866,483,183,434,-16,-9,101,690);
        c.drawImage(images.facades,959,516,66,344,439,12,32,663);
        for(let j=0;j<11;j++){
          const y=88+j*47;
          l('#0a1528',9,'M3 '+y+'H80L88 '+(y+7)+'M439 '+y+'H470');
          l('#996b52',2,'M5 '+(y-2)+'H76M442 '+(y-2)+'H467');
        }
        l('#111a32',12,'M32 340Q105 65 472 86M79 365Q154 89 471 128');
        l('#a6794e',3,'M36 337Q105 71 472 88M82 360Q154 90 471 131');
        l('#1c3744',5,'M37 352Q111 74 472 108');
        for(let j=0;j<8;j++){
          const u=(j+1)/9,x=54+80*u+318*u*u,y=347-538*u+292*u*u;
          c.fillStyle='#88856d';c.fillRect(x,y,7,4);
        }
        c.restore();
      }
      RainPassage.cornice(c,'crane',0,0,940,80);
      RainPassage.cornice(c,'beam',0,511,940,87);
      brushWash(c,940,670,1229,false,true);
    },1);
  }
  function voltage(s,cam,t,travel){
    // Lean into the tunnel as each carriage picks up speed. Fixed abutments
    // and their relay points pass behind the train, never across the runner.
    const offset=cam*.31;
    for(let j=0;j<2;j++){
      const x=(j?7.55:1.85)*730-offset;
      if(x>1280||x+1880<0)continue;
      for(let k=0;k<2;k++){
        const u=x+940*k;
        if(u>1280||u< -940)continue;
        bg.drawImage(serviceBore(),u,-1,941,721);
        const active=ease(1-Math.abs((s.p?.x??cam)-cam-u-435)/703);
        for(let h=0;h<2;h++){
          const a=u+233+472*h;
          bg.fillStyle='#0a152a';bg.fillRect(a-89,176,178,23);
          bg.fillStyle='#344557';bg.fillRect(a-81,180,160,4);
          for(let n=0;n<6;n++){
            const on=active*.53+.44*ease(1-Math.abs(n-wrap(t*5,9)+1)/2);
            const xx=a-76+n*26;
            bg.fillStyle=on>.38?'#abfff1':'#287777';bg.fillRect(xx,186,21,6);
          }
          glow(bg,a,190,122,'#26c7f5',.13+.26*active);
          glint(a+51,191,28,'ice',.35+.33*active);
          if(wetLight)shaft(a,190,-.12,205,58,'#76cdf6',.21+.23*active);
        }
        turbine(u+470,193,91,t*2+active);
        ironRain(u+471,254,t,k+91,1);
      }
    }
    const speed=wrap(t*333+cam*.23+1240,4250);
    const train=1399-speed;
    for(let j=0;j<4;j++){
      const x=train+j*488;
      if(x>1640||x<-506)continue;
      railcar(x,298,493,117,t,j,4,j,1,cam);
      if(travel>.44&&(j===1||j===2)){
        // Two suits in the dark compartment where the passengers should be.
        const left=x+68;
        for(let k=0;k<2;k++){
          const p=left+k*189;
          bg.save();bg.beginPath();bg.rect(p,337,58,24);bg.clip();
          bg.fillStyle='#221625da';bg.fillRect(p,337,58,24);
          bg.drawImage(hollowMail(),p+9,338,37,55);
          glint(p+32,351,7,'red',.6);bg.restore();
        }
      }
    }
    for(let j=Math.floor(offset/730);j*730-offset<1280;j++){
      const x=j*730-offset;
      const variant=j===1||j===6||j===11?1:j===0?0:2;
      bg.drawImage(railBay(variant),x,0,730.35,720);
      if(variant===0||variant===2&&j%3===0){
        turbine(x+24,234,77,.91*t);
        ironRain(x+24,304,t,j,1);
      }
      if(variant===1){
        const station=Math.min(5,Math.max(0,Math.floor(travel*6)));
        for(let a=0;a<6;a++){
          bg.fillStyle=a<=station?'#79ffdc':'#4f5772';bg.fillRect(x+106+a*40,133,33,3);
        }
        glint(x+122+station*40,134,12,'ice',.49+.2*Math.sin(t*3));
      }
    }
  }
  function railBay(variant){
    return cutout('empireBay-'+variant,730,720,(c,p,l)=>{
      const ink='#091426',gold='#abddfc';
      const box=(x,y,w,h,a)=>{c.fillStyle=a;c.fillRect(x,y,w,h)};
      c.drawImage(platformFrieze(),0,-34,731,69);
      l(ink,3,'M0 68Q255 217 730 68M0 78Q317 121 730 78M0 81Q310 162 730 81');
      c.drawImage(images.facades,858,486,198,410,0,0,52,421);
      if(variant===1){
        for(let x of [104,345])box(x,24,3,86,ink);
        c.drawImage(images.facades,1001,602,606,265,85,101,275,48);
        box(94,107,257,35,'#071726dc');box(94,106,257,1,gold);box(94,140,257,1,gold);
        c.font='bold 16px monospace';c.fillStyle=gold;c.fillText('07  /  WESTBOUND  >>>',121,129);
      }else if(variant===0){
        box(112,29,7,81,ink);
        c.drawImage(dialFace(),74,72,84,84);
        l(ink,3,'M93 102L116 114L124 90');
      }
      for(let x of [90,601]){box(x,34,37,4,'#f5d5ce');glow(c,x+19,38,89,'#acdfff86')}
      for(let j=0;j<3;j++)c.drawImage(ironwork(),j*243,421,245,370);
      c.drawImage(platformFrieze(),0,405,731,47);
      brushWash(c,730,720,414+variant,false,true);
    },1.1);
  }
  function empireMotes(k,cam,t){
    for(let j=0;j<34;j++){
      const x=wrap(random(j)*1380-cam*.55+t*(k===1?54:15),1380)-54;
      const y=wrap(random(j*9)*770+t*(k===1?77:-50)*(.4+random(j*7)),770)-30;
      bg.save();bg.translate(x+Math.cos(t+j)*13,y);bg.rotate(j+t*1.8);
      const a=j%2?empireTints[k]:'#ff8042';
      bg.fillStyle=a;bg.globalAlpha=.73;
      if(k===1){bg.scale(Math.cos(j+t*2),1);bg.beginPath();bg.ellipse(0,0,5,2,0,0,7);bg.fill()}
      else {bg.fillRect(0,0,2,1.5);glow(bg,0,0,8,a+'60')}bg.restore()
    }
  }
  // In the residence firefly and petal currents separate behind the canopy.
  // Near the hippodrome the same breeze carries gold-stamped paper lamps.
  function palaceLantern(){
    return cutout('paper-sky',78,102,(c,p,l)=>{
      const g=c.createLinearGradient(12,13,66,71);
      ['#5c1f35','#bc3a31','#ff9b47','#d74e2f','#763440'].forEach((a,i)=>g.addColorStop(i*.25,a));
      const body='M15 17Q35 6 59 13Q71 27 65 56L54 83Q38 91 24 83L11 49Z';
      p(g,body);l('#321d34',2.5,body);
      l('#ffb760',1.7,'M16 21Q38 13 60 18M17 27Q32 22 62 23M20 67Q41 73 58 66');
      l('#892d25',1.3,'M27 16L31 80M44 15L45 80M56 17L52 78M15 37L63 34M14 47L65 44M16 59L64 56');
      p('#912231','M40 69L36 55Q25 53 25 38L34 44L40 33L46 44L55 38Q54 53 43 56Z');
      l('#ffdb86',2,'M40 65L39 51L34 45M40 52L47 44');
      p('#40172a','M23 80Q42 75 55 80L54 85Q38 91 25 85Z');
      glow(c,40,79,37,'#ffb83cb6');
      p('#fff0a6','M29 80L38 77L40 66L43 76L51 81L39 83Z');
    });
  }
  // Mina's stylus is a small gold stroke in the dark bark, not a
  // collectible. A near plane tree from the same garden passes the camera.
  function planeBark(seal=false){
    const source=empirePlate(8);
    return cutout('winter-plane-'+seal+!!source.painted,512,752,(c,p,l)=>{
      const trunk='M295 0L310 68L271 46L263 58L310 103L344 169L373 233L339 211L321 199L278 188L228 108L177 95L108 57L106 64L173 110L224 122L276 204L325 217L363 258L373 287L389 445L403 493L387 515L373 558H466L446 377L468 249V208L432 311L420 260L421 169L447 28L468 23V0L401 8L407 75L397 111L382 184L354 128L332 62L314 4Z';
      c.save();c.clip(new Path2D(trunk));c.drawImage(source,1410,0,470,449,0,0,470,449);c.restore();
      // The lower trunk flares continuously. Sample narrow bands from
      // the same plane tree rather than pasting an enlarged rectangular patch.
      const base='M389 445L393 513L384 550L376 630L351 679L341 705H505L465 596L447 468L449 445Z';
      c.save();c.clip(new Path2D(base));p('#532a2d',base);
      for(let j=0;j<24;j++){
        const y=445+j*11,u=j/24;
        const w=70+34*u+108*u*u*u;
        c.drawImage(source,1791,445+j*2.88,70,3.34,420-w*.51,y,w,12.2);
      }
      c.restore();
      l('#301829',3.4,'M389 443L393 513L383 567L377 624L346 686 M450 462L462 589L482 646L496 689');
      l('#552931',3.3,'M415 433L409 498L413 521L398 613L406 626L392 695 M438 544L440 583L456 624L466 684');
      l('#f1b371',1.54,'M400 453L399 484L407 491 M390 543L385 595L393 579 M418 563L409 611L418 645');
      l('#31192a',5,'M303 0L321 68L339 99M354 139L372 192M425 317L434 406M382 331L394 465L384 579L369 689');
      l('#efb76e',2,'M411 283L417 299L421 283M427 333L433 419L430 433M461 518L478 623');
      // Copper engraving on the bark. A thin waxed cord retains the stylus.
      l('#4a2031',5,'M385 290L407 274L431 286M390 295L421 304L431 294M394 304L399 316L426 328L440 307');
      l('#d39a53',2,'M388 292L408 279L427 287M397 296L411 308L426 303M402 315L421 322');
      if(seal){
        c.save();c.translate(409,348);
        c.fillStyle='#241528';c.beginPath();c.arc(0,0,24,0,6.284);c.fill();
        c.strokeStyle='#c3773a';c.lineWidth=3;c.stroke();
        for(let j=0;j<8;j++){
          p('#c67134','M-5 -13L0 -29 5 -13Z');l('#ffda77',1.2,'M-5 -13L0 -29');
          c.rotate(Math.PI*.25);
        }
        p('#942335','M-9 -10L0 -16 10 -10 9 10 0 15 -9 10Z');
        l('#ffe29b',2,'M-8 -5L0 6 8 -5M0 -12V9');c.restore();
      }else{
      l('#180e1a',9,'M398 288L341 248');
      l('#ffb04c',5,'M398 288L341 248');
      l('#fff3ae',1.7,'M392 282L343 247');
      p('#731d2b','M337 244L320 231L315 246L330 252Z');
      l('#ffc661',2,'M341 247L332 236L319 232L328 247L344 253');
      }
      for(let i=0;i<22;i++){
        const x=i<11?70+i*30:255+(i-11)*19,y=i<11?74+49*Math.sin(i*.59):68+66*Math.sin(i*.53);
        const r=32+39*random(71+i);
        c.save();c.translate(x,y);c.rotate(.39*random(i));
        c.beginPath();
        for(let j=0;j<32;j++){
          const a=Math.PI*2*j/32,d=r*(.68+.46*random(j+13*i));
          c.lineTo(Math.cos(a)*d,Math.sin(a)*d*.62);
        }
        c.closePath();c.clip();
        c.drawImage(source,1407+276*random(i+5),0,140,87,-r,-.7*r,r*2,r*1.4);
        c.restore();
      }
      p('#1c1933','M357 752L343 700L374 677L485 673L512 716L497 752Z');
      l('#b88753',4,'M349 701L375 684L477 676L501 703');
      brushWash(c,512,752,181);
    },1.15);
  }
  function arbor(s,cam,t,q){
    const span=(s.level.link?.start??s.level.width)-1280;
    const reach=(s.p?.x??0)-cam;
    for(let j=0;j<2;j++){
      const x=686+((j?.427:.124)*span-cam)*.72;
      if(x< -490||x>1770)continue;
      const inside=ease(1-Math.abs(reach-x)/385);
      bg.save();bg.translate(x,0);bg.scale(j?-1:1,1);
      bg.drawImage(planeBark(!!j),-417,-10,512,752);
      if(view.rise>12)window.RainEmpire?.fringe(planeBark(!!j),-417,-10,512,210);
      if(j){
        glow(bg,-8,338,46,'#ffa048',.16+.46*inside);
        glint(-8,338,18,'gold',inside);
        bg.restore();continue;
      }
      glint(-78,238,17,'gold',.22+.64*inside);
      bg.save();bg.translate(-87,229);bg.rotate(.2+.2*Math.sin(2.17*t)+.22*inside);
      bg.fillStyle='#651426';bg.fillRect(-6,1,9,41);bg.fillStyle='#e87947';bg.fillRect(-3,5,1.4,32);
      bg.restore();bg.restore();
    }
    if(q<.25||q>.91)return;
    // The private garden lies behind the screen. Only two views interrupt
    // the approach, leaving a broad clear area in the palace arena.
    const cx=584+(.64*span-cam)*.56;
    if(cx< -501||cx>1781)return;
    bg.save();bg.translate(cx-404,253);
    bg.drawImage(images.facades,30,557,790,317,0,216,808,284);
    for(let j=0;j<2;j++)bg.drawImage(arboretumTile(!!j),403*j,0,405,238);
    RainPassage.cornice(bg,'wood',-10,-15,828,72);
    RainPassage.cornice(bg,'tile',-10,229,828,54);
    RainPassage.cornice(bg,'screen',-10,175,828,76);
    for(let i=0;i<2;i++){
      // Hung from the eave: gone once the runner has climbed past it.
      const hung=1-ease((view.rise-30)/150);if(hung>.01){const was=bg.globalAlpha;bg.globalAlpha=was*hung;bg.drawImage(wisteria(i),408*i,-17,408,191);bg.globalAlpha=was}
    }
    bg.fillStyle='#0c172d35';bg.fillRect(0,12,808,415);bg.restore();
  }
  const silkCuts=new WeakMap();
  // A suspended crescent clasp closes once. Its blade stays above the lane
  // and the loose silk keeps swaying if the runner doubles back.
  function crescentClasp(){
    return cutout('crescent-clasp',92,113,(c,p,l)=>{
      c.lineJoin='round';
      p('#101020','M39 0L53 0 57 18 74 28 84 59 70 77 77 88 70 106 44 113 30 102 49 104 59 92 49 68 21 66 10 41 27 23Z');
      p('#623444','M44 0L49 1 55 23 67 29 80 55 64 79 55 68 34 64 16 43 30 23Z');
      p('#b16a39','M48 17L67 30 76 52 68 41 60 54 32 51 20 40Z');
      p('#192135','M66 46L63 69 41 64 24 51 30 38 44 26Z');
      p('#92334b','M44 26L52 42 43 55 35 43Z');
      p('#ceb083','M60 71L75 88 68 102 46 109 37 106 51 104 64 90Z');
      l('#f8c171',2.15,'M27 55L15 43 32 23 43 17 M70 70L80 53 68 29 51 19 M36 40L44 28 53 41 44 52Z M63 77L70 91 64 102 48 107');
      l('#ffd991',1.06,'M48 9L46 23 M33 26L42 33M52 34L61 29M31 46L42 57 M58 50L53 59 M20 42L35 30');
      for(let j=0;j<6;j++){c.fillStyle=j%2?'#61344c':'#fff3b1';c.fillRect(24+9*j,39+(j%2)*11,2,3)}
      brushWash(c,92,113,328,true);
    });
  }
  function unbind(x,age){
    bg.save();bg.translate(x,38);
    bg.fillStyle='#101222';bg.fillRect(-4,-39,8,50);
    bg.fillStyle='#e19346';bg.fillRect(-2,-39,1.5,47);
    bg.drawImage(crescentClasp(),-46,0,92,113);
    const close=ease((age-.12)/.21)-.79*ease((age-.63)/.92);
    bg.save();bg.translate(5,66);bg.rotate(.58-.92*close);
    const blade=casePath('M-4 3Q-22 18 -8 48L-4 52Q-13 32 8 12L8 2Z');
    bg.fillStyle='#92b6cc';bg.fill(blade);bg.lineWidth=2;bg.strokeStyle='#14182b';bg.stroke(blade);
    bg.strokeStyle='#fff0c9';bg.lineWidth=1.5;
    bg.stroke(casePath('M0 4Q-15 23 -8 45M-7 9L-9 15'));
    bg.restore();roller(5,65,23,close*2);
    glint(-4,43,12,'red',.47+.4*close);
    if(age>.29&&age<.79){
      const u=(age-.29)/.5;
      glint(0,89,36,'gold',Math.sin(Math.PI*Math.sqrt(u)));
      for(let j=0;j<4;j++){
        bg.save();bg.translate(-16*u-61*u*random(j),89+59*u*u-22*u*random(j+8));
        bg.rotate(3*u+j);bg.globalAlpha=.82*(1-u);
        bg.fillStyle=j%2?'#ec3542':'#ffa765';bg.fillRect(-6,-1,14,2);bg.restore();
      }
    }
    bg.restore();
  }
  // A continuous ribbon between spires. Broad folds catch vermilion
  // highlights. Its free end is a frayed strip of silk, never a hook.
  function redSilk(s,cam,t,q){
    const span=(s.level.link?.start??s.level.width)-1280;
    const travel=.55*cam,stop=span*.55*.815;
    const runner=(s.p?.x??cam)-cam;
    const count=7,step=(stop-398)/count;
    const tip=stop-travel;
    if(tip<runner+362&&!silkCuts.has(s))silkCuts.set(s,t);
    const age=stillAir?2:Math.max(0,t-(silkCuts.get(s)??t));
    const drop=ease((age-.31)/.57);
    const recoil=drop*Math.exp(-2.55*Math.max(0,age-.55))*Math.sin((age-.55)*9.48);
    for(let i=0;i<count;i++){
      const x=i*step+398-travel;
      if(x>1324||x+step< -99)continue;
      const last=i===count-1,h=97+random(i+20)*35;
      const h2=last?127+drop*(84+19*Math.sin(t*1.7))+31*recoil:97+random(i+21)*35;
      const near=ease(1-Math.abs(runner-x-step*.5)/460);
      const slack=39+29*random(288+i)+near*19;
      const A={x,y:h},B={x:x+step,y:h2};
      const mid=x+step*.5,under=h+slack+.55*(h2-h);
      const offset=7*Math.sin(t+i),fall=last?drop*(21*Math.cos(t*1.7)-54)-21*recoil:0;
      bg.save();
      if(i===0&&!(view.rise>60))bg.drawImage(wisteria(0),x-207,-19,389,206);
      bg.fillStyle='#0f1525';bg.fillRect(x-2,-8,4,h+11);
      bg.fillStyle='#c8944f';bg.fillRect(x-1,-8,.9,h+11);
      const hx=mid+offset,hy=under+.46*slack;
      bg.beginPath();bg.moveTo(A.x,A.y);
      bg.quadraticCurveTo(hx,hy,B.x+fall,B.y);
      bg.quadraticCurveTo(hx,hy+13+offset*.31,A.x,A.y+4);
      bg.closePath();bg.strokeStyle='#381128';bg.lineWidth=2.5;bg.stroke();
      const cloth=bg.createLinearGradient(A.x,0,B.x,0);
      cloth.addColorStop(0,'#9f152e');cloth.addColorStop(.34,'#e82544');
      cloth.addColorStop(.54,'#7e1832');cloth.addColorStop(.9,'#c51c3e');cloth.addColorStop(1,'#5c142c');
      bg.fillStyle=cloth;bg.fill();
      bg.beginPath();bg.moveTo(A.x,A.y+1);bg.quadraticCurveTo(hx,hy+1,B.x+fall,B.y);
      bg.strokeStyle='#ff835b';bg.lineWidth=1;bg.stroke();
      bg.fillStyle='#96704b';bg.fillRect(x-4,h-4,8,12);
      if(last&&drop>.04){
        bg.strokeStyle='#cf2842';bg.lineWidth=1.4;bg.beginPath();
        for(let z=0;z<4;z++){
          bg.moveTo(B.x+fall-1,B.y);bg.quadraticCurveTo(B.x+fall+5,B.y+2+z*2,B.x+fall+15+z*6,B.y+Math.sin(t*2+z)*8);
        }bg.stroke();
      }
      bg.restore();
    }
    if(tip>-70&&tip<1350)unbind(tip,age);
  }
  function palaceWind(s,cam,t){
    if(s.index===8){
      const b=cam*.59;
      for(let i=0;i<9;i++){
        const x=308+i*1440-b;
        if(x< -95||x>1364)continue;
        const close=ease(1-Math.abs(s.p?.x-cam-x)/429)||0;
        // Suspended from the palace eave. Three small brass bells in a breeze.
        for(let j=-1;j<=1;j++){
          const h=135+42*random(i+6)+(!j?58:0),at=x+j*57;
          const phi=.044*Math.sin(t*1.9+i+j)+close*.098*Math.sin(t*3.7+j);
          bg.save();bg.translate(at,-9);bg.rotate(phi);
          lampCord(true,h,131,2.4,'#0b1520');
          bg.drawImage(marketLamp(true),-65.5,h-65.5,131,131);
          glow(bg,0,h,65,'#ffb46983',.22+close*.68);
          bg.translate(0,h+21);bg.rotate(-phi*.8-.1*Math.sin(t*3.1+i+j));
          bg.drawImage(windFan(),-23,-3,46,45);bg.restore();
        }
      }
      return;
    }
    const rx=cam*.26;
    for(let j=0;j<18;j++){
      const r=random(j+90),v=wrap(j*.633+t*(.025+.056*r),1),age=ease(v*6)*ease((1-v)*9);
      const size=15+47*r*r;
      const x=wrap(1670*random(j*9+2)-rx*(.28+r)+48*v,1670)-135;
      if(x< -70||x>1350)continue;
      const y=496-v*562;
      bg.save();bg.translate(x+Math.sin(t*1.1+j)*11,y);bg.rotate(.13*Math.sin(t*1.4+j));
      bg.globalAlpha=age*(.51+.49*r);bg.drawImage(palaceLantern(),-.39*size,-.51*size,.78*size,1.02*size);
      glow(bg,0,.2*size,size*1.33,'#ff9a4a',.27+.05*Math.sin(t*5+j));bg.restore();
    }
  }
  function fishWake(x,y,t,j,presence){
    // Every bright ring begins when a drop reaches the surface, then breaks.
    const a=wrap(j*.372+t*.57,1),r=5+35*a;
    bg.save();bg.globalAlpha=presence;
    if(a>.42){bg.fillStyle='#9dfeff';bg.fillRect(x,y-480+480*((a-.42)/.58)**2,1.15,11)}
    bg.scale(1,.24);bg.globalAlpha=presence*(1-a);
    bg.strokeStyle='#7ee6e6';bg.lineWidth=2;
    bg.beginPath();bg.ellipse(x,y/.24,r,r,0,.1,5.7);bg.stroke();
    bg.beginPath();bg.ellipse(x,y/.24,r*.71,r*.71,0,1.23,4.67);bg.stroke();
    bg.restore();glint(x,y,11,'ice',presence*(1-a)**4);
  }
  // The blue pilot fires are bound to their bases, never to the camera.
  // A whole painted column with its own silhouette and candle. Cutting it out
  // of the plate by hand left a slab of wall beside the capital.
  function speakingStone(){
    return cutout('speaking-stone',182,565,c=>{
      c.drawImage(images['c-pillar'],0,0,182,565);
      c.globalCompositeOperation='source-atop';
      const shade=c.createLinearGradient(20,0,162,0);
      shade.addColorStop(0,'#060c23b0');shade.addColorStop(1,'#042a3148');
      c.fillStyle=shade;c.fillRect(0,0,182,565);
    },1.31);
  }
  function drownedScale(){
    return cutout('serpent-diving',45,56,(c,p,l)=>{
      p('#0a1721','M0 18L7 9L18 16L24 1L29 13L36 14L44 29L34 48L12 54L0 41Z');
      p('#a56932','M4 19L8 13L19 19L24 5L28 15L35 16L41 29L34 44L12 49L5 44Z');
      p('#084453','M4 24L17 16L34 20L39 36L23 44L3 39Z');
      p('#0b2639','M9 24L20 21L32 23L22 33H16Z');
      p('#6ae3cf','M14 25L20 22L28 25L20 30Z');
      l('#fad197',1.6,'M8 16L12 18M22 15L24 9M29 18L35 19M4 23L19 16L27 19M12 45L25 48');
    });
  }
  function poolSignal(s,cam,t){
    const span=(s.level.link?.start??s.level.width)-1280;
    const focus=(s.p?.x??cam+572)-cam;
    // Only a glimpse of bronze cuts the surface before the guardian appears.
    const wake=524+(.468*span-cam)*.47+wrap(185*t,2380)-1170;
    if(wake>-180&&wake<1860&&cam/span<.78){
      bg.save();bg.globalCompositeOperation='source-over';
      const scale=drownedScale();
      for(let j=14;j>=0;j--){
        const x=wake-j*24,u=t*4.3-j*.44;
        const y=509+27*Math.sin(u);
        const a=ease(1-Math.abs(j-7)/7)*ease(1-Math.abs(x-640)/824);
        bg.save();bg.translate(x,y);bg.rotate(.438*Math.cos(u));
        bg.globalAlpha=.72*a;bg.drawImage(scale,-18,-22,38,46);bg.restore();
        bg.fillStyle='#b9edf5';bg.globalAlpha=.42*a;
        bg.fillRect(x-15,y+8,21,1.2);bg.fillRect(x-22,y+13,13,.96);
      }
      bg.restore();
    }
    const drift=cam*.49;
    for(let n=0;n<3;n++){
      const x=682+([.169,.397,.626][n]*span*.49-drift);
      if(x< -238||x>1518)continue;
      const z=n===1?1.31:1.12;
      bg.save();bg.translate(x,576);bg.scale(n===1?-z:z,z);
      const stone=speakingStone();
      if(wetLight){
        bg.save();bg.scale(1,-.6);bg.globalAlpha=.44;
        bg.drawImage(stone,-109,-548,182,565);bg.restore();
      }
      bg.drawImage(stone,-109,-548,182,565);
      const flame=.25+.58*ease((focus-x+385)/430)+.17*Math.sin(t*3.3+n);
      glint(36,-94,28,'ice',flame);
      glow(bg,36,-94,78,'#209ddc',flame);
      bg.save();bg.globalCompositeOperation='lighter';bg.globalAlpha=.8*flame;
      bg.drawImage(scintillation('ice'),9,0,57,122);bg.restore();
      bg.restore();
    }
  }
  function cisternLife(s,cam,t){
    const drift=cam*.28;
    for(let i=0;i<17;i++){
      const x=160+i*209-drift;
      if(x< -53||x>1333)continue;
      fishWake(x,483+135*random(i+15),t,i,.54);
    }
    for(let i=0;i<6;i++){
      const x=wrap(315*i-drift+42*t+26*Math.sin(t*.7+i),1810)-210;
      if(x< -73||x>1350)continue;
      const y=539+86*random(47*i)+27*Math.sin(t*1.3+i*3);
      const f=t*6.1+3*i;
      bg.save();bg.translate(x,y);bg.rotate(.23*Math.cos(t*1.3+i*3));bg.scale(.56,.44);
      bg.globalAlpha=.64;bg.drawImage(koiBody(i%2),-82,-37,146,78);
      bg.translate(-62,0);bg.rotate(Math.sin(f)*.41);bg.drawImage(poolTail(),-56,-30,61,60);bg.restore();
      glow(bg,x,y,49,'#16ffe55a',.51);
    }
  }
  function ironRain(x,y,t,id,hot){
    const u=wrap(t*.56+id*.6,1),f=ease(u*6)*ease((1-u)*2.6);
    if(!hot||f<.04)return;
    const kind=hot===2?'gold':'ice';
    glint(x,y,30,kind,.7*f);
    bg.save();bg.globalCompositeOperation='lighter';bg.strokeStyle=hot===2?'#ff9a4a':'#c2ecff';bg.lineWidth=1.35;
    for(let j=0;j<13;j++){
      const a=u*.98-.032*j;
      if(a<=0||a>.52)continue;
      const vx=(random(j*3+id)-.5)*176,vy=-66-97*random(7*j+id);
      const z=a*.83;
      bg.globalAlpha=.88*ease(1-a/.52);
      bg.beginPath();bg.moveTo(x+vx*z,y+z*(vy+385*z));bg.lineTo(x+vx*a,y+a*(vy+385*a));bg.stroke();
    }
    bg.restore();
  }
  function arsenalHeat(dx,t){
    for(let j=0;j<3;j++){
      const x=dx+[1129,535,160][j],y=[383,406,425][j];
      if(x< -90||x>1370)continue;
      const g=.42+.25*Math.sin(t*3.2+j)*Math.sin(t*4.7+j);
      glow(bg,x,y,111,'#ff8039',g);
      glint(x,y,34,'gold',g);
      ironRain(x,y,t,3*j+1,2);
      bg.save();bg.scale(1,.19);glow(bg,x,550/.19,104,'#ff8039',g*.71);bg.restore();
    }
  }
  // A near watch tower, teased from the left curtain of the Yedikule painting.
  // Its feet extend below the whole viewport, including the low rooftop.
  function watchTurret(){
    const source=empirePlate(13);
    return cutout('turret-'+!!source.painted,239,760,(c,p,l)=>{
      const turret='M120 71L121 96L152 126L193 178Q232 190 229 205L224 209L232 734H2L11 207Q7 188 42 178L80 140L116 97L116 82L111 77L118 78Z';
      c.save();c.clip(new Path2D(turret));c.drawImage(source,94,0,239,603,0,0,239,603);
      c.drawImage(source,155,290,155,204,2,469,233,267);
      const shadow=c.createLinearGradient(0,0,225,21);
      shadow.addColorStop(0,'#0a0e21b9');shadow.addColorStop(.6,'#20193273');shadow.addColorStop(1,'#48091e19');
      c.fillStyle=shadow;c.fillRect(0,0,239,748);c.restore();l('#241325',1.65,turret);
      p('#251526','M4 451Q114 436 233 451V476Q121 467 4 477Z');
      l('#be7054',1.8,'M5 454Q115 439 231 454M8 467Q138 457 226 469');
      l('#ac6545',1,'M164 232L192 236L210 237M101 170L117 103L137 168');
      // Follow the curved battlement above even the upper path. The lower
      // band disappears behind the deck near the arena.
      p('#251526','M5 319Q119 299 227 319V346Q119 332 5 346Z');
      l('#be7054',1.85,'M6 320Q119 301 225 320M6 338Q116 324 226 338');
      l('#744037',2.5,'M5 345Q124 327 227 345');
      // The relay has seven charged slits set along the bronze parapet.
      for(let j=0;j<7;j++){
        const x=35+28*j,y=321+.00076*(x-120)**2;
        c.fillStyle='#57351b';c.fillRect(x-8,y-6,17,12);
        c.fillStyle='#170d18';c.fillRect(x-7,y-5,15,10);
        c.fillStyle='#f6b15c';c.fillRect(x-8,y-6,16,1);
      }
    },1.5);
  }
  function outerWall(s,cam,t){
    const span=(s.level.link?.start??s.level.width)-1280;
    const player=(s.p?.x??cam+525)-cam;
    for(let j=0;j<2;j++){
      const x=550+([.176,.581][j]*span-cam)*.47;
      if(x< -370||x>1640)continue;
      const z=j?1.29:1.11;
      const near=ease((player-x+535)/612);
      bg.save();bg.translate(x,j?-106:-18);bg.scale(j?-z:z,z);
      bg.drawImage(watchTurret(),-120,0,239,760);
      const u=.5+.5*Math.cos(t*3.3);
      glint(-42,222,17,'gold',.44+.27*u);
      glint(10,221,17,'gold',.61-.24*u);
      if(j===0)hung(pennant(),-52,239,101,204,.04*Math.sin(t*1.3));
      else{
        glint(-2,90,44,'red',near*(.45+.2*u));
        shaft(-3,92,1.23+.06*u,335,29,'#d73c2a',.32*near);
      }
      for(let i=0;i<7;i++){
        const a=ease(near*7-(j?6-i:i));
        if(a===0)continue;
        const sx=-85+28*i,y=321+.00076*sx*sx;
        bg.globalAlpha=a;bg.fillStyle=j?'#7de8fb':'#fead58';bg.fillRect(sx-4,y-2,9,4);bg.globalAlpha=1;
        glint(sx,y,13,j?'ice':'gold',a*(.77+.1*Math.sin(t+i)));
      }
      bg.restore();
    }
  }
  function tombWatcher(s,cam,t,dx){
    const f=gridPower(s),x=dx+842,y=91;
    const power=.2+.43*f;
    glint(x-65,y,44,'gold',power*(.89+.11*Math.sin(t*1.85)));
    // The palace projectors comb the clouds above the gate, tracking the
    // direction of the approaching runner without crossing the combat plane.
    const lean=Math.max(-1,Math.min(1,((s.p?.x??0)-cam-x)/710));
    for(let j=-1;j<=1;j+=2){
      const px=dx+842+j*174;
      const a=Math.PI+j*(.42+.29*Math.cos(t*.35+2*j))+.16*lean;
      shaft(px,251,a,325,38,'#ffce89',.27+.09*f);
      glint(px,251,15,'gold',.86);
    }
  }
  // The horizon is locked to each street's quay, sill or parapet. Instead
  // of tiling a picture, open the panorama gradually and follow the runner
  // into its landmark. All attached glints are in the same painted space.
  const reveal = [
    // near zoom, widest zoom, last zoom, final lateral reach, anchor
    [1.24,1.02,1.20,1,497], // Sirkeci, ferry's edge
    [1.59,1.12,1.30,.62,441], // plane trees, then the double gate
    [1.43,1.04,1.33,1,277], // from the obelisk to the eastern domes
    [1.58,1.24,1.44,1,426], // keep the head concealed until the turn
    [1.56,1.09,1.46,1,351],
    [1.44,1.15,1.40,1,435],
    [1.52,1.05,1.35,.54,153]
  ];
  // The far shore warms gradually after the three pulses. Glass and its
  // reflected pools stay registered to the painted window, even when zoomed.
  function shorePulse(q,t){
    const u=wrap(t,6.5),sign=u<1.6?Math.sin(Math.PI*wrap(u*1.875,1))**4:0;
    const windows=[95,174,300,326,351,419,454,494,526,566,617];
    for(let j=0;j<windows.length;j++){
      const x=windows[j]*2.603,y=j<2?335:291;
      const light=ease((q-j*.056)/.22)*.75+sign*.24;
      glow(bg,x,y,98,'#ffa456',light*.64);
      glint(x,y+7,15,'gold',light*.85);
      if(wetLight&&j%2===0&&light>.035){
        bg.save();bg.globalCompositeOperation='lighter';bg.globalAlpha=.67*light;
        bg.drawImage(scintillation('gold'),x-42+3*Math.sin(j+t),541,84,152);bg.restore();
      }
    }
    glint(1289,228,38,'ice',.52*sign);
  }
  function imperialHour(k,q){
    const c=['#ffb06f','#9e2e18','#59113c','#073e56','#2b6171','#d44d18','#6a1217'][k];
    const d=['#516986','#93468c','#535889','#448ca0','#ffbd87','#663748','#d84920'][k];
    const x=ease((q-.17)/.68);
    const tone=bg.createLinearGradient(0,0,0,720);
    tone.addColorStop(0,(x<.5?d:c)+Math.round(Math.abs(x-.5)*74).toString(16).padStart(2,'0'));
    tone.addColorStop(.32,'#05112309');
    tone.addColorStop(.52,'#08132938');
    tone.addColorStop(.79,'#06112a57');
    tone.addColorStop(1,(k===5?'#301325':'#0b1223')+'2e');
    bg.fillStyle=tone;bg.fillRect(0,0,1280,720);
  }
  function palacePlate(s,cam,t,k,q,rise=0){
    const plot=reveal[k],deep=window.RainEmpire;
    const z=plot[0]+(plot[1]-plot[0])*ease(q/.52)+(plot[2]-plot[1])*ease((q-.52)/.48);
    const dx=-Math.max(0,(1640*z-1280)*plot[3]*q);
    const dy=plot[4]*(1-z)+rise*.25;
    const plate=empirePlate(s.index);
    bg.save();bg.translate(dx,dy);bg.scale(z,z);
    if(k===0){
      if(deep)deep.shore(s.index,plate,0,-104,1640,720,99);else
      bg.drawImage(plate,0,-104,1640,720);
      bg.drawImage(plate,0,plate.height*.89,plate.width,plate.height*.11,0,613,1640,108);
      if(wetLight){
        bg.save();bg.globalAlpha=.63;
        for(let j=0;j<17;j++){
          const r=(j*11)%73;
          bg.drawImage(plate,0,plate.height*(.891+r/803),plate.width,plate.height*.013,
            Math.sin(t*2.4+j*2.1)*2,551+j*10,1640,10);
        }
        bg.restore();
      }
      // A few passengers step out as the seemingly empty station wakes.
      bg.save();bg.translate(-dx/z,0);
      if(q>.16)commuters(-dx/z,t,true,ease((q-.16)/.17));
      bg.restore();
      if(rise<0){bg.save();bg.translate(0,1441);bg.scale(1,-1);bg.drawImage(plate,0,plate.height*.89,plate.width,plate.height*.11,0,613,1640,108);bg.restore()}
    }else if(deep)deep.shore(s.index,plate,0,0,1640,720,rise);
    else bg.drawImage(plate,0,0,1640,720);
    if(k===0)shorePulse(q,t);
    if(k===5)arsenalHeat(0,t);
    if(k===6)tombWatcher(s,cam,t,0);
    bg.restore();
  }
  const empireKit={bg,cutout,glow,glint,shaft,plate:empirePlate,still:stillAir};
  function empireVista(s,cam,t){
    const i=s.index,k=i-7,travel=skylineTravel(s,cam),dx=-360*travel;
    bg.save();
    const tt=stillAir?0:t,deep=window.RainEmpire,rise=view.rise||0;
    // Depths are listed in empire.js. Hung things sink with the wall they
    // hang from; boats and passengers stay registered to their own water.
    if(deep){if(!deep.kit)deep.open(deep.kit=empireKit);deep.behind(s,cam,tt,travel,rise)}
    palacePlate(s,cam,tt,k,travel,rise);
    if(k===0){
      const fx=978-1460*travel;
      bg.save();bg.translate(fx,rise*.27+567+Math.sin(tt*1.5)*2);bg.rotate(-.013+.006*Math.sin(tt));
      bg.translate(0,-41);bg.scale(.76,.76);
      // The painted ghost steamer, once its art is in.
      const hulk=deep?.piece('lay-gemi',7);
      if(hulk)bg.drawImage(hulk,-330,-228,660,660*hulk.height/hulk.width);
      else{bg.drawImage(lastFerry(false),-282,-114,564,177);bg.drawImage(lastFerry(true),-282,-114,564,177);}
      const close=ease(1-Math.abs((s.p?.x??0)-cam-fx+226)/480);
      salute(-226,-43,.53+close+.11*Math.cos(tt*4));
      shaft(257,-22,-1.38+.055*Math.sin(tt),271,30,'#8bd4ee',.22+.29*close);
      glint(257,-22,18,'ice',.63);glint(-262,-22,11,'red',.63);
      bg.drawImage(scintillation('red'),-279,19,32,71);
      bg.drawImage(scintillation('ice'),235,19,40,71);
      for(let i=0;i<8;i++){
        const p=wrap(tt*.37+i/8,1);
        glow(bg,-99-124*p,-105-61*p,19+33*p,'#dfdddb',.39*(1-p));
      }
      bg.restore();
      gulls(tt,cam,0);
    }
    deep?.drift(s,cam,tt,travel,rise);
    bg.save();bg.translate(0,Math.max(-20,rise*.46));
    if(k===0||k===2){
      const speed=cam*.39;
      for(let j=Math.floor(speed/1700);j*1700-speed<1700;j++){
        if(k===0&&j!==0 || k===2&&j!==1&&j!==3)continue;
        const width=j%2===0?430:330,x=j*1700-speed-225,y=740-width*1.5;
        if(x>1280||x+width<0)continue;
        bg.globalAlpha=.9;bg.drawImage(images.houses,x,y,width,width*1.5);
        bg.globalAlpha=1;houseAir(x,y,width,t,j);
        if(window.Nocturne?.active)houseLife(x,y,width,t,Math.abs(j));
        if(k===0)bg.drawImage(innBoard(),x+width*.72,y+55,107,158);
        if(k===2)hung(pennant(),x+width*.6,y+72,96,209,.021*Math.sin(tt*.75+j));
      }
    }
    // Lamps and vines hang from an eave: they fade once the runner is above it.
    const under=1-ease((rise-70)/230);
    if(k===1||k===2){bg.globalAlpha=k===1?under:1;if(bg.globalAlpha>.01)palaceWind(s,cam,tt);bg.globalAlpha=1}
    if(k===1)arbor(s,cam,tt,travel);
    if(k===2)redSilk(s,cam,tt,travel);
    if(k===1){
      bg.save();bg.globalAlpha=under*(1-ease((travel-.25)/.28));
      if(bg.globalAlpha>.02)garden(cam,tt,Math.max(0,rise));bg.restore();
      empireMotes(k,cam,tt)
    }
    bg.restore();
    bg.save();bg.translate(0,rise*.27);
    if(k===3){cisternLife(s,cam,tt);poolSignal(s,cam,tt)}

    if(k===6||k===2&&travel<.34)empireMotes(k,cam,tt);
    if(k===6)outerWall(s,cam,tt);
    if(k===4||k===3){
      if(wetLight)vaultedHall(k===3?4:2,t,dx,gridPower(s));
      if(k===4)voltage(s,cam,tt,travel);
      const offset=cam*.31,spacing=480;
      if(k===3)for(let j=Math.floor(offset/spacing);j*spacing-offset<1280;j++){
        const x=j*spacing-offset;
        if(j%3===0){
          const y=73+random(j+54)*90;
          bg.fillStyle='#181827';bg.fillRect(x-1,0,3,y);
          hung(marketLamp(true),x-56,y-32,112,112,.033*Math.cos(tt*.54+j));
        }
        if(j%3===0){
          glow(bg,x+16,533,106,'#16ffe547');
          bg.save();bg.globalCompositeOperation='lighter';bg.globalAlpha=.47;
          bg.drawImage(scintillation('ice'),x-64,536,144,210);bg.restore();
        }
      }
    }
    if(k===5){worksAnnex(s,cam,tt,travel);empireMotes(k,cam,tt)}
    bg.restore();
    bg.save();bg.translate(0,Math.max(-60,rise*.34));
    mist(cam,tt,k===0?1.04:k===3?.89:.5);bg.restore();
    deep?.rooms(s,cam,tt,rise);
    // Keep the warm windows behind the silhouette, especially at sword height.
    if(deep)deep.light(i,travel,s);else imperialHour(k,travel);
    bg.restore();
  }
  // Little pieces of the inner shore, not a repeating wall in front of it.
  const nightStops=[
    [[.255,1,331],[.445,5,0],[.689,2,334],[.928,3,265]],
    [[.163,2,292],[.342,3,253],[.55,1,309],[.722,4,268],[.926,2,318]],
    [[.289,5,0],[.534,3,245],[.845,5,0]],
    [[.182,3,283],[.445,6,0],[.672,1,291]],
    [[.214,7,284],[.45,1,258],[.629,7,330],[.869,2,348]],
    [[.05,4,330],[.54,3,320],[.9,1,314]],
    [[.09,2,371],[.3,4,341]]
  ];
  function roofStation(){
    return cutout('departures',1550,375,(c,p,l)=>{
      // Cut the glazing free of the original skyline. Its brass clock and
      // flanking masonry stay in this plate, not on the train beneath it.
      const arch='M211 372Q245 213 383 177Q522 120 697 180L738 233H808L847 180Q1005 120 1158 177Q1307 226 1325 372';
      c.save();c.clip(new Path2D(arch+'H1550V0H0V372Z'));
      c.drawImage(images.station,0,0,images.station.width,images.station.height*.523,0,0,1550,375);
      c.fillStyle='#04163435';c.fillRect(0,0,1550,375);c.restore();
      l('#0d1429',14,arch);
      l('#be8d56',2,'M213 367Q247 215 384 180Q521 124 695 184L737 236H810L848 184Q1005 124 1157 179Q1304 230 1323 375');
      l('#1c2c45',4,'M219 370Q255 222 390 184Q521 130 692 190L734 239H814L851 188Q1005 131 1156 183Q1298 235 1316 373');
      for(let j=0;j<13;j++){
        const x=263+83*j;
        l('#111526',2,'M'+x+' 7v49');
        glow(c,x,56,31,'#ff973b80');
        c.fillStyle='#fed087';c.fillRect(x-5,52,10,7);
      }
    },1.18);
  }
  // Only a climber sees the outside: two glazed vaults behind a parapet.
  function stationRoof(){
    return cutout('departures-roof',1610,214,(c,p,l)=>{
      for(const x of [430,1180]){
        const dome='M'+(x-345)+' 190Q'+(x-300)+' 40 '+x+' 34Q'+(x+300)+' 40 '+(x+345)+' 190Z';
        const g=c.createLinearGradient(0,34,0,190);g.addColorStop(0,'#14293f');g.addColorStop(.55,'#24303f');g.addColorStop(1,'#6b4630');
        p(g,dome);c.save();c.clip(new Path2D(dome));
        // Old glass: no two panes alike, a few lit from below, soot in the leads.
        for(let j=0;j<150;j++){
          const u=random(j*3+x),v=random(j*7+x),px=x-340+680*u,py=46+144*v;
          c.globalAlpha=.1+.2*random(j+5);c.fillStyle=j%5?(j%2?'#071020':'#3d6480'):'#ffb45e';
          c.beginPath();c.moveTo(px,py);c.lineTo(px+26,py-5);c.lineTo(px+30,py+20);c.lineTo(px+3,py+25);c.fill();
        }
        c.globalAlpha=.3;for(let j=0;j<70;j++){c.fillStyle=j%4?'#050b16':'#7fa9c4';c.fillRect(x-340+680*random(j+x),40+130*random(j*5),1.3,8+34*random(j*9))}
        c.globalAlpha=1;
        for(let j=-9;j<=9;j++)l('#0c1427',j%3?2.4:5,'M'+x+' 20Q'+(x+j*34)+' 60 '+(x+j*41)+' 200');
        for(const y of [70,108,150])l('#0c1427',3,'M'+(x-360)+' '+(y+34)+'Q'+x+' '+(y-26)+' '+(x+360)+' '+(y+34));
        l('#9fd4ff50',3,'M'+(x-250)+' 96Q'+(x-150)+' 46 '+x+' 42');c.restore();
        l('#0c1427',9,dome);l('#c08a55',2,'M'+(x-340)+' 186Q'+(x-296)+' 42 '+x+' 36Q'+(x+296)+' 42 '+(x+340)+' 186');
        p('#0f1a30','M'+(x-120)+' 36h240v-10h-240z');for(let j=0;j<9;j++)l('#0f1a30',3,'M'+(x-112+j*28)+' 26l6 -13l6 13');
      }
      p('#111a30','M0 176H1610V214H0Z');l('#c08a55',2,'M0 177H1610');l('#40527a',1.4,'M0 190H1610M0 206H1610');
      for(let j=0;j<21;j++){p('#18233f','M'+(8+j*79)+' 164h34v14h-34z');glow(c,25+j*79,196,20,'#ff9a3c70')}
      for(const x of [805,60,1550]){p('#111a30','M'+(x-26)+' 176V92h52v84z');p('#1c2c4c','M'+(x-32)+' 92L'+x+' 52L'+(x+32)+' 92Z');l('#c08a55',2,'M'+(x-32)+' 92L'+x+' 52L'+(x+32)+' 92M'+x+' 52V26');p('#ffc974','M'+(x-9)+' 150v-30q9 -12 18 0v30z');glow(c,x,136,34,'#ff9a3c90')}
    },1.2);
  }
  function coveredStop(x,t,active){
    bg.save();bg.translate(x-775,-43);
    if((view.rise||0)>20)bg.drawImage(stationRoof(),-30,-196,1610,214);
    for(let d=0;d<2;d++){
      const offset=d?1330:0;
      bg.drawImage(images.facades,871,530,325,368,offset,262,220,494);
      bg.drawImage(images.facades,871,483,195,432,offset+39,267,135,512);
      bg.drawImage(platformFrieze(),offset,344,221,76);
      glow(bg,offset+108,357,79,'#ffb14d80');glint(offset+108,364,17,'gold',active);
      if(d){
        bg.drawImage(brassSignal(false),offset+77,313,81,157);
        glint(offset+117,active>.46?420:391,20,active>.46?'ice':'red',.66);
      }
    }
    bg.drawImage(roofStation(),0,0,1550,375);
    gauge(775,198,42,t*.19);
    if(wetLight){
      shaft(223,195,-.47,399,119,'#ffcc98',.14+.15*active);
      shaft(1327,195,.47,399,119,'#92d4ff',.18+.12*active);
    }
    bg.restore();
  }
  // The shutters beside each dispatch booth used to be identical. A single
  // object behind the glass tells whose office this is, without a prompt.
  function arcadeCase(){
    return cutout('brass-recess',100,150,(c,p,l)=>{
      const silhouette='M5 8L12 7 17 2H83L88 7 96 8V141L88 142 83 148H17L12 142 5 141Z';
      const brass=c.createLinearGradient(0,0,95,130);
      ['#7f452e','#f8c883','#8e5b3f','#2a2833','#b27749'].forEach((v,i)=>brass.addColorStop(i/4,v));
      p(brass,silhouette);l('#131628',3,silhouette);
      const wall=c.createLinearGradient(0,12,0,139);
      ['#100f1b','#2c2534','#251620','#141828'].forEach((v,i)=>wall.addColorStop(i/3,v));
      const inset='M10 135V30Q10 10 50 9Q90 10 90 30V135Z';
      p(wall,inset);l('#191b25',2,inset);
      for(let x=14;x<89;x+=6){
        c.fillStyle='#ad795824';c.fillRect(x,25+Math.abs(x-50)*.21,.84,108-Math.abs(x-50)*.21);
      }
      l('#d79458',1.35,'M12 39Q7 14 50 13Q93 14 88 39 M12 133H88 M15 140H83');
      l('#140f17',1,'M14 81H86M14 84H86 M10 26V135M91 26V135');
      for(const x of [8,92])for(const y of [10,59,113,138]){
        c.fillStyle='#2a1b26';c.beginPath();c.arc(x,y,2.25,0,6.29);c.fill();
        c.fillStyle='#ffe2a1';c.fillRect(x-1,y-1.8,1.8,1.3);
      }
      p('#523132','M40 28L44 18H56L60 28Z');l('#dfa36c',1,'M40 28H60L56 18H44Z');
      glow(c,50,29,35,'#ffc470',.59);
      brushWash(c,100,150,391,true);
    },1.5);
  }
  const casePaths=new Map();
  function casePath(d){
    let p=casePaths.get(d);if(!p)casePaths.set(d,p=new Path2D(d));return p;
  }
  function tariffGlass(route,t,near,rescued){
    bg.save();bg.translate(14,55);
    bg.drawImage(arcadeCase(),0,0,100,150);
    const ink='#151728',copper='#d59156',pale='#fff1bf';
    const light=.31+.55*near;
    const bar=(x,y,w,h,tint)=>{bg.fillStyle=tint;bg.fillRect(x,y,w,h)};
    const stroke=(path,color,w)=>{bg.strokeStyle=color;bg.lineWidth=w;bg.stroke(casePath(path))};
    if(route===0){
      // The first outage, fixed at 02:17. Only the escapement restarts.
      bg.save();bg.translate(50,78);bg.rotate(.27*near*Math.sin(4.3*t));
      bar(-1,0,2,40,copper);
      bg.drawImage(RainPassage.carriageWheel(),-13,27,26,26);bg.restore();
      bg.drawImage(dialFace(),16,28,68,68);
      stroke('M68 54L50 62 75 67',ink,2.7);
      glint(50,62,7,'gold',light);
    }else if(route===1){
      // The clerk's stamp feeds one name at a time into a pair of rollers.
      const phase=wrap(t*.62,1),slip=ease((phase-.14)/.52);
      bg.save();bg.beginPath();bg.rect(16,31,68,48);bg.clip();
      bg.drawImage(ledger(0),18,31+47*slip,64,46);
      bg.drawImage(ledger(0),18,-17+47*slip,64,46);bg.restore();
      for(let j=0;j<4;j++){
        const x=24+j*14,y=77+36*wrap(phase+j*.07,1);
        bg.save();bg.translate(x,y);bg.rotate(.09*Math.cos(t*8+j));
        bar(-3,0,10,16,j===2?'#5795b3':'#d6bd87');bar(-2,3,7,2,'#563c35');bar(-2,8,4,1,'#513331');bg.restore();
      }
      bar(15,68,70,18,ink);bar(18,70,64,4,copper);
      roller(33,77,29,slip*6.283);roller(64,77,29,-slip*6.283);
      bar(18,121,64,10,'#44313a');bar(16,120,68,2,copper);
    }else if(route===2){
      // Ceramic insulators and a moving current trace on the stolen feeder.
      bar(16,47,69,71,ink);
      for(let j=0;j<2;j++){
        const x=22+j*36;bar(x+7,34,5,90,copper);
        for(let k=0;k<9;k++){
          const y=46+k*7;
          bar(x-3,y,24,6,'#48253a');bar(x-2,y,22,3,j?'#4d9aaf':'#cd794d');
          bar(x+3,y,7,2,pale);
        }
        roller(x+9,114,23,(j?1:-1)*t);
        const at=wrap(t*61+j*36,64);
        glint(x+9,42+(j?at:64-at),26,'ice',.22+near*.77);
      }
      stroke('M32 37L40 33 46 39 49 35 55 41 66 35','#80ebff',1.9);
    }else if(route===3){
      // Two pans weigh the names against the brass paid for them.
      const a=.12*Math.sin(t*1.8)+.19*(1-2*near);
      bar(47,31,6,90,copper);bar(49,36,2,77,pale);
      bg.save();bg.translate(50,49);bg.rotate(a);
      bar(-34,-2,68,6,ink);bar(-33,-2,66,3,copper);bg.restore();
      for(const side of [-1,1]){
        bg.save();bg.translate(50+21*side,50+a*21*side);
        stroke('M-15 41L0 0 15 41',copper,1.25);
        if(side===1)bg.drawImage(ledger(1),-13,24,26,18);
        else for(let j=0;j<4;j++)bar(-8,27+j*4,15,3,'#efb955');
        stroke('M-16 41Q0 60 16 41Z',copper,2.5);bg.restore();
      }
      roller(50,49,19,a);bar(29,119,42,6,copper);
    }else{
      // The same folded crossing slips float on the water one street on.
      for(let j=0;j<3;j++){
        const y=51+31*j;
        bar(15,y+5,70,6,ink);bar(15,y+5,70,1.45,copper);
        bg.drawImage(ticketSkiff(j),62,12,94,52,27,y-20,47,26);
        if(j<rescued)glint(50,y-14,16,'gold',light);
      }
    }
    glint(50,29,17,'gold',light);
    bg.fillStyle='#9ddfff28';bg.fill(casePath('M12 43L37 18H55L12 72ZM88 91L45 132H61L88 104Z'));
    bg.restore();
  }

  function windowBlock(x,y,type,t,at,near,route,rescued=0){
    const high=type===1||type===3,w=high?362:446;
    const h=w*.56;
    const tile=type===1?1:type===3?3:type===4?0:2;
    bg.save();bg.translate(x-w/2,y);
    for(let j=0;j<3;j++){
      if(y+h*j>725)break;
      const b=j?1:tile;
      bg.drawImage(images.facades,b%2*836,470*Math.floor(b/2),836,470,0,j*h,w,h+.5);
      if(j===0){
        if(type===2)teaHouse(0,0,w,h,t,at);
        if(type===3){
          dispatch(0,0,w,h,t,near*.88+.14,route);
          bg.save();bg.scale(w/400,h/225);tariffGlass(route,t,near,rescued);bg.restore();
        }
        if(type===4)nightWash(0,0,w,h,t,at);
        if(type===1)flatWindow(0,0,w,h,at,t,near);
        if(type===7){
          const vignette=at===3;
          bg.drawImage(arboretumTile(vignette?'letter':true),0,0,w,h);
          if(vignette)litTulip(w,h,t,near);
        }
      }
    }
    RainPassage.cornice(bg,high?'beam':'wood',-13,-14,w+26,45);
    if(!high&&type!==4)RainPassage.cornice(bg,type===7?'tile':'tent',-3,16,w+6,47);
    if(type===1||type===7){
      RainPassage.cornice(bg,'screen',-23,h-56,w+46,54);
      RainPassage.cornice(bg,'wood',-22,h-5,w+44,40);
    }
    if(type===2||type===1)stray(type===2?'loaf':'wash',65,-7,32,t,at,false,true);
    if(type===3){
      const label=route===5?'PIER   TICKETS':route===3?'CUSTOMS':route===1?'NIGHT   DISPATCH':'NIGHT   EXPRESS';
      bg.drawImage(stationSign(label),w/2-112,-121,224,127);
    }
    if(type===4){
      bg.drawImage(wisteria(at%3),-6,-31,256,133);
      bg.drawImage(teaSigns(),0,48,272,48,w-155,9,140,29);
    }
    bg.fillStyle='#08163249';bg.fillRect(0,4,w,736-y);
    bg.restore();
  }
  function promenades(s,cam,t){
    const i=s.index,stops=nightStops[i],n=(s.level.link?.start??s.level.width)-1280;
    for(let j=0;j<stops.length;j++){
      const [pos,type,y]=stops[j],x=590+(pos*n-cam)*.63;
      const span=type===5?778:type===6?575:264;
      if(x< -span||x>1280+span)continue;
      const reach=ease(1-Math.abs(x-((s.p?.x??0)-cam))/842);
      if(type===5)coveredStop(x,t,reach);
      else if(type===6){
        // The side of the Collector's customs office faces the Bosphorus.
        windowBlock(x,216,1,t,j+1,reach,i);
        bg.drawImage(pennant(),x-64,217,128,280);
      }else windowBlock(x,y,type,t,j+1,reach,i,s.journey?.rescued||0);
    }
  }
  function panorama(s,cam,t){
    if(s.index>=7)return empireVista(s,cam,t);
    const dx=shoreView(s,cam,t);
    const tt=stillAir?2.9:t;
    // Quays, houses and everything hung from the street sink faster than
    // the far shore when the lens climbs. Their cables run on overhead.
    const rise=view.rise||0,near=boroughs.near(rise),sink=boroughs.seaDrop(rise);
    const at=(y,draw)=>{bg.save();bg.translate(0,y);draw();bg.restore()};
    boroughs.landmarks(s.index,cam,(s.level.link?.start??s.level.width)-1280,tt,rise,seaFrame(s.index,skylineTravel(s,cam)).y+sink,mistSheet());
    bg.save();bg.translate(0,near);
    promenades(s,cam,tt);
    if(s.index===6)ferryGate(s,cam,t);
    if(s.index===2||s.index===3){
      // Suspension chains keep the customs clock anchored above the quay.
      const chain=s.index===2?-cam*.38:tollAnchor(s,cam);
      const x=chain+953.3*720/images.station.height;
      bg.fillStyle='#16172b';bg.fillRect(x-5,-1700,10,1926);bg.fillStyle='#966845';bg.fillRect(x-3,-1700,2,1912);
      districtClock(s,chain);
    }
    if(wetLight&&s.index>=2&&s.index<=4)vaultedHall(s.index,t,dx,gridPower(s));
    if(s.index===5)pier(cam,tt,s.level);
    bg.restore();
    at(sink,()=>s.index===5?mist(cam,t,.7):s.index===6?mist(cam,t,.3):s.index===4||mist(cam,t,s.index<2?1:.42,s.index<2?0:1));
    details(s,cam,t,dx,near,sink);
    if(s.index===6)farewell(s,cam,t);
    if(wetLight)boroughs.veil(s.index,cam,t,1,rise);
    boroughs.deep(s.index,rise);
    if(s.index>=2)return;
    bg.save();bg.translate(0,near);
    const drift=cam*.46;
    for(let i=0;i<6;i++){
      if(i&&i!==2&&i!==5)continue;
      const x=i===0?-185-drift:1600+i*713-drift;
      const w=i===0?424:263+random(i)*245;
      if(x>1280||x+w<0)continue;
      const y=i===0?79:Math.max(735-w*1.5,64+random(i*66)*295);
      bg.globalAlpha=i===0?.98:.77;bg.drawImage(images.houses,x,y,w,w*1.5);
      bg.globalAlpha=1;
      houseAir(x,y,w,t,i);
      if(window.Nocturne?.active)houseLife(x,y,w,t,i);
      if(i===0&&s.index===0&&x+w>20){
        const left=x+w-122;
        if(wetLight){
          // The tube on the sign tints the wet trim of this house. The
          // wall ends here, so the return light never leaks into the sky.
          bg.save();bg.translate(left,148);
          bg.beginPath();bg.moveTo(-45,-8);bg.lineTo(4,-8);bg.lineTo(4,58);bg.lineTo(27,87);
          bg.lineTo(26,154);bg.lineTo(-45,154);bg.closePath();bg.clip();
          bg.globalCompositeOperation='lighter';
          glow(bg,23,88,57,'#16cadc',.31);glow(bg,8,29,33,'#65c8ef',.17);
          bg.strokeStyle='#98effd80';bg.lineWidth=1.12;bg.beginPath();
          bg.moveTo(20,84);bg.lineTo(20,101);bg.moveTo(20,104);bg.lineTo(20,109);
          bg.moveTo(9,73);bg.lineTo(10,97);bg.moveTo(1,67);bg.lineTo(15,78);bg.stroke();
          bg.restore();
        }
        bg.drawImage(innBoard(),left,148,107,158);
        if(wetLight){
          // The tube hums: a slow swell, never a strobe.
          const hum=stillAir?.5:.5+.5*Math.sin(t*1.9)*Math.sin(t*.53+1);
          bg.globalCompositeOperation='lighter';glow(bg,left+54,148+78,46,'#3fd8e6',.05+.1*hum);bg.globalCompositeOperation='source-over';
        }
      }
    }
    bg.restore();
  }
  // The passing tram hangs above the channel on an iron viaduct. Its
  // carriage lights and the moored skiffs move in collision coordinates.
  function transitReflection(s,cam,t){
    bg.save();bg.globalCompositeOperation='lighter';
    const gold=scintillation('gold');
    for(const a of s.rides){
      if(a.x+a.w<view.left-100||a.x>view.right+100)continue;
      const {x,y,w}=a;
      if(a.kind==='skiff'){
        const line=y+w*.072;
        for(const r of [.226,.773]){
          const phase=t*3+a.phase+4*r;
          const sway=Math.sin(phase)*8;
          bg.globalAlpha=.7+.16*Math.cos(phase);
          bg.drawImage(gold,x+w*r+sway-71,line,142,148+20*Math.sin(phase*1.36));
          bg.globalAlpha=.56;
          bg.drawImage(scintillation('red'),x+w*r+sway*.5-31,line,62,72);
        }
      }
      if(a.kind==='tram'){
        const line=y+w*.192+39;
        const head=x+(a.dir<0?15:w-15);
        bg.globalAlpha=.8;
        bg.drawImage(gold,head-48+Math.sin(t*2.44)*5,line,95,130);
        for(let i=0;i<9;i++){
          const phase=t*3.15+i;
          bg.globalAlpha=.31+.094*Math.cos(phase);
          bg.drawImage(gold,x+w*(.124+.094*i)+8*Math.sin(phase)-48,line,96,90+Math.sin(phase)*16);
        }
      }
    }
    bg.restore();
  }
  // The promenade is rebuilt in the next street's coordinates mid-crossing.
  // Keep the same stalls, passengers, dressings and animation phases on both
  // sides of the handoff. Only the platform geometry repeats every 600 units.
  function gallerySlot(level,x){
    if(x<0)return 10+Math.round(x/600);
    if(level.link&&x>=level.link.start)return Math.round((x-level.link.start)/600);
    return -1;
  }
  const galleryMarket=[3,1,2,1,3,0,1,3,2,1];
  const galleryStreet=[1,3,1,0,3,1,0,1,3,1];
  function shopSection(tile,count,tenant,i){
    if(tile!==2||count===1)return tile;
    if(count===2)return i===tenant%2?2:3;
    // Keep one tea house in each block. The kitchen's warm bounce is
    // sampled from this same section, including on the wet frontage.
    if(i===1)return 2;
    if(i===0)return 1;
    return i===2?3:0;
  }
  function empireWall(index,v){
    const plate=empirePlate(index);
    return cutout('vaultpanel-'+index+'-'+v+'-'+(plate.painted?1:0),308,460,(c,p,l)=>{
      const ink='#080f1c',light=empireTints[index-7],brass='#b9794e';
      const box=(x,y,w,h,a)=>{c.fillStyle=a;c.fillRect(x,y,w,h)};
      const rock=c.createLinearGradient(0,0,0,302);
      rock.addColorStop(0,'#090f22');rock.addColorStop(.24,index===10?'#214350':'#422636');rock.addColorStop(1,'#080d19');
      box(0,0,308,460,rock);c.save();c.globalAlpha=.72;c.drawImage(images.facades,882,483,539,440,0,0,308,460);c.restore();
      for(let j=0;j<20;j++)for(let i=-1;i<6;i++){
        const x=62*i+(j%2?31:0),y=22*j;
        box(x,y,61,20,random(x+y)>.44?'#ffaf7111':'#080e2443');box(x+3,y,54,1,'#ecc2911f');
      }
      p(ink,'M46 460V131Q46 67 154 32Q262 67 262 131V460Z');
      l(brass,3,'M40 460V131Q40 63 154 24Q268 63 268 131V460');
      c.save();c.clip(new Path2D('M46 460V131Q46 67 154 32Q262 67 262 131V460Z'));
      c.globalAlpha=.52;
      // A single statue belongs beyond the water. Frame the lower arches
      // on the column aisles alone; keep the tunnel and the head out of them.
      if(index===13){
        // Beneath the fighting deck a dark, closed row of brick arcades.
        // Avoid a miniature copy of the skyline, gate or towers here.
        const crop=[[907,432,124,167],[1302,415,119,166],[1238,393,149,186]][v];
        c.globalAlpha=.58;
        c.drawImage(plate,...crop,45,20,218,338);c.globalAlpha=1;
        const fog=c.createLinearGradient(0,65,0,325);
        fog.addColorStop(0,'#0b112b1d');fog.addColorStop(1,'#10142dec');
        box(45,40,218,355,fog);
      }else{
        const bay=index===10?[.017,.198,.406][v]:.06+.31*v;
        c.drawImage(plate,plate.width*bay,plate.height*.26,plate.width*.21,plate.height*.73,45,45,218,320);
      }
      c.globalAlpha=.27;c.drawImage(arcadeGrille(),46,61,216,216);c.restore();
      for(let d of [-1,1]){
        c.save();c.translate(154,0);c.scale(d,1);
        box(124,0,26,460,ink);box(126,0,12,335,'#374258');box(124,0,2,258,brass);
        for(let y of [31,159,296]){box(117,y,37,16,ink);box(118,y+4,36,2,brass)}
        c.restore();
      }
      box(0,4,308,7,ink);box(0,12,308,1,brass);
      if(index===13){
        c.drawImage(arcadeGrille(),104,14,100,100);
      }else if(v!==1){
        const drop=v?75:41;
        l(ink,4,'M154 0V'+(drop+8));l(brass,1,'M153 0V'+drop);
        c.drawImage(marketLamp(v===2),102,drop-24,104,104);
        glow(c,154,drop+26,73,light+'48');
      }else c.drawImage(clockWings(),85,16,138,69);
      brushWash(c,308,460,index+35,false,true);
    },1.5);
  }
  // The factory has its own rolling line, not another passenger train.
  // Keep the player's steel deck intact. The darker bays below it are
  // shallow windows onto the forge, not interactable pickups.
  function hollowMail(){
    const art=empirePlate(12);
    return cutout('bronze-skin-'+!!art.painted,115,199,(c,p,l)=>{
      const shape='M30 25L42 22L52 15L52 9L56 18L65 20L61 12L66 1L68 14L77 24L86 25L94 17L95 22L84 32L83 49L94 65L91 85L95 104L91 123L94 148L88 164L80 157L76 135L71 140L75 171L70 184L42 190L25 188L22 162L22 153L14 158L9 139L13 111L9 103L13 75L17 59L28 51L39 48L36 43L21 41L11 27L16 29L26 34L34 31Z';
      l('#080e1b',4,shape);
      c.save();c.clip(new Path2D(shape));
      c.drawImage(art,1069,361,115,199,0,0,115,199);c.restore();
      l('#bb834b',1.3,'M38 49L24 56L20 67M75 25L84 28L94 19M67 97L54 96L49 100M34 133L54 141L69 136M52 175L53 152M23 83L14 79');
      l('#efd28a',1.25,'M46 47L58 51M39 81L18 77M46 108L54 105M59 180L69 178');
    },1);
  }
  function foundryWindow(kind){
    return cutout('sabers-'+kind+'-'+!!empirePlate(12).painted,518,256,(c,p,l)=>{
      const ink='#101426';
      const box=(x,y,w,h,a)=>{c.fillStyle=a;c.fillRect(x,y,w,h)};
      c.drawImage(images.facades,851,476,810,435,0,0,518,261);
      box(0,0,518,256,'#06132ea3');
      c.drawImage(empirePlate(12),745,293,647,302,7,17,505,219);
      box(0,0,518,256,'#1109166d');
      if(kind===1){
        // Keep the suspended casting distinct from the distant workshop.
        c.drawImage(images.facades,874,582,741,330,17,36,484,180);
        box(17,36,484,180,'#12132580');glow(c,294,183,132,'#ff842998');
      }
      if(kind===0){
        l(ink,13,'M17 34H489V225M32 38V225M115 46V220M301 32V220M461 48V202');
        l('#705855',2,'M17 28H489V224M28 39V224M112 53V202M298 36V208M457 36V192');
        box(14,45,298,164,'#0c131ec5');
        for(let j=0;j<8;j++){
          const x=36+j*32;
          l('#35354a',3,'M'+x+' 48v151');
          l('#16162e',1,'M'+(x-1)+' 51v148');
        }
      }
      for(let d=0;d<2;d++){
        c.save();if(d){c.translate(518,0);c.scale(-1,1)}
        c.drawImage(images.facades,894,494,84,410,-7,0,38,256);
        l('#101224',9,'M9 231V28L58 25L17 76M12 142V234L89 231');
        l('#bc8853',2,'M10 229V156M15 29H52L12 67');
        for(let j=0;j<6;j++){
          const y=67+24*j;box(12,y,8,4,'#14202b');box(12,y,4,1,'#c8885a');
        }
        c.restore();
      }
      box(18,200,482,4,'#211624');
      box(21,201,476,1,'#cf945b');
      RainPassage.cornice(c,'crane',-1,211,521,44);
      RainPassage.cornice(c,'beam',-1,2,521,36);
      glow(c,326,161,95,'#ff7d2656');
      brushWash(c,518,256,755,false,true);
    },1.5);
  }
  function ledger(type){
    return cutout('register-'+type,108,78,(c,p,l)=>{
      p('#261623','M1 8L100 2L106 71L7 77Z');
      p(type?'#d5ac71':'#e5d9b0','M4 9L97 4L103 69L7 73Z');
      l('#824834',1.3,'M9 14L94 9L97 64L12 68ZM68 12L71 66');
      for(let j=0;j<6;j++){
        const y=19+j*7;
        l('#48303b',1.6,'M16 '+y+'l8 1l4 -2h'+(8+random(j)*17)+'m6 -1h9');
      }
      if(type){
        p('#9d242e','M72 50L88 51L84 73L78 67L70 72Z');
        c.translate(80,42);
        c.fillStyle='#902333';c.beginPath();c.arc(0,0,15,0,Math.PI*2);c.fill();
        l('#ffcd6e',1.8,'M0 11V3Q-7 3 -9 -8L-4 -3L0 -9L4 -3L9 -8Q7 3 0 3');
      }
    },1.5);
  }
  function roller(x,y,d,t){
    bg.save();bg.translate(x,y);bg.rotate(t);
    bg.drawImage(RainPassage.carriageWheel(),-d/2,-d/2,d,d);bg.restore();
  }
  function printNames(t){
    const phase=wrap(t*.47,1),hit=ease((phase-.47)/.14)-ease((phase-.68)/.2);
    bg.save();
    const u=ease((phase-.07)/.34);
    bg.beginPath();bg.rect(30,22,465,190);bg.clip();
    bg.fillStyle='#080e1d';bg.fillRect(31,166,454,41);
    for(let j=-1;j<4;j++){
      const x=50+(j+u)*138;
      bg.drawImage(ledger(j>=1||j===0&&phase>.54),x,117,100,54);
      roller(x+50,188,34,t*4.7);
    }
    const stroke=39*hit;
    bg.save();bg.translate(0,stroke);
    bg.drawImage(images.facades,1281,621,121,204,216,-14,45,97);
    bg.drawImage(images.facades,892,650,68,194,185,-34,14,122);
    bg.drawImage(images.facades,892,650,68,194,277,-34,14,122);
    bg.fillStyle='#151422';bg.fillRect(173,74,130,25);
    bg.fillStyle='#826252';bg.fillRect(177,78,121,8);
    bg.fillStyle='#e19d58';bg.fillRect(177,78,121,2);
    RainPassage.cornice(bg,'crane',173,67,130,28);
    bg.fillStyle='#35142a';bg.fillRect(191,97,98,7);bg.restore();
    const a=phase*Math.PI*2;
    bg.lineWidth=10;bg.strokeStyle='#151221';bg.beginPath();bg.moveTo(234,62+stroke);bg.lineTo(356+23*Math.sin(a),85-23*Math.cos(a));bg.stroke();
    bg.lineWidth=4;bg.strokeStyle='#a07451';bg.stroke();
    roller(356,85,87,a);
    roller(236,62+stroke,34,-a);
    for(let i=0;i<2;i++){
      const x=143+i*159;
      bg.drawImage(images.facades,925,629,73,233,x,41,16,137);
      glow(bg,x+7,61,59,'#ffbb6a',.36);
    }
    glint(235,148,21,'red',.71*hit);
    glow(bg,245,144,106,'#ff8039',.17+.46*hit);
    bg.restore();
  }
  function bronzeLine(t,working){
    bg.save();
    bg.beginPath();bg.rect(22,38,475,174);bg.clip();
    const d=wrap(t*49,157);
    for(let j=-1;j<4;j++){
      const x=53+j*157+d;
      bg.save();bg.translate(x,39);bg.rotate(.036*Math.sin(t*2+j));
      bg.fillStyle='#131321';bg.fillRect(-4,-1,8,21);
      bg.fillStyle='#8d7051';bg.fillRect(-3,0,1.5,16);
      roller(0,5,27,t*2.6);
      bg.drawImage(hollowMail(),-42,13,81,146);
      if(working){
        const heat=.85*ease(1-Math.abs(x-306)/155);
        glow(bg,8,66,63,'#ff8039',heat);
        glint(12,44,12,'gold',heat);
      }
      bg.restore();
    }
    if(working)ironRain(323,127,t,12,2);
    bg.restore();
  }
  function castBloom(t){
    const light=.5+.24*Math.cos(4*t)+.18*Math.cos(7*t);
    const art=empirePlate(12);
    bg.save();
    bg.beginPath();bg.rect(11,40,494,170);bg.clip();
    bg.drawImage(art,1126,330,305,232,3,-73,524,377);
    bg.fillStyle='#08152650';bg.fillRect(0,14,518,241);
    glow(bg,323,146,132,'#ff7622',light*.8);
    glint(322,147,37,'gold',light);
    ironRain(327,156,t,39,2);
    for(let j=0;j<15;j++){
      const u=wrap(j*.0617+t*.51,1);
      const x=319+Math.sin(t+u*6+j*14)*u*93;
      bg.globalAlpha=(1-u)*.86;
      bg.fillStyle=j%2?'#ffd275':'#ff9042';
      bg.fillRect(x,186-170*u,1.5,3);
    }
    bg.restore();
  }
  function worksAnnex(s,cam,t,q){
    // Two windows into the process: lists go in first; the hollow suits
    // go out afterwards. Ink and steam darken the glass around the runner.
    const n=(s.level.link?.start??s.level.width)-1280;
    const a=cam*.64;
    for(let j=0;j<2;j++){
      const sx=(j?.61:.24)*n*.64-a+606;
      if(sx< -558||sx>1838)continue;
      const y=j?189:178;
      bg.save();bg.translate(sx,y);
      bg.fillStyle='#0e1325';bg.fillRect(-557,25,1114,675);
      for(let i=0;i<2;i++){
        bg.drawImage(images.facades,863,492,790,417,-555+555*i,254,555,296);
        bg.save();bg.translate(-552+i*552,14);bg.scale(1.068,1.068);
        bg.drawImage(foundryWindow(j),0,0,518,256);
        if(j){
          if(i)bronzeLine(t,true);else castBloom(t);
        }else if(!i){
          printNames(t);
        }else{
          bg.drawImage(images.facades,836,470,836,470,14,12,486,232);
          // The clerk stamps the incoming names and files sealed slips.
          const open=ease((q-.157)*19);
          dispatch(14,12,486,232,t,open);
          for(let z=0;z<4;z++){
            bg.drawImage(ledger(true),73+z*37,169-z%2*6,41,28);
          }
          RainPassage.cornice(bg,'beam',16,202,484,31);
        }
        bg.restore();
        if(i===j)turbine(-431+555*i,372,117,t*.9);
        else bg.drawImage(platformFrieze(),-534+555*i,342,528,97);
      }
      bg.fillStyle='#020e2c45';bg.fillRect(-557,27,1114,675);
      for(let b=0;b<4;b++){
        const hot=b%2===0;
        const sx=-452+b*282;
        shaft(sx,46,hot?-.19:.19,184,56,hot?'#f58b47':'#ffcf85',.14);
        glint(sx,46,14,'gold',.42);
      }
      for(let i=0;i<2;i++){
        RainPassage.cornice(bg,'crane',-566+i*566,0,566,42);
        RainPassage.cornice(bg,'beam',-556+i*556,290,556,37);
      }
      for(let a=-1;a<=1;a++){
        const x=545*a;
        bg.drawImage(images.facades,875,491,56,416,x-14,21,31,508);
        glow(bg,x,43,39,'#ff8039',.78);glint(x,43,15,'gold',.62);
      }
      bg.restore();
    }
  }
  function factoryDeck(x,y,w,t){
    const n=Math.max(1,Math.round(w/(x===0?459:346))),dw=w/n;
    for(let j=0;j<n;j++){
      const left=x+j*dw;
      if(left>view.right||left+dw<view.left)continue;
      bg.save();bg.translate(left,y+(x===0?21:7));bg.scale((dw+.3)/518,x===0?.84:.637);
      const kind=(j+Math.floor(x/228))%3;
      bg.drawImage(foundryWindow(kind),0,0,518,256);
      if(kind===0) printNames(t);
      else bronzeLine(t,kind===1);
      bg.fillStyle='#040d263e';bg.fillRect(0,0,518,256);
      bg.restore();
    }
  }
  function facade(p,t,index,cam,power,level){
    const {x,w,y,kind}=p;
    const slot=gallerySlot(level,x);
    if(!p.thin){
      if(slot>=0){
        // One continuous raised walkway crosses the port. The floor simulation
        // reuses the last platform's collision material, never its metro coach.
        if(index===9||index===10||index===13){
          for(let j=0;j<2;j++)bg.drawImage(empireWall(index,(slot+j+3)%3),x+j*w/2,y+22,w/2+.4,460);
        }else{
          for(let j=0;j<3;j++)bg.drawImage(ironwork(),x+j*w/3,y+33,w/3+.4,310);
          bg.drawImage(platformFrieze(),x,y+22,w+.4,60);
          if((index===0||index===5||index===7)&&slot%3===0)bg.drawImage(mooringStyle(slot%2),x+156,y+78,235,230);
        }
      }else if(index===12&&(kind==='train'||x===0)){
        factoryDeck(x,y,w,stillAir?1.1:t);
      }else if(kind==='train'){
        const cars=Math.max(1,Math.round(w/700));
        for(let i=0;i<cars;i++){
          const cx=x+w*i/cars;
          if(cx<view.left-w/cars-3||cx>view.right+(wetLight&&!i?330:3))continue;
          railcar(cx,y+7,w/cars+2,168,t,i,cars,i+Math.floor(x/440),power,cam);
        }
        glow(bg,x+43,y+102,76,'#ffa43977');
      }else if([10,11,12,13].includes(index)&&kind!=='dock'&&kind!=='steel'&&slot<0){
        const n=Math.max(1,Math.round(w/308)),width=w/n;
        for(let j=0;j<n;j++){
          const left=x+j*width;
          if(left>view.right||left+width<view.left)continue;
          bg.drawImage(empireWall(index,(j+Math.abs(Math.floor(x/317)))%3),left,y+23,width+.6,460);
        }
      }else if(index===4&&(kind==='glass'||x===0||kind==='roof')){
        // The high alcove, the half-way gallery and the street-level tanks
        // follow the level landmarks when the street is extended.
        const atLamp=level.streetLamps.some(q=>q.x>=x&&q.x<=x+w);
        if(kind==='roof'||(kind==='glass'&&!atLamp&&y<350)){
          conservatory(p,power,t,cam);
        }else{
          aquarium(x,y+28,w,290,t,atLamp);
          bg.globalAlpha=1-power*.43;bg.fillStyle='#05112861';bg.fillRect(x,y+28,w,720-y);bg.globalAlpha=1;
        }
      }else if(kind!=='steel'&&kind!=='dock'){
        const tile=slot>=0?(kind==='market'?galleryMarket:galleryStreet)[slot]:
          kind==='laundry'?0:kind==='market'?2:kind==='glass'?3:1;
        const tenant=slot<0?Math.floor(x/350):slot+1;
        const count=Math.max(1,Math.round(w/484)),part=w/count;
        const h=Math.max(210,part*.56);
        for(let i=0;i<count;i++){
          if(x+i*part<view.left-part-3||x+i*part>view.right+3)continue;
          for(let j=0;y+28+j*h<720;j++){
            const section=j?1:shopSection(tile,count,tenant,i);
            bg.drawImage(images.facades,(section%2)*836,Math.floor(section/2)*470,836,470,x+i*part,y+28+j*h,part+.5,h+1);
            if(power>.001)addLight(interior(section),x+i*part,y+28+j*h,part+.5,h+1,power*.73);
            if(section===3)dispatch(x+i*part,y+28,part,h,t,power);
            if(section===1)flatWindow(x+i*part,y+28+j*h,part,h,tenant+i+j,t,power);
            if(section===0)nightWash(x+i*part,y+28,part,h,t,tenant+i);
            if(section===2)teaHouse(x+i*part,y+28,part,h,t,tenant+i);
          }
        }
        bg.globalAlpha=1-.26*power;
        bg.drawImage(storefrontWash(y),x,y+26,w,720-y);
        bg.globalAlpha=1;
        if(wetLight)for(let i=0;i<count;i++){
          const left=x+i*part;
          if(left<view.left-part-3||left>view.right+3)continue;
          const section=shopSection(tile,count,tenant,i);
          storefront(section,left,y+28,part,h,t,power);
        }
      }else{
        bg.fillStyle='#101929';bg.fillRect(x,y+22,w,33);
        if((index===5||index===7||index===12)&&kind==='dock')berth(p,cam,t,slot);
        for(let xx=x+42;xx<x+w-22;xx+=235)if(xx>=view.left-46&&xx<=view.right+46)glow(bg,xx,y+48,45,'#ff893f66');
      }
    }
  }
  // Canvas-only version of the street. The pavement, girder and stencil of
  // wet flecks are reused by every platform, at any backing resolution.
  const pierHeight=357;
  function ironwork(){
    return cutout('ironwork',235,pierHeight,(c,paint,edge)=>{
      const steel=c.createLinearGradient(30,0,64,0);
      ['#081120','#26334a','#273c51','#0d1529','#070e21'].forEach((v,i)=>steel.addColorStop(i/4,v));
      // Short braces frame the waiting passengers below the final deck.
      paint('#101b2c','M45 83L108 19H125L51 96Z');
      edge('#495269',2,'M55 75L103 25');
      c.fillStyle=steel;c.fillRect(34,12,31,pierHeight-12);
      c.fillStyle='#526077';c.fillRect(44,28,3,pierHeight-28);
      c.fillStyle='#192033';c.fillRect(48,28,3,pierHeight-28);
      c.fillStyle='#070b1c';c.fillRect(19,14,60,18);
      c.fillStyle='#354157';c.fillRect(20,25,57,3);
      for(let j=0;j<12;j++){
        c.fillStyle='#7e8a99';c.fillRect(43,39+j*28,4,2);
        c.fillStyle='#3a4355';c.fillRect(54,37+j*28,6,7);
      }
      const trim=c.createLinearGradient(0,0,0,26);
      ['#465268','#25364a','#151b2c','#19233a','#2c364b','#080f20'].forEach((v,i)=>trim.addColorStop(i/5,v));
      c.fillStyle=trim;c.fillRect(0,0,235,26);
      c.fillStyle='#697588';c.fillRect(0,2,235,1.1);
      c.fillStyle='#0c1223';c.fillRect(27,7,44,12);
      c.fillStyle='#764126';c.fillRect(30,8,38,9);
      c.fillStyle='#ffd392';c.fillRect(34,11,30,3);
      glow(c,50,13,32,'#ffa34845');
      for(let i=90;i<235;i+=34){
        c.fillStyle='#0d182d';c.fillRect(i,5,7,16);
        c.fillStyle='#85878a';c.fillRect(i+2,10,2,3);
      }
      c.save();c.globalAlpha=.1;c.globalCompositeOperation='source-atop';
      for(let y=0;y<pierHeight;y+=128)for(let x=0;x<235;x+=128)c.drawImage(forgedSteel(),x,y,128,128);
      c.globalAlpha=.34;c.fillStyle='#040b1c';c.fillRect(0,26,235,pierHeight-26);
      c.restore();
    },1.35);
  }
  function wetTile(){
    return cutout('tread',460,45,c=>{
      const steel=c.createLinearGradient(0,0,0,45);
      ['#111725','#1a2330','#101929','#141d2c','#253248','#1b2232'].forEach((v,i)=>steel.addColorStop(i/5,v));
      c.fillStyle=steel;c.fillRect(0,0,460,45);
      c.globalCompositeOperation='lighter';
      // Accents under the distant windows. Keep the reflections narrow
      // enough that the local pool under each runner still reads first.
      const glimmer=scintillation('gold');
      c.globalAlpha=.77;
      c.drawImage(glimmer,18,-8,108,74);
      c.drawImage(glimmer,251,0,156,62);
      c.globalAlpha=.43;
      c.drawImage(scintillation('ice'),129,-3,129,73);
      c.globalAlpha=1;c.globalCompositeOperation='source-over';
      for(let j=0;j<4000;j++){
        const x=random(j+760)*460,y=45*random(j+469);
        c.fillStyle=j%24===0?'#ddf9ffdc':j%3?'#07112282':'#9eadbd49';
        c.fillRect(x,y,.45+random(j+18)*3.35,.33+random(j+521)*.92);
      }
      for(let j=1;j<4;j++){
        const y=j*11;
        c.fillStyle='#0b122877';c.fillRect(0,y,460,1);
        c.fillStyle='#91a1ae37';c.fillRect(0,y+1,460,.5);
      }
    });
  }
  function deckPools(s,p,cam,t,power,deck,depth){
    const left=p.x,right=left+p.w;
    const water=(x,y,r,tone,gain)=>{
      if(x<left-r||x>right+r||x<view.left-r||x>view.right+r||y>deck+12||y<deck-287||gain<=.004)return;
      const d=(deck-y)/310,lit=Math.min(.69,gain*(1-d*.62)*.68);
      const drift=Math.sin(t*4.32+x)*1.7;
      const width=r*3.21;
      bg.globalAlpha=lit;
      bg.drawImage(scintillation(tone),x-width*.5+drift,deck-depth,width,depth*1.19);
      bg.globalAlpha=lit*.7;
      bg.drawImage(aureole(tone),x-width*.91,deck-depth*1.18,width*1.82,depth*1.78);
      bg.globalAlpha=lit*.47;
      bg.drawImage(scintillation(tone),x-width*.77-drift*3,deck-depth,width*1.34,depth*1.29);
    };
    const a=s.p;
    if(a.hp>0){
      water(a.x-a.face*16,a.y-78,55,'red',.93);
      if(a.action==='bow'||a.action==='parry')water(a.x+a.face*53,a.y-100,38,'ice',1.32);
      if(a.action==='attack'&&a.progress>.17&&a.progress<.535&&a.x>left-188&&a.x<right+188){
        const b=window.Ronin.contact(a),r=9+b.projection*46;
        const flash=ease(Math.min((a.progress-.17)/.105,(.535-a.progress)/.26));
        water(a.x+a.face*(b.x+Math.cos(b.angle)*r),a.y+b.y+Math.sin(b.angle)*r,58,'gold',flash*1.43);
      }
    }
    for(const e of s.enemies){
      if(e.hp<=0||e.x<left-90||e.x>right+90)continue;
      const tint=deckHues[e.kind]||'gold';
      const h=e.y-e.stats.height*.5;
      water(e.x,h,e.boss?77:49,tint,deckGain(e));
      if(e.hitAt>s.time-.2)water(e.x,h,53,'ice',.85*(1-(s.time-e.hitAt)*5));
    }
    for(const q of s.shots)water(q.x,q.y,26,q.friendly?'ice':'gold',.99);
    for(const l of s.level.streetLamps)water(l.x,l.y-98,46,'gold',1.25);
    for(const l of RainArena.lamps(s))water(l.x,l.y,70,l.tint,l.gain);
    const end=s.level.exit;
    if(s.cleared&&!s.level.link)water(end.x,end.y-98,48,'ice',1.33);
    if(s.index===6&&power>.01){
      const at=cam+640+(gateCenter(s,cam)-640)/view.z;
      for(const x of [at-522,at,at+522])water(x,deck-53,106,'gold',power*1.21);
    }
  }
  function paintedDeck(s,p,cam,t,power){
    const {x,y,w,thin,kind}=p,train=kind==='train';
    const front=y+deckLip(p)-.5;
    const eye=cam+640,far=deckProjection(thin);
    const back=deckBack(front,far),left=eye+(x-eye)*far,right=left+w*far;
    const height=front-back,span=Math.min(x,left);
    if(x+w<view.left-93||x>view.right+93)return;
    if(!thin&&(train||kind==='steel'||kind==='dock')){
      const base=y+(train?172:30),structure=ironwork();
      for(let col=x;col<x+w;col+=235){
        if(col+235<view.left||col>view.right+62)continue;
        const cw=Math.min(235,x+w-col);
        if(cw>=130){
          bg.drawImage(structure,0,0,structure.width*cw/235,structure.height,col,base,cw+.24,pierHeight);
        }else{
          // Close the span with an unbroken fascia. A clipped post would
          // leave half a lamp and a diagonal dangling in the sky.
          const tx=structure.width/235,ty=structure.height/pierHeight;
          if(cw<=62){
            bg.drawImage(structure,139*tx,0,cw*tx,26*ty,col,base,cw+.24,26);
          }else{
            // Match the final WebGL post's inset, even on very short
            // pieces. Crop the beam rather than shifting the support.
            const inset=Math.max(21,cw-50),cut=Math.max(0,50-inset),pad=Math.max(0,inset-50);
            if(pad)bg.drawImage(structure,139*tx,0,pad*tx,26*ty,col+cw-pad,base,pad+.24,26);
            bg.save();bg.translate(col+cw-pad,base);bg.scale(-1,1);
            bg.drawImage(structure,cut*tx,0,(130-cut)*tx,structure.height,0,0,130-cut,pierHeight);
            bg.restore();
          }
        }
      }
    }
    // On the far side of a gap the recessed end of the steel slab is
    // visible. Close it so the paving never reads as a loose sheet.
    if(x>eye||x+w<eye){
      const end=x>eye?x:x+w,returnX=x>eye?left:right;
      bg.beginPath();bg.moveTo(end,front);bg.lineTo(returnX,back);
      bg.lineTo(returnX,back+9*far);bg.lineTo(end,front+9);bg.closePath();
      bg.fillStyle='#18253b';bg.fill();bg.strokeStyle='#071124';bg.lineWidth=1;bg.stroke();
    }
    // Project the far edge towards the same vanishing point as the 3D view.
    bg.save();bg.beginPath();bg.moveTo(x,front);bg.lineTo(left,back);
    bg.lineTo(right,back);bg.lineTo(x+w,front);bg.closePath();bg.clip();
    const plate=wetTile();
    // Anchor grain to the roof. The projected back-left corner moves
    // with the camera, so only use it for culling, never as the origin.
    const start=x+Math.floor((Math.max(view.left,span)-x)/460)*460;
    const stop=Math.min(Math.max(right,x+w),view.right);
    for(let at=start;at<stop;at+=460){
      bg.drawImage(plate,at,back,460.35,height+.4);
    }
    if(wetLight){
      const incoming=s.level.link&&x>=s.level.link.origin-2400;
      const scenery=incoming?nextView(s):s;
      // Chapter III has its own atlas. Passing 14…20 to empirePlate used
      // to request seven nonexistent paintings and abort the whole frame.
      const i=scenery.index;
      const sky=i>=14?(window.RainMortalCity?.plate(i)||images.harbor):i>=7?empirePlate(i):images['shore'+i];
      const k=1640/sky.width;
      const dx=(k*sky.width-1280)*skylineTravel(scenery,incoming?cam-s.level.link.origin:cam);
      bg.save();bg.globalCompositeOperation='lighter';
      for(let i=0;i<6;i++){
        const row=i/6,u=t*3+19*row+y;
        bg.globalAlpha=.12+.078*power+.024*Math.cos(u);
        bg.drawImage(sky,0,sky.height*(.62-.046*i),sky.width,sky.height*.043,
          view.left-dx/view.z+Math.sin(u)*3,back+height*row,sky.width*k/view.z,height/6+.13);
      }
      bg.globalCompositeOperation='screen';
      deckPools(s,p,cam,t,power,front,height);bg.restore();
    }
    const count=Math.max(2,Math.floor(w/67));
    bg.lineWidth=1.45;bg.strokeStyle='#071129b4';bg.beginPath();
    for(let j=0;j<=count;j++){
      bg.moveTo(left+j*w*far/count,back);bg.lineTo(x+j*w/count,front);
    }
    bg.stroke();bg.restore();
    bg.fillStyle=train?'#184650':'#1f2b41';bg.fillRect(x,front,w,17);
    bg.fillStyle='#869aac';bg.fillRect(x,front,w,2.35);
    bg.fillStyle='#081329';bg.fillRect(x,front+16,w,3);
    for(let j=0;j<count;j++){
      const q=x+(j+.5)*w/count;
      bg.fillStyle='#111d2b';bg.fillRect(q-17,front+2,4,14);
      bg.fillStyle='#71818e';bg.fillRect(q-2,front+7,3,4);
    }
    for(const side of [-1,1]){
      const end=x+(side===1?w:0);
      bg.fillStyle=kind==='glass'?'#99fffb':'#ffc87b';
      bg.fillRect(end-(side===1?31:0),front+1,31,3);
      bg.fillRect(end-(side===1?4:0),front+2,4,10);
    }
  }
  // Compile and paint ahead in small slices. A game can resume on any street,
  // so drawing on demand remains valid if the next scene arrives early.
  let district=-1,epoch=0,gridQueued=false,passageQueued=false,baysQueued=false;
  // These portraits have many short ink strokes. Prime them one at a time
  // in idle work so a shop coming into view cannot trigger the whole set.
  const shopPainters=[()=>patron(1),()=>patron(2),()=>serverHand(2),teaGlass,innBoard,
    laundryCat,()=>patron(0),()=>serverHand(1),()=>serverHand(0),gazette,reader,dispatchBooth,clerk,clerkArm,windowPatina];
  const ferryPainters=[0,1].map(i=>()=>ferryArt[i]||(ferryArt[i]=paintFerry(i)));
  const harborPainters=[...ferryPainters,()=>mahyaArt('harbor'),()=>beamArt('opal'),()=>aureole('opal'),dialFace,trafficSheet,courierHull];
  // Paint each street's opening frame before the first turn, and the
  // whole current street before props from the following one.
  const painters=[
    [lighthouse,...ferryPainters,()=>mahyaArt('strait'),courierHull,isletRipple,washerDrum,washerPort,teaSigns,
      ...shopPainters,cabinGlow,glazing,bellows,()=>interior(0),()=>interior(1)],
    [()=>mahyaArt('quarter'),windFan,()=>marketLamp(false),()=>marketLamp(true),ferryPainters[1],
      courierHull,teaSigns,teaKettle,...shopPainters,
      paperGlow,()=>beamArt('opal'),()=>aureole('opal'),()=>interior(2),()=>interior(3)],
    [clockWings,stationSign,platformFrieze,glazing,bellows,()=>patron(1),()=>patron(2),cabinGlow,valise,farSleeve,shoeShadow,
      ...commuterCoats.map((_,i)=>()=>commuter(i)),...commuterCoats.map((_,i)=>()=>commuter(i,true)),
      ...commuterCoats.map((_,i)=>()=>coatSleeve(i)),dialFace],
    [pennant,arcadeGrille,dialFace,()=>paintGrid('station'),...shopPainters],
    [()=>wisteria(0),()=>wisteria(1),()=>wisteria(2),poolPane,poolArch,poolLight,moonwash,
      ()=>koiBody(0),()=>koiBody(1),()=>koiBody(2),()=>arboretumTile(false),()=>arboretumTile(true)],
    [gantry,...harborPainters,
      ()=>mooringStyle(0),()=>mooringStyle(1),()=>mooringStyle(2),lifeRing,freight,sheave],
    [gateArm,...harborPainters,gateCircuit,tideLights,quayFamily,wavingSleeve,()=>wavingSleeve(true),signalman,
      ()=>lastPassenger(0),()=>lastPassenger(1),()=>lastPassenger(2),()=>lastFerry(false),()=>lastFerry(true),
      ()=>ticketSkiff(0),()=>ticketSkiff(1),()=>ticketSkiff(2),()=>marketLamp(false)]
  ];
  for(let i=7;i<=13;i++)painters[i]=[()=>empirePlate(i),...(i===11?[()=>railBay(0),()=>railBay(1)]:[])];
  for(let i of [0,1,5,6]){
    const roof=i===1||i===5;
    painters[i].push(()=>coastBoat(roof),signalman,()=>wavingSleeve(true));
    if(roof)painters[i].push(()=>patron(1),()=>serverHand(1),teaGlass);
  }
  painters[0].push(roofStation);
  painters[2].push(()=>brassSignal(false),roofStation);
  painters[3].push(()=>brassSignal(true));
  painters[7].push(shoeShadow,farSleeve,valise,signalman,()=>lastFerry(false),()=>lastFerry(true));
  for(let i=0;i<4;i++)painters[7].push(()=>commuter(i,false),()=>commuter(i,true),()=>coatSleeve(i));
  painters[11].push(()=>railBay(2),serviceBore,hollowMail);
  painters[12].push(hollowMail,()=>foundryWindow(0),()=>foundryWindow(1),()=>foundryWindow(2),()=>ledger(0),()=>ledger(1));
  painters[13].push(watchTurret);
  painters[5].push(lighthouse,isletRipple);
  painters[3].push(emptyStool);
  painters[4].push(()=>arboretumTile('letter'));
  painters[8].push(()=>planeBark(),()=>planeBark(true),()=>arboretumTile(false),()=>arboretumTile(true),windFan,()=>marketLamp(true));
  painters[9].push(palaceLantern,crescentClasp);
  painters[10].push(speakingStone,drownedScale,()=>koiBody(0),()=>koiBody(1),poolTail);
  for(const i of [0,1,2,3,5])painters[i].push(arcadeCase);
  function prepareBase(){
    trimCarriage();wetPlate('strait');lightBank('strait');trafficSheet();beamArt('gold');beamArt('ice');
    for(const tone of tones)aureole(tone);
    if(!model){wetTile();ironwork()}
  }
  function transitionPaint(index){
    const parts=[()=>marketLamp(false),()=>marketLamp(true),innBoard];
    if(index===12)parts.push(arcadeGrille,pennant);
    if(index===3)parts.push(()=>wisteria(0),()=>wisteria(1),()=>wisteria(2));
    if(index!==6&&index<13&&index!==0&&index!==3)parts.push(()=>arcadeBay(index));
    if(index<6&&skies[index]!==skies[index+1])parts.push(()=>lightBank(skies[index+1]));
    return parts;
  }
  async function primeWater(frame){
    for(const name of Object.keys(foreshore)){
      if(cutouts['wet-'+name])continue;
      wetPlate(name);
      await frame();
    }
  }
  let pendingTitle=-1;
  function prime(index=0){
    if(requested!==index)preload(index);
    if(index>=14){pendingTitle=-1;return window.RainMortalCity?.prime(index)}
    if(index>=7){empireImage(index-7);window.RainEmpire?.prime(index)}
    if(!Number.isInteger(index)||!painters[index])index=0;
    pendingTitle=index;
    // Register idle work on the first title frame. The actual raster jobs
    // run after paint. Entering immediately cancels the old request.
    requestAnimationFrame(()=>{
      if(pendingTitle!==index)return;
      pendingTitle=-1;
      if(district!==index)prepareDistrict(index,true);
    });
  }
  function prepareDistrict(index,fromTitle=false){
    const from=skies[district];
    district=index;epoch++;
    evict(index);
    preload(index);
    if(index>=7&&index<14){
      window.RainEmpire?.prime(index);empireImage(index-7);
      if(index<13)empireImage(index-6);
    }
    for(const key in cutouts){
      // Retire obsolete full-size light masks. Keep the five cropped
      // water strips, and allow shared sprites one district of grace.
      if(key.startsWith('wet-'))continue;
      const oldPlate=skies[index]!==from&&key==='grid-'+from;
      if(oldPlate||cutouts[key].lastSeen<epoch-1){
        cutouts[key].width=1;delete cutouts[key];
      }
    }
    // Use the same bounded cache across all three chapters. A direct visit
    // from the menu can otherwise keep an entire previous chapter alive.
    const nextLevel=index%7===6?null:RainLevels[index+1];
    const ground=window.RainGround?.chores?.(RainLevels[index],nextLevel)||[];
    passageQueued=baysQueued=false;
    if(index>=14){
      if(index<20)ground.unshift(()=>arcadeBay(index));
      if(ground.length)queuePaint(index,ground,false,true);
      return window.RainMortalCity?.prime(index);
    }
    gridQueued=index===3; // Only the station arena opens on a partially powered grid.
    const list=[()=>lightBank(skies[index]),()=>window.Nocturne?.prime?.()];
    if(wetLight){
      list.push(()=>wetPlate(skies[index]));
      if(!model)list.push(()=>scintillation('red'));
    }
    list.push(...boroughs.prime(index,sights[index]),...(window.RainPassage?.openingCargo?.(index)||[]),...painters[index]);
    queuePaint(index,list,fromTitle);
    // Cache all three painted arcade spans and all three vine panels,
    // including the panel that can first enter during a post-boss jump.
    const next=transitionPaint(index);
    next.unshift(...ground);
    for(let i=0;i<4;i++)next.push(()=>interior(i));
    for(const p of RainLevels[index].platforms)if(!p.thin&&p.y<720)next.push(()=>storefrontWash(p.y));
    queuePaint(index,next,false,true);
  }
  // Keep the large power and passage layers off the first frame. Begin
  // work on the next street while the player is still in the current one.
  function approach(index,cam,link,cleared){
    if(index>=14){
      if(link&&cleared&&!passageQueued&&cam>link.start-380){
        passageQueued=true;
        queuePaint(index,window.RainMortalCity?.approach?.(index+1,unfold)||[],false,true);
      }
      return;
    }
    if(!gridQueued&&cam>256){
      gridQueued=true;
      queuePaint(index,[()=>paintGrid(skies[index])]);
    }
    // Only the first bay can be visible before the last seal opens.
    // Keep the next district's large reflection upload out of combat.
    if(!baysQueued&&link&&cam>link.start-2800){
      baysQueued=true;
      queuePaint(index,[()=>arcadeBay(index)]);
    }
    if(!passageQueued&&link&&cleared&&cam>link.start-1800&&painters[index+1]){
      passageQueued=true;
      const list=[()=>arcadeBay(index)];
      const next=index+1;
      if(next<7){
        sky(next).then(ok=>{
          if(ok&&district===index)queuePaint(index,[()=>unfold(images['sky-'+next])],false,true);
        });
        list.push(()=>unfold(images['coast'+next]));
      }else{
        window.RainEmpire?.prime(next);
        list.push(...(window.RainEmpire?.approach?.(next,unfold)||[]));
      }
      if(skies[index]!==skies[index+1]){
        list.push(()=>lightBank(skies[index+1]));
        if(wetLight)list.push(()=>wetPlate(skies[index+1]));
      }
      list.push(...boroughs.prime(next,sights[next]),...(window.RainPassage?.openingCargo?.(index+1)||[]),...painters[index+1]);
      queuePaint(index,list,false,true);
    }
  }
  // The browser may discard decoded pixels long before a new street opens.
  // Ask for the two large layers again while the old street is visible.
  function unfold(im){
    if(!im?.width)return;
    // decode() alone does not ensure the first pixel has reached the
    // renderer. Commit a tiny, native-scale tile during an idle slice,
    // then discard it. No readback or additional full-size texture.
    if(typeof OffscreenCanvas!=='undefined'&&OffscreenCanvas.prototype.transferToImageBitmap){
      try{
        const stamp=new OffscreenCanvas(16,16);
        stamp.getContext('2d').drawImage(im,-Math.floor(im.width*.5),-Math.floor(im.height*.5));
        stamp.transferToImageBitmap().close();
        return;
      }catch{} // Suspended GPU or no accelerated offscreen canvas.
    }
    im.decode?.().catch(()=>{});
  }
  function queuePaint(index,list,fromTitle=false,spread=false){
    if(!list.length)return;
    const turn=epoch;
    let next=0,retries=0;
    function enqueue(){
      if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:fromTitle&&next<14?32:250});
      else setTimeout(run,14);
    }
    function run(deadline){
      if(district!==index||turn!==epoch)return;
      const start=performance.now();
      do{
        const job=list[next++];
        try{if(job()===false&&spread&&retries++<10)list.push(job)}
        catch(error){
          // Idle previews are optional. Keep the rest of the queue alive.
          // Only a complete plate enters the cache, so its first visible
          // frame can draw it again through the normal recovery path.
          console.warn('Street preview deferred',error);
        }
      }while(!spread&&next<list.length&&deadline&&deadline.timeRemaining()>3&&performance.now()-start<1.2);
      if(next<list.length){
        if(spread)requestAnimationFrame(enqueue);else enqueue();
      }
    }
    enqueue();
  }
  // A perch has a single departure per visit. No physics, RNG or save
  // changes. Flights continue when the camera is panned back or F8 toggled.
  const launches=new WeakMap();
  function roofFlight(s,p){
    let events=launches.get(s);
    if(!events){events=new Map();launches.set(s,events)}
    const home=p.x+Math.min(394,p.w*.51);
    // Project the back edge exactly as the 150-unit-deep WebGL slab does.
    const edgeY=deckBack(p.y+deckLip(p)-.5,deckProjection(p.thin));
    if(!events.has(p)&&Math.abs(s.p.x-home)<256&&Math.abs(p.y-s.p.y)<235)events.set(p,s.time);
    const age=s.time-(events.get(p)??Infinity);
    if(age>2.35)return;
    bg.save();
    for(let j=0;j<3;j++){
      const u=Math.max(0,age-.11*j),flap=Math.sin(u*15+j*.72);
      const x=home+j*33+u*(192+j*47),y=edgeY-3-u*(181+j*57)-Math.min(1,u*4)*(17+3*flap);
      if(x<view.left-24||x>view.right+24)continue;
      bg.save();bg.globalAlpha=.89*Math.min(1,(2.35-u)*2.1);
      bg.translate(x,y);bg.scale(.95-j*.094,.95-j*.094);
      if(u)wheelingTern(u,j,(j===1?-1:1)*(.49+.29*Math.sin(4*u+.4*j)),.42*Math.cos(u*4+j),-.42-.16*Math.exp(-u*2.3)+.041*flap,ease(u*3.9));
      else tern(s.time,j,true);
      bg.restore();
    }
    bg.restore();
  }
  // The city panorama remains in unscaled screen coordinates. The streets
  // share a fixed projection per chapter, centred on the original camera.
  // The skyline module paints through the same context and sprite cache.
  const boroughs=window.RainBoroughs({bg,images,cutout,glow,random,wrap,ease,scintillation,still:()=>stillAir,wet:()=>wetLight});
  const front=(ctx,s,cam,t)=>{if(!s.level.link||cam<s.level.link.origin-6000)boroughs.front(ctx,s,cam,t,view.rise||0)};
  const view={left:0,right:1280,z:1,shift:0};
  // A window display, not a row of identical diamonds. Use a shared shelf
  // line at y=513 so that even the tallest vases keep their foot and rim.
  function porcelain(c,p,l,style,garden){
    const tall='M-11 -88H11L9 -56Q9 -48 26 -41Q33 -17 15 -5L16 0H-16L-15 -5Q-33 -17 -26 -41Q-9 -48 -9 -56Z';
    const bowl='M-31 -38H31Q28 -13 13 -7V-2H15V0H-15V-2H-13V-7Q-28 -13 -31 -38Z';
    const jar='M-15 -65H15L14 -58Q33 -52 28 -29Q27 -18 15 -6V0H-15V-6Q-28 -19 -29 -38Q-30 -52 -14 -58Z';
    const bottle='M-7 -97H7L6 -92L8 -68Q9 -53 22 -40Q25 -35 23 -20L11 -5L13 0H-13L-11 -5L-23 -20Q-25 -35 -22 -40Q-9 -53 -8 -68L-6 -92Z';
    const rims=[88,38,65,97],widths=[11,31,15,7],profiles=[tall,bowl,jar,bottle];
    const sizes=style===1?[.89,.92,1.09,.87,.88]:[.98,.98,1.03,.97,.8];
    const shapes=style===1?[2,3,0,1,2]:[1,2,3,2,0];
    const glazes=[['#492237','#b2433c','#8e3936'],['#143047','#439a90','#225962'],['#48283b','#c0804a','#90543a'],['#192a4d','#517a9e','#21416a']];
    for(let i=0;i<5;i++){
      const shape=shapes[i],h=rims[shape],w=widths[shape];
      const foot=shape===3?12:15;
      c.save();c.translate(56+i*72,513);c.scale(sizes[i],sizes[i]);
      if((style===1?2:4)===i){
        // Painted branches echo the district on the far side of the passage.
        c.save();c.translate(0,-h+2);c.scale(style===1?1:-1,1);
        l('#342033',1.8,'M0 0Q-2 -40 -32 -53M1 -6Q-3 -31 34 -54L38 -65M-12 -35L-14 -47M9 -31L5 -55');
        const leaf=garden?'#245055':'#263847';
        p(leaf,'M-3 -6Q-23 -16 -29 -33Q-13 -28 -3 -6M-17 -40Q-42 -47 -45 -33Q-34 -38 -17 -40M2 -15Q27 -12 31 -32Q24 -30 2 -15M7 -28Q15 -59 30 -62Q18 -40 7 -28Z');
        l('#b38a4a',.86,'M-7 -11L-26 -30M7 -17L27 -28M-15 -38L-33 -42');
        for(const [x,y,r] of [[-32,-52,-.8],[5,-55,-.35],[38,-64,.44]]){
          c.save();c.translate(x,y);c.rotate(r);
          p(garden?'#512143':'#661b2b','M0 0Q-12 -1 -9 -19L-4 -13L1 -21L5 -14L10 -19Q11 -4 0 0Z');
          p(garden?'#c6799d':'#bb3b2b','M1 -2Q-7 -4 -7 -15L-2 -8L1 -17L3 -8L7 -14L4 -5Z');
          l('#ffc178',1,'M-7 -12L-5 -7M0 -15L1 -12M4 -7L8 -14');c.restore();
        }
        c.restore();
      }
      const [edge,glint,body]=glazes[(i+(style===2?2:0)+(garden?1:0))%4];
      const ceramic=c.createLinearGradient(-27,0,27,0);
      [edge,body,glint,body,edge,'#131729'].forEach((v,j)=>ceramic.addColorStop(j/5,v));
      p(ceramic,profiles[shape]);l('#0d1421',2.2,profiles[shape]);
      // Reflected window mullions, double foot ring and brushed enamel.
      const y=shape===1?-27:-33;
      c.save();c.beginPath();c.clip(new Path2D(profiles[shape]));
      p('#0d142e74','M-30 0V-46Q-20 -16 4 -17Q19 -18 28 -48V0Z');
      l('#b77344',1.8,'M-30 -13Q0 -7 30 -13M-30 -45Q0 -40 30 -45M-30 -50Q0 -45 30 -50M-25 -6H25');
      l('#ffe8ad99',.9,'M-21 -53L-17 -47M-24 -41L-22 -36M-21 -34L-18 -24M-12 -11H0');
      c.translate(0,y);c.scale(1,shape===1?.65:1);
      if(i%2===0){
        p('#121c3099','M0 -9L13 0L0 10L-13 0Z');
        l('#e9a968',1.35,'M-14 0L0 -9L14 0L0 10ZM17 0L25 -6M-17 0L-25 -6M-3 0L0 -3L3 0L0 4Z');
      }else{
        p('#dea263','M0 10Q-13 4 -13 -6L-4 -2L0 -9L4 -2L13 -6Q13 4 0 10Z');
        l('#662a24',1,'M-6 -3L0 7L6 -3');
      }
      c.restore();
      c.fillStyle='#2e1924';c.fillRect(-w-1,-h-1,2*w+2,4);
      c.fillStyle='#cb8755';c.fillRect(-w,-h,2*w,1.7);c.fillRect(-foot,-3,2*foot,1.6);
      c.fillStyle='#ffe195';c.fillRect(-w+1,-h,Math.min(w,11),1.5);
      if(shape===3)l('#f4bd78',1.25,'M-4 -91L-5 -74M-7 -70H7M-7 -67H7');
      if(shape===0)l('#e2a768',1.5,'M-6 -81L-5 -69M-8 -60H8M-9 -57H9');
      c.restore();
    }
  }
  // The skyline changes behind the enclosed shops. A single live panorama
  // is drawn per frame, including at the boundary.
  function arcadeBay(route){
    // A cold rehearsal can reach the arch before the cistern has decoded.
    // Never keep the reserve shore in that arch after the real plate arrives.
    const key=route===9&&!empirePlate(10).painted?'han9-reserve':'han'+route;
    return cutout(key,400,650,(c,p,l)=>{
      const box=(x,y,w,h,ink)=>{c.fillStyle=ink;c.fillRect(x,y,w,h)};
      if(route>=14)return window.RainMortalCity.arcadeBay(c,route,p,l);
      const trim=['#95513a','#327580','#92412c','#536984','#326268','#544569','#324466','#396278','#987838','#7b4c79','#327580','#81492b','#963749'][route];
      // A section belongs to its district. Keep the opening clear for
      // the parallax street, and all heavy pigment work in this cached plate.
      if(route===5||route===10||route===11){
        c.drawImage(platformFrieze(),0,0,400,100);
        c.drawImage(images.facades,864,483,179,431,0,96,42,554);
        c.drawImage(images.facades,867,503,179,400,358,96,42,554);
        c.drawImage(images.facades,1165,593,416,238,0,0,400,82);
        c.drawImage(platformFrieze(),0,68,400,94);
        p('#09132a','M19 272V146H183ZM220 147H386V281Z');
        for(const d of [-1,1]){
          c.save();c.translate(d===1?0:400,0);c.scale(d,1);
          l('#975f40',7,'M37 260L167 155M40 233L137 156');
          l('#2d3c52',9,'M41 247L151 156M43 205L103 160');
          l('#cf8657',2,'M38 242L146 154M43 210L109 160');
          for(let j=0;j<8;j++){
            const yy=254+51*j;
            box(1,yy,41,8,'#0d1323');box(3,yy+1,35,1,'#9c8253');box(36,yy+1,3,2,'#dcba75');
          }
          c.restore();
        }
        box(0,166,400,4,'#090e1a');
        const safety=route===11?'#fe7430':route===5?'#73b5ce':'#93ffff';
        for(let j=0;j<4;j++){
          box(65+86*j,131,21,3,safety);glow(c,76+86*j,133,19,safety+'8c')
        }
        if(route===10){
          l('#0e1521',3,'M0 177Q225 241 400 162 M0 174Q224 217 400 174');
          for(let x=0;x<400;x+=36) p('#ffb854','M'+x+' 631l11 -9h16l-11 9Z');
          box(0,636,400,14,'#0d152b');
        }
        return;
      }
      if(route===9){
        const plate=empirePlate(10);
        const opening='M0 0H400V650H374V334Q365 172 200 142Q35 172 26 334V650H0Z';
        c.save();c.clip(new Path2D(opening));
        c.drawImage(plate,plate.width*.03,0,plate.width*.57,plate.height*.5,0,0,400,351);
        box(0,0,400,360,'#07172b57');
        c.restore();
        l('#112338',10,'M25 641V334Q35 172 200 142Q365 172 375 334V641');
        l('#b68c4d',2,'M28 641V335Q39 171 200 144Q361 171 372 335V641');
        for(let x of [0,375]){
          box(x,310,26,340,'#173747');
          box(x+4,313,14,325,'#245260');
          box(x+6,324,2,310,'#906f47');
          for(let y of [298,305,322,561,619,638]){
            box(x-5,y,36,10,'#0b1b2c');box(x-6,y,38,2,'#b37e4c');
          }
          glow(c,x+13,605,99,'#28ebe14d');
        }
        return;
      }
      p('#101622','M0 0H400V650H379V320Q375 200 200 143Q25 200 21 320V650H0Z');
      l(trim,13,'M16 634V316Q25 192 200 134Q375 192 384 316V634');
      l('#e4a45d',2,'M24 634V316Q28 202 200 146Q372 202 376 316V634');
      // Chamfered copper corbels at the shoulders of each arch. Light
      // runs around the return, leaving the view beyond the arch clear.
      for(const d of [-1,1]){
        c.save();c.translate(d===1?0:400,0);c.scale(d,1);
        p('#192d41','M14 141H151Q58 172 20 247Z');
        p('#53343b','M23 144H85L58 152L60 166L46 164L38 198L30 189L22 204Z');
        l('#69514a',2.5,'M21 224Q40 188 82 164Q38 169 33 199M27 157H59');
        l('#ac784c',1.2,'M22 231Q43 194 77 174L89 168M35 191Q38 167 72 171M25 154H87');
        l('#111122',1.6,'M20 294Q37 191 193 138M18 256Q44 186 156 146');
        l('#ecc087',.96,'M22 289Q35 202 177 144M64 195L82 181M103 168L124 158');
        p('#291626','M78 152L92 154L89 166L77 167Z M28 165L42 159L45 173L31 182Z');
        l('#cf8552',1.5,'M31 166L41 164L35 176ZM81 156L88 159L81 163Z');
        for(let j=0;j<7;j++){
          const x=27+7*j*j*.44,y=258-j*22+1.07*j*j;
          box(x,y,2.2,2.2,'#f5bf71');
        }
        c.restore();
      }
      for(let i=0;i<8;i++){
        box(0,i*13,400,11,i%2?'#152a38':'#233748');
        for(let j=0;j<400;j+=25){
          const x=j+i%2*12,y=i*13;
          box(x,y,2,10,'#0d1623');box(x+3,y,10+9*random(j+213*i),1,'#8db8c14b');
          box(x+9,y+7,12,1.3,'#06162d78');
        }
      }
      box(0,103,400,40,trim);box(0,104,400,4,'#e8a462');box(0,135,400,5,'#bc7446');
      box(0,108,400,5,'#160f24a0');box(0,132,400,3,'#171525');
      box(0,137,400,1,'#f1b575');box(0,141,400,3,'#130f1ed0');
      // The trailing half-diamond pairs with the next arch's leading half.
      for(let j=0;j<=400;j+=40){
        c.save();c.translate(j,121);
        p('#0c1828a8','M0 -10L20 0L0 10L-20 0Z');
        l('#ca8653',1.7,'M0 -10L20 0L0 10L-20 0Z');l('#f3bd7f',.93,'M-12 0L0 -6L8 -2M-4 0H3');
        box(17,-2,5,5,'#120b1b');box(18,-2,2.5,2,'#f0c378');c.restore();
      }
      for(let x of [0,378]){
        const column=c.createLinearGradient(x,0,x+22,0);
        ['#0a1224','#714239','#351f29','#1a1727','#63393a','#150e22'].forEach((col,i)=>column.addColorStop(i/5,col));
        box(x,145,22,505,column);box(x+3,150,1.3,475,'#a45f46');
        for(let y of [151,174,310,325,515,527,568]){
          box(x,y-1,22,8,'#151727');box(x,y,22,4,'#9b5c42');box(x+2,y,10,1.3,'#efae69');
          box(x+8,y,5,4,'#37242b');box(x+9,y,2.5,2,'#d89059');
        }
        for(let i=0;i<24;i++){
          const u=x+4+random(i+304)*14,v=170+random(i+85)*349;
          l(i%4?'#190d247f':'#ebbd7354',1,'M'+u+' '+v+'l-1 6l1 7');
        }
      }
    },1.5);
  }
  // Shelter under the covered span: a soft dark wash that falls off through
  // the open bays on either side, so there is no edge to cross.
  function passageShade(){
    return cutout('passage-shade',256,32,c=>{
      const g=c.createLinearGradient(0,0,256,0);
      for(let i=0;i<=24;i++){
        const u=i/24,e=Math.min(1,Math.min(u,1-u)/.32),q=e*e*e*(e*(e*6-15)+10);
        g.addColorStop(u,'rgba(4,7,16,'+(SHADE*q).toFixed(3)+')');
      }
      c.fillStyle=g;c.fillRect(0,0,256,32);
      c.globalCompositeOperation='destination-in';
      const v=c.createLinearGradient(0,0,0,32);
      v.addColorStop(0,'#000');v.addColorStop(.5,'rgba(0,0,0,.7)');v.addColorStop(.86,'rgba(0,0,0,.82)');v.addColorStop(1,'#000');
      c.fillStyle=v;c.fillRect(0,0,256,32);
    },1);
  }
  const SHADE=.36;
  // Rain seen falling past a passage mouth: soft streaks on a tall tile.
  function mouthRain(){
    return cutout('mouth-rain',72,650,c=>{
      for(let n=0;n<46;n++){
        const x=4+random(n+91)*64,y=random(n+173)*650,h=40+random(n+29)*90,e=1-Math.abs(x-36)/36;
        c.fillStyle='rgba(176,205,232,'+(.1+.3*random(n+57)*e).toFixed(3)+')';
        c.fillRect(x,y,1.1,h);if(y+h>650)c.fillRect(x,y-650,1.1,h);
      }
    },1);
  }
  function hung(img,x,y,w,h,a){bg.save();bg.translate(x+w/2,y);bg.rotate(a);bg.drawImage(img,-w/2,0,w,h);bg.restore()}
  // Lamp life: a flame that breathes, its pool on the floor and arch, dust in the light.
  function lampAir(x,h,tt,id,route){
    if(left0+x<-200||left0+x>1480)return;
    const f=.5+.5*Math.sin(tt*2.1+id*1.7)*Math.sin(tt*.63+id*2.3),b=.5+.5*Math.sin(tt*.42+id);
    const warm=route===3?'#ffb060':route>=4?'#ff7436':'#ff8a3c';
    bg.globalCompositeOperation='lighter';
    glow(bg,x,139+h+3,40+6*f,'#ffd08a',.24+.2*f);
    glow(bg,x,139+h,160,warm,.13+.06*b+.04*f);
    glow(bg,x,152,130,warm,.09+.05*b);
    bg.save();bg.translate(x,625);bg.scale(1,.26);glow(bg,0,0,175,warm,.5+.2*b+.08*f);glow(bg,0,0,80,'#ffd08a',.22+.12*f);bg.restore();
    bg.fillStyle='#ffe2b0';
    for(let m=0;m<5;m++){
      const u=wrap(tt*.028+m*.2+id*.13,1),a=Math.sin(u*Math.PI);
      bg.globalAlpha=.6*a*a;
      bg.fillRect(x+74*Math.sin(m*2.4+id+tt*.09)+10*Math.sin(tt*.31+m),139+h+70-u*150+8*Math.sin(tt*.23+m*1.9),1.7,1.7);
    }
    bg.globalAlpha=1;bg.globalCompositeOperation='source-over';
  }
  // A bead swells under the arch, falls, and leaves one slow ring on the stones.
  function archDrip(x,tt,id){
    if(left0+x<-40||left0+x>1320)return;
    const u=wrap(tt/(5.3+id%3*1.3)+id*.37,1);
    bg.fillStyle='#c4dcef';
    if(u<.3){bg.globalAlpha=.5;bg.fillRect(x-.9,186,1.8,1.5+4*u/.3);bg.globalAlpha=1}
    else if(u<.5){const q=(u-.3)/.2,y=190+436*q*q;bg.globalAlpha=.6;bg.fillRect(x-.8,y-5-10*q,1.6,6+10*q);bg.globalAlpha=1}
    else if(u<.9){
      const r=(u-.5)/.4;
      bg.strokeStyle='#c4dcef';bg.lineWidth=1.1;
      // The deck hides its own surface from this layer, so the ring is seen
      // edge-on where the stones meet the wall, with two beads thrown up.
      bg.globalAlpha=.7*(1-r)*(1-r);bg.fillRect(x-5-30*r,626,10+60*r,1.2);
      if(r<.5){const q=r/.5,up=22*q*(1-q);bg.globalAlpha=.75*(1-q);bg.fillRect(x-3-10*q,624-up,1.6,1.6);bg.fillRect(x+2+12*q,624-up*.8,1.4,1.4)}
      bg.globalAlpha=1;
    }
  }
  // Rain sheets past each mouth of the covered span and a low spray drifts in.
  function mouthAir(x,dir,tt,id){
    if(left0+x<-420||left0+x>1700)return;
    const sheet=mouthRain(),off=wrap(tt*1.15+id*.4,1)*650;
    for(let n=0;n<2;n++){
      const sx=x-36-dir*(n?150:64),o=wrap(off+n*287,650);
      bg.globalAlpha=n?.55:.9;
      if(o>1)bg.drawImage(sheet,0,650-o,72,o,sx,0,72,o);
      bg.drawImage(sheet,0,0,72,650-o,sx,o,72,650-o);
    }
    bg.globalAlpha=1;
    for(let m=0;m<6;m++){
      const u=wrap(tt*.045+m/6+id*.21,1);
      glow(bg,x+dir*(u*330-50),612-u*70+16*Math.sin(tt*.4+m*2.1),46+u*90,'#a3b4cd',.62*Math.min(1,u*6)*(1-u)*(1-u));
    }
    bg.globalCompositeOperation='lighter';
    glow(bg,x-dir*30,612,70,'#a3b4cd',.16+.05*Math.sin(tt*1.3+id));
    bg.globalCompositeOperation='source-over';
  }
  // Between streets the two banks exchange under a 1,400-wide shelter.
  // Every opening is a window onto a local interior, not a new solid platform.
  // Keep the geometry continuous across the sim's handoff, including light cues.
  function galleryPlate(route){
    if(route>=14)return window.RainMortalCity.room(route+1)||window.RainMortalCity.room(route)||images.harbor;
    switch(route){
      case 1: return images.station;
      case 2: return images.station;
      case 4: return images.glass;
      case 5: return images.harbor;
      case 7: return empirePlate(8);
      case 8: return empirePlate(9);
      case 9: return empirePlate(10);
      case 10: return empirePlate(11);
      case 11: return empirePlate(12);
      case 12: return empirePlate(13);
      default: return images.harbor;
    }
  }
  const walkTones=['#ffbc64','#96fff1','#ffbe67','#ff5754','#61edbd','#70dbf9','#ffac6b','#ffc275','#ffa2d1','#5ffacc','#81c9ff','#ff7124','#ffc34a'];
  function choiceInk(route,state){
    const choice=state?.journey?.choice;
    if(choice==='ember'||choice==='tide')return choice==='ember'?'#ff6743':'#55f1e4';
    return route>=14?window.RainMortalCity.palette(route+1).neon:walkTones[route];
  }
  // The three travellers from the last crossing raise their paper boats
  // in turn. Later chapters remember how many people were rescued.
  function walkFamily(mid,floorX,tt,near,count){
    bg.save();bg.translate(mid,floorX);
    const n=Math.min(3,Math.max(1,count));
    for(let j=0;j<n;j++){
      const age=ease((near-.1*j)*1.55),k=[.72,.54,.79][j];
      bg.save();bg.translate((j-(n-1)/2)*53,0);bg.scale(k,k);
      bg.drawImage(shoeShadow(),-24,-4,48,8);
      if(!window.RainPier?.standing(bg,[5,4,3][j],tt+j))bg.drawImage(lastPassenger(j),-36,-125,72,128);
      bg.translate(-6,-76+Math.sin(tt*2+j));
      bg.rotate(.61-.98*age+.036*Math.sin(tt*3+j));
      bg.drawImage(ticketSkiff(j),-19,-24,80,80);
      bg.restore();
    }
    bg.restore();
  }
  function gauge(x,y,r,t){
    bg.save();bg.translate(x,y);bg.scale(r/54,r/54);
    bg.drawImage(dialFace(),-54,-54,108,108);
    bg.rotate(t);bg.fillStyle='#132038';bg.fillRect(-2,-43,4,48);
    bg.rotate(2);bg.fillRect(-3,-28,6,31);bg.restore();
  }
  // The central arcade briefly hides both skylines. Continue the painted
  // windows below the boardwalk as reflections in the canal. Otherwise the
  // old sky disappears through the open ironwork a few frames too soon.
  function courtCanal(image,route,left,floor,t,ink,pan){
    const h=route>=14?752:765;
    const w=route>=14?h*image.width/image.height:1840;
    const x=route>=14?3000-w/2+Math.max(-129,Math.min(129,(left+2360)*.103)):2210-pan;
    bg.save();
    bg.beginPath();bg.rect(2300,649,1400,721);bg.clip();
    bg.fillStyle='#081423';bg.fillRect(2300,648,1400,722);
    const line=route>=14?626:650;
    bg.translate(0,650);bg.scale(1,-.72);
    bg.globalAlpha=.62;bg.drawImage(image,x,-line,w,h);
    const deep=bg.createLinearGradient(0,-35,0,-480);
    deep.addColorStop(0,'#041122a1');deep.addColorStop(.23,'#08213e21');deep.addColorStop(1,'#071225ed');
    bg.globalAlpha=1;bg.fillStyle=deep;bg.fillRect(2300,-850,1400,852);
    // The scattered strokes follow the lamps and remain behind the truss.
    const bound=Math.min(463,(720-floor)/.72+4);
    for(let j=0;j<4;j++){
      const mid=2475+j*350;
      if(mid+left<-135||mid+left>1415)continue;
      bg.fillStyle=j%2?ink:'#ffc87d';
      for(let k=0;k<13;k++){
        const v=j*53+k,y=60+random(v+87)*278;
        if(y>bound)continue;
        const u=t*(1.2+.5*random(v))+v;
        bg.globalAlpha=.08+.16*random(5+v)*(.65+.35*Math.sin(u));
        bg.fillRect(mid-67+random(v+4)*110+4*Math.cos(u),-y-1.3*Math.sin(u),8+32*random(v*3+12),1.4+random(v+37)*2.8);
      }
    }
    bg.restore();
    if(floor>649){
      // A high jump can expose the top of the vault.
      bg.save();bg.beginPath();bg.rect(2300,-721,1400,722);bg.clip();
      bg.fillStyle='#0b1524';bg.fillRect(2300,-722,1400,724);
      bg.globalAlpha=.48;bg.scale(1,-1);bg.drawImage(image,x,-4,w,h);bg.restore();
    }
  }
  function courtWindow(route,left,t,player,state,floor){
    if(left+3700<0||left+2300>1280)return;
    const image=galleryPlate(route),ink=choiceInk(route,state);
    const near=x=>ease(1-Math.abs(x-player)/560);
    const pan=Math.max(0,Math.min(274,(-left-890)*.09));
    courtCanal(image,route,left,floor,t,ink,pan);
    bg.save();bg.beginPath();bg.rect(2300,0,1400,650);bg.clip();
    bg.fillStyle='#111627';bg.fillRect(2300,0,1400,650);
    if(route>=14){
      window.RainMortalCity.passage(bg,route,left,t,image);
      bg.restore();return;
    }
    bg.drawImage(image,2210-pan,0,1840,765);
    bg.fillStyle=route===9||route===4?'#02192357':'#0c13244a';bg.fillRect(2300,0,1400,650);
    if(route===1){
      // The last booth is still stamping fares after the shutters go down.
      bg.drawImage(images.facades,0,470,836,470,2287,325,610,333);
      teaHouse(2287,325,610,333,t,1);
      bg.drawImage(images.facades,836,470,836,470,2897,325,803,333);
      dispatch(2897,325,803,333,t,near(3420)*.77+.09);
      bg.drawImage(stationSign(),2678,176,262,155);
      for(let j=0;j<3;j++)bg.drawImage(valise(),3029+j*52,616,38,35);
    }else if(route===2||route===10){
      // The night train passes *behind* the piers. Warm lead lamp, red tail.
      const width=route===2?413:526;
      const x=3920-wrap(t*(route===2?203:348)+route*346,1900+4*width);
      for(let j=0;j<4;j++){
        const u=x+j*width;
        if(left+u<-width-82||left+u>1410)continue;
        railcar(u,568-width*.225,width+1,width*.23,t,j,4,j,.9,-left);
      }
      for(let j=0;j<3;j++)bg.drawImage(platformFrieze(),2300+j*470,568,471,106);
      if(route===2){
        bg.fillStyle='#091523';bg.fillRect(2470,144,10,133);gauge(2475,321,69,t*.29);
        bg.drawImage(stationSign(),3380,385,254,178);
        walkFamily(3525,588,t,near(3500),2);
      }else{
        bg.drawImage(platformFrieze(),2290,550,1410,65);
        bg.save();bg.translate(2490,525);bg.scale(1.44,1.44);salute(0,0,t*near(2490));bg.restore();
      }
    }else if(route===4||route===9){
      // Two different paths through glass: koi in Kuzguncuk, luminous
      // medusae in the cistern's flooded entrance, lower than the action.
      aquarium(2300,399,1400,255,t,route===9);
      if(route===4)for(let j=0;j<4;j++)bg.drawImage(wisteria(j%3),2300+j*350,102,357,190);
      if(route===9){
        for(let j=0;j<4;j++){
          const x=2475+j*350,drop=wrap(t*.57+random(j+17),1);
          bg.fillStyle='#caebefc0';bg.fillRect(x,148+247*drop*drop,1.4,10*drop);
          bg.save();bg.translate(x,396);bg.scale(1,.18);glow(bg,0,0,77,'#6bfad24f');bg.restore();
        }
      }
    }else if(route===5){
      const x=2800+152*Math.sin(t*.19);
      bg.drawImage(lastFerry(false),x,426+3*Math.sin(t),658,206);
      bg.drawImage(lastFerry(true),x,426+3*Math.sin(t),658,206);
      for(let j=0;j<3;j++)bg.drawImage(platformFrieze(),2300+j*470,592,471,83);
      walkFamily(2522,595,t,near(2522),3);
      bg.save();bg.translate(3520,540);bg.scale(1.62,1.62);salute(0,0,near(3520)*1.65+t%1*.14);bg.restore();
    }else if(route===7){
      // Open garden store, brass maples and the returning passengers.
      for(let j=0;j<4;j++)if(j!==2)bg.drawImage(arboretumTile(j===3),2300+j*350,437,361,211);
      walkFamily(3185,640,t,near(3185),1+(state?.journey?.rescued||0));
      for(let j=0;j<4;j++)bg.drawImage(wisteria((j+1)%3),2300+j*350,117,350,189);
    }else if(route===8){
      // Silk votives ascend from the garden district toward the dome.
      for(let j=0;j<13;j++){
        const age=wrap(t*.054+j*.323,1);
        const x=2320+random(j+67)*1310+Math.sin(t*.77+j)*27;
        const y=743-age*670-28*near(x);
        bg.save();bg.globalAlpha=.75*ease(7*age)*ease((1-age)*5);
        bg.drawImage(marketLamp(false),x-61,y-62,122,122);
        bg.restore();
      }
    }else if(route===11){
      // A moving cargo hoist. Unlike the red gameplay knot, its wire is
      // permanently brass and has no target, highlight, or lower reticle.
      for(let j=0;j<2;j++){
        const cx=j?3525:2480;
        const height=300+111*Math.sin(t*.46+j*2)-58*near(cx);
        bg.save();bg.translate(cx,0);bg.rotate(Math.sin(t+j)*.025);
        bg.fillStyle='#0a1728';bg.fillRect(-4,0,8,height+27);bg.fillStyle='#b68351';bg.fillRect(0,0,2,height+22);
        bg.drawImage(sheave(),-18,height,36,42);bg.drawImage(freight(),-79,height+29,158,130);
        bg.restore();
      }
    }else if(route===12){
      for(let j=0;j<4;j++){
        const x=2475+j*350;
        bg.drawImage(arcadeGrille(),x-176,499,352,214);
        const heat=.65+.19*Math.sin(t*2.7+j)+.08*Math.cos(t*1.5-j);
        glow(bg,x,535,117,'#ff8039',heat*.72);
        glint(x,531,18,'gold',heat*.76);
        hung(pennant(),x-55,93,123,305,.035*Math.sin(t*1.26+j));
        glow(bg,x,328,135,ink+'45',near(x));
      }
    }
    bg.restore();
  }

  // Shade, wind and traffic continue while a player stops to read. Never
  // paint into the collision layer or above the player sprite.
  // Dark, brass-lipped rotor behind a fixed cage in the traction gallery.
  function turbine(x,y,w,angle){
    const blades=cutout('vent-rotor',116,116,(c,p,l)=>{
      c.translate(58,58);
      c.fillStyle='#09101f';c.beginPath();c.arc(0,0,56,0,Math.PI*2);c.fill();
      for(let j=0;j<7;j++){
        c.rotate(2*Math.PI/7);
        p('#2f4350','M0 0L-8 -38Q-6 -58 18 -46L23 -35Q13 -31 8 -5Z');
        p('#55646a','M3 -11L-4 -43L4 -48L16 -45L6 -32Z');
        l('#b99067',2,'M-6 -42L2 -49L16 -46M5 -14L12 -25');
      }
    });
    const grill=cutout('vent-grid',116,116,(c,p,l)=>{
      c.translate(58,58);c.beginPath();c.arc(0,0,52,0,Math.PI*2);
      c.strokeStyle='#151627';c.lineWidth=11;c.stroke();
      c.strokeStyle='#87644a';c.lineWidth=3;c.stroke();
      for(let j=0;j<6;j++){
        c.rotate(Math.PI/3);l('#061322',3,'M0 -48V-6');
        l('#ddaa67',1.5,'M0 -48V-44');
      }
      p('#392838','M-12 -5L-3 -13L10 -8L12 5L2 13L-12 6Z');
      l('#d0a36e',2,'M-11 -5L-3 -12L9 -7M-5 6L3 8');
    });
    bg.save();bg.translate(x,y);bg.rotate(angle);
    bg.drawImage(blades,-w/2,-w/2,w,w);bg.rotate(-angle);
    bg.drawImage(grill,-w/2,-w/2,w,w);bg.restore();
  }
  function arcadeDetail(route,i,mid,t,player,state){
    const close=ease(1-Math.abs(player-mid)/493);
    const pulse=.88+.12*Math.sin(t*2+i*2.3);
    const hue=choiceInk(route,state);
    if(route>=14)return window.RainMortalCity.fixture(bg,route,i,mid,t,player,hue);
    if(route===1||route===2){
      if(i===1||i===9){
        bg.save();bg.translate(mid,0);bg.scale(1.08,1.08);
        bg.drawImage(images.facades,836,470,836,470,-145,400,290,208);
        dispatch(-145,400,290,208,t,.02+close*.62);bg.restore();
      }
      if(route===2&&i%3===0){
        hung(pennant(),mid-49,137,98,214,.017*Math.sin(t*.8+i));
        return;
      }
    }
    if(route===4||route===7){
      if(i!==2&&i!==10){
        bg.drawImage(wisteria(i%3),mid-198,108,397,194);
      }
      if(i===2||i===8||i===10){
        const tray=cutout('tray-'+(route===7)+'-'+(i%3),378,236,(c,p,l)=>{
          c.translate(-12,-300);
          c.fillStyle='#171829';c.fillRect(22,510,356,38);
          porcelain(c,p,l,1+(i%2),route===7);
          c.drawImage(platformFrieze(),17,511,366,48);
        },1.25);
        bg.drawImage(tray,mid-189,415,378,236);
      }
    }
    if(route===5||route===11){
      if(i%3===0){
        // Pulley on its own rail, not an actionable red release pin.
        const hoist=252+65*Math.sin(t*.7+i)-57*close;
        bg.fillStyle='#101827';bg.fillRect(mid-6,143,9,hoist-137);
        bg.fillStyle='#b6975e';bg.fillRect(mid-3,143,2,hoist-137);
        bg.drawImage(sheave(),mid-19,hoist-10,38,44);
        bg.drawImage(freight(),mid-81,hoist+29,162,131);
      }else{
        const x=mid+(i%2?55:-55);
        bg.drawImage(platformFrieze(),mid-160,604,320,69);
        if(route===5){
          bg.fillStyle='#101a2c';bg.fillRect(mid-141,451,282,13);
          bg.fillStyle='#a37247';bg.fillRect(mid-141,453,282,2);
          for(let j=-1;j<=1;j++){
            bg.fillStyle='#0b1425';bg.fillRect(mid-7+j*133,446,14,158);
            bg.fillStyle='#625046';bg.fillRect(mid-5+j*133,451,2,139);
          }
          bg.drawImage(mooringStyle(i%2),x-97,452,195,182);
          bg.drawImage(lifeRing(),x-45,451,90,115);
        }else{
          bg.drawImage(images.facades,1223,472,390,465,x-79,422,160,189);
          turbine(x,500,92,.77*t+close*.83);
        }
      }
      return;
    }
    if(route===10){
      if(i===1||i===8){
        bg.drawImage(stationSign(),mid-133,439,266,160);
        walkFamily(mid,649,t,close,2);
      }else if(i===3||i===11){
        bg.strokeStyle='#0a192a';bg.lineWidth=6;bg.beginPath();
        bg.moveTo(mid,147);bg.lineTo(mid,295);bg.stroke();
        gauge(mid,296,44,t*.43+i);
      }else if(i===4||i===10){
        bg.fillStyle='#0b1924';bg.fillRect(mid-3,132,6,135);
        bg.drawImage(brassSignal(false),mid-32,245,64,124);
        glint(mid,close>.67?329:306,19,close>.67?'ice':'red',.45+.37*close);
      }
      return;
    }
    if(route===12){
      if(i%2===0){
        const sway=.044*Math.sin(t*1.6+i)+close*.05;
        hung(pennant(),mid-72,140,144,312,sway);
        glow(bg,mid,314,88,hue+'6f',pulse*close);return;
      }
    }
    const pair=route===8||((i===0||i===11)&&route!==9);
    for(let j=0;j<(pair?2:1);j++){
      const h=178+42*Math.sin(i*7+j*3+route*.3),lx=mid+(pair?j*158-79:0);
      const swing=.053*Math.sin(t*1.75+i+j)+close*.08*Math.sin(t*4);
      const mosaic=route===9||route===4||route!==8&&(i+j+route)%2===0;
      const size=route===9?154:pair?163:192;
      bg.save();bg.translate(lx,139);bg.rotate(swing);
      lampCord(mosaic,h,size,4,'#17121b');
      bg.drawImage(marketLamp(mosaic),-size/2,h-size/2,size,size);
      glow(bg,0,h,64,hue+'7b',pulse*(.28+.6*close));
      bg.restore();
      if(wetLight&&route!==9)lampAir(lx-Math.sin(swing)*h,h,t,i*2+j+route,route);
    }
    if(i>1&&i<10&&(route<7||route===9))archDrip(mid+(i%2?1:-1)*99,t,i+route*5);
  }
  let left0=0;
  function bridgeView(east){return east?images.shore5:images.shore2}
  function spanTraffic(c,left,t,player,east){
    if(left+1730>1280||left+4400<0)return;
    const x=3000+Math.sin(t*.083+1.7)*573+(player-2900)*.12;
    c.save();c.translate(x,-101+3*Math.sin(t*1.23));c.rotate(.006*Math.sin(t*1.72));
    c.scale(east?.57:.68,east?.57:.68);
    c.drawImage(lastFerry(false),-282,-151,564,177);c.drawImage(lastFerry(true),-282,-151,564,177);
    c.restore();
  }
  // A crest travels through the overhead lamps when a crossing gift changes.
  // Only the colour lingers. The player, marks and guide stay unobstructed.
  function giftGlow(left,floor,t,route,s,player){
    const choice=s.journey?.choice;
    if(!choice||player<1100||player>5450)return;
    const overWater=route===0||route===3,ember=choice==='ember';
    const age=stillAir?5:Math.max(0,(s.time||0)-(s.journey.burst??0));
    const strength=ease(((route>=14?4935:5450)-player)/448)*ease((player-1100)/106);
    const color=ember?'#ff6743':'#55f1e4',aura=ember?'#ff6743a8':'#55f1e4a8';
    const hue=ember?'red':'ice';
    const start=overWater?120:700,step=overWater?720:400;
    bg.save();bg.translate(left,floor);
    for(let j=0;j<(overWater?9:13);j++){
      const x=overWater?start+j*step:j<4?start+j*step:j<8?2300+(j-4)*350:3700+(j-8)*400;
      if(x+left< -162||x+left>1442)continue;
      const near=ease(1-Math.abs(x-player)/727);
      const wash=age>1.9?0:ease(1-Math.abs(age*949-Math.abs(x-player))/302);
      const gain=strength*(.28+.33*near+.38*wash);
      const y=overWater?-302:-468;
      glow(bg,x,y,102,aura,gain);
      glint(x,y,18+20*wash,hue,gain);
      if(wetLight){
        bg.save();bg.translate(x,-2);bg.scale(1,.24);
        glow(bg,0,0,149,aura,gain*.82);
        bg.restore();
      }
    }
    if(age<1.48){
      const intensity=strength*ease(age/.12)*ease((1.48-age)/.72);
      bg.globalCompositeOperation='lighter';
      for(let j=0;j<20;j++){
        const dir=j%2?-1:1;
        const xo=dir*(age*(67+random(j*7)*330)+53);
        const h=age*(139+random(j)*238);
        const x=player+xo,y=-145-h+Math.sin(j+age*6)*17;
        const speed=age*(.32+random(j)*.85);
        bg.globalAlpha=intensity*(.4+.5*random(j*13));
        bg.strokeStyle=j%3?color:'#ffdeb6';bg.lineWidth=j%4*.55+.8;
        bg.beginPath();bg.moveTo(x,y);
        bg.quadraticCurveTo(x-6*dir,y+6,x-dir*22*speed,y+speed*21);bg.stroke();
        glow(bg,x,y,9,aura,.55);
      }
    }
    bg.restore();
  }
  function arcade(left,t,floor,route,state,player){
    if(left>1280||left+6000<0)return;
    if(route===0||route===3){
      RainPassage.crossing(bg,left,stillAir?3.6:t,floor,route,player,choiceInk(route,state));
      giftGlow(left,floor,t,route,state,player);return}
    const tt=stillAir?4.1:t;left0=left;
    bg.save();bg.translate(left,floor-650);
    courtWindow(route,left,tt,player,state,floor);
    // Only the central 1400 units are enclosed. The rest frames the live skyline.
    for(let i=0;i<12;i++){
      const closed=i>=4&&i<8,w=closed?350:400;
      const x=i<4?700+i*400:i<8?2300+(i-4)*350:3700+(i-8)*400;
      if(left+x>1280||left+x+w<0)continue;
      bg.drawImage(arcadeBay(route),x,0,w+.5,650);
      if(closed)continue;
      const mid=x+w/2;
      arcadeDetail(route,i,mid,tt,player,state);
    }
    if(left+1500<1280&&left+4500>0)bg.drawImage(passageShade(),1500,0,3000,650);
    if(route<14||route>=15&&route<=17)mouthAir(2300,1,tt,route);
    if(route<=16)mouthAir(3700,-1,tt,route+3);
    bg.restore();
    giftGlow(left,floor,t,route,state,player);
  }
  // Architectural haze sits between the skyline and the walkable roofs.
  // It spans a street bay rather than circling the actor; a jump cannot
  // pull the light column after it. A group fight eases the contrast in.
  const veilState=new WeakMap();
  function battleAir(s,cam,shift){
    const p=s.p;
    if(!p||!s.enemies)return;
    const z=view.z,px=640+z*(p.x-cam-640);
    if(px< -340||px>1620)return;
    let threat=0,left=p.x,right=p.x;
    for(const e of s.enemies){
      if(e.hp<=0)continue;
      const dx=e.x-p.x,d=Math.abs(dx);
      if(d>710)continue;
      const weight=ease((710-d)/425)*ease((410-Math.abs(e.y-p.y))/287);
      threat=Math.max(threat,weight);
      left=Math.min(left,p.x+dx*weight);right=Math.max(right,p.x+dx*weight);
    }
    const clock=s.time??0;
    const floor=p.ground?p.y:p.safe?.y??p.y;
    const x=px*.78+130+z*(left+right-2*p.x)*.29;
    const y=Math.max(242,Math.min(522,(floor+shift-98)*z));
    let v=veilState.get(s);
    if(!v||clock<v.at||clock-v.at>.5){
      v={at:clock,gain:threat,x,y};veilState.set(s,v);
    }
    const dt=clock-v.at;v.at=clock;
    v.gain+=(threat-v.gain)*(1-Math.exp(-(threat>v.gain?8:2.2)*dt));
    v.x+=(x-v.x)*(1-Math.exp(-5*dt));
    v.y+=(y-v.y)*(1-Math.exp(-3.5*dt));
    if(v.gain<.009)return;
    // Blue-violet ink for hot windows, deep petrol for cold masonry.
    const warm=s.index===1||s.index===3||s.index===6||s.index===8||s.index>11;
    const air=cutout(warm?'violetBay':'seaBay',288,144,c=>{
      c.translate(144,72);c.scale(2,1);
      const g=c.createRadialGradient(0,0,0,0,0,72);
      g.addColorStop(0,warm?'#15102f73':'#021d356c');
      g.addColorStop(.37,warm?'#19113661':'#05193463');
      g.addColorStop(.67,warm?'#100b2829':'#01162b2b');
      g.addColorStop(1,'#08103500');
      c.fillStyle=g;c.fillRect(-72,-72,144,144);
    },1);
    bg.save();bg.globalAlpha=v.gain;
    bg.drawImage(air,v.x-676,v.y-244,1352,488);bg.restore();
  }
  function nextView(s){
    const index=s.index+1,level=RainLevels[index];
    return s.preview??={index,level,rails:level.rails,gridPower:index===3?.15:.1,restoreTime:-1,time:0};
  }
  function draw(s,cam,t,rays=true,shift=0){
    pendingTitle=-1;
    if(cityLost)return;
    if(model&&lost&&retryDeck&&performance.now()>=retryDeck)restoreDeck();
    wetLight=rays;lightTime=t;
    const z=s.p?.frameScale||1;
    view.z=z;view.shift=shift;view.rise=shift-(s.p?.baseLift??shift);
    view.left=cam+640-640/z;view.right=cam+640+640/z;
    const link=s.level.link;
    const incoming=s.arriving&&cam<0;
    const local=incoming?cam:link?cam-link.origin:-Infinity;
    const beyond=!incoming&&local>=-3640;
    catKeep=-1e9;
    if(link&&s.cleared&&!incoming){catKeep=(link.start+820-cam-640)*z+640;catReach=s.index%3===2?360:210;catFloor=link.floor+shift}
    const vista=beyond?nextView(s):s;
    if(district!==vista.index)prepareDistrict(vista.index);
    if(!beyond&&!incoming)approach(s.index,cam,link,s.cleared);
    // Skip a skyline only when the painted court or bridge spans the
    // entire viewport. Unusual lifts can see above or below the bridge.
    const crossing=s.index===0||s.index===3,deck=(link?.floor??0)+shift;
    const enclosed=!incoming&&local>-3698&&local<-3582&&
      (crossing?deck>471&&deck<709:deck>1&&deck<1369);
    if(!enclosed){
      if(vista.index>=14)window.RainMortalCity?.draw(bg,vista,beyond?local:cam,t,view.rise);
      else panorama(vista,beyond?local:cam,t);
    }
    // On the crossing look south, away from the bridge itself.
    if(((s.index===3&&!incoming&&s.cleared)||(s.index===4&&incoming))&&local>-7300&&local<0){
      const fade=ease(Math.min((local+7300)/1300,-local/1050));
      bg.save();bg.globalAlpha=fade;bg.drawImage(images.shore5,-(local+7300)*.04,0,1580,720);
      bg.globalAlpha=.34*fade;bg.fillStyle='#06172e';bg.fillRect(0,0,1280,720);bg.restore();
    }
    if(!incoming&&!beyond)window.RainActs?.behind(bg,s,cam,t,shift);
    if(!incoming&&!beyond)window.RainScenesB?.behind?.(bg,s,cam,t,shift-(s.p?.baseLift??shift));
    // A patrol can already be near the hero before the camera reaches
    // street zero. Let its contrast follow distance through the entire
    // approach, including a retreat back into the covered crossing.
    if(!beyond)battleAir(s,cam,shift);
    if(incoming)arcade(-6000-local,t,s.level.platforms[0].y+shift,s.index-1,s,s.p.x+6000);
    else if(link)arcade(-6000-local,t,link.floor+shift,s.index,s,s.p.x-link.start);
    bg.save();bg.translate(640,0);bg.scale(z,z);bg.translate(-cam-640,shift);
    const power=gridPower(s);
    if(wetLight&&s.rides&&(s.index===0||s.index===5))transitReflection(s,cam,t);
    if(s.index<14&&!incoming&&!beyond)boroughs.crown(s,view.left,view.right,t);
    for(const p of s.level.platforms)if(p.x+p.w>view.left-93&&p.x<view.right+(wetLight&&p.kind==='train'?340:93)){
      if(p.moored||window.RainGround?.skin(s.level,p))continue;
      const far=link&&p.x>=link.origin-2400;
      facade(p,t,far?s.index+1:s.index,cam,far?0:power,s.level);
      if(!model||lost)paintedDeck(s,p,cam,t,far?0:power);
    }
    if(window.Nocturne?.active&&s.index!==10&&s.index!==11)for(const p of s.level.platforms){
      if(!p.thin&&p.x+p.w>view.left-750&&p.x<view.right+24&&
        (p.x===900||p.kind==='roof'||p.kind==='market')){
        const slot=gallerySlot(s.level,p.x);
        if(slot<0||slot===2)roofFlight(s,p);
      }
    }
    bg.restore();
    if(model&&!lost){
      try{model.render(s,cam,t,rays,shift);interruptions=0}
      catch(error){
        paintedRoofs(error);
        // Replay only the scenery at the same coordinates and time.
        return draw(s,cam,t,rays,shift);
      }
    }
  }
  window.RainCity={front,ready,images,picture,decode,preload,panoramaSource,paintedImage,forgetImage,invalidate,draw,spanTraffic,bridgeView,glow,resize,landmark,gallerySlot,prime,primeWater,get three(){return !!model&&!lost}};
})();

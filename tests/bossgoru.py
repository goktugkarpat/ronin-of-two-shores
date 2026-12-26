"""Bosses on screen before, at and after waking: nothing may throw while
drawing and no undefined number may reach the canvas (it hides silently).
python tests/bossgoru.py [--sokaklar] [--kok KOK]   --sokaklar: walk all 21 streets too"""
import argparse, pathlib, sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
a = argparse.ArgumentParser(); a.add_argument("--kok", default=str(pathlib.Path(__file__).resolve().parents[1])); a.add_argument("--sokaklar", action="store_true"); a = a.parse_args()
JS = r"""async(sokaklar)=>{const out=[];let n=0,now='';
 // The canvas swallows NaN in silence: the part is simply missing.
 const seen=new Set(),P=CanvasRenderingContext2D.prototype;
 for(const k of ['translate','rotate','scale','transform','drawImage','moveTo','lineTo','arc','ellipse','fillRect','quadraticCurveTo','bezierCurveTo','rect']){const f=P[k];
  P[k]=function(...a){for(const v of a)if(v===undefined||typeof v==='number'&&!Number.isFinite(v)){const at=(new Error().stack.split('\n').slice(2,5).map(l=>(l.match(/rain\/[\w-]+\.js:\d+/)||[''])[0]).filter(Boolean).join(' < ')),key=now.split(/ uzaklık| x /)[0]+at;if(!seen.has(key)){seen.add(key);out.push('SAYI DEĞİL '+k+'('+a.filter(v=>typeof v!=='object').join()+') '+now+': '+at)}break}return f.apply(this,a)}}
for(let i=0;i<RainLevels.length;i++){
 if(!RainLevels[i].bossKind)continue;
 if(i>=14&&!await RainMortalCity.prime(i))out.push('missing boss backdrop '+i);
 let s=Dene.open(i),e=s.enemies.find(e=>e.boss);const kind=e.kind,x=e.x;
 for(const near of [-1250,-1000,-700,-350]){s=Dene.open(i);const p=s.p;RainArena.skip(s);s.enemies=s.enemies.filter(q=>q.boss);e=s.enemies[0];
  Object.assign(p,{hp:99,maxHp:99});
  const b=s.surfaces.filter(b=>!b.goneUntil&&b.x<=x+near&&b.x+b.w>=x+near).sort((u,v)=>Math.abs(u.y-e.surface.y)-Math.abs(v.y-e.surface.y))[0]||e.surface;
  p.x=Math.max(b.x+30,Math.min(b.x+b.w-30,x+near));p.y=b.y;p.surface=b;p.ground=true;p.safe={x:p.x,y:b.y,surface:b};Dene.cam=p.x-416;
  now='sokak '+i+' '+kind+' uzaklık '+near;try{Dene.draw();n++;for(let k=0;k<150;k++){Dene.step(1/60,()=>({move:k<70?1:0}));if(Dene.mode!=='play')break;Dene.draw();n++;if(k%10==9)await new Promise(requestAnimationFrame)}}
  catch(err){out.push('sokak '+i+' '+kind+' uzaklık '+near+' uyanık '+!!e.awake+': '+err.message+' '+(err.stack||'').split('\n').slice(1,4).map(l=>(l.match(/rain\/[\w-]+\.js:\d+/)||[''])[0]).join(' < '))}
 }}
 if(sokaklar)for(let i=0;i<RainLevels.length;i++)for(let x=300;x<RainLevels[i].width;x+=800){
  if(i>=14&&x===300&&!await RainMortalCity.prime(i))out.push('missing street backdrop '+i);
  const s=Dene.open(i),p=s.p,b=s.surfaces.filter(b=>b.x<=x&&b.x+b.w>=x&&!b.goneUntil).sort((a,b)=>b.y-a.y)[0];if(!b)continue;
  Object.assign(p,{hp:99,maxHp:99,x,y:b.y,surface:b,ground:true,safe:{x,y:b.y,surface:b}});RainArena.skip(s,x);Dene.cam=x-416;now='sokak '+i+' x '+x;
  try{for(let k=0;k<24;k++){Dene.step(1/60,()=>({move:1,attack:k===6,jump:k===14}));if(Dene.mode!=='play')break;Dene.draw();n++}}catch(err){out.push(now+': '+err.message+' '+(err.stack||'').split('\n').slice(1,4).map(l=>(l.match(/rain\/[\w-]+\.js:\d+/)||[''])[0]).join(' < '))}
  await new Promise(requestAnimationFrame)}
 return {out,n}}"""
with sync_playwright() as p:
    t = p.chromium.launch(channel="chrome", headless=True, args=["--mute-audio", *(["--use-angle=d3d11"] if sys.platform=="win32" else []), "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu"])
    s = t.new_page(viewport={"width": 1280, "height": 720}); s.set_default_timeout(120000)
    s.goto((pathlib.Path(a.kok) / "index.html").as_uri() + "?sessiz&dene"); s.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=60000)
    r = s.evaluate(JS, a.sokaklar); t.close()
print("\n".join(r["out"]) or f"temiz ({r['n']} kare çizildi)"); sys.exit(bool(r["out"]))

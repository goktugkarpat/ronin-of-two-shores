#!/usr/bin/env python3
"""Görünmez ve sessiz çekim: oyunu elle adımlar, resim / film şeridi / video çıkarır.
  python tests/cek.py cikti.png  --sokak 3 [--x 5200] [--sn 2.5] [--tus "d;1.0:d,jump;1.2:d,attack"] [--oto]
  python tests/cek.py serit.png  --sokak 0 --x 1200 --sn 1.0 --serit 12 [--ara 0.05] [--kirp 520] [--buyut 1.5]   (ardışık kareler, animasyon denetimi)
  python tests/cek.py film.mp4   --sokak 0 --x 1200 --sn 0.5 --video 8 [--oto]
--sokak 0-13 | --x başlangıç (o noktadaki zemine konur, gerideki düşmanlar silinir) | --sn çekimden önce oynanan süre
--tus "zaman:girdiler;..." girdiler: d a up down attack bow jump dash parry grapple ("d" basılı kalır; jump/dash/parry/grapple bir kez basılır; attack bir vuruş)
--oto otomatik oyuncu (tests/play.cjs) | --can N | --js "s=>{...}" çekimden önce durumu değiştir | --hiz gerçek zamanda çizim süresini ölç | --en 1280 --boy 720"""
import argparse, io, json, pathlib, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image
sys.stdout.reconfigure(encoding="utf-8"); kok = pathlib.Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser(); a.add_argument("cikti"); a.add_argument("--sokak", type=int, default=0); a.add_argument("--x", type=float); a.add_argument("--sn", type=float, default=.6); a.add_argument("--tus", default="")
a.add_argument("--oto", action="store_true"); a.add_argument("--stil", default="normal"); a.add_argument("--serit", type=int, default=0); a.add_argument("--ara", type=float, default=.05); a.add_argument("--kirp", type=int, default=0); a.add_argument("--buyut", type=float, default=1)
a.add_argument("--video", type=float, default=0); a.add_argument("--kare", type=int, default=30); a.add_argument("--can", type=int, default=0); a.add_argument("--js", default=""); a.add_argument("--hiz", action="store_true"); a.add_argument("--en", type=int, default=1280); a.add_argument("--boy", type=int, default=720); a = a.parse_args()
plan = []
for p in filter(None, a.tus.split(";")):
    t, _, k = p.partition(":") if ":" in p else ("0", "", p); plan.append([float(t), [x.strip() for x in k.split(",") if x.strip()]])
OTO = [(kok / "tests" / f).read_text(encoding="utf-8") for f in ("rota.cjs", "play.cjs", "pilot.cjs", "boss1.cjs", "boss2bot.cjs")]
KUR = """([sokak,x,plan,oto,stil,can,js,src])=>{const s=Dene.open(sokak);window.T0=s.time;window.OYNAT=null;
 if(x!=null){let b=s.level.platforms.concat(s.rides||[]).filter(b=>b.x<=x&&b.x+b.w>=x).sort((p,q)=>q.y-p.y)[0]||s.level.platforms.reduce((m,b)=>Math.abs(b.x-x)<Math.abs(m.x-x)?b:m);const p=s.p;p.x=Math.max(b.x+30,Math.min(b.x+b.w-30,x));p.y=b.y;p.surface=b;p.ground=true;p.safe={x:p.x,y:b.y,surface:b};
  for(let i=s.enemies.length-1;i>=0;i--)if(!s.enemies[i].boss&&s.enemies[i].x<p.x-60)s.enemies.splice(i,1);RainArena.skip(s,p.x);Dene.cam=p.x-416}
 if(can)s.p.hp=can;if(js)(0,eval)('('+js+')')(s);
 if(oto){const yukle=(kod,rota,pilot,duel,duel2)=>{const module={exports:{}},require=n=>/assert/.test(n)?Object.assign(()=>{},{ok(){},equal(){}}):/rota/.test(n)?rota:/pilot/.test(n)?pilot:/boss1/.test(n)?duel:/boss2/.test(n)?duel2:n==='module'?{_extensions:{}}:{};require.main=null;new Function('module','require','global','RainSim',kod)(module,require,{RainSim:window.RainSim},window.RainSim);return module.exports};const c=yukle(src[1],yukle(src[0],null,yukle(src[2]),yukle(src[3]),yukle(src[4]))).controller;window.OYNAT=s=>c(s,stil)}
 else{let son=-1,at=0;window.OYNAT=s=>{const t=s.time-T0;let k=[],n=-1;for(let i=0;i<plan.length;i++)if(plan[i][0]<=t+1e-6){k=plan[i][1];n=i}const ilk=n!==son;if(ilk){son=n;at=t}const v=q=>k.includes(q);return{move:(v('d')?1:0)-(v('a')?1:0),up:v('up'),down:v('down'),attack:v('attack')&&t-at<.03||v('attack+'),bow:v('bow')&&t-at<.03||v('bow+'),jump:ilk&&v('jump'),dash:ilk&&v('dash'),parry:ilk&&v('parry'),grapple:ilk&&v('grapple')}}}}"""
with sync_playwright() as p:
    t = p.chromium.launch(channel="chrome", headless=True, args=["--mute-audio", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu"])
    s = t.new_page(viewport={"width": a.en, "height": a.boy}); hata = []
    s.on("pageerror", lambda e: hata.append(str(e)[:400])); s.on("console", lambda m: hata.append(m.text[:400]) if m.type == "error" else None)
    s.goto((kok / "index.html").as_uri() + "?sessiz&dene"); s.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=45000)
    s.evaluate(KUR, [a.sokak, a.x, plan, a.oto, a.stil, a.can, a.js, OTO])
    git = lambda sn: s.evaluate("sn=>{for(let i=0;i<Math.round(sn*60);i++)Dene.step(1/60,OYNAT)}", sn)
    git(a.sn); s.evaluate("Dene.draw()")
    def kare(q=None):
        b = s.screenshot(type="jpeg", quality=92) if q else s.screenshot(); return Image.open(io.BytesIO(b)).convert("RGB")
    def kirp(i):
        if a.kirp:
            x, y = s.evaluate("[Dene.state.p.x-Dene.cam,Dene.state.p.y+(Dene.state.p.frameLift||0)]"); o = a.en / 1280; k = a.kirp * o; x = min(max(x * o - k / 2, 0), i.width - k); y = min(max(y * o - k * .72, 0), i.height - k * .9); i = i.crop((int(x), int(y), int(x + k), int(y + k * .9)))
        return i if a.buyut == 1 else i.resize((int(i.width * a.buyut), int(i.height * a.buyut)))
    if a.hiz:
        r = s.evaluate("""async()=>{const v=[];for(let i=0;i<240;i++){const b=performance.now();Dene.step(1/60,OYNAT);const o=performance.now();Dene.draw();v.push([o-b,performance.now()-o]);if(i%4==3)await new Promise(requestAnimationFrame)}const f=(k,q)=>+v.map(x=>x[k]).sort((a,b)=>a-b)[Math.floor(v.length*q)].toFixed(2);return{adim_p50:f(0,.5),adim_p95:f(0,.95),cizim_p50:f(1,.5),cizim_p95:f(1,.95)}}"""); print("hız ms", r)
    if a.video:
        n = int(a.video * a.kare); f = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(a.kare), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", a.cikti], stdin=subprocess.PIPE)
        for i in range(n): git(1 / a.kare); s.evaluate("Dene.draw()"); f.stdin.write(s.screenshot(type="jpeg", quality=90))
        f.stdin.close(); f.wait()
    elif a.serit:
        r = [];
        for i in range(a.serit): r.append(kirp(kare())); git(a.ara); s.evaluate("Dene.draw()")
        k = min(6, a.serit) if a.kirp else min(3, a.serit); w, h = r[0].size; o = Image.new("RGB", (w * k, h * -(-len(r) // k)))
        for i, q in enumerate(r): o.paste(q, (i % k * w, i // k * h))
        if o.width > 2400: o = o.resize((2400, int(o.height * 2400 / o.width)))
        o.save(a.cikti)
    else: kirp(kare()).save(a.cikti)
    print("durum", s.evaluate("(()=>{const s=Dene.state,p=s.p;return JSON.stringify({sokak:s.index,mod:Dene.mode,x:Math.round(p.x),y:Math.round(p.y),can:p.hp,hareket:p.action,dusman:s.enemies.filter(e=>Math.abs(e.x-p.x)<700).map(e=>e.kind+':'+e.action+':'+e.hp)})})()"))
    print("HATA " + "\n".join(hata) if hata else "hata yok"); t.close()

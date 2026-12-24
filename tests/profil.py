#!/usr/bin/env python3
"""Çizim süresini kim yiyor?  python tests/profil.py 3 [--x 5200] [--n 400] [--kok KLASÖR]
Sokağı açar, otomatik oynayıp n kare çizer; işlev işlev kendi süresini ve toplam (altındakilerle) süresini kare başına ms olarak yazar."""
import argparse, collections, pathlib, sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
a = argparse.ArgumentParser(); a.add_argument("sokak", type=int); a.add_argument("--x", type=float); a.add_argument("--n", type=int, default=400); a.add_argument("--kok", default=str(pathlib.Path(__file__).resolve().parent.parent)); a = a.parse_args(); KOK = pathlib.Path(a.kok)
with sync_playwright() as p:
    t = p.chromium.launch(channel="chrome", headless=True, args=["--mute-audio", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu"]); s = t.new_page(viewport={"width": 1280, "height": 720})
    s.goto((KOK / "index.html").as_uri() + "?sessiz&dene"); s.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=60000)
    s.evaluate("""([i,x])=>{const s=Dene.open(i),p=s.p;p.hp=p.maxHp=99;if(x!=null){const b=s.surfaces.filter(b=>b.x<=x&&b.x+b.w>=x).sort((a,b)=>b.y-a.y)[0];if(b){p.x=x;p.y=b.y;p.surface=b;p.safe={x,y:b.y,surface:b};Dene.cam=x-416}}for(let k=0;k<30;k++){Dene.step(1/60,()=>({}));Dene.draw()}}""", [a.sokak, a.x])
    c = s.context.new_cdp_session(s); c.send("Profiler.enable"); c.send("Profiler.setSamplingInterval", {"interval": 200}); c.send("Profiler.start")
    v = s.evaluate("""async n=>{const v=[];for(let i=0;i<n;i++){Dene.step(1/60,s=>({move:i%200<150?1:0,attack:i%40<4,jump:i%90===0}));const a=performance.now();Dene.draw();v.push(performance.now()-a);if(i%4==3)await new Promise(requestAnimationFrame)}v.sort((a,b)=>a-b);return[v[n>>1],v[Math.floor(n*.95)]]}""", a.n)
    P = c.send("Profiler.stop")["profile"]; t.close()
D = {n["id"]: n for n in P["nodes"]}; ust = {k: n["id"] for n in P["nodes"] for k in n.get("children", [])}; own = collections.Counter(); top = collections.Counter()
for i, dt in zip(P["samples"], P["timeDeltas"]):
    ad = lambda n: (D[n]["callFrame"]["functionName"] or "(adsız)") + " " + D[n]["callFrame"]["url"].split("/")[-1].split("?")[0] + ":" + str(D[n]["callFrame"]["lineNumber"] + 1); own[ad(i)] += dt; g = set(); n = i
    while n: x = ad(n); (x in g) or top.update({x: dt}); g.add(x); n = ust.get(n)
print(f"sokak {a.sokak}: çizim p50 {v[0]:.2f} ms, p95 {v[1]:.2f} ms ({a.n} kare)"); atla = ("(idle)", "(program)", "(root)", "(garbage")
print("KENDİ SÜRESİ (ms/kare)"); [print(f"  {t / 1000 / a.n:6.3f}  {k}") for k, t in [x for x in own.most_common(60) if not x[0].startswith(atla) or "garbage" in x[0]][:18]]
print("TOPLAM (altındakilerle)"); [print(f"  {t / 1000 / a.n:6.3f}  {k}") for k, t in [x for x in top.most_common(120) if ".js:" in x[0]][:34]]

#!/usr/bin/env python3
"""Hit pause: length limits, the rest between two holds, and no lost key press (real frame loop, real key events). Invisible and silent."""
import pathlib, sys
from playwright.sync_api import sync_playwright
kok = pathlib.Path(__file__).resolve().parent.parent
JS = """async()=>{
 const out={},s=Dene.open(0),p=s.p;s.enemies=[];Dene.hold=false;const F=RainFeel,bekle=ms=>new Promise(r=>setTimeout(r,ms));
 const tus=(t,c)=>window.dispatchEvent(new KeyboardEvent(t,{code:c,bubbles:true}));
 await bekle(500);
 // limits
 F.clear();out.enUzun=F.stop(400);out.ustUste=F.stop(60);await bekle(180);out.araDolmadan=F.stop(60);await bekle(420);out.araSonrasi=F.stop(60);await bekle(500);
 F.noStop=true;out.kapaliAyar=F.stop(60);F.noStop=false;
 // fighters wait, effects run
 F.stop(110);await bekle(20);const t0=s.time;await bekle(50);out.dovusDurdu=s.time===t0;await bekle(500);
 // each command pressed and released entirely inside a hold
 const dene=async(ad,kod,oldu,once,basili)=>{F.clear();if(once)await once();const n=oldu(true);F.stop(110);await bekle(25);const donuk=F.frozen;if(basili){tus('keyup',kod);await bekle(12)}tus('keydown',kod);await bekle(20);tus('keyup',kod);await bekle(140);out[ad]=donuk&&oldu(false,n);await bekle(900)};
 await dene('saldiri','KeyO',(b,n)=>b?p.swingId:p.swingId>n);
 // attack was already held when the hold began, then released and pressed again
 await dene('saldiri_basiliyken','KeyO',(b,n)=>b?p.swingId:p.swingId>n||p.inputStrike>0,async()=>{tus('keydown','KeyO');await bekle(60)},true);
 await dene('zipla','Space',(b,n)=>b?0:!p.ground);
 await dene('savusturma','KeyP',(b,n)=>b?0:p.action==='parry');
 await dene('atilma','ShiftLeft',(b,n)=>b?0:p.action==='dash');
 return out}"""
with sync_playwright() as pw:
    t = pw.chromium.launch(channel="chrome", headless=True, args=["--mute-audio"]); s = t.new_page(viewport={"width": 960, "height": 540}); hata = []
    s.on("pageerror", lambda e: hata.append(str(e)[:300]))
    s.goto((kok / "index.html").as_uri() + "?sessiz&dene"); s.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=45000)
    r = s.evaluate(JS); t.close()
print(r, hata)
ok = r["enUzun"] == 110 and round(r["ustUste"]) == 110  # the longer hold, never the sum
kotu = [k for k in ("dovusDurdu", "saldiri", "saldiri_basiliyken", "zipla", "savusturma", "atilma") if not r[k]]
if not ok or r["araDolmadan"] or r["araSonrasi"] != 60 or r["kapaliAyar"] or kotu: sys.exit("HATA " + str(kotu))
print("hit pause ok")

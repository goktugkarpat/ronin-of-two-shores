#!/usr/bin/env python3
"""Sağlamlık: gerçek oyun döngüsünde girdi, odak kaybı, oyun kolu, ekran boyları, kayıt, bellek, tek dosya, internetsiz açılış.
  python tests/saglam.py [ad,ad]   adlar: girdi odak kol ekran kayit bellek tekdosya internetsiz   [--kok KLASÖR] [--json DOSYA]
Görünmez ve sessiz; en çok 2 tarayıcı."""
import argparse, functools, http.server, io, json, pathlib, subprocess, sys, tempfile, threading, time, traceback
from playwright.sync_api import sync_playwright
from PIL import Image, ImageStat
sys.stdout.reconfigure(encoding="utf-8")
a = argparse.ArgumentParser(); a.add_argument("hangi", nargs="?", default=""); a.add_argument("--kok", default=str(pathlib.Path(__file__).resolve().parent.parent)); a.add_argument("--json", default=""); a = a.parse_args()
KOK = pathlib.Path(a.kok).resolve(); T = {}; GIZLI = getattr(subprocess, "CREATE_NO_WINDOW", 0)
def test(f): T[f.__name__] = f; return f
class Is:
    """Bir tarayıcı + hata kaydı. sorun(...) ile bulguları toplar."""
    def __init__(s, pw): s.t = pw.chromium.launch(channel="chrome", headless=True, args=["--mute-audio", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu", "--enable-precise-memory-info", "--js-flags=--expose-gc"]); s.bul = []; s.bilgi = []
    def sorun(s, x): s.bul.append(x) if x not in s.bul else None
    def sayfa(s, url=None, soru="?sessiz&dene", bas="", bekle=True, ctx=None, **k):
        c = ctx or s.t.new_context(viewport=k.pop("vp", {"width": 1280, "height": 720}), **k); p = c.new_page(); p.set_default_timeout(60000)
        p.on("pageerror", lambda e: s.sorun("SAYFA HATASI: " + str(e)[:300] + " | " + " ".join((e.stack or "").splitlines()[1:4])[:300])); p.on("console", lambda m: s.sorun("konsol: " + m.text[:300]) if m.type == "error" else None)
        p.on("requestfailed", lambda r: s.sorun("yüklenemedi: " + r.url[-120:]) if not r.url.startswith("data:") else None)
        if bas: p.add_init_script(bas)
        p.goto((url or (KOK / "index.html").as_uri()) + soru)
        if bekle: p.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=60000)
        return p
    def bos(s, p, yer):
        g = Image.open(io.BytesIO(p.screenshot())).convert("RGB"); w, h = g.size; sap = ImageStat.Stat(g.crop((int(w * .1), int(h * .2), int(w * .9), int(h * .85))).resize((320, 140)).convert("L")).stddev[0]
        if sap < 5: s.sorun(f"BOŞ EKRAN: {yer} (sapma {sap:.1f})")
def basla(p, sokak=0):
    """Gerçek döngüyle (elle adımlama yok) sokağı aç, kapı/düşman derdi olmasın."""
    p.evaluate("n=>{const s=Dene.open(n);Dene.hold=false;s.enemies.length=0;RainArena.skip(s);window.OL=[];const e=s.emit;s.emit=(t,d)=>{OL.push(t);return e(t,d)}}", sokak); p.wait_for_timeout(250)
X = "Dene.state.p.x"; say = lambda p, t: p.evaluate("t=>OL.filter(x=>x===t).length", t)
@test
def girdi(o):
    p = o.sayfa(); basla(p); x = p.evaluate(X); p.keyboard.down("d"); p.wait_for_timeout(500); p.keyboard.up("d"); y = p.evaluate(X)
    if y - x < 90: o.sorun(f"D tuşu yürütmüyor: {x:.0f} → {y:.0f}")
    p.wait_for_timeout(350); x = p.evaluate(X); p.wait_for_timeout(300)
    if abs(p.evaluate(X) - x) > 3: o.sorun("Tuş bırakıldı ama kahraman kaymaya devam ediyor")
    # Aynı karede basılıp bırakılan tuş kaybolmamalı.
    vur = lambda kod: p.evaluate("k=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:k,bubbles:true,cancelable:true}))}", kod)
    for ad, kod, olay, n, ara in (("zıplama", "Space", "jump", 6, 1000), ("kılıç", "KeyO", "swing", 6, 700), ("savuşturma", "KeyP", "guard", 5, 800), ("atılma", "ShiftLeft", "dash", 4, 900), ("ok", "KeyI", "bow", 3, 1100)):
        b = say(p, olay)
        for _ in range(n):
            p.evaluate("()=>{const s=Dene.state,p=s.p,b=s.level.platforms[0];p.x=b.x+b.w*.4;p.energy=p.maxEnergy;p.vx=0}"); vur(kod); p.wait_for_timeout(ara)
        c = say(p, olay) - b
        if c < n: o.sorun(f"KAÇAN GİRDİ {ad}: {n} kısa basışın {c} tanesi çalıştı")
    m0 = p.evaluate("Dene.mode"); p.keyboard.press("Escape"); p.wait_for_timeout(150)
    if p.evaluate("Dene.mode") != "pause": o.sorun(f"Esc duraklatmıyor ({m0} → {p.evaluate('Dene.mode')})")
    t = p.evaluate("Dene.state.time"); p.wait_for_timeout(300)
    if p.evaluate("Dene.state.time") != t: o.sorun("Duraklatınca oyun zamanı akıyor")
    p.keyboard.press("Enter"); p.wait_for_timeout(200)
    if p.evaluate("Dene.mode") != "play": o.sorun("Enter ile devam edilmiyor")
    p.mouse.click(700, 300); p.wait_for_timeout(300)
    # Menü yolu: başlık → yeni oyun → öykü → oyun
    q = o.sayfa(); q.evaluate("localStorage.clear()"); q.reload(); q.wait_for_function("window.Dene&&Dene.mode==='title'")
    for _ in range(9):
        if q.evaluate("Dene.mode") == "play": break
        q.keyboard.press("Enter"); q.wait_for_timeout(420)
    if q.evaluate("Dene.mode") != "play": o.sorun("Başlıktan Enter ile oyuna girilemiyor: mod " + q.evaluate("Dene.mode"))
    q.wait_for_timeout(600); o.bos(q, "yeni oyun")
@test
def odak(o):
    p = o.sayfa(); basla(p); p.keyboard.down("d"); p.wait_for_timeout(200); p.evaluate("window.dispatchEvent(new Event('blur'))"); p.wait_for_timeout(150)
    if p.evaluate("Dene.mode") != "pause": o.sorun("Pencere odağı gidince duraklamıyor")
    p.evaluate("window.dispatchEvent(new Event('focus'))"); p.keyboard.press("Enter"); p.wait_for_timeout(450); x = p.evaluate(X); p.wait_for_timeout(300)
    if abs(p.evaluate(X) - x) > 4: o.sorun("Odak geri gelince basılı kalmış tuş kahramanı yürütüyor")
    p.keyboard.up("d")
    # Sekme gizlenince ses sussun: ses motoru zamanlaması çalışır durumda mı?
    ses = """(()=>{const A=window.AudioContext;window.SES=[];window.AudioContext=class extends A{constructor(...x){super(...x);SES.push(this)}};window.webkitAudioContext=window.AudioContext;window.GIZLI=false;Object.defineProperty(Document.prototype,'hidden',{get:()=>window.GIZLI});Object.defineProperty(Document.prototype,'visibilityState',{get:()=>window.GIZLI?'hidden':'visible'})})()"""
    q = o.sayfa(bas=ses); basla(q); q.evaluate("window.GIZLI=true;document.dispatchEvent(new Event('visibilitychange'))"); q.wait_for_timeout(250)
    if q.evaluate("Dene.mode") != "pause": o.sorun("Sekme gizlenince duraklamıyor")
    if q.evaluate("SES.some(c=>c.state==='running')"): q.wait_for_timeout(1200); q.evaluate("SES.some(c=>c.state==='running')") and o.sorun("Sekme gizliyken ses motoru çalışıyor")
    q.evaluate("window.GIZLI=false;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'))"); q.keyboard.press("Enter"); q.wait_for_timeout(300)
    if q.evaluate("Dene.mode") != "play": o.sorun("Sekmeye dönünce devam edilemiyor")
@test
def kol(o):
    sahte = "window.KOL=null;navigator.getGamepads=()=>[window.KOL];window.kolYap=()=>{window.KOL={index:0,id:'sahte',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}};window.bas=(i,v)=>{KOL.buttons[i]={pressed:v,value:+v}}"
    p = o.sayfa(bas=sahte); basla(p); p.evaluate("kolYap()"); p.wait_for_timeout(120); x = p.evaluate(X); p.evaluate("KOL.axes[0]=1"); p.wait_for_timeout(450)
    if p.evaluate(X) - x < 80: o.sorun("Oyun kolu çubuğu yürütmüyor")
    b = say(p, "jump"); p.evaluate("bas(0,true)"); p.wait_for_timeout(60); p.evaluate("bas(0,false)"); p.wait_for_timeout(150)
    if say(p, "jump") - b != 1: o.sorun("Koldaki A zıplatmıyor")
    # Koşarken kol kopar: duraklamalı, kahraman koşmaya devam etmemeli, klavye çalışmalı.
    p.evaluate("window.KOL=null;window.dispatchEvent(new Event('gamepaddisconnected'))"); p.wait_for_timeout(250)
    if p.evaluate("Dene.mode") != "pause": o.sorun("Kol kopunca duraklamıyor")
    p.keyboard.press("Enter"); p.wait_for_timeout(400); x = p.evaluate(X); p.wait_for_timeout(300)
    if abs(p.evaluate(X) - x) > 4: o.sorun("Kol koptuktan sonra kahraman kendi kendine yürüyor")
    p.keyboard.down("d"); p.wait_for_timeout(350); p.keyboard.up("d")
    if p.evaluate(X) - x < 50: o.sorun("Kol koptuktan sonra klavye çalışmıyor")
    # Yeniden takılınca A basılıysa menüyü kendiliğinden geçmemeli.
    p.evaluate("kolYap()"); p.wait_for_timeout(100); p.evaluate("KOL.axes[0]=-1"); p.wait_for_timeout(300); p.evaluate("KOL.axes[0]=0;bas(9,true)"); p.wait_for_timeout(80); p.evaluate("bas(9,false)"); p.wait_for_timeout(150)
    if p.evaluate("Dene.mode") != "pause": o.sorun("Koldaki menü tuşu duraklatmıyor")
@test
def ekran(o):
    for w, h, d in ((3440, 1440, 1), (3840, 2160, 1), (5120, 1440, 1), (1180, 820, 2), (844, 390, 3), (640, 360, 1), (500, 900, 2)):
        p = o.sayfa(vp={"width": w, "height": h}, device_scale_factor=d); p.evaluate("Dene.open(1);for(let i=0;i<20;i++)Dene.step(1/60,()=>({move:1}));Dene.draw()"); p.wait_for_timeout(120); o.bos(p, f"{w}x{h}")
        r = p.evaluate("""()=>{const c=document.querySelector('#world'),s=document.querySelector('#stage').getBoundingClientRect();return{w:c.width,h:c.height,sw:s.width,sh:s.height,sx:s.left,tas:document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1}}""")
        if abs(r["sw"] / r["sh"] - 16 / 9) > .02 or r["sw"] > w + 1 or r["sh"] > h + 1: o.sorun(f"Sahne ekrana sığmıyor {w}x{h}: {r}")
        if r["tas"]: o.sorun(f"Kaydırma çubuğu/taşma {w}x{h}")
        if w * d >= 1800 and r["w"] < min(1700, r["sw"] * d * .7): o.sorun(f"Bulanık tuval {w}x{h}x{d}: {r['w']} px")
        if w == 3840:
            v = p.evaluate("async()=>{const v=[];for(let i=0;i<150;i++){Dene.step(1/60,()=>({move:1}));const a=performance.now();Dene.draw();v.push(performance.now()-a);if(i%4==3)await new Promise(requestAnimationFrame)}return v.sort((a,b)=>a-b)[142]}"); o.bilgi.append(f"4K çizim p95 {v:.1f} ms")
            if v > 8: o.sorun(f"4K'da çizim ağır: p95 {v:.1f} ms")
        p.context.close()
    p = o.sayfa(); basla(p); p.keyboard.down("d")
    for w, h in ((900, 600), (1920, 1080), (400, 700), (1280, 720), (2560, 1440)): p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(180)
    p.keyboard.up("d"); o.bos(p, "oyun sırasında boy değişimi")
    if p.evaluate("Dene.mode") not in ("play",): o.sorun("Pencere boyu değişince mod: " + p.evaluate("Dene.mode"))
@test
def kayit(o):
    K = "ronin-of-two-shores/rain/v1"; iyi = {"cash": 57, "skills": {"heart": 2, "power": 1, "focus": 0, "riposte": 1, "flow": 0, "wind": 1}, "run": {"index": 5, "ids": ["rain-0-pick-3", "rain-0-relic", "rain-1-manifest", "rain-2-rescue", "rain-5-enemy-guest-2"], "falls": 3, "time": 812.5, "kills": 60, "parries": 31}, "clears": 1, "album": ["rain-0-relic"], "book": ["rain-0-rescue"], "muted": False, "music": 50}
    boz = [("bozuk metin", "{oops"), ("boş", ""), ("null", "null"), ("dizi", "[]"), ("sokak 99", {**iyi, "run": {**iyi["run"], "index": 99}}), ("sokak -1", {**iyi, "run": {**iyi["run"], "index": -1}}), ("sokak yazı", {**iyi, "run": {**iyi["run"], "index": "2"}}), ("kimlik yok", {**iyi, "run": {"index": 2}}), ("beceri null", {**iyi, "skills": None}),
           ("para yazı", {**iyi, "cash": "12"}), ("albüm yok", {k: v for k, v in iyi.items() if k not in ("album", "book")}), ("tuşlar bozuk", {**iyi, "bindings": {"left": 5, "jump": "KeyA", "right": "KeyA"}}), ("müzik 33", {**iyi, "music": 33}), ("eski kayıt", {**iyi, "run": {"index": 9, "ids": []}}), ("iyi", iyi)]
    c = o.t.new_context(viewport={"width": 1280, "height": 720})
    p = o.sayfa(ctx=c)
    for ad, d in boz:
        n = len(o.bul); p.evaluate("([k,v])=>localStorage.setItem(k,v)", [K, d if isinstance(d, str) else json.dumps(d)]); p.reload()
        try: p.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=20000)
        except Exception: o.sorun(f"KAYIT '{ad}' ile oyun açılmıyor"); continue
        ilk = p.evaluate("document.querySelector('#ui nav button,#ui button')?.textContent||''")
        if ad in ("iyi", "eski kayıt", "albüm yok", "müzik 33"):
            if "ontinue" not in ilk: o.sorun(f"KAYIT '{ad}': Continue yok (ilk düğme '{ilk}')"); continue
            p.keyboard.press("Enter"); p.wait_for_timeout(500); s = p.evaluate("Dene.state&&{i:Dene.state.index,hp:Dene.state.p.maxHp}")
            if not s or s["i"] != (9 if ad == "eski kayıt" else 5): o.sorun(f"KAYIT '{ad}': yanlış sokak {s}")
            elif s["hp"] != 7: o.sorun(f"KAYIT '{ad}': kalp yükseltmesi gelmedi {s}")
        for x in o.bul[n:]:
            if not x.startswith("KAYIT"): o.bul[o.bul.index(x)] = f"KAYIT '{ad}': " + x
    # Kazanılan para yeniden açınca durmalı, aynı eşya iki kez ödememeli.
    p.evaluate("Dene.open(0)"); r = p.evaluate("""k=>{const s=Dene.state,g=()=>JSON.parse(localStorage.getItem(k)).cash,a=g();const q=s.level.pickups.find(p=>p.kind==='coin');s.emit('coin',{id:q.id,amount:1,x:0,y:0});const b=g();s.emit('coin',{id:q.id,amount:1,x:0,y:0});return[a,b,g()]}""", K)
    if r[1] != r[0] + 1 or r[2] != r[1]: o.sorun(f"Para kaydı yanlış (önce, sonra, tekrar): {r}")
    # Depolama kapalıysa da oynanabilmeli.
    q = o.sayfa(bas="Object.defineProperty(window,'localStorage',{get(){throw new DOMException('kapalı','SecurityError')}})"); q.evaluate("Dene.open(0);Dene.step(.1,()=>({move:1}))")
@test
def bellek(o):
    say = "(()=>{const f=document.createElement;window.TUVAL=[];document.createElement=function(n,...x){const e=f.call(this,n,...x);if(/^canvas$/i.test(n))TUVAL.push(new WeakRef(e));return e}})()"
    p = o.sayfa(bas=say); olc = []
    for tur in range(4):
        for i in range(0, 14):
            p.evaluate("""async i=>{const s=Dene.open(i);s.p.hp=s.p.maxHp=99;let j=0;for(let n=0;n<420&&Dene.mode==='play';n++){Dene.step(1/60,s=>({move:1,jump:n%50===0,attack:n%30<4,dash:n%140===9,bow:n%90===50}));if(n%5===0)Dene.draw();if(n%60===59)await new Promise(requestAnimationFrame)}}""", i)
        olc.append(p.evaluate("async()=>{for(let i=0;i<3;i++){gc();await new Promise(r=>setTimeout(r,60))}const c=TUVAL.map(r=>r.deref()).filter(Boolean);return{js:Math.round(performance.memory.usedJSHeapSize/1e5)/10,tuval:c.length,mp:Math.round(c.reduce((n,x)=>n+x.width*x.height,0)/1e5)/10}}"))
    o.bilgi.append("bellek turları " + " → ".join(f"{q['js']}MB/{q['tuval']} tuval/{q['mp']}MP" for q in olc)); b, c = olc[1], olc[3]
    if c["js"] - b["js"] > 12: o.sorun(f"JS belleği büyüyor: {olc}")
    if c["tuval"] - b["tuval"] > 40 or c["mp"] - b["mp"] > 25: o.sorun(f"Tuvaller birikiyor: {olc}")
    if c["mp"] > 900: o.sorun(f"Tuvaller çok yer tutuyor: {c['mp']} megapiksel (~{c['mp'] * 4 / 1000:.1f} GB)")
@test
def tekdosya(o):
    with tempfile.TemporaryDirectory() as d:
        f = pathlib.Path(d) / "Ronin.html"; r = subprocess.run(["node", str(KOK / "build.cjs"), str(f)], capture_output=True, text=True, encoding="utf-8", creationflags=GIZLI)
        if r.returncode: return o.sorun("build.cjs çöktü: " + " | ".join((r.stderr or r.stdout).splitlines()[:6])[:500])
        o.bilgi.append(r.stdout.strip()); p = o.sayfa(f.as_uri())
        for i in (0, 4, 8, 12): p.evaluate("i=>{Dene.open(i);for(let n=0;n<30;n++)Dene.step(1/60,()=>({move:1}));Dene.draw()}", i); p.wait_for_timeout(80); o.bos(p, f"tek dosya sokak {i}")
        p.context.close()
@test
def internetsiz(o):
    r = subprocess.run(["node", str(KOK / "sw-list.cjs"), "--check"], capture_output=True, text=True, encoding="utf-8", creationflags=GIZLI)
    if r.returncode: o.sorun("sw.js listesi eksik/fazla: " + " ".join(r.stderr.split())[:500])
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *x): pass
    H.extensions_map = {**H.extensions_map, ".js": "text/javascript", ".webp": "image/webp", ".webmanifest": "application/manifest+json"}
    v = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(KOK))); threading.Thread(target=v.serve_forever, daemon=True).start()
    try:
        c = o.t.new_context(viewport={"width": 1280, "height": 720}); u = f"http://127.0.0.1:{v.server_port}/"; p = o.sayfa(u, ctx=c)
        p.evaluate("navigator.serviceWorker.ready.then(()=>1)"); n = p.evaluate("(async()=>{const k=(await caches.keys()).find(k=>k.startsWith('ronin'));return k?(await (await caches.open(k)).keys()).length:0})()"); o.bilgi.append(f"önbellekte {n} dosya")
        v.shutdown(); v.server_close(); c.set_offline(True); k = len(o.bul); p.reload()
        try: p.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=30000)
        except Exception: return o.sorun("İNTERNETSİZ AÇILMIYOR")
        for i in (0, 6, 9, 13): p.evaluate("i=>{Dene.open(i);for(let n=0;n<30;n++)Dene.step(1/60,()=>({move:1}));Dene.draw()}", i); p.wait_for_timeout(80); o.bos(p, f"internetsiz sokak {i}")
        o.bul[k:] = ["internetsizken " + x for x in o.bul[k:]]
    finally:
        try: v.shutdown(); v.server_close()
        except Exception: pass
if __name__ == "__main__":
    ad = [x for x in a.hangi.split(",") if x] or list(T); son = {}; t0 = time.time(); kilit = threading.Lock(); sira = list(ad)
    def isci():
        with sync_playwright() as pw:
            while True:
                with kilit:
                    if not sira: return
                    n = sira.pop(0)
                o = Is(pw); t = time.time()
                try: T[n](o)
                except Exception as e: o.sorun("DURDU: " + str(e)[:500] + " | " + traceback.format_exc().splitlines()[-4][-160:])
                finally: o.t.close()
                son[n] = {"ad": n, "ok": not o.bul, "sorun": o.bul, "bilgi": o.bilgi, "sn": round(time.time() - t, 1)}
    th = [threading.Thread(target=isci) for _ in range(min(2, len(ad)))]; [x.start() for x in th]; [x.join() for x in th]
    for n in ad:
        r = son[n]; print(f"{'geçti' if r['ok'] else 'BOZUK':<6} {n:<12} {r['sn']:>5} sn  {' · '.join(r['bilgi'])}")
        for x in r["sorun"]: print("       ! " + x[:600])
    if a.json: pathlib.Path(a.json).write_text(json.dumps(list(son.values()), ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"({time.time() - t0:.0f} sn)"); sys.exit(0 if all(r["ok"] for r in son.values()) else 1)

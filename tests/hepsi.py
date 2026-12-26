#!/usr/bin/env python3
"""Bütün testler tek komutta. Görünmez ve sessiz.
  python tests/hepsi.py              hepsi: sözdizimi + bütün .cjs + tarayıcıda 21 sokak
  python tests/hepsi.py --node       yalnız sözdizimi + .cjs
  python tests/hepsi.py --duman      yalnız tarayıcı   [--sokak 0,3,8]  [--sn 10]
  python tests/hepsi.py --yalniz check,streets   seçili .cjs
  --kok KLASÖR  oyunun başka bir kopyasını dene | --json DOSYA  ayrıntılı sonuç | --resim KLASÖR  sokak resimleri
Çıkış kodu 0 = her şey yeşil."""
import argparse, concurrent.futures as cf, io, json, pathlib, re, subprocess, sys, threading, time, os
sys.stdout.reconfigure(encoding="utf-8")
a = argparse.ArgumentParser(); a.add_argument("--node", action="store_true"); a.add_argument("--duman", action="store_true"); a.add_argument("--yalniz", default=""); a.add_argument("--sokak", default="")
a.add_argument("--sn", type=float, default=10); a.add_argument("--kok", default=str(pathlib.Path(__file__).resolve().parent.parent)); a.add_argument("--json", default=""); a.add_argument("--resim", default=""); a.add_argument("--sure", type=float, default=150); a = a.parse_args()
KOK = pathlib.Path(a.kok).resolve(); GIZLI = getattr(subprocess, "CREATE_NO_WINDOW", 0)
SINIR = {"cizim": 6.0, "adim": 1.0}
if sys.platform == "darwin":
    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    if pathlib.Path(chrome).is_file():
        os.environ.setdefault("CHROME_PATH", chrome)

def node(ad, *arg):
    """Bir .cjs testi: geçti mi, süre, ilk hata satırı."""
    t = time.time()
    try:
        r = subprocess.run(["node", *arg], cwd=KOK, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=a.sure, creationflags=GIZLI)
        cikti = r.stderr + r.stdout; ok = r.returncode == 0
    except subprocess.TimeoutExpired: cikti, ok = f"{a.sure:.0f} sn'de bitmedi (takıldı ya da çok yavaşladı)", False
    hata = ""
    if not ok:
        s = [x.rstrip() for x in cikti.splitlines()]; m = next((i for i, x in enumerate(s) if re.match(r"\s*(\w*Error|AssertionError)\b", x)), None)
        yer = [x.strip() for x in s if re.search(r"[\\/](rain|tests)[\\/][\w.-]+:\d+", x) and "node:" not in x]
        hata = "\n".join(([x for x in s[m:m + 4] if x.strip()] if m is not None else s[-6:]) + yer[:7])[:1500]
    return {"ad": ad, "ok": ok, "sn": round(time.time() - t, 1), "hata": hata, "son": (cikti.strip().splitlines() or [""])[-1][:160] if ok else ""}

def node_isleri():
    secim = [x for x in a.yalniz.split(",") if x]; isler = []
    if not secim:
        for f in sorted((KOK / "rain").glob("*.js")) + [KOK / "sw.js", KOK / "build.cjs"]:
            if f.name != "three.js": isler.append(("söz:" + f.name, "--check", str(f)))
    for f in sorted((KOK / "tests").glob("*.cjs")):
        if f.stem in ("play", "rota", "sabit", "pilot", "boss1", "boss2bot", "boss3bot", "sound-scenes", "parkur-lab") or f.stem.startswith("_") or secim and f.stem not in secim: continue
        if f.stem in ("gecis", "akis"): isler += [(f"{f.stem} {i}", str(f), str(i)) for i in [*range(21), *(["kaynak"] if f.stem == "akis" else [])]]
        elif f.stem == "score": isler += [(f"score {i}", str(f), str(i)) for i in [0, 1, 2, 3, "--mortal"]]
        elif f.stem == "gamepad-remap": isler.append((f.stem, str(f), "--routes"))
        else: isler.append((f.stem, str(f)))
    isler.sort(key=lambda i: {"check": 0, "voyage": 1, "maymun": 2}.get(i[0], 5)); return isler

# Tarayıcı: her sokağı aç, otomatik oyna, sonra baştan sona gez. Olayları say, sayıları denetle, süreleri ölç.
DUMAN = r"""async([sokak,sn,src])=>{
 const o={sokak,sorun:[],olay:{},adim:[],cizim:[],yavas:[]};
 if(sokak>=14&&!await RainMortalCity.prime(sokak))o.sorun.push('Arka plan eksik');
 let s=Dene.open(sokak);
 const yukle=(kod,...dep)=>{const module={exports:{}},require=n=>/assert/.test(n)?Object.assign(()=>{},{ok(){},equal(){}}):/rota/.test(n)?dep[0]:/pilot/.test(n)?dep[1]:/boss1/.test(n)?dep[2]:/boss2/.test(n)?dep[3]:/boss3/.test(n)?dep[4]:n==='module'?{_extensions:{}}:{};require.main=null;new Function('module','require','global','RainSim',kod)(module,require,{RainSim:window.RainSim},window.RainSim);return module.exports};
 let c=null;try{c=yukle(src[1],yukle(src[0],0,...src.slice(2).map(k=>yukle(k)))).controller}catch(e){o.sorun.push('play.cjs tarayıcıda yüklenmedi: '+e.message)}
 const sor=t=>{if(o.sorun.length<12&&!o.sorun.includes(t))o.sorun.push(t)};let sar=null;
 const kur=()=>{if(!s||sar===s)return;sar=s;const e=s.emit;s.emit=(t,d)=>{o.olay[t]=(o.olay[t]||0)+1;return e(t,d)}};kur();
 const fin=Number.isFinite,tek=()=>{const p=s?.p;if(!p)return;const y=' (x='+Math.round(p.x)+', y='+Math.round(p.y)+', '+p.action+', t='+s.time.toFixed(2)+')';
  for(const k of ['x','y','vx','vy','energy','progress','frameLift','frameScale','aim'])if(!fin(p[k]))sor('NaN: oyuncu.'+k+y);
  if(!fin(Dene.cam))sor('NaN: kamera'+y);
  for(const e of s.enemies){for(const k of ['x','y','vx','hp','progress'])if(!fin(e[k]))sor('NaN: '+e.kind+'.'+k+' hareket='+e.action+'/'+e.move+y);
   if(e.hp>0&&(e.x<-3000||e.x>s.level.width+6500||e.y>1500||e.y<-3000))sor('dünyadan çıktı: '+e.kind+' x='+Math.round(e.x)+' y='+Math.round(e.y)+y)}
  if(s.shots.length>150)sor('mermi yığılması: '+s.shots.length+y)};
 const kare=(f,olc=true)=>{const a=performance.now();Dene.step(1/60,f);const b=performance.now();s=Dene.state;kur();tek();const c0=performance.now();Dene.draw();const d=performance.now();
  if(olc){o.adim.push(b-a);o.cizim.push(d-c0);if(d-c0>14&&o.yavas.length<400)o.yavas.push([+(d-c0).toFixed(1),Math.round(s.p.x),+s.time.toFixed(2)])}};
 const nefes=()=>new Promise(requestAnimationFrame);
 const oyna=s=>c?c(s,'normal'):{move:1};
 try{for(let i=0;i<sn*60;i++){kare(oyna,i>30);if(i%4==3)await nefes();
   if(Dene.mode!=='play'){o.olay['mod:'+Dene.mode]=1;if(Dene.mode==='lost'||Dene.mode==='win'){s=Dene.open(sokak);kur()}else break}}
 }catch(e){sor('İSTİSNA (oynarken): '+e.message+'\n'+(e.stack||'').split('\n').slice(1,6).join('\n').replace(/file:\/\/\/\S*?\/rain\//g,'rain/'))}
 o.son={x:Math.round(s?.p?.x||0),y:Math.round(s?.p?.y||0),can:s?.p?.hp,gen:s?.level?.width};
 return o}"""
# Baştan sona gezinti: her ~900 px'te bir zemine konup birkaç kare çizilir (dört-beş ekranlık kısa durak).
GEZ = r"""async([sokak,x])=>{const o={sorun:[],adim:[],cizim:[],yavas:[]};
 try{const s=Dene.open(sokak),p=s.p;s.p.hp=s.p.maxHp=99;
  const b=s.surfaces.filter(b=>b.x<=x&&b.x+b.w>=x&&!b.goneUntil).sort((a,b)=>b.y-a.y)[0]||s.surfaces.reduce((m,b)=>Math.abs(b.x-x)<Math.abs(m.x-x)?b:m);
  p.x=Math.max(b.x+30,Math.min(b.x+b.w-30,x));p.y=b.y;p.surface=b;p.ground=true;p.safe={x:p.x,y:b.y,surface:b};
  for(let i=s.enemies.length-1;i>=0;i--)if(!s.enemies[i].boss&&s.enemies[i].x<p.x-60)s.enemies.splice(i,1);RainArena.skip(s,p.x);Dene.cam=p.x-416;
  for(let i=0;i<44;i++){const a=performance.now();Dene.step(1/60,()=>({}));const b=performance.now();Dene.draw();const c=performance.now();
   if(i>7){o.adim.push(b-a);o.cizim.push(c-b);if(c-b>14)o.yavas.push([+(c-b).toFixed(1),Math.round(x),i])}if(i%4==3)await new Promise(requestAnimationFrame);if(Dene.mode!=='play')break}
  const q=Dene.state?.p;if(q&&!Number.isFinite(q.x+q.y+Dene.cam+(q.frameLift||0)))o.sorun.push('NaN gezinti x='+x)
 }catch(e){o.sorun.push('İSTİSNA (gezinti x='+x+'): '+e.message+'\n'+(e.stack||'').split('\n').slice(1,6).join('\n').replace(/file:\/\/\/\S*?\/rain\//g,'rain/'))}
 return o}"""

def yuzde(v, q): v = sorted(v); return round(v[min(len(v) - 1, int(len(v) * q))], 2) if v else 0

def duman(sokaklar):
    from playwright.sync_api import sync_playwright
    from PIL import Image, ImageStat
    src = [(KOK / "tests" / f).read_text(encoding="utf-8") for f in ("rota.cjs", "play.cjs", "pilot.cjs", "boss1.cjs", "boss2bot.cjs", "boss3bot.cjs")]; sonuc = []
    with sync_playwright() as p:
        t = p.chromium.launch(channel="chrome", headless=True, args=["--mute-audio", *(["--use-angle=d3d11"] if sys.platform=="win32" else []), "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu"])
        s = None; hata = []
        def sayfa():
            nonlocal s
            if s: s.close()
            s = t.new_page(viewport={"width": 1280, "height": 720}); s.set_default_timeout(90000)
            s.on("pageerror", lambda e: hata.append("SAYFA HATASI: " + str(e)[:300] + "\n" + "\n".join((e.stack or "").splitlines()[1:5]))); s.on("console", lambda m: hata.append("konsol: " + m.text[:300]) if m.type == "error" else None)
            s.goto((KOK / "index.html").as_uri() + "?sessiz&dene"); s.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=60000)
        for n in sokaklar:
            t0 = time.time(); hata.clear(); r = {"ad": f"sokak {n}", "sokak": n, "sorun": []}
            try:
                if s is None: sayfa()
                o = s.evaluate(DUMAN, [n, a.sn, src]); r.update(son=o["son"], olay=o["olay"]); r["sorun"] += o["sorun"]
                b = s.screenshot(); g = Image.open(io.BytesIO(b)).convert("RGB")
                def bos(g, yer):
                    k = g.crop((0, 90, 1280, 640)).resize((320, 138)); sap = ImageStat.Stat(k.convert("L")).stddev[0]; renk = len(k.quantize(64).getcolors())
                    if sap < 5 or renk < 12: r["sorun"].append(f"BOŞ EKRAN ({yer}): sapma {sap:.1f}, renk {renk}")
                bos(g, "oynarken")
                if a.resim: pathlib.Path(a.resim).mkdir(parents=True, exist_ok=True); g.save(pathlib.Path(a.resim) / f"sokak{n:02d}.jpg", quality=88)
                adim, cizim, yavas = o["adim"], o["cizim"], o["yavas"]; gen = s.evaluate("n=>RainSim.levels[n].width", n); kare = []
                for i, x in enumerate(range(700, int(gen) - 200, max(900, int(gen / 9)))):
                    q = s.evaluate(GEZ, [n, x]); r["sorun"] += q["sorun"]; adim += q["adim"]; cizim += q["cizim"]; yavas += q["yavas"]
                    g = Image.open(io.BytesIO(s.screenshot(type="jpeg", quality=80))).convert("RGB"); bos(g, f"x={x}"); kare.append(g.resize((480, 270)))
                if a.resim and kare:
                    w = Image.new("RGB", (480 * 4, 270 * -(-len(kare) // 4)))
                    for i, g in enumerate(kare): w.paste(g, (i % 4 * 480, i // 4 * 270))
                    w.save(pathlib.Path(a.resim) / f"gezinti{n:02d}.jpg", quality=85)
                r.update(adim50=yuzde(adim, .5), adim95=yuzde(adim, .95), cizim50=yuzde(cizim, .5), cizim95=yuzde(cizim, .95), yavas=sorted(yavas, reverse=True)[:6])
                k = o["olay"].get("rescue", 0)
                if k >= 4: r["sorun"].append(f"DÜŞME DÖNGÜSÜ: {a.sn:.0f} sn'de {k} kez düştü, son x={o['son']['x']} y={o['son']['y']}")
                if o["son"]["x"] < 420 and a.sn >= 8 and not o["olay"].get("death"): r["sorun"].append(f"İLERLEMİYOR: {a.sn:.0f} sn sonunda x={o['son']['x']} y={o['son']['y']}")
            except Exception as e: r["sorun"].append("DURDU: " + str(e)[:500]); hata and r["sorun"].extend(dict.fromkeys(hata)); s = None
            r["sorun"] += [h for h in dict.fromkeys(hata) if h not in r["sorun"]][:6]; r["ok"] = not r["sorun"]; r["sn"] = round(time.time() - t0, 1); sonuc.append(r)
        t.close()
    return sonuc

if __name__ == "__main__":
    t0 = time.time(); N = []; D = []; hepsi = not (a.node or a.duman or a.yalniz)
    sok = [int(x) for x in a.sokak.split(",") if x] or list(range(21)); th = []
    if a.duman or hepsi:
        for k in (sok,):   # one browser at a time: the machine is shared
            if k: x = threading.Thread(target=lambda k=k: D.extend(duman(k))); x.start(); th.append(x)
    if a.node or a.yalniz or hepsi:
        with cf.ThreadPoolExecutor(8) as h: N = list(h.map(lambda i: node(*i), node_isleri()))
    for x in th: x.join()
    if hepsi and not a.sokak:   # still one browser at a time
        t1 = time.time(); q = subprocess.run([sys.executable, str(KOK / "tests/bossgoru.py"), "--sokaklar", "--kok", str(KOK)], capture_output=True, text=True, encoding="utf-8", errors="replace", creationflags=0x08000000 if os.name == "nt" else 0)
        N.append({"ad": "bossgoru", "ok": q.returncode == 0, "sn": round(time.time() - t1, 1), "hata": (q.stdout + q.stderr)[-1500:], "son": ""})
    D.sort(key=lambda r: r["sokak"]); bozuk = [r for r in N if not r["ok"]]; boz2 = [r for r in D if not r["ok"]]
    if N: print(f"node: {len(N) - len(bozuk)}/{len(N)} geçti   " + " ".join(f"{r['ad']}({r['sn']:.0f}s)" for r in N if r["sn"] > 3))
    for r in bozuk: print(f"  BOZUK {r['ad']}\n    " + r["hata"].replace("\n", "\n    "))
    if D:
        print(f"tarayıcı: {len(D) - len(boz2)}/{len(D)} sokak temiz\n  sokak  adım p95  çizim p50/p95   son konum")
        for r in D:
            u = "  << YAVAŞ" if r.get("cizim95", 0) >= SINIR["cizim"] or r.get("adim95", 0) >= SINIR["adim"] else ""
            print(f"  {r['sokak']:>5}  {r.get('adim95', 0):>8}  {r.get('cizim50', 0):>6} / {r.get('cizim95', 0):<6} {r.get('son')}{u}")
            for q in r["sorun"]: print("        ! " + q.replace("\n", "\n          "))
    if a.json: pathlib.Path(a.json).write_text(json.dumps({"zaman": t0, "node": N, "duman": D}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{'HER ŞEY YEŞİL' if not bozuk and not boz2 else 'SORUN VAR'}  ({time.time() - t0:.0f} sn)"); sys.exit(1 if bozuk or boz2 else 0)

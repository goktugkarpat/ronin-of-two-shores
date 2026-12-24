#!/usr/bin/env python3
"""Records what the real game would sound like, offline: the bot plays, the audio graph renders to a WAV.
No live AudioContext exists in the page, so nothing can reach a speaker.
  python tests/ses-kayit.py out.wav --sokak 3 [--sn 20] [--x 5200] [--muzik 1] [--stil normal]"""
import argparse, base64, pathlib, re, wave
from playwright.sync_api import sync_playwright
kok = pathlib.Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser(); a.add_argument("cikti"); a.add_argument("--sokak", type=int, default=0); a.add_argument("--sn", type=float, default=20); a.add_argument("--x", type=float); a.add_argument("--muzik", type=float, default=1); a.add_argument("--stil", default="normal"); a = a.parse_args()
cek = (kok / "tests/cek.py").read_text(encoding="utf-8"); KUR = re.search(r'KUR = """(.*?)"""', cek, re.S).group(1)
BOT = {f.stem: f.read_text(encoding="utf-8") for f in (kok / "tests").glob("*.cjs")}
YUKLE = """([kod,stil])=>{const c={},al=n=>{n=n.split('/').pop().replace(/\.cjs$/,'');if(/assert/.test(n))return Object.assign(()=>{},{ok(){},equal(){}});if(c[n])return c[n].exports;const m=c[n]={exports:{}};if(!kod[n])return n==='module'?{_extensions:{}}:{};al.main=null;new Function('module','exports','require','global',kod[n])(m,m.exports,al,window);return m.exports};al.main=null;const f=al('play').controller;window.OYNAT=s=>f(s,stil)}"""
FACADE = """(()=>{const rate=44100,ctx=new OfflineAudioContext(2,rate*%d,rate);const K=window.KAYIT={now:0,run:false,ready:[],names:{},ctx};
 window.AudioContext=window.webkitAudioContext=class{constructor(){return new Proxy(ctx,{get(o,k){
  if(k==='currentTime')return K.now;if(k==='state')return K.run?'running':'suspended';if(k==='resume')return()=>Promise.resolve();
  if(k==='decodeAudioData')return(b,ok)=>{const p=ctx.decodeAudioData(b).then(ok);K.ready.push(p);return p};
  const v=o[k];return typeof v==='function'?v.bind(o):v},set(){return true}})}};
 const si=window.setInterval;window.setInterval=(f,ms,...r)=>{if(ms===32){K.tick=f;return -7}return si(f,ms,...r)}})()""" % int(a.sn + 1)
with sync_playwright() as p:
    t = p.chromium.launch(channel="chrome", headless=True, args=["--mute-audio", "--disable-audio-output"]); s = t.new_page(viewport={"width": 960, "height": 540}); hata = []
    s.on("pageerror", lambda e: hata.append(str(e)[:400])); s.add_init_script(FACADE); s.goto((kok / "index.html").as_uri() + "?dene"); s.wait_for_function("window.Dene&&Dene.mode==='title'", timeout=45000)
    s.evaluate("m=>{Sound.mute(false);Sound.setVolume(1);Sound.setMix('music',m);Sound.start();const q=Sound.play;Sound.play=(n,d)=>{KAYIT.names[n]=(KAYIT.names[n]||0)+1;return q(n,d)}}", a.muzik); s.evaluate("Promise.all(KAYIT.ready).then(()=>{KAYIT.run=true})")
    s.evaluate(KUR, [a.sokak, a.x, [], False, a.stil, 0, "", []]); s.evaluate(YUKLE, [BOT, a.stil]); s.evaluate("Sound.setScene([0,6,1,2,3,4,5,7,8,9,10,11,12,13][%d],'play')" % a.sokak)
    pcm = s.evaluate("""async sn=>{let tick=0;for(let i=0;i<sn*60;i++){KAYIT.now=i/60;Dene.step(1/60,OYNAT);if(Dene.state)Sound.hear(Dene.state,Dene.cam,1/60);if(KAYIT.now>=tick){KAYIT.tick?.();tick=KAYIT.now+.032}}
      const r=await KAYIT.ctx.startRendering(),L=r.getChannelData(0),R=r.getChannelData(1),q=new Int16Array(L.length*2);for(let j=0;j<L.length;j++){q[2*j]=L[j]*32767;q[2*j+1]=R[j]*32767}
      const u=new Uint8Array(q.buffer);let o='';for(let j=0;j<u.length;j+=32768)o+=String.fromCharCode(...u.subarray(j,j+32768));return btoa(o)}""", a.sn)
    print(s.evaluate("KAYIT.names"), "x", s.evaluate("Math.round(Dene.state?.p.x||0)"), "hata", hata[:3]); t.close()
with wave.open(a.cikti, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(44100); w.writeframes(base64.b64decode(pcm))

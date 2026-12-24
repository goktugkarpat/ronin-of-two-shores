"""harita.py  Haritadaki ve bölüm sayfasındaki sokak resimlerini (rain/art/map0-13.jpg) oyunun içinden yeniden çeker.
python tests/harita.py              hepsini YERLER tablosundaki noktalardan çekip yazar
python tests/harita.py --aday 7     sokağın 6 aday yerini tek resimde gösterir (cikti: harita_7.png, çalışılan klasöre)"""
import sys,io,pathlib
from playwright.sync_api import sync_playwright
from PIL import Image
KOK=pathlib.Path(__file__).resolve().parent.parent
# sokak: (kahramanın x'i, zemine en yakın y ya da None)
YERLER={0:(6385,-840),1:(5814,590),2:(6429,690),3:(6576,468),4:(15232,545),5:(10771,496),6:(12190,480),
 7:(6800,520),8:(18263,481),9:(19092,475),10:(18367,481),11:(5000,430),12:(5940,500),13:(4320,400)}
JS="""([i,x,y])=>{const s=Dene.open(i);RainArena?.skip?.(s);s.enemies.length=0;s.arriving=false;
const L=s.level;if(x==null)x=L.width*.3;if(x<1)x*=L.width;
const b=L.platforms.filter(b=>!b.thin&&b.x+60<x&&b.x+b.w-60>x).sort((a,b)=>y==null?b.y-a.y:Math.abs(a.y-y)-Math.abs(b.y-y))[0]
 ||L.platforms.filter(b=>!b.thin).sort((a,b)=>Math.abs(a.x+a.w/2-x)-Math.abs(b.x+b.w/2-x))[0];
x=Math.min(Math.max(x,b.x+60),b.x+b.w-60);const by=window.RainParkour?.deckY?.(b,x)??b.y;
Object.assign(s.p,{x,y:by,surface:b,ground:true,face:1});Dene.cam=x-480;
for(let k=0;k<50;k++)Dene.step(1/30,()=>({move:0}));RainHud.clear();RainScene.draw(s,Dene.cam,9,{cash:0},0,false);return [Math.round(x),Math.round(by)]}"""
def main():
    aday=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[1]=='--aday' else None
    with sync_playwright() as p:
        t=p.chromium.launch(channel="chrome",headless=True,args=["--mute-audio","--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"])
        s=t.new_page(viewport={"width":1280,"height":720})
        s.goto((KOK/'index.html').as_uri()+'?sessiz&dene');s.wait_for_selector('#ui .screen',timeout=60000)
        def cek(i,x,y):
            yer=s.evaluate(JS,[i,x,y]);s.wait_for_timeout(700)
            # Yeni sokağın göğü ilk çizimden sonra hazır olur; ikinci çizim şart.
            s.evaluate("()=>RainScene.draw(Dene.state,Dene.cam,9,{cash:0},0,false)");s.wait_for_timeout(250)
            return yer,Image.open(io.BytesIO(s.screenshot())).convert('RGB')
        for i in ([aday] if aday is not None else YERLER):
            if aday is not None:
                o=Image.new('RGB',(1920,720))
                for k in range(6):
                    yer,r=cek(i,.08+k*.165,None);print(i,k,yer);o.paste(r.resize((640,360)),(k%3*640,k//3*360))
                o.save(f'harita_{i}.png')
            else:
                yer,r=cek(i,*YERLER[i])
                r=r.resize((960,540),Image.LANCZOS);r.save(KOK/f'rain/art/map{i}.jpg',quality=88,optimize=True);print(i,yer)
        t.close()
main()

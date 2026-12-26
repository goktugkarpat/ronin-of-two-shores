"""Guard against an invisible fight after a disrupted paint or a lost surface.
Run with python tests/display.py and Chrome + Playwright installed.
"""
import pathlib
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit, unquote

root = pathlib.Path(__file__).resolve().parents[1]

# One offline origin for art and scripts permits a real pixel count.
def local_game(route):
    url = urlsplit(route.request.url)
    path = (root / unquote(url.path).lstrip("/")).resolve()
    if url.netloc == "game.test" and root in path.parents and path.is_file():
        route.fulfill(path=path)
    else:
        route.fulfill(status=404, body="")

with sync_playwright() as engine:
    browser = engine.chromium.launch(channel="chrome", headless=True, args=["--mute-audio"])
    page = browser.new_page(viewport={"width": 1600, "height": 900}, service_workers="block")
    page.route("**/*", local_game)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""{
      const listen = HTMLCanvasElement.prototype.addEventListener;
      window.actorBoards = new Set();
      HTMLCanvasElement.prototype.addEventListener = function(type, ...rest) {
        if (!this.id && type==='contextlost') actorBoards.add(this);
        return listen.call(this,type,...rest);
      };
    }""")
    page.goto("https://game.test/index.html?sessiz&dene")
    page.wait_for_function("window.Dene && Dene.mode==='title'")
    page.set_default_timeout(6000)
    page.evaluate("""() => {
      window.snapshot = () => {
        const s=Dene.state;
        return [s.index,s.time,s.p.x,s.p.y,s.p.hp,s.p.action,s.enemies.length];
      };
      window.coverage = () => {
        const c=world.getContext('2d'), m=c.getTransform();
        const data=c.getImageData(0,0,world.width,world.height).data;
        let count=0;
        for(let i=3;i<data.length;i+=52) if(data[i]>50) count++;
        return [m.a,m.d,m.e,m.f,count];
      };
      window.paintFailure = () => {
        const c=world.getContext('2d');
        c.save();c.scale(1.2,.6);c.translate(80,120);
        c.beginPath();c.rect(0,0,2,2);c.clip();
        throw Error('Deliberately interrupt one actor pass');
      };
      window.framePair = () => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))));
    }""")
    # A leaked clip cannot be unwound by setTransform(). Check both scale and content.
    for street in range(14, 21):
        before, after, same, attempts = page.evaluate("""async i=>{
           await RainMortalCity.prime(i);
           const state=Dene.open(i);
           for(let j=0;j<82;j++)Dene.step(1/120,()=>({move:1,attack:j===63}));
           Dene.draw();
           const before=coverage(), pose=JSON.stringify(snapshot()), original=RainAlive.draw;
           let calls=0;
           try {
              RainAlive.draw=function(...args){
                if(!calls++)paintFailure();
                return original.apply(this,args);
              };
              Dene.draw();
              return [before,coverage(),pose===JSON.stringify(snapshot()),calls];
           } finally { RainAlive.draw=original; }
        }""", street)
        assert before[:4] == after[:4] == [1.25, 1.25, 0, 0], (street, before, after)
        assert same and attempts >= 2 and after[4] > before[4] * .9 > 100, (street, before, after)

    # Repeated failure must pause without consuming time, input or health.
    page.evaluate("""()=>{
      Dene.open(15);
      window.original=RainAlive.draw;
      RainAlive.draw=paintFailure;
      Dene.hold=false;
    }""")
    page.wait_for_function("Dene.mode==='display'")
    saved = page.evaluate("snapshot()")
    page.keyboard.press("Enter")
    page.evaluate("framePair()")
    assert page.evaluate("snapshot()") == saved
    page.evaluate("RainAlive.draw=original;true")
    page.keyboard.press("Enter")
    page.wait_for_function("time=>Dene.mode==='play' && Dene.state.time>time", arg=saved[1])
    # World plus actor buffers can restore out of order. Do not step until all are back.
    boards = page.evaluate("""()=>{
      window.surfaces=[...actorBoards,world];
      for(const el of surfaces) el.dispatchEvent(new Event('contextlost'));
      return surfaces.length;
    }""")
    assert boards >= 2
    page.wait_for_function("Dene.mode==='display'")
    frozen = page.evaluate("snapshot()")
    for k in reversed(range(boards)):
        page.keyboard.press("Escape")
        page.evaluate("framePair()")
        assert page.evaluate("snapshot()") == frozen
        page.evaluate("""k=>{
          surfaces[k].getContext('2d').reset();
          surfaces[k].dispatchEvent(new Event('contextrestored'));
        }""", k)
    page.keyboard.press("Enter")
    page.wait_for_function("time=>Dene.mode==='play' && Dene.state.time>time", arg=frozen[1])
    assert page.evaluate("coverage()[4]") > 100
    assert not errors, errors
    browser.close()
    print("Verified seven streets, interrupted paint, pause, retry and", boards, "restored surfaces.")

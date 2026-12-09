import time
from playwright.sync_api import sync_playwright
three=open('../game/node_modules/three/build/three.min.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':800})
    pg.on('pageerror', lambda e: print('PAGEERR',e))
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1)
    pg.fill('#iNome','João'); pg.click('#bLocal')
    pg.evaluate("""(()=>{const E=RF.Engine; for(let i=0;i<3;i++) E.act({t:'add_cpu'},'local'); E.act({t:'iniciar'},'local'); E.act({t:'girar',pid:'L1'},'local'); while(E.precisaAuto()&&E.get().fase==='roleta') E.passoAuto();
       const g=E.get(); E.act({t:'comecar'},'local'); g.aventura='cripta'; g.run.nos=[{t:'chefe',enc:'meio'},{t:'fim'}]; g.run.i=-1; E.act({t:'continuar'},'local'); E.act({t:'continuar'},'local'); RF.pintar(); })()""")
    time.sleep(3)
    # fury
    pg.evaluate("""(()=>{const G=RF.Engine.get(); const b=Object.values(G.ents).find(e=>e.chefe); b.furia=true; G.v++; RF.pintar(); Render.fx({t:'furia',b:b.id},G); })()""")
    time.sleep(.45); pg.screenshot(path='an0.png')
    time.sleep(1.2); pg.screenshot(path='an1.png')
    # slash on boss from party[0], area from boss
    pg.evaluate("""(()=>{const G=RF.Engine.get(); const b=Object.values(G.ents).find(e=>e.chefe); Render.fx({t:'atk',a:G.party[0],b:b.id,hit:true,crit:true,tipo:'cortante'},G); Render.fx({t:'mag',a:G.party[1],b:b.id,hit:true,cor:'#ff8a3d'},G); })()""")
    time.sleep(.32); pg.screenshot(path='an2.png')
    time.sleep(.2); pg.screenshot(path='an3.png')
    pg.evaluate("""(()=>{const G=RF.Engine.get(); const b=Object.values(G.ents).find(e=>e.chefe); b.cond.carga={id:'grito',dano:0}; G.v++; RF.pintar(); Render.fx({t:'area',a:b.id,alvos:G.party.slice(0,3),cor:'#ff6bd6'},G); })()""")
    time.sleep(.35); pg.screenshot(path='an4.png')
    b.close()

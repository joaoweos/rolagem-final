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
       const g=E.get(); E.act({t:'comecar'},'local'); g.aventura='cripta'; g.run.nos=[{t:'intro'},{t:'chefe',enc:'meio'},{t:'fim'}]; g.run.i=-1; E.act({t:'continuar'},'local'); RF.pintar(); })()""")
    time.sleep(3); pg.click('#narrT'); time.sleep(.3)
    pg.click('text=Continuar ▸')
    shots=[1.3,.5,.5,.6,2.5]
    for i,dt in enumerate(shots):
        time.sleep(dt); pg.screenshot(path=f'cu{i}.png'); print(i, pg.inner_text('#narrT')[:90].replace('\n',' '))
    b.close()

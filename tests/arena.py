import time, sys
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2])
three=open('../game/node_modules/three/build/three.min.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for av in ['cripta','forja','mare']:
        pg=b.new_page(viewport={'width':W,'height':H})
        pg.on('pageerror', lambda e: print('PAGEERR',e))
        pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
        pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
        pg.goto('http://localhost:8765/index.html'); time.sleep(1)
        pg.fill('#iNome','João'); pg.click('#bLocal')
        pg.evaluate("""(av)=>{const E=RF.Engine; for(let i=0;i<3;i++) E.act({t:'add_cpu'},'local'); E.act({t:'iniciar'},'local'); E.act({t:'girar',pid:'L1'},'local'); E.act({t:'comecar'},'local');
          const g=E.get(); g.aventura=av; g.run.nos=[{t:'chefe',enc:'final'},{t:'fim'}]; g.run.i=-1; E.act({t:'continuar'},'local'); RF.agir({t:'continuar'}); }""", av)
        time.sleep(3); pg.click('#narrT')
        pg.screenshot(path=f'ar_{av}_{W}.png')
        objs=pg.evaluate("Object.values(RF.Engine.get().ents).filter(e=>e.objeto).map(e=>e.nome+':'+e.pv).join(', ')")
        boss=pg.evaluate("(()=>{const b=Object.values(RF.Engine.get().ents).find(e=>e.final); return b.nome+' CA'+b.ca+' '+JSON.stringify(b.hab.map(h=>[h.nome,h.dano,h.recarga,h.n]))})()")
        print(av, '|', objs, '|', boss)
        pg.close()
    b.close()

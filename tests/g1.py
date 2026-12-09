import time
from playwright.sync_api import sync_playwright
three=open('../game/node_modules/three/build/three.min.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('PAGEERR',e))
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1)
    pg.fill('#iNome','João'); pg.click('#bLocal')
    pg.evaluate("""(()=>{const E=RF.Engine; for(let i=0;i<3;i++) E.act({t:'add_cpu'},'local'); E.act({t:'iniciar'},'local'); E.act({t:'girar',pid:'L1'},'local'); E.act({t:'comecar'},'local');
      const g=E.get(); g.aventura='forja'; g.run.nos=[{t:'chefe',enc:'final'},{t:'fim'}]; g.run.i=-1; E.act({t:'continuar'},'local'); RF.agir({t:'continuar'}); })()""")
    # let it run until a charge happens or 60s
    for k in range(80):
        st=pg.evaluate("(()=>{const G=RF.Engine.get(); const b=Object.values(G.ents).find(e=>e.final); return [G.fase, !!(b&&b.cond.carga), G.cmb&&G.cmb.auto]})()")
        if st[1]: break
        if st[0]!='combate': break
        if not st[2]:
            g=pg.locator('#ctrl .grade button:not([disabled])')
            if g.count(): g.first.click(); time.sleep(.2); g2=pg.locator('#ctrl .grade button:not([disabled])')
            if 'escolha o alvo' in pg.inner_text('#ctrl') and g2.count(): g2.first.click()
        time.sleep(.6)
    time.sleep(1.5); pg.click('#narrT'); time.sleep(.2)
    pg.screenshot(path='g1.png'); print(st)
    b.close()

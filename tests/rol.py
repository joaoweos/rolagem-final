import time
from playwright.sync_api import sync_playwright
three=open('../game/node_modules/three/build/three.min.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('PAGEERR',e))
    pg.on('console', lambda m: print('C',m.text) if m.type=='error' else None)
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1)
    pg.fill('#iNome','João'); pg.click('#bLocal')
    for i in range(3): pg.click('text=Adicionar jogador CPU'); time.sleep(.1)
    pg.click('text=Girar a roleta ▸'); time.sleep(.4)
    pg.locator('button:has-text("Girar a roleta")').first.click()
    t0=time.time(); time.sleep(.7); pg.screenshot(path='r1.png')
    time.sleep(1.0); pg.screenshot(path='r2.png')
    time.sleep(.9); pg.screenshot(path='r3.png')
    # wait CPUs
    for k in range(20):
        n=pg.evaluate("RF.Engine.get().jogadores.filter(j=>j.charId).length")
        print(round(time.time()-t0,1),'s chars',n, 'revelando', pg.evaluate("Object.keys(RF.UI.revelando).length"))
        if n==4 and pg.evaluate("Object.keys(RF.UI.revelando).length")==0: break
        time.sleep(1)
    time.sleep(.5); pg.screenshot(path='r4.png')
    print('btn enabled', pg.locator('text=Descer à masmorra ▸').is_enabled())
    b.close()

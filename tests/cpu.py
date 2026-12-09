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
    for i in range(3): pg.click('text=Adicionar jogador CPU'); time.sleep(.2)
    pg.screenshot(path='c1.png')
    pg.click('text=Girar a roleta ▸'); time.sleep(.3)
    pg.locator('button:has-text("Girar a roleta")').first.click(); time.sleep(1.5)
    pg.click('text=Descer à masmorra ▸'); time.sleep(1)
    for step in range(60):
        f=pg.evaluate("RF.Engine.get().fase")
        if f=='fim': break
        c=pg.locator('#ctrl button:not([disabled])'); n=c.count()
        labels=[c.nth(i).inner_text() for i in range(min(n,14))]
        pri=[i for i,l in enumerate(labels) if l.startswith('Continuar') or l.startswith('Rolar')]
        if pri: pg.click('#narrT'); c.nth(pri[0]).click(); time.sleep(.3); continue
        if f=='combate' and pg.locator('#ctrl .grade button:not([disabled])').count():
            pg.locator('#ctrl .grade button:not([disabled])').first.click(); time.sleep(.2)
            g=pg.locator('#ctrl .grade button:not([disabled])')
            if g.count() and 'escolha o alvo' in pg.inner_text('#ctrl'): g.first.click()
            time.sleep(.3); continue
        if f=='decisao' and pg.locator('#ctrl .grade button').count():
            pg.locator('#ctrl .grade button').first.click(); time.sleep(.3); continue
        if f=='puzzle':
            time.sleep(3)
            pg.evaluate("""(()=>{const G=RF.Engine.get(),P=G.puz; if(P.status!=='aberto') return; const a=P.tipo==='enigma'?{t:'puz_resp',txt:P.resp[0]}:P.tipo==='codigo'?{t:'puz_resp',txt:P.codigo}:P.tipo==='ordem'?{t:'puz_resp',seq:P.sol}:P.tipo==='portas'?{t:'puz_resp',i:P.certa}:{t:'puz_pisar',i:P.grid.findIndex(x=>!x)}; RF.agir(a);})()"""); continue
        time.sleep(.8)
    print('fase', pg.evaluate("RF.Engine.get().fase"), pg.evaluate("RF.Engine.get().fim&&RF.Engine.get().fim.tipo"), 'step', step)
    print(pg.evaluate("RF.Engine.get().log.filter(l=>/Kael|Brisa|Tormund/.test(l.txt)).slice(-5).map(l=>l.txt).join('\\n')"))
    b.close()

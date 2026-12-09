import sys, json, time
from playwright.sync_api import sync_playwright
W,H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv)>2 else (390,844)
three=open('../game/node_modules/three/build/three.min.js').read()
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H})
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1.5)
    pg.screenshot(path=f's0_{W}.png')
    pg.fill('#iNome','João'); pg.click('#bLocal'); time.sleep(.3)
    for n in ['Maria','Rivaldo','Lia']:
        pg.fill('#iNovo',n); pg.click('#bAdd'); time.sleep(.1)
    pg.screenshot(path=f's1_{W}.png')
    pg.click('text=Girar a roleta ▸'); time.sleep(.3)
    for i in range(4):
        pg.locator('button:has-text("Girar a roleta")').first.click(); time.sleep(.2)
    time.sleep(1.5)
    pg.screenshot(path=f's2_{W}.png')
    pg.click('text=Descer à masmorra ▸'); time.sleep(2.5)
    pg.screenshot(path=f's3_{W}.png')
    pg.click('text=Continuar ▸'); time.sleep(1.5)
    pg.click('#narrT'); pg.click('text=Continuar ▸'); time.sleep(2.5)
    pg.screenshot(path=f's4_{W}.png')
    # play combat with the UI a bit
    for k in range(40):
        st=pg.evaluate("(()=>{const G=RF.Engine.get(); return {f:G.fase, auto:G.cmb&&G.cmb.auto, fim:G.cmb&&G.cmb.fim}})()")
        if st['f']!='combate' or st['fim']: break
        if st['auto']: time.sleep(1.3); continue
        btns=pg.locator('#ctrl .grade button:not([disabled])')
        if btns.count()==0: pg.click('text=Encerrar turno'); continue
        btns.first.click(); time.sleep(.3)
        tg=pg.locator('#ctrl .grade button:not([disabled])')
        if tg.count(): tg.first.click()
        time.sleep(.6)
        if k==3: pg.screenshot(path=f's5_{W}.png')
    pg.screenshot(path=f's6_{W}.png')
    print(pg.evaluate("RF.Engine.get().log.slice(-8).map(l=>l.txt).join('\\n')"))
    b.close()
print('\n'.join(errs[:30]))

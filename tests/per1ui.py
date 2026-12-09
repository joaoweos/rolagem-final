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
    for i in range(3): pg.click('text=Adicionar jogador CPU'); time.sleep(.1)
    pg.click('text=Girar a roleta ▸'); time.sleep(.3)
    pg.locator('button:has-text("Girar a roleta")').first.click()
    time.sleep(9.5)
    pg.click('text=Descer à masmorra ▸'); time.sleep(.5)
    pg.click('#narrT'); pg.click('text=Continuar ▸'); time.sleep(.5); pg.click('#narrT'); pg.click('text=Continuar ▸'); time.sleep(1)
    # force a warrior's actions for screenshot: make party[0] a guerreiro-like test via engine
    pg.evaluate("""(()=>{const G=RF.Engine.get(); const g=G.party.map(id=>G.ents[id]); const e=Object.values(G.ents).find(x=>x.lado==='ini'&&!x.morto); e.cond.desafiado=g[0].id; g[1].cond.protegidoPor=g[0].id; G.v++; RF.pintar(); })()""")
    time.sleep(2); pg.screenshot(path='per1.png'); print(pg.evaluate("[...document.querySelectorAll('.tag')].map(t=>t.className).join(' | ')")); print(pg.evaluate("JSON.stringify(Object.values(RF.Engine.get().ents).filter(e=>e.cond.desafiado||e.cond.protegidoPor).map(e=>e.nome))"))
    # check guerreiro action list text in ficha via Engine
    print(pg.evaluate("RF.Engine.ACOES.desafiar.desc(RF.Engine.get().ents[RF.Engine.get().party[0]])"))
    b.close()

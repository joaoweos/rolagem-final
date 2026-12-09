import time, sys
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2])
three=open('../game/node_modules/three/build/three.min.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H})
    pg.on('pageerror', lambda e: print('PAGEERR',e))
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1)
    pg.fill('#iNome','João'); pg.click('#bLocal')
    pg.evaluate("""(()=>{const E=RF.Engine; E.act({t:'dif',d:'mortal'},'local'); for(let i=0;i<4;i++) E.act({t:'add_cpu'},'local'); E.act({t:'iniciar'},'local'); E.act({t:'girar',pid:'L1'},'local'); E.act({t:'comecar'},'local'); const g=E.get(); g.aventura=AVENTURAS.cripta?'cripta':g.aventura; E.act({t:'continuar'},'local'); RF.pintar(); })()""")
    time.sleep(1); pg.click('text=Continuar ▸'); time.sleep(2.5)
    pg.screenshot(path=f'd2_{W}_a.png')
    # force a crit and a miss visual + kill
    pg.evaluate("""(()=>{const G=RF.UI.G; const e=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto); const p0=G.party[0];
      Render.fx({t:'atk',a:p0,b:e[0].id,hit:true,crit:true},G); Render.fx({t:'num',b:e[0].id,txt:'-18',cor:'#ffd24a',crit:true},G); Render.fx({t:'num',b:e[0].id,txt:'-7',cor:'#ff5a4a'},G);
      Render.fx({t:'num',b:e[1].id,txt:'ERROU',erro:true,cor:'#a8a8a8'},G); })()""")
    time.sleep(.45); pg.screenshot(path=f'd2_{W}_b.png')
    pg.evaluate("""(()=>{const G=RF.UI.G; const e=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto); Render.fx({t:'morre',b:e[2].id},G); })()""")
    time.sleep(.25); pg.screenshot(path=f'd2_{W}_c.png')
    # let game run a bit with CPUs (João plays first action)
    for k in range(25):
        st=pg.evaluate("(()=>{const G=RF.Engine.get(); return [G.fase,G.cmb&&G.cmb.auto,G.cmb&&G.cmb.fim]})()")
        if st[0]!='combate' or st[2]: break
        if st[1]: time.sleep(1.2); continue
        g=pg.locator('#ctrl .grade button:not([disabled])')
        if g.count(): g.first.click(); time.sleep(.2); g2=pg.locator('#ctrl .grade button:not([disabled])'); 
        if 'escolha o alvo' in pg.inner_text('#ctrl') and g2.count(): g2.first.click()
        time.sleep(.5)
    pg.screenshot(path=f'd2_{W}_d.png')
    b.close()

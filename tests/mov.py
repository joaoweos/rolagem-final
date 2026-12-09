import time, sys
from playwright.sync_api import sync_playwright
three=open('../game/node_modules/three/build/three.min.js').read()
W=int(sys.argv[1]) if len(sys.argv)>1 else 1280; H=800 if W>500 else 844
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H})
    pg.on('pageerror', lambda e: print('PAGEERR',e))
    pg.on('console', lambda m: print('CONSOLE',m.type,m.text) if m.type=='error' else None)
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1)
    pg.fill('#iNome','João'); pg.click('#bLocal')
    pg.evaluate("""(()=>{const E=RF.Engine; for(let i=0;i<3;i++) E.act({t:'add_cpu'},'local'); E.act({t:'iniciar'},'local'); E.act({t:'girar',pid:'L1'},'local'); while(E.precisaAuto()&&E.get().fase==='roleta') E.passoAuto();
       const g=E.get(); E.act({t:'comecar'},'local'); g.aventura='forja'; g.run.nos=[{t:'combate',enc:'elite'},{t:'fim'}]; g.run.i=-1; E.act({t:'continuar'},'local'); E.act({t:'continuar'},'local');
       let k=0; while(k++<60&&E.get().fase==='combate'&&(E.get().cmb.turno.id!==g.party[0]||E.get().cmb.auto)){ if(E.precisaAuto()) E.passoAuto(); else break; }
       RF.pintar(); return E.get().cmb.turno.id; })()""")
    time.sleep(2.5); pg.screenshot(path='mv0_%d.png'%W)
    info=pg.evaluate("""(()=>{const G=RF.Engine.get(); const c=G.ents[G.party[0]]; return [c.nome,c.classe,c.pos,G.cmb.turno.mov, document.querySelector('#ctrl').innerText.slice(0,300)]; })()""")
    print(info)
    pg.evaluate("""(()=>{const G=RF.Engine.get(); const c=G.ents[G.party[0]]; Render.aoTocarChao(c.pos[0]+4,c.pos[1]+.5); })()""")
    time.sleep(.5); pg.screenshot(path='mv1_%d.png'%W)
    time.sleep(1.5)
    print(pg.evaluate("""(()=>{const G=RF.Engine.get(); const c=G.ents[G.party[0]]; return [c.pos,G.cmb.turno.mov]; })()"""))
    pg.evaluate("""(()=>{ const bts=[...document.querySelectorAll('#ctrl button')]; const at=bts.find(b=>/Atacar|Raio|Chama|Mísseis/.test(b.innerText)); at&&at.click(); })()""")
    time.sleep(.5); pg.screenshot(path='mv2_%d.png'%W)
    print(pg.evaluate("document.querySelector('#ctrl').innerText.slice(0,400)"))
    pg.evaluate("""(()=>{ const bts=[...document.querySelectorAll('#ctrl .grade button')]; bts[0]&&bts[0].click(); })()""")
    time.sleep(.6); pg.screenshot(path='mv3_%d.png'%W)
    # run auto turns a while and watch enemy movement
    for i in range(8):
        pg.evaluate("""(()=>{const E=RF.Engine; const G=E.get(); if(G.fase==='combate'&&G.cmb.turno.id===G.party[0]&&!G.cmb.auto){ RF.agir({t:'fim_turno',char:G.party[0]}); } })()""")
        time.sleep(1.3)
    pg.screenshot(path='mv4_%d.png'%W)
    print(pg.evaluate("RF.Engine.get().log.slice(-12).map(l=>l.txt).join('\\n')"))
    b.close()

import sys, time
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2])
three=open('../game/node_modules/three/build/three.min.js').read()
bot=open('sim.js').read()
bot=bot[bot.index('function bot('):bot.index('const SMART')]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H})
    pg.on('pageerror', lambda e: print('PAGEERR',e))
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1)
    pg.fill('#iNome','João'); pg.click('#bLocal')
    pg.evaluate("""(()=>{const E=RF.Engine; ['Maria','Rivaldo','Lia'].forEach((n,i)=>E.act({t:'entrar',pid:'L'+(i+2),nome:n},'local')); E.act({t:'iniciar'},'local'); for(let i=1;i<=4;i++) E.act({t:'girar',pid:'L'+i},'local'); E.act({t:'comecar'},'local'); RF.pintar();})()""")
    pg.evaluate("(()=>{window.E=RF.Engine; window.ctx={DECISOES:1}; window.SMART=true; "+bot.replace('function bot(','window.bot=function(')+"; return 1;})()")
    seen=set(); shots=0
    for step in range(3000):
        info=pg.evaluate("""(()=>{const G=E.get(); const k=G.fase+(G.puz?':'+G.puz.tipo:'')+(G.dec?':'+G.dec.id+':'+G.dec.sub:'')+(G.cmb&&G.cmb.enc?':'+G.cmb.enc:''); return {k, fase:G.fase}})()""")
        k=info['k']
        want = (info['fase']=='puzzle' and k not in seen) or (info['fase']=='decisao' and 'escolhendo' in k and k not in seen) or (info['fase']=='combate' and ('meio' in k or 'final' in k) and k not in seen) or (info['fase']=='fim' and k not in seen)
        if want:
            seen.add(k); time.sleep(2.2); pg.click('#narrT'); time.sleep(.3)
            pg.screenshot(path=f'p_{W}_{shots}.png'); print(shots,k); shots+=1
            if info['fase']=='fim': break
        r=pg.evaluate("""(()=>{const G=E.get(); const a=bot(G); if(a==='auto'){E.passoAuto(); RF.pintar(); return 1;} if(!a) return 0; if(a.t==='dec_escolher') a.i=Math.floor(Math.random()*3); E.act(a,'local'); RF.pintar(); return 1;})()""")
        if not r: break
    b.close()

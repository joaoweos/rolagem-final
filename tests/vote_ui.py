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
    pg.evaluate("""(()=>{const E=RF.Engine; ['Maria','Rivaldo'].forEach((n,i)=>E.act({t:'entrar',pid:'L'+(i+2),nome:n},'local')); E.act({t:'add_cpu'},'local'); E.act({t:'iniciar'},'local'); for(let i=1;i<=3;i++) E.act({t:'girar',pid:'L'+i},'local'); while(E.precisaAuto()&&E.get().fase==='roleta') E.passoAuto(); E.act({t:'comecar'},'local');
      let g=E.get(),k=0; while(g.fase!=='decisao'&&k<4000){ k++; if(E.precisaAuto()){E.passoAuto();continue;} if(g.fase==='cena') E.act({t:'continuar'},'local'); else if(g.fase==='combate'){ if(g.cmb.fim) E.act({t:'continuar'},'local'); else { const c=g.ents[g.cmb.turno.id]; const e=Object.values(g.ents).find(x=>x.lado==='ini'&&!x.morto); const a=E.acoesDe(c).find(a=>E.podeUsar(c,a)&&E.ACOES[a].alvo==='ini'); if(!a||!E.act({t:'acao',char:c.id,acao:a,alvo:e.id},'local')) E.act({t:'fim_turno',char:c.id},'local'); } } else if(g.fase==='puzzle'){ const P=g.puz; if(P.status!=='aberto') E.act({t:'continuar'},'local'); else (E.act({t:'puz_resp',txt:P.resp?P.resp[0]:P.codigo, seq:P.sol, i:P.certa},'local')||E.act({t:'puz_pisar',i:P.grid.findIndex(x=>!x)},'local')); } else break; }
      RF.pintar(); })()""")
    time.sleep(1.5); pg.click('#narrT')
    pg.screenshot(path='v1.png')
    for i in range(3):
        bt=pg.locator('#ctrl .grade button'); 
        if bt.count()==0: break
        bt.nth(i%bt.count()).click(); time.sleep(.6)
    time.sleep(1.5); pg.click('#narrT'); time.sleep(.3)
    pg.screenshot(path='v2.png')
    print(pg.evaluate("RF.Engine.get().dec.sub"), '|', pg.evaluate("RF.Engine.get().narr.txt.slice(0,200)"))
    b.close()

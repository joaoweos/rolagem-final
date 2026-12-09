import time, re
from playwright.sync_api import sync_playwright
three=open('../game/node_modules/three/build/three.min.js').read()
MOCK=r"""
window.claude={use:async(n)=>{ if(n!=='room') return null; return {join:async(name)=>{ const bc=new BroadcastChannel('mock-'+name); const me='peer'+Math.random().toString(36).slice(2,6); let pres={}; const peers={}; const subs={}; const peerSubs=[];
 const snap=()=>Object.entries(peers).map(([peer,p])=>({peer,presence:p,isMe:false,sameTab:false,kind:'viewer',guest:false,by:null,updatedAt:Date.now()})).concat([{peer:me,presence:pres,isMe:true,sameTab:true}]);
 const fire=(j)=>{ const s=snap(); peerSubs.forEach(f=>f({peers:s,joined:j||[],left:[],updated:s})); };
 bc.onmessage=e=>{ const m=e.data; if(m.k==='emit'){ (subs[m.topic]||[]).forEach(f=>f({topic:m.topic,data:m.data,peer:m.from,isMe:false,sameTab:false})); } if(m.k==='pres'){ const nv=!peers[m.from]; peers[m.from]=m.p; fire(nv?[{peer:m.from}]:[]); if(nv) bc.postMessage({k:'pres',from:me,p:pres}); } };
 window.__maxEmit=0;
 return {emit:async(t,d)=>{ const by=new TextEncoder().encode(JSON.stringify(d)).length; window.__maxEmit=Math.max(window.__maxEmit,by); if(by>4096) throw {code:'invalid_argument'}; bc.postMessage({k:'emit',topic:t,data:JSON.parse(JSON.stringify(d)),from:me}); },
   on:(t,f)=>{(subs[t]=subs[t]||[]).push(f); return ()=>{}}, presence:async(p)=>{ for(const k in p){ if(p[k]===null) delete pres[k]; else pres[k]=p[k]; } const by=new TextEncoder().encode(JSON.stringify(pres)).length; if(by>4096) throw {code:'invalid_argument'}; bc.postMessage({k:'pres',from:me,p:JSON.parse(JSON.stringify(pres))}); },
   onPeers:f=>{peerSubs.push(f); setTimeout(()=>fire([]),0); return ()=>{}}, peers:snap, connected:()=>true};
}}}};
"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':390,'height':844})
    ctx.add_init_script(MOCK)
    ctx.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    A=ctx.new_page(); B=ctx.new_page()
    for pg,n in ((A,'A'),(B,'B')):
        pg.on('pageerror', lambda e,n=n: print('PAGEERR',n,e))
        pg.goto('http://localhost:8765/index.html')
    time.sleep(1)
    A.fill('#iNome','João'); A.click('#bCriar'); time.sleep(1)
    code=A.inner_text('.cod'); print('code',code)
    B.evaluate("localStorage.setItem('rf_pid','uB')"); B.reload(); time.sleep(1)
    B.fill('#iNome','Maria'); B.fill('#iCod',code); B.click('#bEntrar'); time.sleep(2)
    print('lobby A:', A.inner_text('#ctrl')[:200])
    print('lobby B:', B.inner_text('#ctrl')[:200].replace('\n',' | '))
    A.click('text=Girar a roleta ▸'); time.sleep(1)
    A.locator('button:has-text("Girar a roleta")').first.click(); time.sleep(.5)
    B.locator('button:has-text("Girar a roleta")').first.click(); time.sleep(1.5)
    print('B roleta cards:', B.inner_text('#ctrl .cards')[:160].replace('\n',' | '))
    A.click('text=Descer à masmorra ▸'); time.sleep(1.5)
    # play: each page acts when it can
    for step in range(160):
        fA=A.evaluate("RF.Engine.get().fase")
        if fA=='fim': break
        acted=False
        for pg in (A,B):
            c=pg.locator('#ctrl button:not([disabled])')
            labels=[c.nth(i).inner_text() for i in range(min(c.count(),12))]
            pri=[i for i,l in enumerate(labels) if l.startswith('Continuar') or l.startswith('Rolar') or l.startswith('Encerrar turno ▸') or (l.startswith('Encerrar turno') and 'Nenhum alvo' in pg.inner_text('#ctrl'))]
            if pri: c.nth(pri[0]).click(); acted=True; time.sleep(.4); continue
            if pg.locator('#ctrl .grade button:not([disabled])').count():
                g=pg.locator('#ctrl .grade button:not([disabled])')
                g.first.click(); time.sleep(.3)
                g2=pg.locator('#ctrl .grade button:not([disabled])')
                if g2.count() and 'escolha o alvo' in pg.inner_text('#ctrl'): g2.first.click()
                acted=True; time.sleep(.5); continue
            if pg==A and A.evaluate("RF.Engine.get().fase")=='puzzle':
                A.evaluate("""(()=>{const G=RF.Engine.get(),P=G.puz; const a=P.tipo==='enigma'?{t:'puz_resp',txt:P.resp[0]}:P.tipo==='codigo'?{t:'puz_resp',txt:P.codigo}:P.tipo==='ordem'?{t:'puz_resp',seq:P.sol}:P.tipo==='portas'?{t:'puz_resp',i:P.certa}:{t:'puz_pisar',i:P.grid.findIndex(x=>!x)}; RF.agir(a);})()"""); acted=True
        if not acted: time.sleep(.8)
        if step%40==0:
            print(step, fA, 'vA', A.evaluate("RF.Engine.get().v"), 'vB', B.evaluate("RF.UI.G&&RF.UI.G.v"), 'maxEmit', A.evaluate("window.__maxEmit"))
    B.screenshot(path='net_B.png'); A.screenshot(path='net_A.png')
    print('final A', A.evaluate("RF.Engine.get().fase"), A.evaluate("RF.Engine.get().fim&&RF.Engine.get().fim.tipo"), 'B fase', B.evaluate("RF.UI.G.fase"))
    print('Bchars controlled by B:', B.evaluate("RF.UI.G.party.map(id=>RF.UI.G.ents[id]).filter(c=>c.owner==='uB').map(c=>c.nome+':'+c.stats.dano).join(',')"))
    b.close()

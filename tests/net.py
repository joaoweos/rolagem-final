# Dois jogadores online (anfitrião A e cliente B) em duas abas do mesmo navegador.
# Uso (de dentro de tests/, com `npm run dev` ligado):
#   python3 net.py supabase   -> adaptador do Supabase com supabase-js falso (BroadcastChannel), run inteira
#   python3 net.py claude     -> adaptador da room do artifact com window.claude falso, run inteira
#   python3 net.py real       -> Supabase de verdade (config.js), convite por link, até o primeiro combate
# Opcional: segundo argumento com a URL do jogo (padrão http://localhost:8765/).
import os, sys, time, json
from playwright.sync_api import sync_playwright

MODO = sys.argv[1] if len(sys.argv) > 1 else 'supabase'
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8765/'
AQUI = os.path.dirname(os.path.abspath(__file__))
THREE = open(os.path.join(AQUI, '..', 'node_modules', 'three', 'build', 'three.min.js')).read()

MOCK_CLAUDE = r"""
window.claude={use:async(n)=>{ if(n!=='room') return null; return {join:async(name)=>{ const bc=new BroadcastChannel('mock-'+name); const me='peer'+Math.random().toString(36).slice(2,6); let pres={}; const peers={}; const subs={}; const peerSubs=[];
 const snap=()=>Object.entries(peers).map(([peer,p])=>({peer,presence:p,isMe:false,sameTab:false,kind:'viewer',guest:false,by:null,updatedAt:Date.now()})).concat([{peer:me,presence:pres,isMe:true,sameTab:true}]);
 const fire=(j,l)=>{ const s=snap(); peerSubs.forEach(f=>f({peers:s,joined:j||[],left:l||[],updated:s})); };
 bc.onmessage=e=>{ const m=e.data; if(m.k==='emit'){ (subs[m.topic]||[]).forEach(f=>f({topic:m.topic,data:m.data,peer:m.from,isMe:false,sameTab:false})); } if(m.k==='pres'){ const nv=!peers[m.from]; peers[m.from]=m.p; fire(nv?[{peer:m.from}]:[]); if(nv) bc.postMessage({k:'pres',from:me,p:pres}); } if(m.k==='sai'){ delete peers[m.from]; fire([],[{peer:m.from}]); } };
 addEventListener('pagehide',()=>bc.postMessage({k:'sai',from:me}));
 window.__maxEmit=0; window.__nEmit=0;
 return {emit:async(t,d)=>{ const by=new TextEncoder().encode(JSON.stringify(d)).length; window.__maxEmit=Math.max(window.__maxEmit,by); window.__nEmit++; if(by>4096) throw {code:'invalid_argument'}; bc.postMessage({k:'emit',topic:t,data:JSON.parse(JSON.stringify(d)),from:me}); },
   on:(t,f)=>{(subs[t]=subs[t]||[]).push(f); return ()=>{}}, presence:async(p)=>{ for(const k in p){ if(p[k]===null) delete pres[k]; else pres[k]=p[k]; } const by=new TextEncoder().encode(JSON.stringify(pres)).length; if(by>4096) throw {code:'invalid_argument'}; bc.postMessage({k:'pres',from:me,p:JSON.parse(JSON.stringify(pres))}); },
   onPeers:f=>{peerSubs.push(f); setTimeout(()=>fire([]),0); return ()=>{}}, peers:snap, connected:()=>true};
}}}};
"""

# supabase-js falso: mesma API que o rede.js usa (channel/on/subscribe/send/track/untrack/presenceState/removeChannel)
FAKE_SUPABASE = r"""
window.__maxEmit=0; window.__nEmit=0; window.__nPres=0;
window.supabase={createClient:(url,key)=>({
  channel(nome,params){
    const cfg=(params&&params.config)||{}; const chave=cfg.presence.key; const bc=new BroadcastChannel('fsb-'+nome);
    const eu=chave+'#'+Math.random().toString(36).slice(2,6); const binds=[]; const outros={}; let meu=null; let estado={}; let vivo=true;
    const sync=()=>{ estado={}; for(const [cid,o] of Object.entries(outros)) (estado[o.key]=estado[o.key]||[]).push(Object.assign({presence_ref:cid},o.meta));
      if(meu) (estado[chave]=estado[chave]||[]).push(Object.assign({presence_ref:eu},meu));
      binds.filter(b=>b.type==='presence'&&b.event==='sync').forEach(b=>b.fn()); };
    bc.onmessage=e=>{ const m=e.data; if(!vivo) return;
      if(m.k==='b') binds.filter(b=>b.type==='broadcast'&&(b.event==='*'||b.event===m.event)).forEach(b=>b.fn({type:'broadcast',event:m.event,payload:m.payload}));
      if(m.k==='p'){ outros[m.from]={key:m.key,meta:m.meta}; sync(); }
      if(m.k==='oi'&&meu) bc.postMessage({k:'p',from:eu,key:chave,meta:meu});
      if(m.k==='x'){ delete outros[m.from]; sync(); } };
    const fechar=()=>{ if(!vivo) return; vivo=false; bc.postMessage({k:'x',from:eu}); bc.close(); };
    addEventListener('pagehide',fechar);
    const ch={
      on(type,f,fn){ binds.push({type,event:f.event,fn}); return ch; },
      subscribe(cb){ setTimeout(()=>{ bc.postMessage({k:'oi'}); cb('SUBSCRIBED'); },30); return ch; },
      presenceState:()=>estado,
      async track(p){ window.__nPres++; meu=JSON.parse(JSON.stringify(p)); if(Object.keys(meu).length>10) throw new Error('presence com mais de 10 chaves'); bc.postMessage({k:'p',from:eu,key:chave,meta:meu}); sync(); return 'ok'; },
      async untrack(){ meu=null; if(vivo) bc.postMessage({k:'x',from:eu}); sync(); return 'ok'; },
      async send(a){ const by=new TextEncoder().encode(JSON.stringify(a.payload)).length; window.__maxEmit=Math.max(window.__maxEmit,by); window.__nEmit++; if(by>256*1024) return 'error'; bc.postMessage({k:'b',event:a.event,payload:JSON.parse(JSON.stringify(a.payload))}); return 'ok'; },
      _fechar:fechar };
    return ch; },
  async removeChannel(ch){ ch._fechar&&ch._fechar(); return 'ok'; }
})};
"""

# Joga a vez do personagem desta aba, pela interface: anda tocando no chão (uma vez por turno) e depois age.
JOGAR_TURNO = r"""(()=>{
  const ctrl=document.querySelector('#ctrl'); if(!/Sua vez/.test(ctrl.innerText)) return null;
  const G=RF.UI.G, T=G.cmb.turno, c=G.ents[T.id]; const chave=G.cmb.rodada+':'+T.id;
  window.__turnos=window.__turnos||{}; const st=window.__turnos[chave]||(window.__turnos[chave]={andou:false,cliques:0});
  const inis=Object.values(G.ents).filter(e=>e.lado==='ini'&&e.pv>0&&!e.morto);
  const dist=e=>Math.hypot(e.pos[0]-c.pos[0],e.pos[1]-c.pos[1]);
  if(!st.andou&&T.mov>.8&&inis.length){
    st.andou=true; const alvo=inis.sort((a,b)=>dist(a)-dist(b))[0]; const d=dist(alvo);
    let passo=Math.min(T.mov-.2,d-1.3); let dx=(alvo.pos[0]-c.pos[0])/d, dz=(alvo.pos[1]-c.pos[1])/d;
    if(passo<.6){ passo=Math.min(1.2,T.mov-.2); dx=-dz; dz=dx===0?1:dz; }  // já colado: dá um passo de lado
    const de=[c.pos[0],c.pos[1]];
    Render.aoTocarChao(c.pos[0]+dx*passo,c.pos[1]+dz*passo);
    return {t:'andou',id:c.id,de};
  }
  const botoes=[...ctrl.querySelectorAll('button:not([disabled])')];
  const enc=botoes.find(b=>b.innerText.startsWith('Encerrar turno'));
  st.cliques++;
  if(st.cliques>5){ enc&&enc.click(); return {t:'encerrou'}; }
  if(/escolha o alvo/.test(ctrl.innerText)){
    const alvos=[...ctrl.querySelectorAll('.grade button:not([disabled])')];
    if(alvos.length){ alvos[0].click(); return {t:'agiu'}; }
    const v=botoes.find(b=>b.innerText==='Voltar'); v&&v.click(); st.cliques=9; return {t:'voltou'};
  }
  if(T.acao){ enc&&enc.click(); return {t:'encerrou'}; }
  const acoes=[...ctrl.querySelectorAll('.grade button:not([disabled])')];
  if(acoes.length){ acoes[0].click(); return {t:'escolheu',a:acoes[0].innerText.split('\n')[0]}; }
  enc&&enc.click(); return {t:'encerrou'};
})()"""

RESOLVER_PUZZLE = """(()=>{const G=RF.Engine.get(),P=G.puz; if(!P||P.status!=='aberto') return; if(P.desafio){ if(G.ents[P.desafiante].cpu) return; RF.agir(P.sub==='pronto'?{t:'puz_comecar'}:{t:'puz_desafio',rodada:P.rodada,resp:(P.qs||[]).map(q=>q.r),seq:P.seq,acertos:5}); return; } const a=P.tipo==='enigma'?{t:'puz_resp',txt:P.resp[0]}:P.tipo==='codigo'?{t:'puz_resp',txt:P.codigo}:P.tipo==='ordem'?{t:'puz_resp',seq:P.sol}:P.tipo==='portas'?{t:'puz_resp',i:P.certa}:{t:'puz_pisar',i:P.grid.findIndex(x=>!x)}; RF.agir(a);})()"""

def main():
    erros = []
    with sync_playwright() as p:
        opts = {'args': ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']}
        if MODO == 'real' and os.environ.get('HTTPS_PROXY'):
            opts['proxy'] = {'server': os.environ['HTTPS_PROXY'], 'bypass': 'localhost,127.0.0.1'}
        b = p.chromium.launch(**opts)
        ctx = b.new_context(viewport={'width': 390, 'height': 844})
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=URL.split('/', 3)[0] + '//' + URL.split('/', 3)[2])
        if MODO == 'claude':
            ctx.add_init_script(MOCK_CLAUDE)
        if MODO == 'supabase':
            ctx.route('**/supabase-js@*/**', lambda r: r.fulfill(body=FAKE_SUPABASE, content_type='application/javascript'))
        if MODO != 'real':
            ctx.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
            ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
        A = ctx.new_page(); B = ctx.new_page()
        for pg, n in ((A, 'A'), (B, 'B')):
            pg.on('pageerror', lambda e, n=n: (erros.append(n + ': ' + str(e)), print('PAGEERR', n, e)))
            pg.on('console', lambda m, n=n: (erros.append(n + ': ' + m.text), print('CONSOLE', n, m.text)) if m.type == 'error' else None)
        A.goto(URL); time.sleep(1.5)
        A.fill('#iNome', 'João'); A.click('#bCriar')
        A.wait_for_selector('.cod', timeout=20000); time.sleep(.5)
        code = A.inner_text('.cod'); print('código', code, '| rede', A.evaluate('Rede.tipo'))
        if MODO == 'claude':
            B.goto(URL); time.sleep(1.5)
            B.fill('#iNome', 'Maria'); B.fill('#iCod', code); B.click('#bEntrar')
        else:
            A.click('#bConviteLobby'); time.sleep(.3)
            link = A.evaluate('navigator.clipboard.readText()'); print('convite', link)
            assert link.endswith('?sala=' + code), link
            B.goto(link); time.sleep(1.5)
            assert B.input_value('#iCod') == code, 'código não veio preenchido pelo link'
            B.fill('#iNome', 'Maria'); B.click('#bEntrar')
        pidA, pidB = A.evaluate('RF.pid()'), B.evaluate('RF.pid()')
        print('pids', pidA, pidB); assert pidA != pidB, 'as duas abas ficaram com o mesmo pid'
        for i in range(40):
            if A.evaluate('RF.Engine.get().jogadores.length') == 2 and B.evaluate('!!(RF.UI.G&&RF.UI.G.jogadores.length===2)'): break
            time.sleep(.5)
        print('lobby B:', B.inner_text('#ctrl')[:160].replace('\n', ' | '))
        if MODO != 'claude':
            print('lista no cabeçalho A:', A.inner_text('#pessoas'), '| B:', B.inner_text('#pessoas'))
        A.click('text=Girar a roleta ▸'); time.sleep(1)
        A.locator('button:has-text("Girar a roleta")').first.click(); time.sleep(.5)
        B.locator('button:has-text("Girar a roleta")').first.click(); time.sleep(2)
        if os.environ.get('AV'): A.evaluate("RF.Engine.get().forcarAv=%s" % json.dumps(os.environ['AV']))  # força a aventura nos testes
        A.click('text=Descer à masmorra ▸'); time.sleep(1.5)

        charB = A.evaluate("(()=>{const G=RF.Engine.get(); return G.party.find(id=>G.ents[id].owner===%s);})()" % json.dumps(pidB))
        print('personagem de B:', charB)
        cont = {'A_turnos': 0, 'B_andou': 0, 'B_andou_ok': 0, 'B_agiu': 0, 'combates': 0}
        ultFase = None; t0 = time.time()
        for step in range(1500):
            G = A.evaluate("(()=>{const G=RF.Engine.get(); return {fase:G.fase, fim:G.fim&&G.fim.tipo, cmb:G.fase==='combate'?G.cmb.rodada:null}})()")
            if G['fase'] != ultFase:
                if G['fase'] == 'combate': cont['combates'] += 1
                print('%4d %-8s %3ds  B vê: %s' % (step, G['fase'], time.time() - t0, B.evaluate('RF.UI.G&&RF.UI.G.fase'))); ultFase = G['fase']
            if G['fase'] == 'fim': break
            if MODO == 'real' and cont['B_andou_ok'] and cont['B_agiu']: break
            agiu = False
            for pg, nome in ((A, 'A'), (B, 'B')):
                if G['fase'] == 'combate':
                    r = pg.evaluate(JOGAR_TURNO)
                    if r:
                        agiu = True
                        if nome == 'B' and r['t'] == 'andou':
                            cont['B_andou'] += 1; time.sleep(1.2)
                            pos = A.evaluate("RF.Engine.get().ents[%s].pos" % json.dumps(r['id']))
                            if abs(pos[0] - r['de'][0]) + abs(pos[1] - r['de'][1]) > .1: cont['B_andou_ok'] += 1
                        if nome == 'B' and r['t'] == 'agiu': cont['B_agiu'] += 1
                        if nome == 'A' and r['t'] == 'encerrou': cont['A_turnos'] += 1
                        time.sleep(.35)
                        continue
                c = pg.locator('#ctrl button:not([disabled])')
                labels = pg.evaluate("[...document.querySelectorAll('#ctrl button:not([disabled])')].slice(0,12).map(b=>b.innerText)")  # de uma vez: a tela pode repintar no meio
                pri = [i for i, l in enumerate(labels) if l.startswith('Continuar') or l.startswith('Rolar')]
                if pri: c.nth(pri[0]).click(); agiu = True; time.sleep(.35); continue
                if G['fase'] in ('decisao', 'investigacao') and pg.locator('#ctrl .grade button:not([disabled])').count():
                    pg.locator('#ctrl .grade button:not([disabled])').first.click(); agiu = True; time.sleep(.35); continue
                if pg == A and G['fase'] == 'puzzle':
                    A.evaluate(RESOLVER_PUZZLE); agiu = True
            if not agiu: time.sleep(.5)
            if step % 25 == 0 and G['fase'] == 'combate':
                print('  diag', step, A.evaluate("(()=>{const G=RF.Engine.get(); if(!G.cmb) return null; const T=G.cmb.turno, c=G.ents[T.id]; return [G.cmb.rodada,c.nome,c.lado,c.owner,c.cpu,G.cmb.auto,T.acao,+T.mov.toFixed(1),G.cmb.fim]})()"),
                      '| A:', A.inner_text('#ctrl')[:70].replace('\n', ' '), '| B:', B.inner_text('#ctrl')[:70].replace('\n', ' '))
        A.screenshot(path='net_A.png'); B.screenshot(path='net_B.png')
        fimA = A.evaluate("RF.Engine.get().fase"); fimB = B.evaluate("RF.UI.G.fase")
        print('final A', fimA, A.evaluate("RF.Engine.get().fim&&RF.Engine.get().fim.tipo"), '| B vê', fimB)
        print('contagem', cont)
        print('maior mensagem (bytes)', A.evaluate('window.__maxEmit||0'), '| mensagens do anfitrião', A.evaluate('window.__nEmit||0'))
        print('estatísticas de B:', B.evaluate("RF.UI.G.party.map(id=>RF.UI.G.ents[id]).filter(c=>c.owner===%s).map(c=>c.nome+' dano '+c.stats.dano).join(',')" % json.dumps(pidB)))
        ok = cont['B_andou_ok'] > 0 and cont['B_agiu'] > 0 and (fimA == 'fim' or MODO == 'real') and fimB == fimA
        # o anfitrião sai: o cliente tem que ver o aviso e conseguir voltar ao menu
        A.goto('about:blank') if MODO != 'real' else A.close()
        for i in range(40):
            if B.locator('#avisoSala:not([hidden])').count(): break
            time.sleep(.5)
        aviso = B.inner_text('#avisoSala') if B.locator('#avisoSala:not([hidden])').count() else ''
        print('aviso em B:', aviso.replace('\n', ' | '))
        B.screenshot(path='net_B_saiu.png')
        B.click('#avisoSala button'); time.sleep(.5)
        menu = B.locator('#bLocal').count() > 0
        print('B voltou ao menu:', menu)
        ok = ok and 'O anfitrião saiu' in aviso and menu and not erros
        print('RESULTADO', 'OK' if ok else 'FALHOU', '| erros no console:', len(erros))
        b.close()
        sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()

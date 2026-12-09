# Confere o site sem erros no console em 390 px e 1280 px: tela inicial, convite (?sala=), lobby online
# (com supabase-js falso) e o site sem config (o modo online some).
# Uso (de dentro de tests/, com `npm run dev` ligado): python3 site.py [URL]
# Com URL de fora (ex.: o site publicado), usa os arquivos reais da internet.
import os, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from net import FAKE_SUPABASE, THREE  # noqa: E402  (net.py só roda o teste quando chamado direto)

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
LOCAL = 'localhost' in URL
erros = []
with sync_playwright() as p:
    opts = {'args': ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']}
    if os.environ.get('HTTPS_PROXY'):
        opts['proxy'] = {'server': os.environ['HTTPS_PROXY'], 'bypass': 'localhost,127.0.0.1'}
    b = p.chromium.launch(**opts)
    for W, H in ((390, 844), (1280, 800)):
        ctx = b.new_context(viewport={'width': W, 'height': H})
        if LOCAL:
            ctx.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
        ctx.route('**/supabase-js@*/**', lambda r: r.fulfill(body=FAKE_SUPABASE, content_type='application/javascript'))
        pg = ctx.new_page()
        pg.on('pageerror', lambda e, W=W: (erros.append('%d: %s' % (W, e)), print('PAGEERR', W, e)))
        pg.on('console', lambda m, W=W: (erros.append('%d: %s' % (W, m.text)), print('CONSOLE', W, m.text)) if m.type == 'error' else None)
        pg.goto(URL); time.sleep(2)
        assert pg.locator('#bCriar').count() == 1, 'botão online deveria aparecer com config'
        pg.screenshot(path='site_inicio_%d.png' % W)
        pg.fill('#iNome', 'João'); pg.click('#bCriar'); pg.wait_for_selector('.cod'); time.sleep(1.5)
        hdr = pg.evaluate("(()=>{const h=document.querySelector('header'); return [h.scrollWidth,h.clientWidth,!document.querySelector('#bConvite').hidden,document.querySelector('#pessoas').innerText]})()")
        print(W, 'cabeçalho (scroll, largura, convite visível, pessoas):', hdr)
        assert hdr[0] <= hdr[1] + 1, 'cabeçalho estourou a largura'
        pg.evaluate("document.fonts.ready")
        largo = pg.evaluate("(()=>{document.querySelector('#bLog').hidden=false; const h=document.querySelector('header'); const ks=[...h.children].filter(e=>e.offsetParent); const fim=Math.max(...ks.map(e=>e.getBoundingClientRect().right)); const alto=Math.max(...[...h.querySelectorAll('.ic')].filter(e=>e.offsetParent).map(e=>e.offsetHeight)); return [Math.ceil(fim),h.clientWidth,alto]})()")
        print(W, 'cabeçalho com Registro visível:', largo)
        assert largo[0] <= largo[1] + 1 and largo[2] <= 40, 'cabeçalho estourou (largura ou botão quebrando linha) com o Registro'
        pg.screenshot(path='site_cabecalho_%d.png' % W, clip={'x': 0, 'y': 0, 'width': W, 'height': 60})
        pg.screenshot(path='site_lobby_%d.png' % W)
        code = pg.inner_text('.cod')
        pg2 = ctx.new_page()
        pg2.on('pageerror', lambda e, W=W: (erros.append('%d conv: %s' % (W, e)), print('PAGEERR', W, e)))
        pg2.goto(URL + '?sala=' + code); time.sleep(2)
        print(W, 'convite:', pg2.inner_text('#ctrl')[:120].replace('\n', ' | '))
        assert pg2.input_value('#iCod') == code
        pg2.screenshot(path='site_convite_%d.png' % W)
        ctx.close()
        if LOCAL:
            # sem config: só "mesmo aparelho"
            ctx = b.new_context(viewport={'width': W, 'height': H})
            ctx.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
            ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
            ctx.route('**/config.js', lambda r: r.fulfill(body='', content_type='application/javascript'))
            pg = ctx.new_page(); pg.on('pageerror', lambda e: erros.append(str(e)))
            pg.goto(URL + '?sala=ABCD'); time.sleep(1.5)
            sem = (pg.locator('#bCriar').count(), pg.locator('#bEntrar').count(), pg.locator('#bLocal').count())
            print(W, 'sem config (criar, entrar, local):', sem)
            assert sem == (0, 0, 1)
            pg.fill('#iNome', 'João'); pg.click('#bLocal'); time.sleep(1)
            assert 'Aventureiros' in pg.inner_text('#ctrl')
            ctx.close()
    b.close()
print('RESULTADO', 'OK' if not erros else 'FALHOU', '| erros:', erros)
sys.exit(1 if erros else 0)

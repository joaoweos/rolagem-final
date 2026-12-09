#!/usr/bin/env python3
"""Automação do Universal LPC Spritesheet Character Generator (personagens 2D, quadros 64x64).

Subcomandos:
  catalogo [termos...] [--tipo T] [--corpo C] [--atualizar]   busca itens (nome, tipo, cores, corpos, animações)
  montar  FICHA.json --saida DIR                              monta no gerador e gera prévias SEM baixar
  baixar  FICHA.json --saida DIR                              monta de novo e baixa PNG + créditos (TXT/CSV) + JSON
  integrar --saida DIR --projeto RAIZ --pasta assets/sprites/characters --nome ladino_humano

Ficha (JSON):
  {"nome": "ladino_humano", "descricao": "...", "corpo": "male",
   "camadas": [{"tipo": "body", "item": "body", "cor": "light"},
               {"tipo": "hat", "item": "hat_hood_cloth", "cor": "charcoal"},
               {"tipo": "weapon", "item": "weapon_sword_dagger", "cor": "dagger"}]}
  "item" é o id do catálogo (ex.: hat_hood_cloth); "cor" é a variante ou a cor de recolor.
  "corpo": male | female | teen | child | muscular | pregnant.

Precisa de: playwright (mesma versão do Chromium instalado) e Pillow.
Na nuvem do Claude Code, o Chromium usa o HTTPS_PROXY do ambiente automaticamente.
"""
import argparse, datetime, json, os, pathlib, re, shutil, sys, time

URL = 'https://liberatedpixelcup.github.io/Universal-LPC-Spritesheet-Character-Generator/'
QUADRO = 64
LARGURA = 832            # 13 colunas de 64 px
ALTURA_BASE = 3456       # 54 linhas de 64 px (sem as animações "oversize")
DIRECOES = ['cima', 'esquerda', 'baixo', 'direita']   # ordem das 4 linhas de cada animação
# animação: (linha inicial, nº de linhas/direções, nº de quadros)
ANIMACOES = {
    'spellcast': (0, 4, 7), 'thrust': (4, 4, 8), 'walk': (8, 4, 9), 'slash': (12, 4, 6),
    'shoot': (16, 4, 13), 'hurt': (20, 1, 6), 'climb': (21, 1, 6), 'idle': (22, 4, 2),
    'jump': (26, 4, 5), 'sit': (30, 4, 3), 'emote': (34, 4, 3), 'run': (38, 4, 8),
    'combat_idle': (42, 4, 2), 'backslash': (46, 4, 13), 'halfslash': (50, 4, 6),
}
PADRAO = ['spellcast', 'thrust', 'walk', 'slash', 'shoot', 'hurt']
CORPOS = ['male', 'female', 'teen', 'child', 'muscular', 'pregnant']
CACHE = pathlib.Path(os.environ.get('XDG_CACHE_HOME', pathlib.Path.home() / '.cache')) / 'gerador-sprites-rpg' / 'catalogo.json'


def erro(msg):
    print('ERRO:', msg, file=sys.stderr)
    sys.exit(2)


def abrir_navegador(p):
    opts = {}
    if os.environ.get('HTTPS_PROXY'):
        opts['proxy'] = {'server': os.environ['HTTPS_PROXY'], 'bypass': 'localhost,127.0.0.1'}
    try:
        return p.chromium.launch(**opts)
    except Exception as e:
        exe = '/opt/pw-browsers/chromium'
        if os.path.exists(exe):
            return p.chromium.launch(executable_path=exe, **opts)
        raise e


def abrir_gerador(p, hash_=''):
    b = abrir_navegador(p)
    ctx = b.new_context(viewport={'width': 1400, 'height': 1000}, accept_downloads=True)
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='https://liberatedpixelcup.github.io')
    pg = ctx.new_page()
    pg.on('dialog', lambda d: d.accept())
    falhas = []
    pg.on('console', lambda m: falhas.append(m.text.split('Failed to load image:', 1)[1].strip())
          if 'Failed to load image:' in m.text else None)
    pg.goto(URL + (('#' + hash_) if hash_ else ''))
    pg.wait_for_selector('text=Current Selections', timeout=60000)
    time.sleep(3)
    return b, pg, falhas


# ---------------- catálogo ----------------
def baixar_catalogo():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, pg, _ = abrir_gerador(p)
        d = pg.evaluate("""async()=>{
          const links=[...document.querySelectorAll('link[rel=modulepreload]')].map(l=>l.href);
          const mod=async re=>{ const h=links.find(x=>re.test(x)); if(!h) throw new Error('módulo não achado: '+re); return (await import(h)).t; };
          const items=(await mod(/item-metadata/)).itemMetadata;
          const out={};
          for(const [id,v] of Object.entries(items)){
            const rc=(v.recolors||[])[0];
            out[id]={nome:v.name, tipo:v.type_name, corpos:v.required||[], anims:v.animations||[],
              variantes:v.variants||[], cores:rc?rc.variants:[], material:rc?rc.label:null,
              segueCorDoCorpo:!!v.matchBodyColor, caminho:(v.path||[]).join('/')};
          }
          return out;
        }""")
        b.close()
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    json.dump({'baixado_em': datetime.datetime.now().isoformat(timespec='seconds'), 'itens': d}, open(CACHE, 'w'), ensure_ascii=False)
    return d


def catalogo(atualizar=False):
    if not atualizar and CACHE.exists() and time.time() - CACHE.stat().st_mtime < 7 * 86400:
        return json.load(open(CACHE))['itens']
    return baixar_catalogo()


def cmd_catalogo(a):
    itens = catalogo(a.atualizar)
    termos = [t.lower() for t in a.termos]
    achados = []
    for id_, it in itens.items():
        alvo = (id_ + ' ' + it['nome'] + ' ' + it['tipo'] + ' ' + it['caminho']).lower()
        if termos and not all(t in alvo for t in termos):
            continue
        if a.tipo and it['tipo'] != a.tipo:
            continue
        if a.corpo and it['corpos'] and a.corpo not in it['corpos']:
            continue
        achados.append((id_, it))
    print(f'{len(achados)} item(ns) de {len(itens)} no catálogo')
    for id_, it in achados[:a.limite]:
        cores = it['variantes'] or it['cores']
        faltam = [x for x in PADRAO if x not in it['anims']]
        print(f"- {id_}  | tipo={it['tipo']} | nome=\"{it['nome']}\"")
        print(f"    cores/variantes ({len(cores)}): {', '.join(cores[:24])}{' …' if len(cores) > 24 else ''}")
        print(f"    corpos: {', '.join(it['corpos']) or 'todos'} | sem as animações padrão: {', '.join(faltam) or 'nenhuma'}"
              + (' | segue a cor do corpo' if it['segueCorDoCorpo'] else ''))


# ---------------- montar / baixar ----------------
def validar(ficha, itens):
    corpo = ficha.get('corpo', 'male')
    if corpo not in CORPOS:
        erro(f'corpo "{corpo}" inválido; use um de {CORPOS}')
    sel, problemas, tipos = {}, [], set()
    for c in ficha['camadas']:
        it = itens.get(c['item'])
        if not it:
            problemas.append(f"item inexistente: {c['item']} (busque com: lpc.py catalogo <termo>)")
            continue
        tipo = it['tipo']
        if c.get('tipo') and c['tipo'] != tipo:
            problemas.append(f"{c['item']} é do tipo {tipo}, não {c['tipo']}")
        if tipo in tipos:
            problemas.append(f'dois itens no mesmo tipo "{tipo}": o gerador só guarda um por tipo')
        tipos.add(tipo)
        if it['corpos'] and corpo not in it['corpos']:
            problemas.append(f"{c['item']} não existe para o corpo {corpo} (só {', '.join(it['corpos'])})")
        cor = c.get('cor', '')
        variante, recolor = '', ''
        if it['variantes']:
            if cor not in it['variantes']:
                problemas.append(f"{c['item']}: variante \"{cor}\" não existe; opções: {', '.join(it['variantes'][:30])}")
            variante = cor
        elif it['cores']:
            if cor not in it['cores']:
                problemas.append(f"{c['item']}: cor \"{cor}\" não existe; opções: {', '.join(it['cores'][:30])}")
            recolor = cor
        sel[tipo] = {'itemId': c['item'], 'subId': None, 'variant': variante, 'recolor': recolor,
                     'name': f"{it['nome']} ({cor})" if cor else it['nome']}
    if problemas:
        erro('ficha com problemas:\n  - ' + '\n  - '.join(problemas))
    return corpo, sel


def montar_no_gerador(pg, corpo, sel):
    estado = {'version': 2, 'bodyType': corpo, 'selections': sel}
    pg.evaluate('t=>navigator.clipboard.writeText(t)', json.dumps(estado))
    pg.get_by_role('button', name='Import from Clipboard (JSON)').click()
    time.sleep(4)
    pg.evaluate("navigator.clipboard.writeText('')")
    pg.get_by_role('button', name='Export to Clipboard (JSON)').click()
    time.sleep(1)
    return json.loads(pg.evaluate('navigator.clipboard.readText()'))


def conferir(sel, exp, falhas, itens):
    """Compara o que foi pedido com o que o gerador aplicou e checa as animações padrão de cada camada."""
    aplicado = exp.get('selections', {})
    avisos = []
    for tipo, s in sel.items():
        a = aplicado.get(tipo)
        if not a or a.get('itemId') != s['itemId'] or (a.get('variant') or '') != s['variant'] or (a.get('recolor') or '') != s['recolor']:
            avisos.append(f"o gerador não aplicou {s['itemId']} ({s['variant'] or s['recolor']}) em {tipo}: ficou {a}")
    for tipo in aplicado:
        if tipo not in sel:
            avisos.append(f"o gerador acrescentou sozinho {tipo} = {aplicado[tipo].get('name')}")
    compat, grandes = {}, {}
    for camada in exp.get('layers', []):
        sup = camada.get('supportedAnimations') or []
        faltam = [x for x in PADRAO if x not in sup]
        if faltam:
            compat.setdefault(camada['name'], set()).update(faltam)
        it = itens.get(camada.get('itemId'), {})
        extra = [x for x in it.get('anims', []) if x not in ANIMACOES and x not in ('watering', 'combat', '1h_slash', '1h_backslash', '1h_halfslash')]
        if extra:
            grandes[camada['name']] = sorted(set(extra))
    compat = {k: sorted(v, key=PADRAO.index) for k, v in compat.items()}
    return avisos, compat, grandes, sorted(set(falhas))


def previas(pg, saida):
    """Prévia antes de baixar: captura da página e recorte ampliado das animações padrão (de frente e de lado)."""
    from PIL import Image
    import base64, io
    pg.screenshot(path=str(saida / 'previa_pagina.png'))
    url = pg.evaluate("(()=>{const c=document.getElementById('spritesheet-preview'); return c?c.toDataURL('image/png'):null;})()")
    if not url:
        return None
    folha = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA')
    escala, linhas = 2, []
    for anim in PADRAO:
        lin0, ndir, nq = ANIMACOES[anim]
        for d in ([2, 3] if ndir == 4 else [0]):        # de frente (baixo) e de lado (direita)
            linhas.append((anim, d, nq, lin0 + (d if ndir == 4 else 0)))
    larg = 13 * QUADRO * escala
    img = Image.new('RGBA', (larg + 150, len(linhas) * QUADRO * escala), (40, 36, 48, 255))
    from PIL import ImageDraw
    dr = ImageDraw.Draw(img)
    for i, (anim, d, nq, lin) in enumerate(linhas):
        tira = folha.crop((0, lin * QUADRO, nq * QUADRO, (lin + 1) * QUADRO)).resize((nq * QUADRO * escala, QUADRO * escala), Image.NEAREST)
        fundo = Image.new('RGBA', tira.size, (200, 200, 210, 255))
        img.paste(Image.alpha_composite(fundo, tira), (150, i * QUADRO * escala))
        dr.text((8, i * QUADRO * escala + 56), f'{anim}\n{DIRECOES[d] if anim != "hurt" else "-"}', fill=(255, 240, 200, 255))
    img.save(saida / 'previa_animacoes.png')
    folha.save(saida / 'previa_folha.png')
    return folha.size


def cmd_montar(a, baixar=False):
    from playwright.sync_api import sync_playwright
    ficha = json.load(open(a.ficha))
    itens = catalogo()
    corpo, sel = validar(ficha, itens)
    saida = pathlib.Path(a.saida); saida.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b, pg, falhas = abrir_gerador(p)
        exp = montar_no_gerador(pg, corpo, sel)
        avisos, compat, grandes, faltando = conferir(sel, exp, falhas, itens)
        tam = previas(pg, saida)
        rel = {'nome': ficha['nome'], 'descricao': ficha.get('descricao', ''), 'corpo': corpo, 'url': exp.get('url'),
               'camadas': [{'tipo': t, 'item': s['itemId'], 'cor': s['variant'] or s['recolor'], 'nome': s['name']} for t, s in sel.items()],
               'avisos': avisos, 'animacoes_faltando_por_camada': compat,
               'animacoes_grandes_por_camada': grandes, 'imagens_que_o_gerador_nao_achou': faltando,
               'tamanho_previa': tam}
        if baixar:
            arquivos = {}
            for botao, nome in (('Spritesheet (PNG)', 'spritesheet.png'), ('Credits (TXT)', 'credits.txt'), ('Credits (CSV)', 'credits.csv'),
                                ('ZIP: Split by animation', 'animacoes.zip')):
                with pg.expect_download(timeout=120000) as d:
                    pg.get_by_role('button', name=botao, exact=True).click()
                d.value.save_as(saida / nome)
                arquivos[nome] = d.value.suggested_filename
            json.dump(exp, open(saida / 'gerador.json', 'w'), ensure_ascii=False, indent=1)
            from PIL import Image
            w, h = Image.open(saida / 'spritesheet.png').size
            if w % QUADRO or h % QUADRO:
                avisos.append(f'tamanho {w}x{h} não é múltiplo de {QUADRO}')
            rel.update({'arquivos': arquivos, 'png': {'largura': w, 'altura': h, 'colunas': w // QUADRO, 'linhas': h // QUADRO,
                        'quadro': f'{QUADRO}x{QUADRO}', 'area_extra_oversize': h > ALTURA_BASE}})
        b.close()
    json.dump(rel, open(saida / 'relatorio.json', 'w'), ensure_ascii=False, indent=1)
    print(json.dumps(rel, ensure_ascii=False, indent=1))
    print(f'\nPrévias: {saida}/previa_animacoes.png e {saida}/previa_pagina.png')


# ---------------- integrar ----------------
def snake(txt):
    import unicodedata
    t = unicodedata.normalize('NFKD', txt).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '_', t).strip('_')


def localizar_grandes(saida):
    """Animações "oversize" (quadros de 128 ou 192 px) ficam abaixo da grade de 64 px.
    Usa o ZIP por animação para saber o tamanho de cada uma e acha a posição comparando pixels com a folha."""
    import zipfile
    from PIL import Image, ImageChops
    zpath = saida / 'animacoes.zip'
    if not zpath.exists():
        return {}
    folha = Image.open(saida / 'spritesheet.png').convert('RGBA')
    z = zipfile.ZipFile(zpath)
    pend = {pathlib.Path(n).stem: Image.open(z.open(n)).convert('RGBA') for n in z.namelist() if n.startswith('custom/') and n.endswith('.png')}
    out, y = {}, ALTURA_BASE
    while pend and y < folha.size[1]:
        achou = None
        for nome, im in pend.items():
            w, h = im.size
            if y + h <= folha.size[1] and not ImageChops.difference(folha.crop((0, y, w, y + h)), im).getbbox():
                achou = nome; break
        if not achou:
            break
        im = pend.pop(achou); w, h = im.size; q = h // 4
        out[achou] = {'y': y, 'quadro': q, 'colunas': w // q, 'linhas': 4, 'direcoes': DIRECOES}
        y += h
    for nome, im in pend.items():
        out[nome] = {'y': None, 'quadro': im.size[1] // 4, 'aviso': 'posição não encontrada na folha; use o PNG do ZIP'}
    return out


def cmd_integrar(a):
    saida = pathlib.Path(a.saida)
    rel = json.load(open(saida / 'relatorio.json'))
    exp = json.load(open(saida / 'gerador.json'))
    if not (saida / 'spritesheet.png').exists():
        erro('rode "baixar" antes de "integrar"')
    nome = snake(a.nome or rel['nome'])
    raiz = pathlib.Path(a.projeto).resolve()
    pasta = raiz / a.pasta; pasta.mkdir(parents=True, exist_ok=True)
    png = pasta / f'{nome}.png'
    if png.exists() and not a.sobrescrever:
        erro(f'{png} já existe; use --sobrescrever para trocar')
    shutil.copyfile(saida / 'spritesheet.png', png)
    info = rel['png']
    anims = {}
    for k, (lin, nd, nq) in ANIMACOES.items():
        if (lin + nd) * QUADRO <= info['altura']:
            anims[k] = {'linha': lin, 'direcoes': DIRECOES if nd == 4 else ['unica'], 'quadros': nq}
    grandes = localizar_grandes(saida)
    licencas = sorted({l for c in exp.get('credits', []) for l in c.get('licenses', [])})
    meta = {'nome': nome, 'descricao': rel.get('descricao', ''), 'imagem': png.name, 'quadro': {'largura': QUADRO, 'altura': QUADRO},
            'grade': {'colunas': info['colunas'], 'linhas': info['linhas'], 'largura': info['largura'], 'altura': info['altura']},
            'ordem_direcoes': DIRECOES, 'animacoes': anims, 'animacoes_grandes': grandes,
            'animacoes_faltando_por_camada': rel['animacoes_faltando_por_camada'],
            'camadas': rel['camadas'], 'corpo': rel['corpo'], 'url_gerador': rel['url'], 'licencas': licencas,
            'gerado_em': datetime.date.today().isoformat()}
    json.dump(meta, open(pasta / f'{nome}.json', 'w'), ensure_ascii=False, indent=1)
    # CREDITS.md na pasta "assets" (a primeira pasta chamada assets no caminho), ou na própria pasta
    partes = pathlib.Path(a.pasta).parts
    base = raiz.joinpath(*partes[:partes.index('assets') + 1]) if 'assets' in partes else pasta
    cred = base / 'CREDITS.md'
    rel_png = os.path.relpath(png, base)
    bloco = [f'<!-- sprite:{nome} -->', f'## {nome} (`{rel_png}`)', '',
             f'Gerado em {meta["gerado_em"]} no [Universal LPC Spritesheet Character Generator]({URL}) '
             f'([montagem]({rel["url"]})). Licenças envolvidas: {", ".join(licencas)}. '
             'Arte do projeto Liberated Pixel Cup (LPC) e colaboradores; créditos completos abaixo, como o gerador exige.', '']
    for c in exp.get('credits', []):
        bloco.append(f"- `{c.get('fileName')}`: {', '.join(c.get('authors', []))}. Licenças: {', '.join(c.get('licenses', []))}."
                     + (f" Nota: {c['notes']}" if c.get('notes') else '') + (f" Links: {' '.join(c.get('urls', []))}" if c.get('urls') else ''))
    bloco += ['', f'<!-- /sprite:{nome} -->']
    texto = cred.read_text() if cred.exists() else ('# Créditos dos assets\n\n'
        'Os sprites de personagem vêm do Liberated Pixel Cup (LPC) pelo Universal LPC Spritesheet Character Generator. '
        'Eles são distribuídos sob CC-BY-SA 3.0, GPL 3.0, OGA-BY 3.0 e/ou CC-BY, conforme cada peça. '
        'Ao redistribuir o jogo, mantenha este arquivo e os créditos de cada sprite. '
        'Obras derivadas de peças CC-BY-SA/GPL precisam manter a mesma licença.\n\n'
        '- CC-BY-SA 3.0: https://creativecommons.org/licenses/by-sa/3.0/\n- GPL 3.0: https://www.gnu.org/licenses/gpl-3.0.html\n'
        '- OGA-BY 3.0: https://static.opengameart.org/OGA-BY-3.0.txt\n- CC-BY 4.0: https://creativecommons.org/licenses/by/4.0/\n')
    padrao = re.compile(rf'<!-- sprite:{re.escape(nome)} -->.*?<!-- /sprite:{re.escape(nome)} -->', re.S)
    novo = '\n'.join(bloco)
    texto = padrao.sub(lambda m: novo, texto) if padrao.search(texto) else texto.rstrip() + '\n\n' + novo + '\n'
    cred.write_text(texto)
    print(json.dumps({'png': str(png), 'metadados': str(pasta / f'{nome}.json'), 'creditos': str(cred),
                      'grade': meta['grade'], 'quadro': '64x64', 'licencas': licencas}, ensure_ascii=False, indent=1))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    c = sub.add_parser('catalogo'); c.add_argument('termos', nargs='*'); c.add_argument('--tipo'); c.add_argument('--corpo')
    c.add_argument('--atualizar', action='store_true'); c.add_argument('--limite', type=int, default=40)
    for n in ('montar', 'baixar'):
        m = sub.add_parser(n); m.add_argument('ficha'); m.add_argument('--saida', required=True)
    i = sub.add_parser('integrar'); i.add_argument('--saida', required=True); i.add_argument('--projeto', default='.')
    i.add_argument('--pasta', default='assets/sprites/characters'); i.add_argument('--nome'); i.add_argument('--sobrescrever', action='store_true')
    a = ap.parse_args()
    if a.cmd == 'catalogo': cmd_catalogo(a)
    elif a.cmd == 'montar': cmd_montar(a)
    elif a.cmd == 'baixar': cmd_montar(a, baixar=True)
    else: cmd_integrar(a)


if __name__ == '__main__':
    main()

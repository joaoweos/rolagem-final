import time
from playwright.sync_api import sync_playwright
three=open('../game/node_modules/three/build/three.min.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1000,'height':900})
    pg.on('pageerror', lambda e: print('PAGEERR',e))
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1)
    pg.evaluate("""(()=>{
      const G={ents:{}}; let n=0; const rk=Object.keys(RACAS), ck=Object.keys(CLASSES);
      const rows=[];
      rk.forEach((r,i)=>{ const c=ck[i%ck.length]; const id='p'+(n++); G.ents[id]={id,lado:'jog',nome:r,raca:r,classe:c,pele:RACAS[r].pele[0]}; rows.push(['neutro','bravo','feliz','medo'].map(e=>Retrato.de(id,e,G).img)); });
      ck.forEach((c,i)=>{ const id='q'+(n++)+'x'; G.ents[id]={id,lado:'jog',nome:c,raca:'humano',classe:c,pele:'#c68a5e'}; rows.push([Retrato.de(id,'neutro',G).img]); });
      const mons=['esqueleto','zumbi','carnical','cavaleiro','lich','kobold','xama','guarda','dragao','cultista','homem_peixe','fanatico','sacerdotisa','coisa'];
      const mrow=mons.map(m=>{ const id='m'+(n++); G.ents[id]={id,lado:'ini',nome:m,modelo:m}; return Retrato.de(id,'bravo',G).img; });
      const npcs=['npc:tobias','npc:pip','npc:marina','npc:mineiro'].map(k=>Retrato.de(k,'medo',G).img);
      document.body.innerHTML='<div id=g style="background:#111;padding:8px;display:flex;flex-wrap:wrap;gap:4px;width:980px"></div>';
      const g=document.getElementById('g');
      const add=src=>{ const im=document.createElement('img'); im.src=src; im.style.cssText='width:64px;height:64px;image-rendering:pixelated'; g.appendChild(im); };
      rows.forEach(r=>r.forEach(add)); mrow.forEach(add); npcs.forEach(add);
    })()""")
    time.sleep(.5); pg.screenshot(path='retratos.png', full_page=True)
    b.close()

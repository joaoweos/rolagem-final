# Galeria dos modelos 3D: todas as raças x classes e os inimigos humanoides.
# Uso (de dentro de tests/, com `npm run dev` ligado): python3 galeria.py [prefixo]
import sys, time
from playwright.sync_api import sync_playwright
pref=sys.argv[1] if len(sys.argv)>1 else 'galeria'
three=open('../node_modules/three/build/three.min.js').read()
JS=r"""
(([modo,giro])=>{
  const TW=120, TH=156, Z=1;         // quadro em pixels (a cena do jogo roda na resolução da tela)
  const ren=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:false}); ren.setPixelRatio(1); ren.setSize(TW,TH,false);
  const cena=new THREE.Scene(); cena.background=new THREE.Color('#2a2430');
  cena.add(new THREE.HemisphereLight(0xb8bce0,0x3a2a30,.95)); const d=new THREE.DirectionalLight(0xfff0e0,.55); d.position.set(-4,10,6); cena.add(d);
  const chao=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshLambertMaterial({color:'#3a3238'})); chao.rotation.x=-Math.PI/2; cena.add(chao);
  const itens=[];
  if(modo==='jog'){
    Object.keys(RACAS).forEach((r,i)=>Object.keys(CLASSES).forEach((c,j)=>itens.push({lado:'jog',raca:r,classe:c,id:'p'+'x'.repeat(i+j),pele:RACAS[r].pele[0],lin:i,col:j,rot:RACAS[r].nome+' '+CLASSES[c].nome})));
  } else {
    Object.keys(INIMIGOS).filter(k=>!['dragao','coisa','tentaculo','urna','fole','runa'].includes(INIMIGOS[k].modelo)).forEach((k,n)=>itens.push(Object.assign({},INIMIGOS[k],{aliadoKey:k,lin:Math.floor(n/8),col:n%8,rot:INIMIGOS[k].nome})));
  }
  const cols=8, linhas=Math.max(...itens.map(x=>x.lin))+1;
  const out=document.createElement('canvas'); out.width=cols*TW*Z; out.height=linhas*(TH*Z+16);
  const cx=out.getContext('2d'); cx.imageSmoothingEnabled=false; cx.fillStyle='#15121a'; cx.fillRect(0,0,out.width,out.height);
  const cam=new THREE.PerspectiveCamera(36,TW/TH,.1,60);
  itens.forEach(e=>{
    const m=e.lado==='jog'?RF.Render._modelos.jogador(e):RF.Render._modelos.inimigo(e);
    m.g.rotation.y=giro; cena.add(m.g);
    const h=Math.max(1.75,m.altura), dist=h*2.6, ang=.82;
    cam.position.set(0,h*.5+Math.sin(ang)*dist,Math.cos(ang)*dist); cam.lookAt(0,h*.5,0);
    ren.render(cena,cam);
    const x=e.col*TW*Z, y=e.lin*(TH*Z+16);
    cx.drawImage(ren.domElement,x,y,TW*Z,TH*Z);
    cx.fillStyle='#cfc6b8'; cx.font='11px sans-serif'; cx.fillText(e.rot,x+4,y+TH*Z+12);
    cena.remove(m.g);
  });
  return out.toDataURL();
})
"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1400,'height':900})
    erros=[]; pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg.goto('http://localhost:8765/index.html'); time.sleep(1.2)
    pg.evaluate("window.RF=window.RF||{}; RF.Render=Render")
    import base64
    for modo,giro,suf in [('jog',.45,'jog'),('jog',2.6,'jog_costas'),('ini',-1.1,'ini')]:
        url=pg.evaluate(JS,[modo,giro])
        open(f'{pref}_{suf}.png','wb').write(base64.b64decode(url.split(',')[1]))
        print('ok',f'{pref}_{suf}.png')
    print('\n'.join(erros) or 'sem erros')
    b.close()

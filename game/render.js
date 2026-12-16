// ===== Visual 3D: low-poly em blocos, renderizado na resolução da tela =====
'use strict';
const Render = (()=>{
  const R={};
  let renderer, scene, cam, sala=null, salaId=-1, wrap, canvas, overlay, fadeEl, tipoSala='';
  let luzes=[], particulas=null, tempo=0, shake=0, focoAlvo=new THREE.Vector3(), focoAtual=new THREE.Vector3(), distAlvo=14, distAtual=14, modoCam='sala';
  const atores={}; // id -> {g, partes, mats, alvo:[x,z], anim, label}
  const projeteis=[];
  const linhas={};
  let tema=AVENTURAS.cripta.tema;
  const raycaster=new THREE.Raycaster(); const chaoPlano=new THREE.Plane(new THREE.Vector3(0,1,0),0);

  const matCache={};
  const M=(cor,o)=>{ const k=cor+JSON.stringify(o||{}); if(!matCache[k]) matCache[k]=new THREE.MeshLambertMaterial(Object.assign({color:cor},o||{})); return matCache[k]; };
  const MT=(cor,t)=>{ const k=cor+'|'+t; if(!matCache[k]) matCache[k]=new THREE.MeshLambertMaterial({color:cor,map:texPadrao(t)}); return matCache[k]; };
  const box=(w,h,d,mat)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  const cil=(rt,rb,h,mat,seg)=>new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||8),mat);
  const add=(p,m,x,y,z)=>{m.position.set(x||0,y||0,z||0);p.add(m);return m;};

  R.init=(el,ov)=>{
    wrap=el; overlay=ov;
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
    renderer.setPixelRatio(1);
    canvas=renderer.domElement; canvas.className='cena3d'; wrap.insertBefore(canvas,wrap.firstChild);
    fadeEl=document.createElement('div'); fadeEl.style.cssText='position:absolute;inset:0;background:#050406;opacity:0;transition:opacity .35s;pointer-events:none'; wrap.insertBefore(fadeEl,canvas.nextSibling);
    scene=new THREE.Scene();
    cam=new THREE.PerspectiveCamera(36,1,.1,120);
    scene.add(new THREE.HemisphereLight(0xb8bce0,0x3a2a30,.95));
    const dir=new THREE.DirectionalLight(0xfff0e0,.55); dir.position.set(-4,10,6); scene.add(dir);
    window.addEventListener('resize',redimensionar); redimensionar();
    canvas.addEventListener('pointerdown',toque);
    requestAnimationFrame(loop);
  };
  function redimensionar(){
    const w=wrap.clientWidth||300, h=wrap.clientHeight||200;
    // resolução nativa da tela (até 2x no celular), limitada a ~2 milhões de pixels
    let dpr=Math.min(2,window.devicePixelRatio||1); const tetoPx=2.1e6; if(w*h*dpr*dpr>tetoPx) dpr=Math.sqrt(tetoPx/(w*h));
    renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false);
    cam.aspect=w/h; cam.updateProjectionMatrix();
  }
  R.redimensionar=redimensionar;

  // ---------- personagens ----------
  // Bonecos de blocos com cabeça grande, para raça e classe lerem bem em baixa resolução.
  // Partes animadas pelo loop: pernae/pernad, bracoe/bracod, cabeca, cauda, asae/asad.
  // ---------- texturas em pixel ----------
  // Padrões em tons de cinza que multiplicam a cor da peça (a cor continua no material, então
  // piscar, esconder na roleta e estilhaçar funcionam como antes). Densidade fixa: 32 px por unidade.
  const texCache={}, DENS=2; // 16 px por repetição, 2 repetições por unidade
  function texPadrao(tipo){
    if(texCache[tipo]) return texCache[tipo];
    const N=16, c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d');
    let s=tipo.length*977+tipo.charCodeAt(0)*31; const r=()=>(s=s*16807%2147483647)/2147483647;
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){
      let v=1;
      if(tipo==='pano') v=.9+((i+j)%2?.04:0)-(j%8===7?.09:0)-(i%8===0&&j%8<6?.04:0)+(r()-.5)*.05;
      else if(tipo==='couro') v=.86+(r()-.5)*.14-((j%8===0||j%8===7)&&i%2===0?.16:0);
      else if(tipo==='metal') v=.8+.2*Math.max(0,1-Math.abs(((i+j)%16)-5)/3)-(j%8===7?.18:0)+(i%8===3&&j%8===2?.2:0)-(i%8===4&&j%8===3?.12:0);
      else if(tipo==='cabelo') v=.97-[0,.12,.05,.16,.02,.1,.04,.14][i%8]+(r()-.5)*.06-(j%5===4&&i%3===0?.08:0);
      else if(tipo==='madeira') v=.84+.09*Math.sin(j*1.5+Math.sin(i*.6)*1.4)+(r()-.5)*.05;
      else if(tipo==='pele') v=.97+(r()-.5)*.04;
      const g=Math.round(255*Math.max(0,Math.min(1,v))); x.fillStyle='rgb('+g+','+g+','+g+')'; x.fillRect(i,j,1,1);
    }
    const t=new THREE.CanvasTexture(c); t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestMipmapLinearFilter; t.wrapS=t.wrapT=THREE.RepeatWrapping;
    return texCache[tipo]=t;
  }
  // caixa com UV no tamanho real: o padrão tem a mesma densidade em peças grandes e pequenas
  function caixaUV(w,h,d,mat){
    const g=new THREE.BoxGeometry(w,h,d), uv=g.attributes.uv, dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]], o=Math.random()*4;
    for(let f=0;f<6;f++) for(let k=0;k<4;k++){ const i=f*4+k; uv.setXY(i,uv.getX(i)*dims[f][0]*DENS+o,uv.getY(i)*dims[f][1]*DENS+o*.7); }
    return new THREE.Mesh(g,mat);
  }
  // rosto em pixel 16×16 no lado da frente da cabeça (cor de verdade; o material fica branco)
  const rostoCache={};
  function texRosto(o){
    const cap=o.capacete||'cabelo', temCabelo=!o.semCabelo&&(cap==='cabelo'||(['chapeu_mago','chapeu_pena','coroa'].includes(cap)&&o.cabelo));
    const tipo=o.costelas?'caveira':(o.bracosFrente&&o.curvado)?'zumbi':'';
    const k=[o.pele,temCabelo?o.cabelo||'#3a2a1c':'',o.olhosBrilham?'b':(o.olhosCor||''),tipo,!!o.sobrancelha,!!o.focinho,!!o.barba,!!o.pintura].join('|'); if(rostoCache[k]) return rostoCache[k];
    const N=16, c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d');
    const base=new THREE.Color(o.pele||'#d8a880');
    const tom=(f,mix,amt)=>{ const q=base.clone(); if(mix) q.lerp(new THREE.Color(mix),amt); q.multiplyScalar(f); return '#'+q.getHexString(); };
    const P=(i,j,cor,w,h)=>{ x.fillStyle=cor; x.fillRect(i,j,w||1,h||1); };
    P(0,0,tom(1),N,N); P(0,0,tom(.9),1,N); P(N-1,0,tom(.9),1,N); P(0,N-2,tom(.88),N,2); P(2,1,tom(1.06),N-4,2);
    const escuro='#161012';
    if(tipo==='caveira'){
      P(2,5,escuro,4,4); P(10,5,escuro,4,4); P(3,4,escuro,2,1); P(11,4,escuro,2,1); P(7,9,escuro,2,2);
      P(4,12,escuro,8,1); for(let i=4;i<12;i++) P(i,13,i%2?'#3a3430':tom(1.05)); P(4,14,escuro,8,1);
    } else {
      if(temCabelo){ const hc=o.cabelo||'#3a2a1c'; P(0,0,hc,N,2); for(let i=0;i<N;i++) if(i%4!==2) P(i,2,hc); P(0,3,hc,1,3); P(N-1,3,hc,1,3); }
      const sob=o.cabelo&&temCabelo?new THREE.Color(o.cabelo).multiplyScalar(.75).getStyle():tom(.55);
      if(o.sobrancelha){ P(2,4,sob,5,2); P(9,4,sob,5,2); } else { P(3,4,sob,4,1); P(9,4,sob,4,1); }
      if(o.olhosBrilham){ P(3,6,escuro,4,3); P(9,6,escuro,4,3); }
      else { const iris=o.olhosCor||'#3a2618';
        [[3,6],[10,6]].forEach(([ex,ey])=>{ P(ex,ey,escuro,3,1); P(ex,ey+1,'#f4efe6'); P(ex+1,ey+1,iris); P(ex+2,ey+1,escuro); P(ex,ey+2,tom(.8)); P(ex+1,ey+2,iris); P(ex+2,ey+2,tom(.8)); }); }
      if(!o.focinho){
        P(7,10,tom(.82),2,1); P(7,9,tom(.92),2,1);
        if(tipo==='zumbi'){ P(5,12,'#3a2420',4,1); P(9,13,'#3a2420',2,1); P(9,2,escuro,5,1); [9,11,13].forEach(i=>P(i,1,escuro)); }
        else { P(6,12,tom(.55,'#8a2a2a',.45),4,1); P(5,11,tom(.75)); P(10,11,tom(.75)); }
        if(!o.barba&&!tipo&&!o.pintura){ P(2,10,tom(1,'#ff5a5a',.28),2,1); P(12,10,tom(1,'#ff5a5a',.28),2,1); }
      }
    }
    const t=new THREE.CanvasTexture(c); t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestFilter; t.generateMipmaps=false;
    return rostoCache[k]=t;
  }
  // caixa com quinas em degrau (três caixas cruzadas): menos quadrada, ainda no estilo em blocos
  function degrau(pai,w,h,d,r,mat,x,y,z,frente){
    add(pai,caixaUV(w,h-2*r,d-2*r,mat),x,y,z); add(pai,caixaUV(w-2*r,h,d-2*r,mat),x,y,z);
    const m=frente?new THREE.Mesh(new THREE.BoxGeometry(w-2*r,h-2*r,d),[mat,mat,mat,mat,frente,mat]):caixaUV(w-2*r,h-2*r,d,mat);
    return add(pai,m,x,y,z);
  }
  function humanoide(o){
    const g=new THREE.Group(), p={}, mats=[];
    const mat=(c,t)=>{const m=new THREE.MeshLambertMaterial(t?{color:c,map:texPadrao(t)}:{color:c}); mats.push(m); return m;};
    const brilho=c=>new THREE.MeshBasicMaterial({color:c});
    const mPele=mat(o.pele,'pele'), mCorpo=mat(o.corpo,'pano'), mPernas=mat(o.pernas||o.corpo,'pano'), mDet=mat(o.detalhe||o.corpo,'pano'), mEsc=mat('#1c1714','couro');
    const mCabelo=mat(o.cabelo||'#3a2a1c','cabelo'), mCouro=mat('#5a3a22','couro'), mMadeira=MT('#6a4a2a','madeira'), mAco=MT('#d9dde2','metal'), mOuro=M('#e2c04a',{emissive:'#3a2a00'});
    const L=o.largura||1, bl=o.bracoLongo||1;
    // pernas e pés
    ['e','d'].forEach((s,i)=>{ const piv=new THREE.Group(); piv.position.set((i?.12:-.12)*L,.55,0); g.add(piv);
      add(piv,caixaUV(.19*L,.44,.2,mPernas),0,-.22,0);
      if(o.pesDescalcos){ add(piv,caixaUV(.2*L,.1,.3,mPele),0,-.5,.04); [-.06,0,.06].forEach(dx=>add(piv,caixaUV(.05,.05,.05,mPele),dx*L,-.53,.2)); }
      else { add(piv,caixaUV(.22*L,.14,.29,mEsc),0,-.48,.04); add(piv,caixaUV(.23*L,.035,.3,M('#0c0a09')),0,-.54,.04); add(piv,caixaUV(.21*L,.06,.22,mEsc),0,-.38,0); }
      p['perna'+s]=piv; });
    // tronco
    if(o.manto) add(g,cil(.27*L,.44*L,.62,mCorpo,8),0,.31,0);
    if(o.saia) add(g,cil(.29*L,.37*L,.32,mCorpo,8),0,.4,0);
    degrau(g,.52*L,.6,.32,.035,mCorpo,0,.8,0);
    if(!o.costelas&&!o.manto){ add(g,caixaUV(.3,.05,.3,mDet),0,1.085,0); if(!o.tabardo&&!o.simbolo&&!o.faixa&&!o.pelica) add(g,caixaUV(.06,.22,.02,mDet),0,.97,.165); }
    add(g,caixaUV(.55*L,.08,.35,o.cinto?mat(o.cinto,'couro'):mEsc),0,.54,0); if(!o.costelas) add(g,caixaUV(.1,.08,.02,mOuro),0,.54,.18);
    add(g,caixaUV(.16,.08,.16,mPele),0,1.13,0); // pescoço
    if(o.tabardo) add(g,caixaUV(.3*L,.56,.02,mDet),0,.74,.17);
    if(o.simbolo){ add(g,caixaUV(.13*L,.05,.02,mOuro),0,.9,.185); add(g,caixaUV(.05,.16,.02,mOuro),0,.89,.185); }
    if(o.faixa){ const f=add(g,caixaUV(.08,.72,.02,mDet),0,.82,.17); f.rotation.z=.62; }
    if(o.bolsas){ add(g,caixaUV(.1,.1,.07,mCouro),.17*L,.5,.19); add(g,caixaUV(.08,.09,.07,mCouro),-.19*L,.5,.18); }
    if(o.costelas){ for(let k=0;k<3;k++) add(g,caixaUV(.5*L,.04,.33,mEsc),0,.72+k*.13,0); }
    if(o.ombreiras){ const mo=mat(o.ombreiras,'metal'); [-1,1].forEach(sx=>{ add(g,caixaUV(.24,.12,.32,mo),.36*L*sx,1.1,0); add(g,caixaUV(.2,.06,.28,mo),.36*L*sx,1.02,0); }); }
    if(o.pelica){ const mp=mat(o.pelica,'cabelo'); add(g,caixaUV(.62*L,.12,.4,mp),0,1.1,-.01); [-1,1].forEach(sx=>add(g,caixaUV(.16,.14,.2,mp),.3*L*sx,1.14,.06)); add(g,caixaUV(.4*L,.3,.06,mp),0,.96,-.18); }
    // braços
    ['e','d'].forEach((s,i)=>{ const piv=new THREE.Group(); piv.position.set((i?.34:-.34)*L,1.06,0); g.add(piv);
      add(piv,caixaUV(.15,.46*bl,.16,o.bracosNus?mPele:mCorpo),0,-.22*bl,0);
      if(o.bracadeiras) add(piv,caixaUV(.17,.13,.18,mCouro),0,-.37*bl,0);
      if(!o.bracosNus&&!o.bracadeiras&&!o.costelas) add(piv,caixaUV(.165,.06,.175,mDet),0,-.41*bl,0);
      const tm=o.maoGrande?.19:.14; add(piv,caixaUV(tm,tm*.9,tm,mPele),0,-.5*bl,0); add(piv,caixaUV(tm*.35,tm*.45,tm*.4,mPele),(i?-1:1)*tm*.55,-.47*bl,tm*.2);
      p['braco'+s]=piv; });
    // cabeça (frente em z=.2, topo em y=.21)
    const cab=new THREE.Group(); cab.position.set(0,1.35,0); g.add(cab); p.cabeca=cab;
    const ce=o.cabecaEsc||1; cab.scale.set(ce,ce,ce); cab.position.y+=.21*(ce-1);
    const mRosto=new THREE.MeshLambertMaterial({color:'#ffffff',map:texRosto(o)}); mats.push(mRosto);
    degrau(cab,.44,.42,.4,.03,mPele,0,0,0,mRosto);
    const corOlho=o.olhosBrilham||o.olhosCor;
    const mOlho=corOlho?brilho(corOlho):M('#141012');
    if(o.olhosBrilham){ add(cab,caixaUV(.07,.08,.02,mOlho),-.1,.03,.205); add(cab,caixaUV(.07,.08,.02,mOlho),.1,.03,.205); }
    if(o.sobrancelha) add(cab,caixaUV(.36,.06,.04,M('#2a1f18')),0,.11,.21);
    if(o.nariz) add(cab,caixaUV(.11,.12,.1,mPele),0,-.04,.25);
    if(o.pintura){ const mt=mat(o.pintura); add(cab,caixaUV(.07,.12,.02,mt),-.1,-.08,.205); add(cab,caixaUV(.07,.12,.02,mt),.1,-.08,.205); }
    if(o.focinho){ add(cab,caixaUV(.26,.18,.24,mPele),0,-.08,.28); add(cab,caixaUV(.05,.04,.02,M('#141012')),-.06,-.03,.405); add(cab,caixaUV(.05,.04,.02,M('#141012')),.06,-.03,.405); }
    if(o.barba==='grande'){ add(cab,caixaUV(.46,.34,.14,mCabelo),0,-.2,.18); add(cab,caixaUV(.26,.14,.12,mCabelo),0,-.42,.17); add(cab,caixaUV(.3,.06,.05,mCabelo),0,-.05,.23); }
    else if(o.barba) add(cab,caixaUV(.42,.24,.1,mCabelo),0,-.18,.18);
    if(o.presas){ add(cab,caixaUV(.05,.09,.05,M('#f2ead8')),-.1,-.12,.215); add(cab,caixaUV(.05,.09,.05,M('#f2ead8')),.1,-.12,.215); }
    if(o.orelhas){ const [h,ang,x]=o.orelhas==='longas'?[.32,1.05,.3]:o.orelhas==='pequenas'?[.14,.7,.24]:[.2,.75,.26];
      [-1,1].forEach(sx=>{ const e=add(cab,caixaUV(.05,h,.09,mPele),x*sx,.05,0); e.rotation.z=-ang*sx; }); }
    if(o.chifres==='grandes'){ const mc=M('#2a1f1f'); [-1,1].forEach(sx=>{ const b=add(cab,caixaUV(.09,.18,.09,mc),.15*sx,.3,.02); b.rotation.z=-.35*sx; const t=add(cab,new THREE.Mesh(new THREE.ConeGeometry(.05,.22,5),mc),.22*sx,.44,-.06); t.rotation.set(-.7,0,-.6*sx); }); }
    else if(o.chifres){ const mc=M('#2a1f1f'); [-1,1].forEach(sx=>{ const c=add(cab,new THREE.Mesh(new THREE.ConeGeometry(.05,.22,5),mc),.13*sx,.3,0); c.rotation.z=-.35*sx; }); }
    if(o.espinhos){ const me=M('#e8dcb8'); [[.27,-.02],[.22,-.14],[.13,-.23]].forEach(([y,z])=>{ const c=add(cab,new THREE.Mesh(new THREE.ConeGeometry(.045,.16,4),me),0,y,z); c.rotation.x=-.6; }); }
    const cap=o.capacete||'cabelo';
    const temChapeu=['chapeu_mago','chapeu_pena','coroa'].includes(cap);
    if(!o.semCabelo&&(cap==='cabelo'||(temChapeu&&o.cabelo))){
      if(cap==='cabelo'){ if(o.cabeloSelvagem){ add(cab,caixaUV(.48,.16,.44,mCabelo),0,.27,-.01); [-.14,0,.14].forEach((x,k)=>{ const t=add(cab,caixaUV(.1,.14,.1,mCabelo),x,.38,-.06-k%2*.06); t.rotation.z=x*-2; }); }
        else add(cab,caixaUV(.46,.12,.42,mCabelo),0,.24,-.01); }
      add(cab,caixaUV(.46,o.cabeloLongo?.56:.3,.08,mCabelo),0,o.cabeloLongo?-.07:.06,-.2);
      if(o.cachos) [[-.18,.25,.1],[.18,.25,.1],[-.24,.1,-.05],[.24,.1,-.05],[0,.3,.02]].forEach(([x,y,z])=>add(cab,caixaUV(.13,.13,.13,mCabelo),x,y,z));
      if(o.tufos) [-1,1].forEach(sx=>add(cab,caixaUV(.12,.2,.2,mCabelo),.26*sx,.02,-.06));
      if(o.cabeloSelvagem) add(cab,caixaUV(.08,.3,.08,mCabelo),.12,-.12,-.24);
    }
    if(cap==='elmo'||cap==='elmo_dourado'){ const mh=mat(cap==='elmo'?'#9aa4b1':'#d8b84a','metal');
      add(cab,caixaUV(.5,.14,.46,mh),0,.26,0); [-1,1].forEach(sx=>add(cab,caixaUV(.06,.38,.46,mh),.25*sx,.04,0)); add(cab,caixaUV(.5,.42,.06,mh),0,.04,-.23);
      add(cab,caixaUV(.5,.07,.05,mh),0,.17,.22); add(cab,caixaUV(.05,.15,.04,mh),0,.06,.225);
      if(cap==='elmo_dourado') add(cab,caixaUV(.07,.24,.36,mat('#c23b30')),0,.43,-.04); else add(cab,caixaUV(.08,.08,.3,mh),0,.36,-.02); }
    if(cap==='elmo_escuro'){ const mh=mat('#2a2a33','metal'); add(cab,caixaUV(.5,.48,.46,mh),0,.03,0); add(cab,caixaUV(.38,.06,.02,M('#0b0b0f')),0,.04,.235);
      if(o.olhosBrilham){ add(cab,caixaUV(.07,.04,.02,brilho(o.olhosBrilham)),-.09,.04,.24); add(cab,caixaUV(.07,.04,.02,brilho(o.olhosBrilham)),.09,.04,.24); } }
    if(cap.indexOf('capuz')===0){ const cc=cap==='capuz_claro'?'#efe6cf':cap==='capuz_verde'?'#3d5a2c':cap==='capuz_escuro'?'#24201c':cap==='capuz_culto'?(o.capuzCor||'#24403f'):'#333'; const mh=mat(cc,'pano');
      add(cab,caixaUV(.52,.1,.48,mh),0,.27,-.01); [-1,1].forEach(sx=>add(cab,caixaUV(.06,.46,.46,mh),.26*sx,.03,-.01)); add(cab,caixaUV(.52,.5,.08,mh),0,.02,-.23);
      add(cab,caixaUV(.52,.07,.06,mh),0,.24,.23); const pt=add(cab,caixaUV(.18,.16,.18,mh),0,.2,-.31); pt.rotation.x=.5;
      add(g,caixaUV(.6*L,.1,.38,mh),0,1.12,0);
      if(cap==='capuz_culto') add(cab,caixaUV(.4,.38,.02,M('#0e0c0b')),0,0,.21); }
    if(o.lenco){ add(cab,caixaUV(.46,.16,.05,mDet),0,-.11,.2); const n=add(cab,caixaUV(.08,.26,.04,mDet),.12,-.14,-.27); n.rotation.z=.25; }
    if(cap==='chapeu_mago'){ const mh=mat(o.corpo); add(cab,cil(.4,.4,.04,mh,10),0,.24,0); add(cab,cil(.25,.25,.06,mDet,8),0,.28,0); const cone=add(cab,new THREE.Mesh(new THREE.ConeGeometry(.24,.62,8),mh),0,.56,-.03); cone.rotation.z=.15; }
    if(cap==='chapeu_pena'){ const mh=mat('#2b2a3a'); add(cab,cil(.4,.4,.04,mh,10),0,.24,0); add(cab,cil(.22,.24,.18,mh,10),0,.34,0); const pena=add(cab,caixaUV(.04,.4,.09,mat('#e8c35a')),.2,.44,-.06); pena.rotation.z=-.5; }
    if(cap==='coroa'){ add(cab,caixaUV(.48,.08,.46,mOuro),0,.25,0); [-.16,0,.16].forEach(x=>add(cab,caixaUV(.07,.13,.07,mOuro),x,.34,.2)); }
    if(cap==='penas'){ [-.18,-.06,.06,.18].forEach((x,k)=>{ const f=add(cab,caixaUV(.05,.32,.04,mat(['#d8452c','#e8c35a','#3a8a6a','#d8452c'][k])),x,.36,-.06); f.rotation.z=x*-2; }); }
    if(cap==='panela'){ add(cab,cil(.28,.24,.18,M('#5a5a60'),10),0,.3,0); add(cab,caixaUV(.32,.03,.04,M('#3a3a40')),.28,.28,0); }
    if(cap==='coral'){ [-.18,-.06,.06,.18].forEach((x,k)=>add(cab,caixaUV(.06,.26+k%2*.16,.06,M('#e07a6a')),x,.36,-.06)); }
    if(cap==='crista'){ add(cab,caixaUV(.05,.26,.44,mDet),0,.3,-.02); }
    if(cap==='mascara'){ add(cab,caixaUV(.36,.36,.02,M('#e8e2d2')),0,0,.215); add(cab,caixaUV(.52,.5,.46,mat(o.capuzCor||'#1f3a3a')),0,.04,-.04); }
    // costas
    if(o.capa){ const cp=add(g,caixaUV(.5*L,.82,.05,mat(o.capa)),0,.7,-.2); cp.rotation.x=.1; }
    if(o.aljava){ const q=add(g,caixaUV(.15,.48,.14,mCouro),.13,.88,-.24); q.rotation.z=-.3; [[-.03,'#e8e2d2'],[.03,'#c23b30']].forEach(([dx,c])=>add(q,caixaUV(.05,.12,.05,M(c)),dx,.3,0)); }
    if(o.cauda){ const t=add(g,cil(.035,.09,.65,mPele,5),0,.5,-.3); t.rotation.x=-1.1; p.cauda=t; if(o.cauda==='ponta'){ const e=add(t,caixaUV(.13,.13,.03,mPele),0,.36,0); e.rotation.z=.78; } }
    if(o.asas){ const ma=mat(o.asaCor||'#7a3a2a'); const a1=add(g,caixaUV(.5,.35,.03,ma),-.35,1.0,-.2); a1.rotation.y=.5; const a2=add(g,caixaUV(.5,.35,.03,ma),.35,1.0,-.2); a2.rotation.y=-.5; p.asae=a1; p.asad=a2; }
    // armas (presas à mão: o ataque gira o braço direito e a arma acompanha)
    const my=-.5*bl;
    const punho=(br,rx,rz)=>{ const q=new THREE.Group(); q.position.set(0,my,.02); q.rotation.set(rx||0,0,rz||0); br.add(q); return q; };
    const arma=o.arma;
    if(arma==='espada'){ const q=punho(p.bracod,1.25); add(q,caixaUV(.07,.78,.035,mAco),0,.47,0); add(q,caixaUV(.26,.05,.08,M('#8a6a2a')),0,.07,0); add(q,caixaUV(.05,.14,.05,mCouro),0,-.02,0); add(q,caixaUV(.07,.07,.07,M('#8a6a2a')),0,-.11,0); }
    if(arma==='machado'){ const q=punho(p.bracod,1.0); add(q,cil(.035,.035,1.2,mMadeira,5),0,.25,0); add(q,caixaUV(.05,.36,.3,M('#c8ccd2')),0,.7,.17); add(q,caixaUV(.05,.14,.12,M('#c8ccd2')),0,.7,-.08); add(q,caixaUV(.07,.06,.07,mCouro),0,.48,0); }
    if(arma==='cajado'){ const q=punho(p.bracod,0); add(q,cil(.035,.045,1.7,mMadeira,5),0,.35,0); add(q,new THREE.Mesh(new THREE.IcosahedronGeometry(.11,0),brilho(o.orbe||'#8fd0ff')),0,1.26,0); [-1,1].forEach(sx=>{ const f=add(q,caixaUV(.03,.2,.03,mDet),.07*sx,1.18,0); f.rotation.z=-.4*sx; }); }
    if(arma==='maca'){ const q=punho(p.bracod,1.1); add(q,caixaUV(.05,.44,.05,mMadeira),0,.16,0); add(q,new THREE.Mesh(new THREE.IcosahedronGeometry(.11,0),M('#b8bcc2')),0,.42,0); const fl=add(q,caixaUV(.22,.08,.08,M('#b8bcc2')),0,.42,0); fl.rotation.y=.78; }
    if(arma==='adaga'||arma==='alaude'){ [p.bracod,p.bracoe].forEach((br,k)=>{ if(k&&arma==='alaude') return; const q=punho(br,1.3); add(q,caixaUV(.05,arma==='alaude'?.6:.36,.03,mAco),0,arma==='alaude'?.36:.23,0); add(q,caixaUV(.16,.04,.06,M('#8a6a2a')),0,.04,0); }); }
    if(arma==='alaude'){ const l=add(g,caixaUV(.32,.38,.1,M('#a8743a')),-.06,.8,-.25); l.rotation.z=.5; add(l,caixaUV(.09,.09,.01,M('#2a1a10')),0,.02,-.055); const b=add(g,caixaUV(.06,.42,.05,M('#5a3a1a')),.12,1.12,-.26); b.rotation.z=.5; }
    if(arma==='lanca'||arma==='lanca_coral'){ const q=punho(p.bracod,.12); add(q,cil(.028,.028,1.8,M(arma==='lanca'?'#6a4a2a':'#e07a6a'),5),0,.45,0); add(q,new THREE.Mesh(new THREE.ConeGeometry(.07,.24,5),mAco),0,1.46,0); }
    if(arma==='arco'){ const q=punho(p.bracoe,0); const arco=new THREE.Group(); arco.position.set(-.04,.1,.16); arco.rotation.y=-1.05; q.add(arco);
      const a=new THREE.Mesh(new THREE.TorusGeometry(.5,.045,4,12,Math.PI),M('#8a6a32')); a.rotation.z=Math.PI/2; add(arco,a,.46,0,0); add(arco,caixaUV(.015,1,.015,M('#e8e2d2')),.46,0,0); add(arco,caixaUV(.09,.14,.09,mCouro),-.04,0,0); }
    if(arma==='garras'){ ['e','d'].forEach(s=>[-.05,0,.05].forEach(x=>add(p['braco'+s],caixaUV(.025,.14,.025,M('#2a2420')),x,my-.14,.05))); }
    if(o.escudo){ const q=punho(p.bracoe,0); add(q,caixaUV(.07,.54,.46,mDet),-.1,.14,.06); add(q,caixaUV(.08,.1,.1,M('#cfd3d8')),-.14,.14,.06);
      if(o.emblema){ const me=mat(o.emblema); add(q,caixaUV(.08,.36,.07,me),-.13,.14,.06); add(q,caixaUV(.08,.07,.3,me),-.13,.2,.06); } }
    const s=o.escala||1; g.scale.set(s,s,s);
    if(o.curvado){ p.cabeca.position.z+=.12; p.cabeca.position.y-=.06; }
    if(o.bracosFrente){ p.bracoe.rotation.x=-1.3; p.bracod.rotation.x=-1.3; }
    return {g,p,mats,altura:1.75*s};
  }
  function dragao(cor,barriga){
    const g=new THREE.Group(), p={}, mats=[]; const mat=c=>{const m=new THREE.MeshLambertMaterial({color:c}); mats.push(m); return m;};
    const mc=mat(cor), mb=mat(barriga), mh=M('#2a1a12');
    add(g,box(1.1,.9,2,mc),0,1.1,0); add(g,box(.9,.2,1.6,mb),0,.66,0);
    [[-.5,.7],[.5,.7],[-.5,-.7],[.5,-.7]].forEach(([x,z],i)=>{ const piv=new THREE.Group(); piv.position.set(x,.9,z); g.add(piv); add(piv,box(.3,.9,.34,mc),0,-.45,0); add(piv,box(.34,.12,.44,mh),0,-.9,.06); p['pata'+i]=piv; });
    const pesc=new THREE.Group(); pesc.position.set(0,1.45,.9); g.add(pesc); p.pescoco=pesc;
    add(pesc,box(.45,.45,.9,mc),0,.25,.3).rotation.x=-.6;
    const cab=new THREE.Group(); cab.position.set(0,.65,.75); pesc.add(cab); p.cabeca=cab;
    add(cab,box(.55,.45,.6,mc),0,0,0); add(cab,box(.4,.25,.5,mc),0,-.08,.48); add(cab,box(.38,.08,.46,mb),0,-.22,.45);
    const ol=new THREE.MeshBasicMaterial({color:'#ffd24a'}); add(cab,box(.08,.06,.04,ol),-.2,.1,.3); add(cab,box(.08,.06,.04,ol),.2,.1,.3);
    [-1,1].forEach(sx=>{ const c=add(cab,new THREE.Mesh(new THREE.ConeGeometry(.07,.45,5),mh),.18*sx,.3,-.25); c.rotation.x=-1; });
    const ma=mat(barriga);
    [-1,1].forEach((sx,i)=>{ const piv=new THREE.Group(); piv.position.set(.5*sx,1.5,.2); g.add(piv); const a=add(piv,box(1.8,.06,1.2,ma),.9*sx,0,-.2); add(piv,box(1.8,.12,.1,mc),.9*sx,.04,.4); p['asa'+i]=piv; });
    let prev=g, z=-1;
    for(let k=0;k<4;k++){ const seg=new THREE.Group(); seg.position.set(0,k?0:1.05,k?-.45:-1); prev.add(seg); add(seg,box(.4-k*.08,.35-k*.06,.5,mc),0,0,-.2); p['cauda'+k]=seg; prev=seg; }
    g.scale.set(1.15,1.15,1.15);
    return {g,p,mats,altura:2.6,quadrupede:true};
  }
  function coisa(){
    const g=new THREE.Group(), p={tent:[]}, mats=[]; const mat=c=>{const m=new THREE.MeshLambertMaterial({color:c}); mats.push(m); return m;};
    const mc=mat('#3b4a5a');
    const corpo=add(g,new THREE.Mesh(new THREE.IcosahedronGeometry(1.5,1),mc),0,.6,0); corpo.scale.y=.8; p.corpo=corpo;
    const ol=new THREE.MeshBasicMaterial({color:'#ffe066'});
    [[-.6,1.2,1.05],[.5,1.4,1.0],[0,.9,1.35],[.9,.8,.95],[-1,.7,.9]].forEach(([x,y,z],i)=>add(g,new THREE.Mesh(new THREE.IcosahedronGeometry(i===2?.22:.13,0),ol),x,y,z));
    for(let t=0;t<6;t++){
      const ang=t/6*Math.PI*2; let prev=new THREE.Group(); prev.position.set(Math.cos(ang)*1.3,.3,Math.sin(ang)*1.3+.2); g.add(prev); const cad=[prev];
      for(let k=0;k<5;k++){ const s=new THREE.Group(); s.position.y=k?.38:0; prev.add(s); add(s,cil(.12-k*.02,.16-k*.02,.4,mat('#4d6a5a'),6),0,.2,0); prev=s; cad.push(s); }
      p.tent.push(cad);
    }
    return {g,p,mats,altura:2.6};
  }
  function tentaculo(){
    const g=new THREE.Group(), p={tent:[]}, mats=[]; const mat=c=>{const m=new THREE.MeshLambertMaterial({color:c}); mats.push(m); return m;};
    let prev=g; const cad=[];
    for(let k=0;k<7;k++){ const s=new THREE.Group(); s.position.y=k?.32:0; prev.add(s); add(s,cil(.13-k*.015,.18-k*.015,.34,mat(k%2?'#4d6a5a':'#577563'),6),0,.17,0); prev=s; cad.push(s); }
    p.tent.push(cad); add(g,cil(.5,.6,.1,M('#1d2b2a'),10),0,.02,0);
    return {g,p,mats,altura:2.3};
  }
  // Traços visuais de raça e de classe (só aparência; regras ficam em data.js).
  const VIS_RACA={
    humano:{},
    anao:{barba:'grande'},
    elfo:{orelhas:'longas', cabeloLongo:true},
    halfling:{pesDescalcos:true, cachos:true, cabecaEsc:1.08},
    gnomo:{nariz:true, orelhas:'pequenas', tufos:true, cabecaEsc:1.15},
    meio_orc:{presas:true, sobrancelha:true, orelhas:'pequenas'},
    tiefling:{chifres:'grandes', cauda:'ponta', olhosCor:'#ffd24a'},
    draconato:{focinho:true, cauda:true, espinhos:true, semCabelo:true, olhosCor:'#ffcf3a'},
    meio_ogro:{presas:true, sobrancelha:true, maoGrande:true, cabecaEsc:.92},
  };
  const VIS_CLASSE={
    guerreiro:{tabardo:true, ombreiras:'#9aa4b1', emblema:'#cfd3d8'},
    paladino:{tabardo:true, ombreiras:'#d8b84a', emblema:'#e8c35a', simbolo:true},
    clerigo:{saia:true, simbolo:true, emblema:'#f2ecd8', cinto:'#d1a43a'},
    mago:{cinto:'#d8b84a'},
    ladino:{lenco:true, bolsas:true},
    bardo:{faixa:true},
    patrulheiro:{bracadeiras:true, aljava:true},
    barbaro:{pelica:'#c9b79a', cabeloSelvagem:true, pintura:'#3b6fb0'},
  };
  function modeloJogador(c){
    const ra=RACAS[c.raca], cl=CLASSES[c.classe];
    return humanoide(Object.assign({pele:c.pele, corpo:cl.cores.corpo, detalhe:cl.cores.detalhe, pernas:cl.cores.pernas, escala:ra.escala, largura:ra.largura||1,
      capacete:cl.capacete==='nenhum'?'cabelo':cl.capacete, capa:cl.capa, manto:cl.manto, arma:cl.arma.modelo, escudo:cl.escudo, bracosNus:cl.bracosNus,
      orelhas:ra.orelhas, barba:ra.barba, presas:ra.presas, chifres:ra.chifres, cauda:ra.cauda, focinho:ra.focinho,
      cabelo:['#2a1c14','#5a3a1c','#c9a04a','#8a2a1a','#ddd5c5','#1a1a22'][c.id.length%6]}, VIS_RACA[c.raca]||{}, VIS_CLASSE[c.classe]||{}));
  }
  function modeloInimigo(e){
    const m=e.modelo;
    if(typeof PERSONAGENS!=='undefined'&&PERSONAGENS[m]) return humanoide(specPersonagem(m)); // inimigo declarado pela aventura
    if(m==='dragao') return dragao('#b8321f','#e0a050');
    if(m==='coisa') return coisa();
    if(m==='tentaculo') return tentaculo();
    if(m==='urna'||m==='fole'||m==='runa'){
      const g=new THREE.Group(), mats=[]; const mat=(c,o)=>{const x=new THREE.MeshLambertMaterial(Object.assign({color:c},o||{})); mats.push(x); return x;};
      if(m==='urna'){ add(g,cil(.32,.24,.75,mat('#5a5560'),8),0,.38,0); add(g,cil(.36,.36,.08,mat('#7a7480'),8),0,.78,0); const ch=add(g,new THREE.Mesh(new THREE.ConeGeometry(.2,.5,6),new THREE.MeshBasicMaterial({color:'#7ff0c8'})),0,1.08,0); ch.userData.chamaObj=true; return {g,p:{},mats,altura:1.4}; }
      if(m==='fole'){ add(g,box(.9,.35,.9,mat('#4a3a34')),0,.18,0); const f=add(g,box(.8,.4,.7,mat('#7a5236')),0,.55,0); add(g,box(.82,.06,.72,mat('#3a2a1c')),0,.78,0); add(g,new THREE.Mesh(new THREE.ConeGeometry(.12,.5,6),mat('#ff6a1a',{emissive:'#ff4a00'})),-.55,.45,0).rotation.z=Math.PI/2; return {g,p:{fole:f},mats,altura:1.1}; }
      add(g,box(1,.08,1,mat('#1f3a3e',{emissive:'#57d3e0',emissiveIntensity:.5})),0,.04,0); add(g,box(.32,1.3,.32,mat('#3a4a4c')),0,.65,0); add(g,box(.34,.12,.34,mat('#57d3e0',{emissive:'#57d3e0'})),0,.9,0); return {g,p:{},mats,altura:1.5};
    }
    const C={
      esqueleto:{pele:'#e6dfca',corpo:'#d9d2bd',pernas:'#d9d2bd',largura:.75,costelas:true,olhosBrilham:'#7ff0c8',arma:'espada',capacete:'nenhum'},
      zumbi:{pele:'#7f9a6a',corpo:'#5a5040',pernas:'#3e382d',curvado:true,bracosFrente:true,capacete:'nenhum',olhosBrilham:'#d8e86a'},
      carnical:{pele:'#b9b6a3',corpo:'#6e6a5c',pernas:'#4d4a40',largura:.85,bracoLongo:1.35,arma:'garras',curvado:true,olhosBrilham:'#ff5a3a',capacete:'nenhum'},
      cavaleiro:{pele:'#7a8a90',corpo:'#2a2a33',detalhe:'#4a3a6a',pernas:'#22222a',escala:1.22,capacete:'elmo_escuro',olhosBrilham:'#7ff0c8',arma:'espada',escudo:true,capa:'#1a1520'},
      lich:{pele:'#d8d0b8',corpo:'#2b1f3a',detalhe:'#d8b84a',escala:1.35,manto:true,capacete:'coroa',olhosBrilham:'#7ff0c8',arma:'cajado',orbe:'#7ff0c8',capa:'#3a2450'},
      kobold:{pele:'#a8532e',corpo:'#6a4a2a',pernas:'#4a3420',escala:.6,focinho:true,cauda:true,chifres:true,arma:'adaga',capacete:'nenhum'},
      kobold_alado:{pele:'#b0603a',corpo:'#6a4a2a',pernas:'#4a3420',escala:.6,focinho:true,cauda:true,asas:true,capacete:'nenhum'},
      xama:{pele:'#9a4a2a',corpo:'#4a6a3a',pernas:'#3a2a1a',escala:.68,focinho:true,cauda:true,arma:'cajado',orbe:'#ff8a3d',capacete:'penas'},
      guarda:{pele:'#8a3a22',corpo:'#8a2f22',detalhe:'#d8a03a',pernas:'#5a1f17',escala:1.0,largura:1.2,focinho:true,cauda:true,chifres:true,arma:'lanca',escudo:true,capacete:'nenhum'},
      cultista:{pele:'#d8b08a',corpo:'#2a4a4f',pernas:'#1f3438',manto:true,capacete:'capuz_culto',capuzCor:'#24403f',arma:'espada'},
      homem_peixe:{pele:'#3f7f7a',corpo:'#2f5f5a',detalhe:'#1f8a8a',pernas:'#2a4f4a',capacete:'crista',olhosBrilham:'#fff2a0',arma:'lanca'},
      fanatico:{pele:'#d8b08a',corpo:'#1f3a3a',pernas:'#152a2a',manto:true,capacete:'mascara',capuzCor:'#1f3a3a',arma:'adaga'},
      sacerdotisa:{pele:'#c89a78',corpo:'#356a72',pernas:'#284f55',manto:true,escala:1.1,capacete:'coral',arma:'lanca_coral',capa:'#2a5560'},
      npc:{pele:'#d8a880',corpo:e.cor||'#6b5a44',pernas:'#3a3028',arma:e.aliadoKey==='marina'?'lanca':'maca',capacete:'cabelo'},
    }[m]||{pele:'#888',corpo:'#555'};
    if(e.aliadoKey==='pip') C.capacete='panela';
    return humanoide(C);
  }
  function criarAtor(e){
    const mod=e.lado==='jog'?modeloJogador(e):modeloInimigo(e);
    const sombra=new THREE.Mesh(new THREE.CircleGeometry(mod.quadrupede?1.3:.45,10),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.35}));
    sombra.rotation.x=-Math.PI/2; sombra.position.y=.02;
    const raiz=new THREE.Group(); raiz.add(sombra); raiz.add(mod.g); scene.add(raiz);
    const label=document.createElement('div'); label.className='tag '+(e.lado==='ini'?'ini':e.lado==='jog'?'jog':'ali')+(e.objeto?' obj':''); label.dataset.id=e.id;
    label.innerHTML='<span class="nm"></span><span class="ab"></span><span class="hp"><i></i></span><span class="ln"></span>';
    overlay.appendChild(label);
    label.addEventListener('click',ev=>{ev.stopPropagation(); if(R.aoTocarAtor) R.aoTocarAtor(e.id);});
    const a={id:e.id, raiz, g:mod.g, p:mod.p, mats:mod.mats, cores:mod.mats.map(m=>m.color.getHex()), corClasse:e.classe?[CLASSES[e.classe].cores.corpo,CLASSES[e.classe].cores.detalhe]:null, altura:mod.altura, quad:mod.quadrupede, grande:mod.quadrupede||e.modelo==='coisa'||!!e.final, label, ln:label.querySelector('.ln'), lw:60, lh:26, ultNum:0, numK:0, recuo:null, x:e.pos?e.pos[0]:0, z:e.pos?e.pos[1]:0, tx:0, tz:0, anim:null, flash:0, fade:1, estado:'', dir:e.lado==='ini'?-1:1, hp:-1, nome:'', chefe:!!(e.chefe||e.final), final:!!e.final, nomeCompleto:e.nome};
    raiz.position.set(a.x,0,a.z);
    a.esc0=mod.g.scale.x;
    atores[e.id]=a; return a;
  }
  function removerAtor(id){ const a=atores[id]; if(!a) return; scene.remove(a.raiz); a.label.remove(); delete atores[id]; }

  // ---------- adereços de cenário por aventura (só decoração; o combate não colide com eles) ----------
  function embaralhar(a,rnd){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
  const grupo=()=>new THREE.Group();
  const madeira=['#5a3a22','#6a4a2a','#4a2f1c'];
  function barril(r,cor){ const g=grupo(); add(g,cil(.32,.28,.75,M(cor||madeira[Math.floor(r()*3)]),10),0,.38,0); [.12,.62].forEach(y=>add(g,cil(.335,.335,.05,M('#3a3a40'),10),0,y,0)); return g; }
  function caixote(r){ const g=grupo(), s=.5+r()*.3, m=M(madeira[Math.floor(r()*3)]); add(g,box(s,s,s,m),0,s/2,0); add(g,box(s+.02,.06,s+.02,M('#3a2614')),0,s*.2,0); add(g,box(s+.02,.06,s+.02,M('#3a2614')),0,s*.8,0); if(r()<.5){ const t=add(g,box(s*.7,s*.7,s*.7,m),.05,s+s*.35,0); t.rotation.y=.5; } return g; }
  function vela(r,cor){ const g=grupo(); const n=2+Math.floor(r()*3); for(let i=0;i<n;i++){ const h=.15+r()*.3, x=(r()-.5)*.4, z=(r()-.5)*.3; add(g,cil(.04,.045,h,M('#e8e0c8'),6),x,h/2,z); const f=add(g,new THREE.Mesh(new THREE.ConeGeometry(.035,.09,5),new THREE.MeshBasicMaterial({color:cor||'#ffcf6a'})),x,h+.05,z); f.userData.chama=true; } return g; }
  function braseiro(r,cor){ const g=grupo(); add(g,cil(.08,.12,.7,M('#2a2a2e'),6),0,.35,0); add(g,cil(.34,.2,.22,M('#3a3a40'),8),0,.78,0); const f=add(g,new THREE.Mesh(new THREE.ConeGeometry(.24,.45,6),new THREE.MeshBasicMaterial({color:cor})),0,1.05,0); f.userData.chama=true; return g; }
  function estatua(r,mat){ const g=grupo(); add(g,box(.9,.5,.9,mat),0,.25,0); const h=humanoide({pele:'#8a8790',corpo:'#7a7780',pernas:'#6a6770',capacete:r()<.5?'elmo':'capuz',arma:r()<.5?'espada':'cajado',escudo:r()<.3}); h.g.position.y=.5; h.g.scale.set(.85,.85,.85); h.mats.forEach(m=>m.color.set('#77747e')); g.add(h.g); return g; }
  // aventura nova: adereços de borda em AVENTURAS[av].cenario.props (objetos de OBJ); sem isso, um conjunto neutro
  const OBJ_BAIXO=['velas','barris','caixas','ossos','bau','livro','fogueira','tumulo','poco'];
  function propsDados(av){
    const L=AVENTURAS[av]&&AVENTURAS[av].cenario&&AVENTURAS[av].cenario.props;
    if(!L) return {barril:{r:.4,baixo:true,f:r=>barril(r)}, caixote:{r:.5,baixo:true,f:r=>caixote(r)}, velas:{r:.35,baixo:true,f:r=>vela(r,tema.tocha)}, estatua:{r:.6,f:r=>estatua(r,M(tema.parede))}};
    const P={}; L.forEach((o,i)=>{ if(typeof o==='string') o={tipo:o}; if(!OBJ[o.tipo]) return; P[o.tipo+i]={r:o.r||.55, baixo:o.baixo!=null?o.baixo:OBJ_BAIXO.includes(o.tipo), f:()=>OBJ[o.tipo](o.cor)}; });
    return P;
  }
  const PROPS={
    cripta:{
      caixao:{r:.7, baixo:true, f:r=>{ const g=grupo(), m=M('#3a2a20'); add(g,box(.7,.32,1.5,m),0,.16,0); const t=add(g,box(.74,.08,1.54,M('#4a3626')),0,.36,0); if(r()<.4){ t.rotation.y=.35; t.position.x=.2; } add(g,box(.08,.02,.5,M('#b8a070')),0,.41,.1); add(g,box(.3,.02,.08,M('#b8a070')),0,.41,.2); g.rotation.y=Math.PI/2; return g; }},
      sarcofago:{r:.9, f:r=>{ const g=grupo(), m=M('#6a6670'); add(g,box(.95,.6,1.9,m),0,.3,0); add(g,box(1.05,.14,2,M('#7a7680')),0,.67,0); const h=humanoide({pele:'#8a8790',corpo:'#7a7780',pernas:'#6a6770',capacete:'coroa'}); h.g.rotation.x=-Math.PI/2; h.g.position.set(0,.78,.8); h.g.scale.set(.5,.5,.5); g.add(h.g); g.rotation.y=Math.PI/2; return g; }},
      ossos:{r:.5, baixo:true, f:r=>{ const g=grupo(), mo=M('#e6dfca'); for(let i=0;i<7;i++){ add(g,box(.3,.06,.06,mo),(r()-.5)*.5,.04+i*.03,(r()-.5)*.4).rotation.y=r()*3; } add(g,box(.22,.2,.2,mo),.05,.22,0); add(g,box(.05,.05,.02,M('#141012')),0,.24,.1); add(g,box(.05,.05,.02,M('#141012')),.1,.24,.1); return g; }},
      velas:{r:.35, baixo:true, f:r=>vela(r,'#9af0d0')},
      lapide:{r:.5, f:r=>{ const g=grupo(), m=M('#5a5660'); add(g,box(.6,.7,.14,m),0,.35,0); const t=add(g,cil(.3,.3,.14,m,10),0,.7,0); t.rotation.x=Math.PI/2; add(g,box(.3,.04,.02,M('#2a2730')),0,.55,.08); add(g,box(.04,.25,.02,M('#2a2730')),0,.5,.08); g.rotation.z=(r()-.5)*.25; return g; }},
      urna:{r:.35, baixo:true, f:r=>{ const g=grupo(); add(g,cil(.18,.13,.45,M('#5a5560'),8),0,.22,0); add(g,cil(.2,.2,.05,M('#7a7480'),8),0,.47,0); return g; }},
      estatua:{r:.6, f:r=>estatua(r,M('#4a4752'))},
    },
    forja:{
      bigorna:{r:.6, baixo:true, f:r=>{ const g=grupo(), m=M('#3a3a42'); add(g,box(.4,.35,.4,M('#4a332c')),0,.17,0); add(g,box(.25,.2,.25,m),0,.45,0); add(g,box(.8,.18,.32,m),0,.62,0); const p=add(g,new THREE.Mesh(new THREE.ConeGeometry(.16,.35,4),m),.5,.62,0); p.rotation.z=-Math.PI/2; if(r()<.5) add(g,box(.06,.06,.4,M('#6a4a2a')),-.2,.74,.1).rotation.y=.6; return g; }},
      barril:{r:.4, baixo:true, f:r=>barril(r)},
      caixote:{r:.5, baixo:true, f:r=>caixote(r)},
      braseiro:{r:.45, f:r=>braseiro(r,'#ff7a2a')},
      suporte:{r:.7, f:r=>{ const g=grupo(), m=M('#4a332c'); add(g,box(1.2,.08,.12,m),0,1.2,0); add(g,box(1.2,.08,.12,m),0,.3,0); [-.55,.55].forEach(x=>add(g,box(.08,1.3,.12,m),x,.65,0)); [-.35,0,.35].forEach((x,i)=>{ add(g,box(.06,.9,.03,M('#c8ccd2')),x,.75,.05); add(g,box(.2,.04,.05,M('#8a6a2a')),x,.35,.05); }); return g; }},
      carrinho:{r:.6, baixo:true, f:r=>{ const g=grupo(); add(g,box(.7,.4,.9,M('#4a4a50')),0,.4,0); add(g,box(.6,.12,.8,M('#2a2420')),0,.62,0); [[-.36,-.3],[.36,-.3],[-.36,.3],[.36,.3]].forEach(([x,z])=>{ const w=add(g,cil(.14,.14,.06,M('#2a2a2e'),8),x,.15,z); w.rotation.z=Math.PI/2; }); if(r()<.7) for(let i=0;i<4;i++) add(g,box(.18,.14,.16,M('#e2c04a',{emissive:'#3a2a00'})),(r()-.5)*.4,.72,(r()-.5)*.5); return g; }},
      engrenagem:{r:.5, f:r=>{ const g=grupo(); const e=add(g,cil(.55,.55,.12,M('#5a4a3a'),10),0,1.6,0); e.rotation.x=Math.PI/2; for(let i=0;i<10;i++){ const d=add(g,box(.16,.16,.12,M('#5a4a3a')),Math.cos(i/10*6.28)*.6,1.6+Math.sin(i/10*6.28)*.6,0); d.rotation.z=i/10*6.28; } add(g,cil(.12,.12,.16,M('#2a2a2e'),8),0,1.6,0).rotation.x=Math.PI/2; return g; }},
    },
    mare:{
      coral:{r:.5, baixo:true, f:r=>{ const g=grupo(); const cs=['#e07a6a','#f0a05a','#d8607a','#f2c0a0']; for(let i=0;i<5;i++){ const h=.25+r()*.5, c=add(g,cil(.03,.06,h,M(cs[Math.floor(r()*4)]),5),(r()-.5)*.5,h/2,(r()-.5)*.4); c.rotation.z=(r()-.5)*.8; } return g; }},
      algas:{r:.4, f:r=>{ const g=grupo(); for(let i=0;i<4;i++){ const h=.8+r()*1.1, a=add(g,box(.07,h,.03,M(r()<.5?'#2f6a4a':'#3f7a3a')),(r()-.5)*.5,h/2,(r()-.5)*.3); a.userData.balanca=r()*6; } return g; }},
      ancora:{r:.6, baixo:true, f:r=>{ const g=grupo(), m=M('#3a4448'); add(g,box(.1,.9,.1,m),0,.08,0).rotation.x=Math.PI/2; const c=add(g,new THREE.Mesh(new THREE.TorusGeometry(.38,.06,4,10,Math.PI),m),0,.06,.38); c.rotation.x=Math.PI/2; add(g,box(.5,.08,.08,m),0,.06,-.35); g.rotation.y=r()*3; return g; }},
      barril:{r:.4, baixo:true, f:r=>{ const g=barril(r,'#4a5a50'); for(let i=0;i<6;i++) add(g,box(.06,.06,.04,M('#e7d8c2')),Math.cos(i)*.31,.2+r()*.4,Math.sin(i)*.31); return g; }},
      cristal:{r:.4, f:r=>{ const g=grupo(); add(g,box(.5,.3,.5,M('#3a4a4c')),0,.15,0); const c=add(g,new THREE.Mesh(new THREE.OctahedronGeometry(.22,0),new THREE.MeshBasicMaterial({color:'#7ff0f0'})),0,.6,0); c.scale.y=1.6; c.userData.gira=true; return g; }},
      rede:{r:.6, f:r=>{ const g=grupo(), m=M('#8a7a5a'); for(let i=0;i<5;i++){ add(g,box(1.2,.03,.03,m),0,.5+i*.25,0); add(g,box(.03,1.1,.03,m),-.5+i*.25,1,0); } add(g,box(.06,1.6,.06,M('#4a3626')),-.65,.8,0); add(g,box(.06,1.6,.06,M('#4a3626')),.65,.8,0); return g; }},
      estatua:{r:.6, f:r=>{ const g=estatua(r,M('#2f4a4f')); [0,1,2].forEach(i=>add(g,box(.08,.08,.06,M('#e07a6a')),(r()-.5)*.6,.6+r()*1.2,.2)); return g; }},
    },
  };
  // ---------- sala ----------
  function limparSala(){ if(sala){ scene.remove(sala); sala.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); } luzes.forEach(l=>scene.remove(l)); luzes=[]; sala=new THREE.Group(); scene.add(sala); R.placas=null; R.estatuas=null; R.runas=null; R.pendulo=null; R.ampulheta=null; R.desafioAtivo=false; R.passagem=null; R.portas=null; R.dcena=null; R.filaCine=[]; R.balancoForte=0; R.pulsar=null; R.balanco=null; }
  function seeded(seed){ let s=seed%2147483647; if(s<=0) s+=2147483646; return ()=>(s=s*16807%2147483647)/2147483647; }
  function tocha(x,z,cor,int){
    add(sala,box(.12,.5,.12,M('#3a2a1c')),x,1.6,z);
    const ch=add(sala,new THREE.Mesh(new THREE.ConeGeometry(.12,.3,5),new THREE.MeshBasicMaterial({color:cor})),x,2,z); ch.userData.chama=true;
    const l=new THREE.PointLight(cor,int||1.6,12,1.4); l.position.set(x,2.2,z+.4); scene.add(l); luzes.push(l); l.userData.base=int||1.4;
  }
  R.montarSala=(S)=>{
    if(!S||S.id===salaId) return; if(S.tipo==='vitoria'||S.tipo==='derrota'){ salaId=S.id; if(S.tipo==='vitoria') luzes.forEach(l=>l.color.set('#ffd88a')); return; }
    salaId=S.id; tipoSala=S.tipo; R.revelados={}; tema=(AVENTURAS[S.av]||AVENTURAS.cripta).tema; limparSala();
    const rnd=seeded(S.seed||1);
    scene.fog=new THREE.Fog(tema.neblina,14,32); scene.background=new THREE.Color(tema.neblina);
    const LX=16, LZ=11, tipo=S.tipo, av=S.av;
    const pick=a=>a[Math.floor(rnd()*a.length)];
    // paleta da sala: o tema da aventura com uma variação leve
    const dh=(rnd()-.5)*.05, dl=(rnd()-.5)*.08;
    const varia=(c,l)=>{ const x=new THREE.Color(c); const h={}; x.getHSL(h); x.setHSL((h.h+dh+1)%1,h.s,Math.max(0,Math.min(1,h.l+dl+(l||0)))); return x; };
    const corChao=varia(tema.chao), corChao2=varia(tema.chao2), corParede=varia(tema.parede);
    const mParede=M('#'+corParede.getHexString()), mPedra=M('#'+varia(tema.parede,.06).getHexString());
    const ESPECIAL=['entrada','meio','final','puzzle','decisao','descanso','roleta'].includes(tipo);
    // áreas reservadas para os adereços de cada tipo de sala [x,z,raio]
    const reserva=[[-8,0,1.4],[8,0,1.4]];
    if(tipo==='entrada') reserva.push([-6.4,-2.4,2.2],[0,-5.2,1.6]);
    if(tipo==='meio') reserva.push([6,-3.4,1.6],[3.6,-3.6,.8],[3.6,3.6,.8]);
    if(tipo==='final') reserva.push([8,0,2],[6,0,2]);
    if(tipo==='puzzle') reserva.push([0,-5,S.p==='portas'?6:S.p==='ordem'?5.6:1.8]);
    if(tipo==='decisao'||tipo==='investigacao') reserva.push([2,-3,2.6],[5,-3.4,1.2],[0,-3.6,2.6]);
    const livre=(x,z,r)=>!reserva.some(([a,b,c])=>Math.hypot(x-a,z-b)<c+r);
    const ocupa=(x,z,r)=>reserva.push([x,z,r]);
    // ---------- piso ----------
    const estiloPiso=pick(['xadrez','lajes','faixas','moldura','gasto']);
    const geo=new THREE.BoxGeometry(1,.25,1); const chao=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:'#ffffff'}),LX*LZ);
    const dm=new THREE.Object3D(), cc=new THREE.Color();
    let k=0; for(let i=0;i<LX;i++) for(let j=0;j<LZ;j++){
      let alt=(i+j)%2, jit=.04, var_=.3;
      if(estiloPiso==='lajes') alt=(Math.floor(i/2)+Math.floor(j/2))%2;
      if(estiloPiso==='faixas') alt=j%3===1?0:1;
      if(estiloPiso==='moldura') alt=(i<1||j<1||i>LX-2||j>LZ-2)?0:(i<2||j<2||i>LX-3||j>LZ-3)?1:((i+j)%2?1:1);
      if(estiloPiso==='gasto'){ alt=rnd()<.5?1:0; jit=.09; var_=.45; }
      dm.position.set(i-LX/2+.5,-.125+(rnd()-.5)*jit,j-LZ/2+.5); dm.updateMatrix(); chao.setMatrixAt(k,dm.matrix);
      cc.copy(alt?corChao:corChao2).multiplyScalar(1-var_/2+rnd()*var_); if(estiloPiso==='moldura'&&alt===0) cc.multiplyScalar(.75); chao.setColorAt(k,cc); k++; }
    sala.add(chao);
    const centroLivre=tipo==='combate'||tipo==='entrada'||(tipo==='puzzle'&&!['luzes','memoria','reflexo'].includes(S.p));
    const tapetes=['#3a1414','#18203a','#1c301c','#301c30','#3a3012'];
    if(centroLivre&&rnd()<.35){ const ct=pick(tapetes), tl=rnd()<.5; const w=tl?11:5, d=tl?2.4:6.5;
      add(sala,box(w,.02,d,M(ct)),0,.012,.2); add(sala,box(w-.3,.025,d-.3,M('#8a6a32')),0,.016,.2); add(sala,box(w-.7,.03,d-.7,M(ct)),0,.02,.2); }
    else if(centroLivre&&rnd()<.4){ const corMos='#'+corChao2.clone().lerp(new THREE.Color(tema.acento),.25).multiplyScalar(.8).getHexString(); const anel=new THREE.Mesh(new THREE.RingGeometry(2.2,2.5,8),M(corMos)); anel.rotation.x=-Math.PI/2; add(sala,anel,0,.015,0);
      const a2=new THREE.Mesh(new THREE.RingGeometry(1,1.12,6),mPedra); a2.rotation.x=-Math.PI/2; add(sala,a2,0,.015,0);
      for(let r=0;r<6;r++){ const b=add(sala,box(.1,.02,1.2,mPedra),Math.cos(r/6*6.28)*1.65,.016,Math.sin(r/6*6.28)*1.65); b.rotation.y=-r/6*6.28; } }
    // ---------- paredes ----------
    const H=rnd()<.4?4:3, estiloParede=pick(['blocos','estandartes','nichos','janelas','pilastras','quebrada']);
    const pg=new THREE.BoxGeometry(1,1,1); const nP=LX*H+LZ*H*2; const par=new THREE.InstancedMesh(pg,new THREE.MeshLambertMaterial({color:'#ffffff'}),nP); k=0;
    const bloco=(x,y,z)=>{ if(estiloParede==='quebrada'&&y>H-1.5&&rnd()<.35) return; dm.position.set(x,y,z); dm.scale.set(1,1,1); dm.updateMatrix(); par.setMatrixAt(k,dm.matrix); cc.copy(corParede).multiplyScalar(.8+rnd()*.45); par.setColorAt(k,cc); k++; };
    for(let y=0;y<H;y++){ for(let i=0;i<LX;i++) bloco(i-LX/2+.5,y+.5,-LZ/2-.5); for(let j=0;j<LZ;j++){ bloco(-LX/2-.5,y+.5,j-LZ/2+.5); bloco(LX/2+.5,y+.5,j-LZ/2+.5);} }
    par.count=k; sala.add(par);
    add(sala,box(LX+2,.18,.3,mPedra),0,H-.05,-LZ/2-.05);
    const zParede=-LZ/2+.03;
    const xsFundo=[-6,-3,0,3,6].filter(x=>livre(x,-5.2,.5));
    if(estiloParede==='estandartes'){ const cb=pick(tapetes); xsFundo.filter((x,i)=>i%2===0).forEach(x=>{ add(sala,box(.08,.08,1.3,M('#3a2a1c')).rotateY(Math.PI/2),x,H-.6,zParede+.06); const b=add(sala,box(1,1.7,.04,M(cb)),x,H-1.5,zParede+.06); add(b,box(.3,.3,.02,M(tema.acento,{emissive:tema.acento,emissiveIntensity:.3})),0,.2,.03); add(b,box(1,.15,.05,M(tema.acento)),0,-.8,0); }); }
    if(estiloParede==='nichos'){ xsFundo.forEach(x=>{ add(sala,box(.9,1.1,.12,M('#0c0a0e')),x,1.3,zParede+.02); add(sala,box(1.1,.12,.3,mPedra),x,.72,zParede+.12);
      if(av==='cripta'){ add(sala,box(.24,.22,.22,M('#e6dfca')),x,.9,zParede+.15); add(sala,box(.06,.05,.02,M('#141012')),x-.05,.92,zParede+.27); add(sala,box(.06,.05,.02,M('#141012')),x+.05,.92,zParede+.27); }
      else if(av==='forja'){ add(sala,box(.4,.08,.2,M('#8a8a90')),x,.82,zParede+.15); add(sala,box(.12,.3,.12,M('#6a4a2a')),x+.25,.93,zParede+.15); }
      else { const c=add(sala,new THREE.Mesh(new THREE.IcosahedronGeometry(.15,0),new THREE.MeshBasicMaterial({color:tema.acento})),x,.95,zParede+.16); c.userData.gira=true; }
    }); }
    if(estiloParede==='janelas'){ xsFundo.filter((x,i)=>i%2===1).forEach(x=>{ add(sala,box(.5,1,.06,M('#c8d8f0',{emissive:'#8aa0c8'})),x,H-1,zParede); for(let b=-1;b<=1;b++) add(sala,box(.05,1,.08,M('#1a1a20')),x+b*.15,H-1,zParede+.02);
      const raio=new THREE.Mesh(new THREE.BoxGeometry(.6,H+1,.6),new THREE.MeshBasicMaterial({color:'#bcd0ff',transparent:true,opacity:.07,depthWrite:false})); raio.position.set(x,(H-1)/2,zParede+1.4); raio.rotation.x=-.55; sala.add(raio); }); }
    if(estiloParede==='pilastras'){ [-7,-4.5,-1.5,1.5,4.5,7].forEach(x=>add(sala,box(.5,H,.3,mPedra),x,H/2,zParede+.1)); [-3.2,0,3.2].forEach(z=>{ if(Math.abs(z)>1) [-1,1].forEach(sg=>add(sala,box(.3,H,.5,mPedra),sg*(LX/2-.1),H/2,z)); }); }
    if(estiloParede==='quebrada'){ for(let i=0;i<8;i++){ const x=(rnd()-.5)*15, s=.2+rnd()*.35; if(livre(x,-4.9,.4)) add(sala,box(s,s*.8,s,mParede),x,s*.4,-4.9+rnd()*.4).rotation.y=rnd()*3; } }
    // portas de entrada (esquerda) e saída (direita)
    if(tipo!=='roleta'){ [-1,1].forEach(sg=>{ const x=sg*(LX/2+.02); add(sala,box(.08,2.3,1.5,M('#070508')),x,1.15,0); add(sala,box(.14,.22,1.9,mParede),x,2.38,0); add(sala,box(.14,2.4,.2,mParede),x,1.2,.85); add(sala,box(.14,2.4,.2,mParede),x,1.2,-.85); }); }
    // ---------- luz ----------
    const nT=pick([2,3,3,4]); const corT=varia(tema.tocha,.05).getStyle();
    const xsT=nT===2?[-4,4]:nT===3?[-5,0,5]:[-6,-2,2,6];
    xsT.forEach(x=>tocha(x,-LZ/2+.1,corT,nT===4?1.1:1.4));
    if(rnd()<.5){ tocha(-LX/2+.1,2.6,corT,.8); tocha(LX/2-.1,2.6,corT,.8); } else { tocha(-LX/2+.1,-2.6,corT,.8); tocha(LX/2-.1,-2.6,corT,.8); }
    // ---------- colunas ----------
    const estiloCol=pick(['hex','quadrada','redonda']);
    const coluna=(x,z,h)=>{ h=h||H; if(!livre(x,z,.6)) return; ocupa(x,z,.6);
      if(estiloCol==='hex') add(sala,cil(.42,.5,h,mParede,6),x,h/2,z); else if(estiloCol==='redonda') add(sala,cil(.38,.42,h,mParede,10),x,h/2,z); else add(sala,box(.7,h,.7,mParede),x,h/2,z);
      add(sala,box(1.1,.25,1.1,mPedra),x,.12,z); if(h>=H-.1) add(sala,box(1,.22,1,mPedra),x,h-.11,z); };
    const toco=(x,z)=>{ if(!livre(x,z,.6)) return; ocupa(x,z,.6); const h=.5+rnd()*.7; add(sala,cil(.42,.5,h,mParede,estiloCol==='quadrada'?4:6),x,h/2,z); add(sala,box(1.1,.25,1.1,mPedra),x,.12,z); };
    const layoutCol=(tipo==='puzzle'&&S.p==='portas')?'nenhuma':pick(['cantos','fileira','quebradas','nenhuma','arcos']);
    if(layoutCol==='cantos'){ coluna(-6.6,-4.3); coluna(6.6,-4.3); toco(-6.8,4.4); toco(6.8,4.4); }
    if(layoutCol==='fileira'){ [-7.2,-4.4,4.4,7.2].forEach(x=>coluna(x,-4.7)); }
    if(layoutCol==='quebradas'){ coluna(-6.6,-4.3); toco(6.6,-4.3); toco(-6.8,4.4); const t=add(sala,cil(.42,.42,1.6,mParede,6),5.2,.42,-3.9); t.rotation.z=Math.PI/2; t.rotation.y=.4; }
    if(layoutCol==='arcos'){ [-4.2,4.2].forEach(x=>{ coluna(x-1.3,-4.8); coluna(x+1.3,-4.8); add(sala,box(3.3,.5,.8,mPedra),x,H-.35,-4.8); }); }
    // ---------- adereços da aventura (nas bordas; os baixos podem ficar na frente) ----------
    const P=PROPS[av]||propsDados(av);
    const kinds=embaralhar(Object.keys(P),rnd).slice(0,ESPECIAL?3:4);
    const vagas=[];
    for(let x=-7.2;x<=7.2;x+=1.2) vagas.push([x,-4.85,'fundo']);
    for(let z=-3.6;z<=3.6;z+=1.2) if(Math.abs(z)>1.5){ vagas.push([-7.45,z,'lado']); vagas.push([7.45,z,'lado']); }
    for(let x=-6.6;x<=6.6;x+=1.6) vagas.push([x,4.95,'frente']);
    const nProps=ESPECIAL?5+Math.floor(rnd()*4):8+Math.floor(rnd()*6);
    let usados=0;
    embaralhar(vagas,rnd).forEach(v=>{ if(usados>=nProps) return; const kind=pick(kinds), d=P[kind]; if(v[2]==='frente'&&!d.baixo) return; if(!livre(v[0],v[1],d.r||.5)) return;
      const x=v[0]+(rnd()-.5)*.3, z=v[1]+(rnd()-.5)*.2; const g=d.f(rnd); g.position.set(x,0,z); g.rotation.y=v[2]==='lado'?Math.PI/2*(v[0]<0?1:-1)+(rnd()-.5)*.4:(rnd()-.5)*.5; sala.add(g); ocupa(x,z,d.r||.5); usados++; });
    // detalhes de chão por aventura
    if(av==='cripta'){ for(let i=0;i<10;i++){ const x=(rnd()-.5)*14, z=(rnd()<.5?-1:1)*(3.2+rnd()*1.4); add(sala,box(.22,.06,.06,M('#e6dfca')),x,.05,z).rotation.y=rnd()*3; }
      if(rnd()<.6) [[-1,-1],[1,-1]].forEach(([sx])=>{ const t=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.6),new THREE.MeshBasicMaterial({color:'#d8d8e0',transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false})); t.position.set(sx*(LX/2-.4),H-.7,-LZ/2+.4); t.rotation.y=sx*Math.PI/4; sala.add(t); }); }
    if(av==='forja'){ for(let i=0;i<4;i++){ const x=(rnd()-.5)*13, z=(rnd()<.5?-1:1)*(3.6+rnd()*.9); const r=add(sala,box(.9+rnd(),.03,.12,new THREE.MeshBasicMaterial({color:'#ff6a1a'})),x,.01,z); r.rotation.y=rnd()*3; r.userData.lava=true; }
      if(rnd()<.5&&tipo!=='final'){ add(sala,box(15,.05,.12,M('#3a3a3a')),0,.04,4.3); add(sala,box(15,.05,.12,M('#3a3a3a')),0,.04,4.9); for(let x=-7;x<=7;x+=.8) add(sala,box(.14,.04,.9,M('#4a3324')),x,.02,4.6); } }
    if(av==='mare'){ for(let i=0;i<3+Math.floor(rnd()*3);i++){ const x=(rnd()-.5)*14, z=(rnd()<.5?-1:1)*(3+rnd()*1.6); const p=new THREE.Mesh(new THREE.CircleGeometry(.5+rnd()*.9,12),new THREE.MeshBasicMaterial({color:'#2fb8c8',transparent:true,opacity:.2,depthWrite:false})); p.rotation.x=-Math.PI/2; add(sala,p,x,.02,z); p.userData.agua=true; }
      for(let i=0;i<8;i++) add(sala,box(.3,.05,.3,M('#e7d8c2')),(rnd()-.5)*14,.03,(rnd()<.5?-1:1)*(3.4+rnd()*1.2)); }
    if(!['cripta','forja','mare'].includes(av)) chaoDados(av,rnd,tipo);
    // entulho solto nas bordas
    for(let i=0;i<10;i++){ const x=(rnd()-.5)*15, z=(rnd()-.5)*10; if(Math.abs(z)<3.2&&Math.abs(x)<6.6) continue; const s=.12+rnd()*.2; add(sala,box(s,s*.7,s,rnd()<.5?mParede:M(tema.chao2)),x,s*.35,z).rotation.y=rnd()*3; }
    // adereços por tipo de sala
    const ac=tema.acento;
    if(tipo==='entrada'){ for(let i=0;i<5;i++) add(sala,box(2,.25,.7,M(tema.parede)),-6.4,.12+i*.25,-3.8+i*.7); add(sala,box(2.2,2.6,.3,M('#1a1410')),0,1.3,-5.4); }
    if(tipo==='final') arenaFinal(av, ac);
    if(tipo==='meio'){
      add(sala,box(5,.04,9,M('#5a1a1a')),3.2,.06,0);
      const tr=new THREE.Group(); add(tr,box(1.6,.5,1.2,M(tema.parede)),0,.25,0); add(tr,box(1.4,2.2,.3,M(tema.parede)),0,1.4,-.5); add(tr,box(.3,1,.9,M(tema.parede)),-.65,.9,0); add(tr,box(.3,1,.9,M(tema.parede)),.65,.9,0); add(sala,tr,6,0,-3.4);
      [-1,1].forEach(s=>{ add(sala,cil(.3,.2,.9,M('#3a3030'),6),3.6,.45,s*3.6); const f=add(sala,new THREE.Mesh(new THREE.ConeGeometry(.28,.6,5),new THREE.MeshBasicMaterial({color:ac})),3.6,1.15,s*3.6); f.userData.chama=true; const l=new THREE.PointLight(ac,1.6,10,1.5); l.position.set(3.6,1.6,s*3.6); scene.add(l); luzes.push(l); l.userData.base=1.6; });
    }
    if(tipo==='descanso'){ [0,1,2].forEach(i=>{ const t=add(sala,cil(.08,.08,1,M('#5a3a1c'),5),0,.1,0); t.rotation.z=Math.PI/2; t.rotation.y=i*1.05; }); const f=add(sala,new THREE.Mesh(new THREE.ConeGeometry(.35,.8,6),new THREE.MeshBasicMaterial({color:'#ffa040'})),0,.45,0); f.userData.chama=true; const l=new THREE.PointLight('#ffa040',2.2,10,1.4); l.position.set(0,1.2,0); scene.add(l); luzes.push(l); l.userData.base=2.2; luzes.forEach(x=>{ if(x!==l) x.intensity*=.5; }); for(let i=0;i<4;i++){ const a=i/4*Math.PI*2+.4; add(sala,box(.6,.08,1.4,M(['#6a3a2a','#3a5a6a','#5a6a3a','#6a5a3a'][i])),Math.cos(a)*2.4,.04,Math.sin(a)*2.4).rotation.y=-a; } }
    if(tipo==='roleta'){ const kl=new THREE.PointLight('#ffe2c8',2.2,16,1.2); kl.position.set(0,4,5); scene.add(kl); luzes.push(kl); kl.userData.base=2.2; scene.fog=new THREE.Fog('#100c14',10,30); scene.background=new THREE.Color('#100c14'); const anel=new THREE.Mesh(new THREE.RingGeometry(3.2,3.5,40),new THREE.MeshBasicMaterial({color:'#d94f3d',side:THREE.DoubleSide})); anel.rotation.x=-Math.PI/2; add(sala,anel,0,.02,0); anel.userData.gira=true; for(let i=0;i<12;i++){ const a=i/12*Math.PI*2; add(sala,box(.2,.02,.5,new THREE.MeshBasicMaterial({color:'#efe6d2'})),Math.cos(a)*3.9,.02,Math.sin(a)*3.9).rotation.y=-a; } }
    if(tipo==='puzzle') adereçoPuzzle(S.p, ac);
    if(tipo==='decisao') adereçoDecisao(S.d, ac, rnd);
    if(tipo==='investigacao'&&typeof INVESTIGACOES!=='undefined'&&INVESTIGACOES[S.inv]){ const C={d:'inv:'+S.inv, foco:[2,1.2,-2.6], dist:6, ang:.36, idle:null}; R.dcena=C; cenaDados(null,C,rnd,INVESTIGACOES[S.inv]); }
    // partículas (poeira/brasas)
    const n=90, pos=new Float32Array(n*3); for(let i=0;i<n;i++){ pos[i*3]=(rnd()-.5)*16; pos[i*3+1]=rnd()*4; pos[i*3+2]=(rnd()-.5)*11; }
    const pg2=new THREE.BufferGeometry(); pg2.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const cenAv=AVENTURAS[av]&&AVENTURAS[av].cenario;
    particulas=new THREE.Points(pg2,new THREE.PointsMaterial({color:cenAv&&cenAv.particulas||(av==='forja'?'#ffb060':av==='mare'?'#9ae8f0':'#d8d0ff'),size:.07,transparent:true,opacity:.7})); sala.add(particulas);
  };
  // detalhes de chão de uma aventura nova: AVENTURAS[av].cenario.chao = ['ossos','cristais',...]
  function chaoDados(av,rnd,tipo){
    const cen=AVENTURAS[av]&&AVENTURAS[av].cenario||{}, ac=tema.acento;
    const borda=()=>{ const x=(rnd()-.5)*14, z=(rnd()<.5?-1:1)*(3.2+rnd()*1.5); return [x,z]; };
    const T={
      ossos:()=>{ for(let i=0;i<10;i++){ const [x,z]=borda(); add(sala,box(.22,.06,.06,M('#e6dfca')),x,.05,z).rotation.y=rnd()*3; } },
      brasas:()=>{ for(let i=0;i<4;i++){ const [x,z]=borda(); const r=add(sala,box(.9+rnd(),.03,.12,new THREE.MeshBasicMaterial({color:'#ff6a1a'})),x,.01,z); r.rotation.y=rnd()*3; r.userData.lava=true; } },
      pocas:()=>{ for(let i=0;i<4;i++){ const [x,z]=borda(); const p=new THREE.Mesh(new THREE.CircleGeometry(.5+rnd()*.8,12),new THREE.MeshBasicMaterial({color:cen.corPoca||'#2fb8c8',transparent:true,opacity:.22,depthWrite:false})); p.rotation.x=-Math.PI/2; add(sala,p,x,.02,z); } },
      cristais:()=>{ for(let i=0;i<7;i++){ const [x,z]=borda(); const k=add(sala,new THREE.Mesh(new THREE.OctahedronGeometry(.12+rnd()*.14,0),new THREE.MeshLambertMaterial({color:ac,emissive:ac,emissiveIntensity:.5})),x,.12,z); k.scale.y=1.8; k.rotation.z=(rnd()-.5)*.6; } },
      raizes:()=>{ for(let i=0;i<6;i++){ const [x,z]=borda(); const r=add(sala,cil(.05,.08,1.4+rnd(),MT('#4a3a24','madeira'),5),x,.05,z); r.rotation.z=Math.PI/2; r.rotation.y=rnd()*3; } },
      teias:()=>{ [[-1,-1],[1,-1]].forEach(([sx])=>{ const w=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.6),new THREE.MeshBasicMaterial({color:'#d8d8e0',transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false})); w.position.set(sx*7.4,3.4,-5); w.rotation.z=.8; sala.add(w); }); },
      moedas:()=>{ for(let i=0;i<14;i++){ const [x,z]=borda(); add(sala,cil(.1,.1,.03,M('#e2c04a',{emissive:'#3a2a00'}),6),x,.02,z); } },
      folhas:()=>{ const cs=['#7a5a2a','#9a6a2a','#5a6a2a']; for(let i=0;i<16;i++){ const [x,z]=borda(); add(sala,box(.14,.01,.09,M(cs[i%3])),x,.01,z).rotation.y=rnd()*3; } },
      cogumelos:()=>{ for(let i=0;i<6;i++){ const [x,z]=borda(); const g=grupo(); add(g,cil(.04,.05,.22,M('#d8d0c0'),5),0,.11,0); add(g,new THREE.Mesh(new THREE.SphereGeometry(.12,7,4,0,Math.PI*2,0,Math.PI/2),new THREE.MeshLambertMaterial({color:ac,emissive:ac,emissiveIntensity:.4})),0,.2,0); g.position.set(x,0,z); g.scale.setScalar(.8+rnd()*.8); sala.add(g); } },
      neve:()=>{ for(let i=0;i<6;i++){ const [x,z]=borda(); const p=new THREE.Mesh(new THREE.CircleGeometry(.5+rnd()*.7,10),new THREE.MeshBasicMaterial({color:'#e8eef4',transparent:true,opacity:.5,depthWrite:false})); p.rotation.x=-Math.PI/2; add(sala,p,x,.015,z); } },
      areia:()=>{ for(let i=0;i<5;i++){ const [x,z]=borda(); const m=add(sala,new THREE.Mesh(new THREE.SphereGeometry(.6+rnd()*.4,8,4,0,Math.PI*2,0,Math.PI/2),M('#c8a868')),x,0,z); m.scale.y=.25; } },
      trilhos:()=>{ if(tipo==='final') return; add(sala,box(15,.05,.12,M('#3a3a3a')),0,.04,4.3); add(sala,box(15,.05,.12,M('#3a3a3a')),0,.04,4.9); for(let x=-7;x<=7;x+=.8) add(sala,box(.14,.04,.9,M('#4a3324')),x,.02,4.6); },
      runas:()=>{ for(let i=0;i<5;i++){ const [x,z]=borda(); add(sala,box(.4,.01,.4,new THREE.MeshBasicMaterial({color:ac,transparent:true,opacity:.45})),x,.012,z).rotation.y=rnd()*3; } },
      pedras:()=>{ for(let i=0;i<8;i++){ const [x,z]=borda(); const s=.1+rnd()*.15; add(sala,new THREE.Mesh(new THREE.DodecahedronGeometry(s,0),MT(tema.chao2,'pedra')),x,s*.6,z); } },
    };
    (cen.chao||['pedras','runas']).forEach(k=>{ if(T[k]) T[k](); });
  }
  function arenaFinal(av, ac){
    const luz=(x,y,z,cor,int)=>{ const l=new THREE.PointLight(cor,int,12,1.4); l.position.set(x,y,z); scene.add(l); luzes.push(l); l.userData.base=int; };
    if(!['cripta','forja','mare'].includes(av)){ // aventura nova: arena descrita em AVENTURAS[av].cenario.arena, ou um padrão
      const cen=AVENTURAS[av]&&AVENTURAS[av].cenario||{};
      add(sala,box(4.4,.12,4,MT(tema.chao2,'pedra')),6.2,.06,0); add(sala,box(3.6,.12,3.2,MT(tema.parede,'pedra')),6.4,.18,0);
      const lista=cen.arena||[{tipo:'pilar',x:4.6,z:-3.2},{tipo:'pilar',x:4.6,z:3.2},{tipo:'estandarte',x:7.9,z:-1.8},{tipo:'estandarte',x:7.9,z:1.8},{tipo:'velas',x:5.2,z:-1.6},{tipo:'velas',x:5.2,z:1.6}];
      lista.forEach(o=>{ if(typeof o==='string') o={tipo:o}; const f=OBJ[o.tipo]; if(!f) return; const g=f(o.cor); g.position.set(o.x!=null?o.x:6,0,o.z!=null?o.z:0); if(o.giro) g.rotation.y=o.giro; sala.add(g); });
      luz(6.2,2,0,ac,1.8); return;
    }
    if(av==='cripta'){
      for(let i=0;i<5;i++) add(sala,box(2.6,.06,1.6,M('#2a2730')),2.6+(i%2)*2.6,.04,-3.2+i*1.6);
      const tr=new THREE.Group(); add(tr,box(1.6,.5,1.2,M('#3a3640')),0,.25,0); add(tr,box(1.4,2.4,.3,M('#3a3640')),0,1.45,-.5); add(sala,tr,8,0,0); tr.rotation.y=-Math.PI/2;
      luz(6,2.2,0,ac,1.8);
    }
    if(av==='forja'){
      [-1,1].forEach(sg=>{ const lv=add(sala,box(16,.06,.9,new THREE.MeshBasicMaterial({color:'#ff6a1a'})),0,.03,sg*4.1); lv.userData.lava=true; });
      add(sala,new THREE.Mesh(new THREE.ConeGeometry(1.9,.6,8),M('#c9a13a',{emissive:'#3a2a00'})),3.3,.3,0);
      for(let i=0;i<10;i++) add(sala,cil(.14,.14,.04,M('#e2c04a'),6),2+Math.random()*3,.05,-1.5+Math.random()*3);
      luz(6.5,1.6,0,'#ff6a1a',2);
    }
    if(av==='mare'){
      const anelP=new THREE.Mesh(new THREE.RingGeometry(2.3,2.8,28),M('#3a4a4c')); anelP.rotation.x=-Math.PI/2; add(sala,anelP,3.2,.05,0);
      const agua=new THREE.Mesh(new THREE.CircleGeometry(2.3,28),new THREE.MeshBasicMaterial({color:'#1f8a96',transparent:true,opacity:.45})); agua.rotation.x=-Math.PI/2; add(sala,agua,3.2,.06,0); agua.userData.poco=true;
      luz(3.2,1.2,0,ac,1.6);
    }
  }
  R.RUNA_CORES=['#ff5a4a','#4ab0ff','#5ae07a','#ffd24a'];
  function adereçoPuzzle(p, ac){
    R.runas=null; R.pendulo=null; R.ampulheta=null;
    if(p==='contas'){ const g=new THREE.Group(); const mm=M('#8a6a32'); add(g,box(3.4,.18,.3,mm),0,2.6,0); add(g,box(3.4,.18,.3,mm),0,.2,0); [-1.6,1.6].forEach(x=>add(g,box(.18,2.6,.3,mm),x,1.4,0));
      const cs=['#c23b30','#e8c35a','#3b6fb0','#e8e2d2','#3a8a6a'];
      for(let r=0;r<5;r++){ const y=.6+r*.45; add(g,cil(.03,.03,3.1,M('#b8bcc2'),5),0,y,0).rotation.z=Math.PI/2; for(let b=0;b<7;b++){ const c=add(g,cil(.13,.13,.18,M(cs[r]),8),-1.3+b*.22+(b>3?.9:0)-(r%2)*.3,y,0); c.rotation.z=Math.PI/2; } }
      add(sala,g,0,0,-4.9); prepararPassagem(g,'lado',0);
      const am=new THREE.Group(); add(am,box(.5,.06,.5,mm),0,.5,0); add(am,box(.5,.06,.5,mm),0,-.5,0); [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]].forEach(([x,z])=>add(am,cil(.025,.025,1,mm,4),x,0,z));
      const vid=new THREE.MeshLambertMaterial({color:'#cfe8f0',transparent:true,opacity:.45}); const c1=add(am,new THREE.Mesh(new THREE.ConeGeometry(.2,.45,8),vid),0,.24,0); c1.rotation.x=Math.PI; add(am,new THREE.Mesh(new THREE.ConeGeometry(.2,.45,8),vid),0,-.24,0);
      add(am,new THREE.Mesh(new THREE.ConeGeometry(.15,.2,8),M('#e8c35a')),0,-.36,0); add(sala,am,2.4,.62,-4.2); add(sala,box(.7,.1,.7,M(tema.parede)),2.4,.05,-4.2); R.ampulheta=am; }
    if(p==='memoria'){ R.runas=[]; R.RUNA_CORES.forEach((cor,i)=>{ const m=new THREE.MeshLambertMaterial({color:'#2a2a33',emissive:cor,emissiveIntensity:.08}); const pl=add(sala,box(1.4,.12,1.4,m),(i-1.5)*1.9,.06,-1.6); add(sala,box(.6,.02,.12,new THREE.MeshBasicMaterial({color:cor})),(i-1.5)*1.9,.13,-1.6).rotation.y=i*.8; R.runas.push({m,ate:0}); }); prepararPassagem(null,'desce',0); }
    if(p==='reflexo'){ const piv=new THREE.Group(); piv.position.set(0,4.2,-3.4); add(piv,cil(.04,.04,3,M('#5a5a60'),5),0,-1.5,0); const lam=new THREE.Mesh(new THREE.CircleGeometry(.9,12,Math.PI,Math.PI),M('#c8ccd2')); lam.position.y=-3; piv.add(lam); add(piv,box(.3,.3,.3,M('#3a3a40')),0,-2.9,0); sala.add(piv); R.pendulo=piv;
      add(sala,box(.2,.8,.2,M('#5a3a22')),0,.4,-5); const alav=add(sala,box(.08,.6,.08,M('#c23b30')),.1,.9,-5); alav.rotation.z=-.5; add(sala,box(6,.3,.3,M(tema.parede)),0,4.3,-3.4); prepararPassagem(null,'sobe',0); }
    if(p==='luzes'){ R.placas=[]; for(let i=0;i<9;i++){ const r=Math.floor(i/3), c=i%3; const m=new THREE.MeshLambertMaterial({color:'#2a2a33',emissive:'#000000'}); const pl=add(sala,box(1.3,.12,1.3,m),(c-1)*1.6,.06,(r-1)*1.6-.4); pl.userData.i=i; R.placas.push(pl); add(sala,box(.5,.02,.12,new THREE.MeshBasicMaterial({color:'#111'})),(c-1)*1.6,.13,(r-1)*1.6-.4); } prepararPassagem(null,'desce',0); }
    if(p==='ordem'){ R.estatuas=[]; [-4.5,-1.5,1.5,4.5].forEach((x,i)=>{ add(sala,box(1,.8,1,M(tema.parede)),x,.4,-3.8); const h=humanoide({pele:'#8a8790',corpo:'#7a7780',pernas:'#6a6770',escala:1.1,capacete:'nenhum'}); h.g.position.set(x,.8,-3.8); sala.add(h.g); R.estatuas.push(h); }); prepararPassagem(null,'desce',0); }
    if(p==='portas'){ R.portas=[]; [-4,0,4].forEach(x=>{ add(sala,box(2.2,3,.4,M(tema.parede)),x,1.5,-5.3); add(sala,box(1.3,2.1,.02,M('#050406')),x,1.08,-5.11); const piv=new THREE.Group(); piv.position.set(x-.7,1.1,-5.05); sala.add(piv); add(piv,box(1.4,2.2,.1,M('#3a2418')),.7,0,0); add(piv,box(.12,.12,.06,M('#d8b84a')),1.15,0,.07); R.portas.push({x,piv}); }); prepararPassagem(R.portas[1].piv,'gira',0); }
    if(p==='enigma'){ const f=new THREE.Group(); add(f,box(2.4,2.6,.6,M('#6a6670')),0,0,0); const ol=new THREE.MeshBasicMaterial({color:'#24202a'}); R.olhosMat=ol; R.olhosCor=ac; add(f,box(.4,.18,.1,ol),-.5,.35,.32); add(f,box(.4,.18,.1,ol),.5,.35,.32); add(f,box(.3,.7,.3,M('#5a5660')),0,-.05,.4); add(f,box(1.2,.16,.1,M('#1a1416')),0,-.7,.32); add(sala,f,0,1.6,-5.1); prepararPassagem(f,'desce',0); }
    if(p==='codigo'){ const gr=new THREE.Group(); sala.add(gr); for(let i=0;i<9;i++) add(gr,cil(.05,.05,3,M('#5a5a60'),5),-2+i*.5,1.5,-5.1); add(gr,box(.7,.5,.3,M('#b8963a')),0,1.3,-4.9); [-0.2,0,0.2].forEach(x=>add(gr,cil(.08,.08,.1,M('#2a2a2a'),8),x,1.3,-4.72).rotation.x=Math.PI/2); prepararPassagem(gr,'sobe',0); }
  }
  // ---------- cenas das decisões: quem a narração cita aparece na sala e reage ao resultado ----------
  const GRUPO=[-1.2,1.5]; // onde o grupo fica fora do combate
  function npc(o,x,z,ry){ const h=humanoide(o); h.g.position.set(x,0,z); h.g.rotation.y=ry==null?Math.atan2(GRUPO[0]-x,GRUPO[1]-z):ry; sala.add(h.g); return h; }
  function olhar(h,x,z){ const p=h.g.position; h.g.rotation.y=Math.atan2(x-p.x,z-p.z); }
  function caminhar(h,x,z,dur,fim){
    const g=h.g, x0=g.position.x, z0=g.position.z; g.rotation.y=Math.atan2(x-x0,z-z0);
    tween(dur,k=>{ g.position.x=x0+(x-x0)*k; g.position.z=z0+(z-z0)*k; const s=Math.sin(k*dur*13)*.7*(k<.9?1:(1-k)*10); const p=h.p; if(p.pernae){ p.pernae.rotation.x=s; p.pernad.rotation.x=-s; p.bracoe.rotation.x=-s*.6; p.bracod.rotation.x=s*.6; } },fim);
  }
  function pular(obj,n,alt){ const y0=obj.position.y; tween(.42*n,k=>{ obj.position.y=y0+Math.abs(Math.sin(k*Math.PI*n))*(alt||.4); }); }
  function sumir(obj,dur){ const s0=obj.scale.x; tween(dur||.5,k=>{ const s=s0*(1-k)+.001; obj.scale.set(s,s,s); },()=>{ obj.visible=false; }); }
  function voarAte(obj,x,y,z,dur,fim){ const p0=obj.position.clone(); tween(dur,k=>{ const e=k*k*(3-2*k); obj.position.set(p0.x+(x-p0.x)*e, p0.y+(y-p0.y)*e+Math.sin(k*Math.PI)*.8, p0.z+(z-p0.z)*e); },fim); }
  function fumaca(x,y,z,cor,n){ for(let i=0;i<(n||16);i++) part(x+(Math.random()-.5)*.5,y+Math.random()*.6,z+(Math.random()-.5)*.5,cor||'#8a8790',new THREE.Vector3((Math.random()-.5)*1.6,.4+Math.random()*1.2,(Math.random()-.5)*1.6),.9+Math.random()*.5,-.3,.14+Math.random()*.1); }
  function frascos(n,cor,de){ for(let i=0;i<n;i++){ const f=new THREE.Group(); add(f,cil(.09,.12,.26,new THREE.MeshBasicMaterial({color:cor}),8),0,0,0); add(f,cil(.04,.04,.09,M('#8a6a3a'),6),0,.17,0); f.position.set(de[0]+(i-(n-1)/2)*.35,de[1],de[2]); sala.add(f); setTimeout(()=>{ tween(.5,k=>{ f.position.y=de[1]+k*.9; f.rotation.y=k*4; },()=>voarAte(f,GRUPO[0]+(i-1)*.5,1,GRUPO[1],1.1,()=>sumir(f,.3))); },300+i*250); } }
  function heroisFx(fn){ Object.values(atores).filter(a=>a.lado==='jog'&&a.estado!=='morto').forEach((a,k)=>setTimeout(()=>fn(a),k*180)); }
  const KOBOLD={pele:'#a8532e',corpo:'#6a4a2a',pernas:'#4a3420',escala:.6,focinho:true,cauda:true,capacete:'nenhum'};
  function maosAoAlto(h){ h.p.bracoe.rotation.set(-2.9,0,-.25); h.p.bracod.rotation.set(-2.9,0,.25); }
  const CENAS_FEITAS=['gaiola','relicario','livro','altar','fonte','ovo','negociar_ovo','mineiros','pip','farol']; // cenas feitas à mão; as outras vêm dos dados
  function adereçoDecisao(d, ac, rnd){
    const altar=(x,z)=>{ add(sala,box(2,1,1,M(tema.parede)),x,.5,z); add(sala,box(2.2,.12,1.2,M(tema.chao)),x,1.06,z); };
    const C={d, foco:[2,1.2,-2.6], dist:6, ang:.36, idle:null}; R.dcena=C;
    if((DECISOES[d]&&DECISOES[d].cena)||!CENAS_FEITAS.includes(d)){ cenaDados(d,C,rnd); return; }
    if(d==='gaiola'){
      const g=new THREE.Group(); C.portinha=[];
      for(let i=0;i<10;i++){ const a=i/10*Math.PI*2; const b=add(g,cil(.03,.03,1.8,M('#4a4a50'),4),Math.cos(a)*.6,0,Math.sin(a)*.6); if(i===2||i===3) C.portinha.push(b); }
      add(g,cil(.65,.65,.08,M('#3a3a40'),10),0,.9,0); add(g,cil(.65,.65,.08,M('#3a3a40'),10),0,-.9,0); add(g,cil(.02,.02,3,M('#3a3a40'),4),0,2.4,0);
      const pr=humanoide({pele:'#d8a880',corpo:'#6b5a44',pernas:'#3a3028',cabelo:'#5a3a1c',barba:true}); pr.g.scale.set(.8,.8,.8); pr.g.position.y=-.86; pr.g.rotation.y=Math.atan2(GRUPO[0]-2,GRUPO[1]+2.6); g.add(pr.g);
      add(sala,g,2,2.2,-2.6); R.balanco=g; C.gaiola=g; C.npc=pr; C.foco=[2,1.5,-2.6]; C.dist=5.6;
      add(sala,box(.5,.06,.7,M('#5a4a3a')),3.4,.03,-2.2).rotation.y=.4; // a pá encostada
      C.idle=t=>{ if(!C.solto&&!C.quieto){ pr.p.bracoe.rotation.x=-1.6+Math.sin(t*6)*.25; pr.p.bracod.rotation.x=-1.6+Math.sin(t*6+1)*.25; } };
    }
    if(d==='relicario'||d==='livro'||d==='altar'){
      altar(2,-3);
      const it=new THREE.Group(); it.position.set(2,1.12,-3); sala.add(it); C.item=it; C.foco=[2,1.3,-3]; C.dist=5;
      if(d==='relicario'){ const ms=M('#6a6a78'), mo=M('#3a3a46'); add(it,box(.5,.26,.34,ms),0,.13,0); const tampa=add(it,box(.54,.1,.38,mo),0,.31,0); add(it,box(.3,.06,.22,mo),0,.39,0); [-1,1].forEach(sx=>add(it,box(.04,.3,.36,mo),.22*sx,.15,0)); add(it,box(.12,.12,.04,mo),0,.17,.18);
        const gema=add(it,new THREE.Mesh(new THREE.OctahedronGeometry(.07,0),new THREE.MeshLambertMaterial({color:'#9b6aff',emissive:'#5a1aa0'})),0,.17,.21); R.pulsar=gema; }
      if(d==='livro'){ const capa=add(it,box(.66,.05,.46,new THREE.MeshLambertMaterial({color:'#1f3a44',emissive:'#0a3a4a'})),0,.03,0); R.pulsar=capa; const mp=M('#cfc7a8');
        [-1,1].forEach(sx=>{ const pg=add(it,box(.3,.05,.42,mp),.155*sx,.08,0); pg.rotation.z=-.1*sx; for(let k=0;k<4;k++) add(pg,box(.22,.005,.02,M('#2a4a5a')),0,.028,-.14+k*.08); }); add(it,box(.04,.07,.44,M('#1f3a44')),0,.08,0); }
      if(d==='relicario') [[1.15,-2.35],[2.85,-2.35]].forEach(([x,z])=>{ const v=vela(rnd,'#c89aff'); v.position.set(x,0,z); sala.add(v); });
      if(d==='livro') C.idle=()=>{ if(C.item.visible&&Math.random()<.05) part(2+(Math.random()-.5)*.3,1.12,-2.78,'#57d3e0',new THREE.Vector3(0,-.4,0),.7,4,.05); };
      if(d==='altar'){
        const v=humanoide({pele:'#c89a78',corpo:'#e7d8c2',pernas:'#8a7a6a',cabelo:'#3a2414',cabeloLongo:true}); v.g.rotation.z=-Math.PI/2; v.g.position.set(1.15,1.56,-3); sala.add(v.g); C.npc=v;
        add(sala,box(.06,.06,.8,M('#3a3a40')),1.6,1.5,-3); add(sala,box(.06,.06,.8,M('#3a3a40')),2.6,1.5,-3);
        const cult={pele:'#d8b08a',corpo:'#2a4a4f',pernas:'#1f3438',manto:true,capacete:'capuz_culto',capuzCor:'#24403f',arma:'adaga'};
        C.cultistas=[npc(cult,.6,-2,0),npc(cult,3.4,-2,0)]; C.cultistas.forEach(h=>{ olhar(h,2,-3); h.p.bracod.rotation.x=-1.2; });
        C.foco=[2,1.2,-2.6]; C.dist=6.4;
        C.idle=t=>{ if(!C.livre) C.cultistas.forEach((h,i)=>{ if(!h.caido&&!h.fugindo) h.p.bracod.rotation.x=-1.2+Math.sin(t*3+i*2)*.3; }); };
      }
    }
    if(d==='fonte'){ add(sala,cil(1.4,1.5,.6,M('#8a8790'),12),2,.3,-2.5); const ag=add(sala,cil(1.25,1.25,.05,new THREE.MeshBasicMaterial({color:'#c8d8f0'}),12),2,.6,-2.5); R.pulsar=ag; add(sala,cil(.2,.25,1.4,M('#8a8790'),8),2,1,-2.5); C.agua=ag; C.foco=[2,.9,-2.5]; C.dist=5.4;
      C.idle=()=>{ if(Math.random()<.12) part(2+(Math.random()-.5)*.3,1.7,-2.5+(Math.random()-.5)*.3,'#dfe8ff',new THREE.Vector3((Math.random()-.5)*1.2,.6,(Math.random()-.5)*1.2),.8,5,.05); }; }
    if(d==='ovo'){ for(let i=0;i<9;i++){ const a=i/9*Math.PI*2; add(sala,box(.5,.4,.5,M(tema.parede)),2+Math.cos(a)*1.1,.2,-2.5+Math.sin(a)*1.1).rotation.y=a; }
      const ovo=add(sala,new THREE.Mesh(new THREE.SphereGeometry(.6,10,8),new THREE.MeshLambertMaterial({color:'#b8321f',emissive:'#4a0a00'})),2,.75,-2.5); ovo.scale.y=1.3; R.pulsar=ovo; C.ovo=ovo; C.foco=[2,.9,-2.5]; C.dist=5; }
    if(d==='negociar_ovo'){
      const ovo=add(sala,new THREE.Mesh(new THREE.SphereGeometry(.45,10,8),new THREE.MeshLambertMaterial({color:'#b8321f',emissive:'#4a0a00'})),.3,1.15,.6); ovo.scale.y=1.3; R.pulsar=ovo; C.ovo=ovo;
      const dr=dragao('#b8321f','#e0a050'); dr.g.position.set(4.3,0,-2.4); dr.g.rotation.y=Math.atan2(.3-4.3,.6+2.4); sala.add(dr.g); C.dragao=dr;
      C.foco=[2.4,1.6,-1]; C.dist=8.5; C.ang=.3;
      C.idle=t=>{ if(C.voando) return; dr.p.pescoco.rotation.x=Math.sin(t*1.4)*.06; dr.p.asa0.rotation.z=Math.sin(t*1.1)*.05; dr.p.asa1.rotation.z=-Math.sin(t*1.1)*.05; if(Math.random()<.06){ const v=new THREE.Vector3(); dr.p.cabeca.getWorldPosition(v); part(v.x,v.y+.2,v.z,'#5a5050',new THREE.Vector3((Math.random()-.5)*.3,.8,(Math.random()-.5)*.3),1.2,-.2,.12); } };
    }
    if(d==='mineiros'){
      C.mineiros=[0,1,2,3].map(i=>{ const h=npc({pele:['#d8a880','#b98060','#8a5a3a','#e0b896'][i],corpo:'#5a4a3a',pernas:'#3a3028',capacete:'cabelo',cabelo:['#2a1c14','#5a3a1c','#8a8a8a','#1a1a22'][i],barba:i%2===0},-1+i*1.4,-3.7,Math.PI);
        const q=new THREE.Group(); q.position.set(0,-.5,.02); q.rotation.x=1.2; h.p.bracod.add(q); add(q,box(.05,.6,.05,M('#6a4a2a')),0,.25,0); add(q,box(.5,.06,.06,M('#8a8c90')),0,.55,0); return h; });
      C.corrente=add(sala,box(4.6,.05,.05,M('#3a3a40')),1.1,.1,-3.55);
      add(sala,box(1.4,.5,.4,M('#4a3a34')),1.1,.25,-4.9); // a veia de ferro
      for(let i=0;i<6;i++) add(sala,box(.16,.12,.1,M('#9a6a5a')),.6+i*.2,.55+(i%2)*.1,-4.7);
      add(sala,cil(.3,.25,.6,M('#5a5a60'),10),5,.3,-3.3);
      const k=npc(KOBOLD,5.25,-3.3,0); k.g.rotation.z=Math.PI/2; k.g.position.y=.72; C.kobold=k;
      C.foco=[1.8,1,-3.3]; C.dist=7.4;
      C.idle=t=>{ C.mineiros.forEach((h,i)=>{ if(h.livre) return; const s=Math.sin(t*4+i*1.3); h.p.bracoe.rotation.x=-1.7+s*.7; h.p.bracod.rotation.x=-1.7+s*.7; });
        if(!C.acordou){ const s=1+Math.sin(t*2)*.04; k.g.scale.set(.6*s,.6,.6*s); if(Math.random()<.02) part(5.3,1.2,-3.3,'#e8e2d2',new THREE.Vector3(.2,.5,0),1.4,-.1,.08); } };
    }
    if(d==='pip'){
      for(let i=0;i<4;i++) add(sala,barril(rnd),1+i*.9,0,-3.5+(i%2)*.5);
      const pip=npc(Object.assign({},KOBOLD,{capacete:'panela',escala:.55,corpo:'#7a5a3a'}),2.2,-2.3); maosAoAlto(pip); C.npc=pip;
      C.foco=[2,.8,-2.6]; C.dist=4.6; C.ang=.28;
      C.idle=t=>{ if(!C.livre) pip.g.position.x=2.2+Math.sin(t*38)*.015; };
    }
    if(d==='livro'){} // (o livro vem junto com o altar acima)
    if(d==='farol'){
      const l=add(sala,new THREE.Mesh(new THREE.IcosahedronGeometry(.8,1),new THREE.MeshLambertMaterial({color:'#e8f6ff',emissive:'#1a3a4a',transparent:true,opacity:.85})),2,2.6,-3.4); R.pulsar=l; add(sala,cil(.6,.8,2,M(tema.parede),8),2,1,-3.4);
      add(sala,barril(rnd,'#4a5a50'),3.5,0,-3); add(sala,box(.12,.6,.12,M('#5a3a22')),1.1,.9,-3.4); add(sala,box(.5,.08,.08,M('#c23b30')),1.1,1.2,-3.3);
      C.lente=l; C.foco=[2,1.7,-3.2]; C.dist=6.4;
    }
  }
  // ---------- cenas de decisão descritas por dados (DECISOES[id].cena em data.js) ----------
  // Uma aventura nova não precisa de código para a sala de decisão: o NPC, os figurantes, os objetos
  // e a reação a cada resultado do voto vêm dos dados. Formato completo na skill criar-one-shot.
  const ESPECIE={ kobold:KOBOLD };
  const maos=h=>{ if(h.p&&h.p.bracoe) maosAoAlto(h); };
  function specPersonagem(q){
    if(q&&typeof q==='object') return q;
    const k=String(q||'').replace(/^npc:/,'');
    const ext=typeof PERSONAGENS!=='undefined'&&PERSONAGENS[k];
    const base=ext||(typeof Retrato!=='undefined'&&Retrato.NPCS&&Retrato.NPCS[k]);
    if(base){ const s=Object.assign({}, base.focinho?KOBOLD:{pernas:'#3a3028'}, base, base.corpo3d||{}); if(base.focinho&&!base.corpo3d&&base.capacete==null) s.capacete='nenhum'; return s; }
    return null;
  }
  function figura(q){
    const s=specPersonagem(q); if(s) return humanoide(s);
    if(typeof q==='string'&&ESPECIE[q]) return humanoide(ESPECIE[q]);
    return modeloInimigo({modelo:q||'cultista'});
  }
  const VAGAS=[[2,-3.2],[3.7,-3],[.4,-3.3],[4.8,-1.8],[-.6,-2.6],[5.4,-3.6]];
  const OBJ={
    altar:(c)=>{ const g=grupo(); add(g,box(2,1,1,M(tema.parede)),0,.5,0); add(g,box(2.2,.12,1.2,M(tema.chao)),0,1.06,0); g.userData.topo=1.12; return g; },
    mesa:(c)=>{ const g=grupo(), m=MT('#6a4a2a','madeira'); add(g,box(1.8,.1,.9,m),0,.8,0); [[-.8,-.35],[.8,-.35],[-.8,.35],[.8,.35]].forEach(([x,z])=>add(g,box(.1,.8,.1,m),x,.4,z)); add(g,cil(.08,.06,.2,M(c||'#c8a060'),6),-.4,.95,0); add(g,box(.3,.05,.22,M('#cfc7a8')),.3,.88,.1); g.userData.topo=.86; return g; },
    gaiola:(c)=>{ const g=grupo(), m=M(c||'#4a4a50'); g.userData.barras=[]; for(let i=0;i<10;i++){ const a=i/10*Math.PI*2; const b=add(g,cil(.03,.03,1.8,m,4),Math.cos(a)*.6,1.3,Math.sin(a)*.6); if(i===2||i===3) g.userData.barras.push(b); }
      add(g,cil(.65,.65,.08,m,10),0,2.2,0); add(g,cil(.65,.65,.08,m,10),0,.4,0); add(g,cil(.02,.02,3,m,4),0,3.7,0); g.position.y=.9; g.userData.dentro=true; return g; },
    corrente:(c)=>{ const g=grupo(); for(let i=0;i<9;i++){ const e=add(g,box(.16,.05,.08,M(c||'#3a3a40')),-1.4+i*.35,.08,0); e.rotation.x=i%2?Math.PI/2:0; } add(g,box(.3,.3,.3,M('#2a2a30')),1.8,.15,0); return g; },
    fonte:(c)=>{ const g=grupo(); add(g,cil(1.2,1.3,.6,M('#8a8790'),12),0,.3,0); const a=add(g,cil(1.05,1.05,.05,new THREE.MeshBasicMaterial({color:c||'#9ad0f0'}),12),0,.6,0); add(g,cil(.18,.22,1.3,M('#8a8790'),8),0,.95,0); g.userData.brilho=a; return g; },
    poco:(c)=>{ const g=grupo(); add(g,cil(.9,.95,.7,MT(tema.parede,'pedra'),10),0,.35,0); const a=add(g,cil(.75,.75,.04,new THREE.MeshBasicMaterial({color:c||'#1f6a80'}),10),0,.6,0); [-1,1].forEach(s=>add(g,box(.1,1.5,.1,MT('#5a3a22','madeira')),s*.85,1.1,0)); add(g,box(1.9,.1,.1,MT('#5a3a22','madeira')),0,1.85,0); g.userData.brilho=a; return g; },
    cristal:(c)=>{ const g=grupo(); add(g,cil(.45,.55,.5,MT(tema.parede,'pedra'),6),0,.25,0); const k=add(g,new THREE.Mesh(new THREE.OctahedronGeometry(.4,0),new THREE.MeshLambertMaterial({color:c||tema.acento,emissive:c||tema.acento,emissiveIntensity:.6})),0,1.05,0); k.scale.y=1.6; g.userData.brilho=k; g.userData.gira=k; return g; },
    orbe:(c)=>{ const g=grupo(); add(g,cil(.12,.2,1,MT(tema.parede,'pedra'),6),0,.5,0); const k=add(g,new THREE.Mesh(new THREE.IcosahedronGeometry(.32,1),new THREE.MeshLambertMaterial({color:c||'#e8f6ff',emissive:c||tema.acento,emissiveIntensity:.5,transparent:true,opacity:.9})),0,1.3,0); g.userData.brilho=k; return g; },
    livro:(c)=>{ const g=grupo(), m=MT('#5a3a22','madeira'); add(g,box(.2,1,.2,m),0,.5,0); const t=add(g,box(.7,.06,.5,m),0,1.02,0); t.rotation.x=-.3; const k=add(g,box(.6,.06,.42,new THREE.MeshLambertMaterial({color:c||'#6a2a2a',emissive:c||'#3a0a0a',emissiveIntensity:.4})),0,1.09,.02); k.rotation.x=-.3; g.userData.brilho=k; return g; },
    bau:(c)=>{ const g=grupo(), m=MT(c||'#6a4a2a','madeira'); add(g,box(.9,.5,.6,m),0,.25,0); const tp=add(g,box(.92,.2,.62,m),0,.6,0); add(g,box(.94,.06,.08,M('#c9a13a')),0,.42,.28); [-.3,0,.3].forEach(x=>add(g,cil(.08,.08,.03,M('#e2c04a',{emissive:'#3a2a00'}),6),x,.73,(Math.random()-.5)*.2)); g.userData.tampa=tp; return g; },
    ovo:(c)=>{ const g=grupo(); for(let i=0;i<8;i++){ const a=i/8*Math.PI*2; add(g,box(.4,.3,.4,M(tema.parede)),Math.cos(a)*.9,.15,Math.sin(a)*.9).rotation.y=a; } const o=add(g,new THREE.Mesh(new THREE.SphereGeometry(.5,10,8),new THREE.MeshLambertMaterial({color:c||'#b8321f',emissive:c||'#4a0a00',emissiveIntensity:.5})),0,.65,0); o.scale.y=1.3; g.userData.brilho=o; return g; },
    estatua:(c)=>{ const g=grupo(); add(g,box(1,.5,1,MT(tema.parede,'pedra')),0,.25,0); const h=humanoide({pele:c||'#8a8790',corpo:c||'#8a8790',pernas:c||'#8a8790',cabelo:c||'#8a8790',capacete:'nenhum'}); h.g.scale.set(1.3,1.3,1.3); h.g.position.y=.5; g.add(h.g); return g; },
    pilar:(c)=>{ const g=grupo(); add(g,cil(.3,.35,2.6,MT(c||tema.parede,'pedra'),8),0,1.3,0); add(g,box(.8,.2,.8,MT(c||tema.parede,'pedra')),0,2.7,0); return g; },
    trono:(c)=>{ const g=grupo(), m=MT(c||tema.parede,'pedra'); add(g,box(1.4,.5,1.1,m),0,.25,0); add(g,box(1.3,2.2,.3,m),0,1.4,-.45); [-1,1].forEach(s=>add(g,box(.25,.8,.9,m),s*.6,.8,0)); return g; },
    tumulo:(c)=>{ const g=grupo(), m=MT(c||tema.parede,'pedra'); add(g,box(.9,.6,2,m),0,.3,0); const t=add(g,box(1,.12,2.1,m),0,.66,0); g.userData.tampa=t; return g; },
    fogueira:(c)=>{ const g=grupo(); [0,1,2].forEach(i=>{ const t=add(g,cil(.07,.07,.9,MT('#5a3a1c','madeira'),5),0,.08,0); t.rotation.z=Math.PI/2; t.rotation.y=i*1.05; }); const f=add(g,new THREE.Mesh(new THREE.ConeGeometry(.3,.7,6),new THREE.MeshBasicMaterial({color:c||'#ffa040'})),0,.4,0); f.userData.chama=true; g.userData.brilho=f; return g; },
    velas:(c)=>{ const g=grupo(); [[-.4,0],[.3,.2],[0,-.3]].forEach(([x,z])=>{ const v=vela(Math.random,c); v.position.set(x,0,z); g.add(v); }); return g; },
    barris:(c)=>{ const g=grupo(); for(let i=0;i<3;i++){ const b=barril(Math.random,c); b.position.set(i*.75-.75,0,(i%2)*.4); g.add(b); } return g; },
    caixas:(c)=>{ const g=grupo(), m=MT(c||'#7a5a34','madeira'); add(g,box(.7,.7,.7,m),0,.35,0); add(g,box(.6,.6,.6,m),.75,.3,.1); add(g,box(.5,.5,.5,m),.35,.95,0).rotation.y=.4; return g; },
    alavanca:(c)=>{ const g=grupo(); add(g,box(.5,.4,.4,MT(tema.parede,'pedra')),0,.2,0); const h=add(g,cil(.04,.04,.8,M(c||'#8a8c90'),5),0,.7,0); h.rotation.z=.5; add(g,new THREE.Mesh(new THREE.SphereGeometry(.08,6,5),M('#c23b30')),-.2,1.05,0); return g; },
    estandarte:(c)=>{ const g=grupo(); add(g,cil(.04,.04,2.6,MT('#5a3a22','madeira'),5),0,1.3,0); add(g,box(.8,.05,.05,MT('#5a3a22','madeira')),0,2.5,0); add(g,box(.7,1.2,.03,M(c||tema.acento)),0,1.85,0); return g; },
    ossos:(c)=>{ const g=grupo(); for(let i=0;i<10;i++) add(g,box(.25,.06,.06,M(c||'#e6dfca')),(Math.random()-.5)*1,.04+i*.02,(Math.random()-.5)*.8).rotation.y=Math.random()*3; add(g,new THREE.Mesh(new THREE.SphereGeometry(.12,6,5),M(c||'#e6dfca')),0,.25,0); return g; },
    portao:(c)=>{ const g=grupo(), m=M(c||'#3a3a40'); for(let i=0;i<7;i++) add(g,box(.06,2.4,.06,m),-1+i*.33,1.2,0); [.5,1.5,2.3].forEach(y=>add(g,box(2.1,.08,.08,m),0,y,0)); return g; },
  };
  function cenaDados(d, C, rnd, D0){
    const D=D0||DECISOES[d]||{}, S=D.cena||{}; C.dados=S; C.objs=[]; C.extras=[];
    const pos=(o,i)=>o&&o.x!=null?[o.x,o.z]:VAGAS[i%VAGAS.length];
    // objetos
    (S.objetos||[]).forEach((o,i)=>{ if(typeof o==='string') o={tipo:o}; const f=OBJ[o.tipo]; if(!f) return; const g=f(o.cor); const [x,z]=pos(o,i); g.position.x=x; g.position.z=z; if(o.giro) g.rotation.y=o.giro; sala.add(g); C.objs.push({o,g}); });
    if(!C.objs.length&&!(D.npc||S.npc)) { const g=OBJ.cristal(); g.position.set(2,0,-3); sala.add(g); C.objs.push({o:{tipo:'cristal'},g}); }
    const principal=C.objs.find(x=>x.o.principal)||C.objs[0]; C.principal=principal;
    if(principal&&principal.g.userData.brilho){ const b=principal.g.userData.brilho; if(b.material&&b.material.emissive){ b.material=b.material.clone(); R.pulsar=b; } }
    // NPC principal
    const nq=S.npc||(D.npc&&{quem:D.npc.quem}); 
    if(nq){ const q=typeof nq==='string'?{quem:nq}:nq; const h=figura(q.quem||q);
      const pose=q.pose||(D.npc&&D.npc.exp==='medo'?'medo':'em_pe');
      const gaiola=C.objs.find(x=>x.o.tipo==='gaiola'), altar=C.objs.find(x=>x.o.tipo==='altar'||x.o.tipo==='mesa');
      let [x,z]=q.x!=null?[q.x,q.z]:[2.2,-2.2];
      if(pose==='na_gaiola'&&gaiola){ const gg=gaiola.g; h.g.scale.multiplyScalar(.8); h.g.position.set(0,.45,0); h.g.rotation.y=Math.atan2(GRUPO[0]-gg.position.x,GRUPO[1]-gg.position.z); gg.add(h.g); R.balanco=gg; C.gaiola=gg; }
      else if(pose==='deitado'&&altar){ const ag=altar.g; h.g.rotation.z=-Math.PI/2; h.g.position.set(ag.position.x-.85,(ag.userData.topo||1)+.44,ag.position.z); sala.add(h.g); }
      else { h.g.position.set(x,0,z); h.g.rotation.y=Math.atan2(GRUPO[0]-x,GRUPO[1]-z); sala.add(h.g); }
      if(pose==='maos'||pose==='medo') maos(h);
      if(pose==='ajoelhado'||pose==='acorrentado'){ h.g.position.y-=.22; if(h.p.pernae){ h.p.pernae.rotation.x=-1.3; h.p.pernad.rotation.x=-1.3; } if(h.p.cabeca) h.p.cabeca.rotation.x=.35; }
      if(pose==='acorrentado'){ const c=OBJ.corrente(); c.position.set(h.g.position.x+1.4,0,h.g.position.z-.3); sala.add(c); C.objs.push({o:{tipo:'corrente',auto:true},g:c}); }
      C.npc=h; C.pose=pose; C.npcPos=C.gaiola?[C.gaiola.position.x,C.gaiola.position.z]:[h.g.position.x,h.g.position.z];
    }
    // figurantes (guardas, cultistas, outros presos)
    (S.extras||[]).forEach(e=>{ if(typeof e==='string') e={quem:e}; const n=e.n||1; for(let i=0;i<n;i++){
      const h=figura(e.quem); const base=C.npcPos||[2.2,-2.2]; const k=C.extras.length, lado=k%2?1:-1, anelN=Math.floor(k/2);
      const x=e.x!=null?e.x+i*1.2:base[0]+lado*(1.5+anelN*.9), z=e.z!=null?e.z:base[1]+.2-anelN*.5;
      h.g.position.set(x,0,z); sala.add(h.g); if(C.npc) olhar(h,C.npc.g.getWorldPosition(new THREE.Vector3()).x,C.npcPos?C.npcPos[1]:-2.2); else olhar(h,GRUPO[0],GRUPO[1]);
      if(e.pose==='maos'||e.pose==='medo') maos(h); if(e.pose==='guarda'&&h.p.bracod) h.p.bracod.rotation.x=-1.2; if(e.pose==='dormindo'){ h.g.rotation.z=Math.PI/2; h.g.position.y=.3; h.dormindo=true; }
      h.pose=e.pose; C.extras.push(h); } });
    // câmera
    const alvo=C.npcPos||(principal?[principal.g.position.x,principal.g.position.z]:[2,-2.6]);
    C.foco=S.foco||[alvo[0]-.2,1.2,alvo[1]-.2]; C.dist=S.dist||(C.extras.length>1?7.2:5.8); C.ang=S.ang==null?.34:S.ang;
    // animação parada
    C.idle=t=>{
      if(C.npc&&!C.livre){ const p=C.npc.p; if(C.pose==='na_gaiola'&&p.bracoe){ p.bracoe.rotation.x=-1.6+Math.sin(t*6)*.25; p.bracod.rotation.x=-1.6+Math.sin(t*6+1)*.25; }
        if(C.pose==='medo') C.npc.g.position.x=C.npcPos[0]+Math.sin(t*38)*.012;
        if(C.pose==='trabalhando'&&p.bracoe){ const s=Math.sin(t*4); p.bracoe.rotation.x=-1.7+s*.7; p.bracod.rotation.x=-1.7+s*.7; } }
      C.extras.forEach((h,i)=>{ if(h.livre) return; if(h.pose==='guarda'&&h.p.bracod) h.p.bracod.rotation.x=-1.2+Math.sin(t*3+i*2)*.3; if(h.dormindo){ const s=1+Math.sin(t*2+i)*.04; h.g.scale.set(s*h.g.scale.y,h.g.scale.y,s*h.g.scale.y); } if(h.pose==='trabalhando'&&h.p.bracoe){ const s=Math.sin(t*4+i*1.3); h.p.bracoe.rotation.x=-1.7+s*.7; h.p.bracod.rotation.x=-1.7+s*.7; } });
      C.objs.forEach(({g})=>{ if(g.userData.gira) g.userData.gira.rotation.y=t*.8; });
    };
  }
  // passos de reação: cada um é uma palavra; os passos rodam em sequência
  const SAIDA=[8.6,-1.5];
  function passoReacao(C, passo, cor){
    const [verbo,arg]=String(passo).split(':'); const h=C.npc, ac=cor||tema.acento;
    const obj=arg!=null&&!isNaN(+arg)?C.objs[+arg]:C.principal; const og=obj&&obj.g; const op=og?{x:og.position.x,z:og.position.z}:{x:2,z:-3};
    const soltar=()=>{ if(!h) return; C.livre=true; if(C.gaiola){ const g=C.gaiola, y0=g.position.y; R.balanco=null; tween(.9,k=>{ g.position.y=y0-y0*k*k; },()=>{ shake=Math.max(shake,.3); fumaca(g.position.x,0,g.position.z,'#8a8278',12); (g.userData.barras||[]).forEach(b=>b.visible=false); sala.attach(h.g); h.g.position.y=0; }); }
      C.objs.filter(x=>x.o.tipo==='corrente').forEach(x=>sumir(x.g,.3)); h.g.rotation.z=0; if(C.pose==='deitado'){ h.g.position.set(h.g.position.x+.2,0,h.g.position.z+.9); } if(h.p.pernae){ h.p.pernae.rotation.x=0; h.p.pernad.rotation.x=0; } if(C.pose==='ajoelhado'||C.pose==='acorrentado') h.g.position.y+=.22; if(h.p.bracoe){ h.p.bracoe.rotation.set(0,0,0); h.p.bracod.rotation.set(0,0,0); } if(h.p.cabeca) h.p.cabeca.rotation.x=0; C.pose='em_pe'; };
    const V={
      solta:()=>{ soltar(); return C.gaiola?1.6:.6; },
      junta:()=>{ if(!h) return 0; soltar(); pular(h.g,1,.3); setTimeout(()=>caminhar(h,GRUPO[0]+1.3,GRUPO[1]-.4,1.5,()=>olhar(h,GRUPO[0],GRUPO[1]-2)),450); return 2.1; },
      vai_embora:()=>{ if(!h) return 0; soltar(); setTimeout(()=>caminhar(h,SAIDA[0],SAIDA[1],1.6,()=>{ h.g.visible=false; }),200); return 1.6; },
      foge:()=>{ if(!h) return 0; setTimeout(()=>{ const p=h.g.getWorldPosition(new THREE.Vector3()); fumaca(p.x,.1,p.z,'#5a5560',24); shake=Math.max(shake,.25); h.g.visible=false; },300); return 1; },
      some:()=>{ if(!h) return 0; const p=h.g.getWorldPosition(new THREE.Vector3()); subir(p,ac,18); setTimeout(()=>sumir(h.g,.5),300); return 1.1; },
      levado:()=>{ if(!h) return 0; const p=h.g.getWorldPosition(new THREE.Vector3()); fumaca(p.x,p.y,p.z,ac,24); sumir(h.g,.5); return 1; },
      comemora:()=>{ if(!h) return 0; soltar(); maos(h); pular(h.g,2,.45); setTimeout(()=>{ if(h.p.bracoe){ h.p.bracoe.rotation.set(0,0,0); h.p.bracod.rotation.set(0,0,0); } },900); return 1.1; },
      aceno:()=>{ if(!h) return 0; olhar(h,GRUPO[0],GRUPO[1]); if(h.p.cabeca) tween(.9,k=>{ h.p.cabeca.rotation.x=Math.sin(k*Math.PI*2)*.25; }); return 1; },
      triste:()=>{ if(!h) return 0; C.livre=true; tween(1,k=>{ if(h.p.bracoe){ h.p.bracoe.rotation.x*=1-k; h.p.bracod.rotation.x*=1-k; } if(h.p.cabeca) h.p.cabeca.rotation.x=k*.5; }); return 1.2; },
      bravo:()=>{ if(h){ C.livre=true; if(h.p.bracoe){ h.p.bracoe.rotation.set(0,0,0); h.p.bracod.rotation.set(0,0,0); } tween(1.4,k=>h.mats.forEach(m=>m.emissive&&m.emissive.setRGB(.7*Math.sin(k*Math.PI),0,0))); } shake=Math.max(shake,.3); return 1.2; },
      cai:()=>{ if(!h) return 0; C.livre=true; piscarH(h); tween(.4,k=>{ h.g.rotation.x=-k*Math.PI/2; h.g.position.y=k*.2; }); return .8; },
      extras_fogem:()=>{ C.extras.forEach((e,i)=>{ e.livre=true; e.g.rotation.z=0; setTimeout(()=>caminhar(e,SAIDA[0],SAIDA[1]+i*.8,1.3,()=>{ e.g.visible=false; }),i*120); }); return 1.4; },
      extras_caem:()=>{ C.extras.forEach((e,i)=>setTimeout(()=>{ e.livre=true; piscarH(e); tween(.4,k=>{ e.g.rotation.x=-k*Math.PI/2; e.g.position.y=k*.2; }); anel(e.g.position,'#ff5a4a',1.2); shake=Math.max(shake,.3); },i*300)); return .5+C.extras.length*.3; },
      extras_juntam:()=>{ C.extras.forEach((e,i)=>{ e.livre=true; e.g.rotation.z=0; if(e.p.bracoe){ e.p.bracoe.rotation.set(0,0,0); e.p.bracod.rotation.set(0,0,0); } setTimeout(()=>caminhar(e,GRUPO[0]+1.8+i*.5,GRUPO[1]-1-i*.3,1.4,()=>olhar(e,GRUPO[0],GRUPO[1])),i*150); }); return 1.8; },
      extras_comemoram:()=>{ C.extras.forEach((e,i)=>{ e.livre=true; e.g.rotation.z=0; e.g.position.y=0; olhar(e,GRUPO[0],GRUPO[1]); setTimeout(()=>{ maos(e); pular(e.g,2,.35); },i*120); }); return 1.2; },
      extras_acordam:()=>{ const dorm=C.extras.filter(e=>e.pose==='dormindo'); (dorm.length?dorm:C.extras).forEach(e=>{ e.dormindo=false; e.livre=true; tween(.4,k=>{ e.g.rotation.z=Math.PI/2*(1-k); e.g.position.y=.3*(1-k); },()=>{ olhar(e,GRUPO[0],GRUPO[1]); pular(e.g,2,.4); maos(e); }); }); const e0=dorm[0]||C.extras[0]; anel({x:e0?e0.g.position.x:2,z:e0?e0.g.position.z:-3},'#ff3a2a',2.5); shake=.5; R.flare=.8; return 1.2; },
      quebra:()=>{ if(!og) return 0; setTimeout(()=>{ og.visible=false; if(R.pulsar&&og.getObjectById(R.pulsar.id)) R.pulsar=null; explosao(op,ac,24); explosao(op,'#e8e2d2',10); anel(op,ac,4); shake=.6; R.flare=1; },300); return 1; },
      pega:()=>{ if(!og) return 0; const b=og.userData.brilho||og; if(R.pulsar===b) R.pulsar=null; const w=b.getWorldPosition(new THREE.Vector3()); sala.attach(b); b.position.copy(w); voarAte(b,GRUPO[0],1.1,GRUPO[1],1.3,()=>sumir(b,.3)); return 1.6; },
      brilha:()=>{ R.pulsoForte=1.5; if(og) anel(op,ac,3); R.flare=.6; return 1; },
      apaga:()=>{ const b=og&&og.userData.brilho; if(b&&b.material){ b.material=b.material.clone(); const m=b.material, c0=m.color.clone(); tween(1,k=>{ m.color.lerpColors(c0,new THREE.Color('#2a2630'),k); if(m.emissive) m.emissive.multiplyScalar(1-k*.2); }); if(R.pulsar===b) R.pulsar=null; } fumaca(op.x,1,op.z,'#5a5560',10); return 1; },
      fogo:()=>{ for(let i=0;i<16;i++) setTimeout(()=>part(op.x+(Math.random()-.5)*.6,1,op.z+(Math.random()-.5)*.5,i%2?'#ff7a2a':'#ffd24a',new THREE.Vector3((Math.random()-.5)*.6,1.8,(Math.random()-.5)*.6),.7,-.5,.12),i*70); setTimeout(()=>{ shake=.4; R.flare=.8; if(og) sumir(og,.8); },700); return 1.6; },
      abre:()=>{ const t=og&&og.userData.tampa; if(t) tween(.6,k=>{ t.rotation.x=-k*1.2; t.position.z=-k*.2; }); for(let i=0;i<10;i++) part(op.x,.8,op.z,'#ffd24a',new THREE.Vector3((Math.random()-.5)*1.5,2+Math.random(),(Math.random()-.5)*1.5),.8,6,.07); return 1; },
      cura:()=>{ heroisFx(a=>{ anel(a.raiz.position,'#9ae0a0',1.2); subir(a.raiz.position,'#9ae0a0',8); }); return 1.2; },
      dano:()=>{ heroisFx(a=>{ explosao(a.raiz.position,'#c23b30',8); piscar(a); }); shake=.4; return 1.2; },
      pocoes:()=>{ frascos(2,'#e8404a',[op.x,.9,op.z]); return 1.8; },
      ouro:()=>{ frascos(3,'#e2c04a',[op.x,.9,op.z]); return 1.8; },
      tremor:()=>{ shake=.7; return .6; },
      luz:()=>{ R.flare=1; return .4; },
      espera:()=>.8,
    };
    const f=V[verbo]; return f?f():0;
  }
  function reagirDados(f,C){
    const S=C.dados||{}, R0=S.reacoes||{}, G=R.ultimoSync&&R.ultimoSync[0];
    let r=null;
    for(const k of Object.keys(R0)){ if(k==='*') continue; const [fl,val]=k.split('='); const v=f[fl]; if(val==null?!!v:String(v)===val){ r=R0[k]; break; } }
    if(!r&&G&&G.dec&&G.dec.escolha!=null&&R0['op'+(G.dec.escolha+1)]) r=R0['op'+(G.dec.escolha+1)];
    if(!r) r=R0['*']||(C.npc?['aceno']:['brilha']);
    if(typeof r==='string') r={passos:r.split(/[\s,]+/).filter(Boolean)}; else if(Array.isArray(r)) r={passos:r};
    let t=.3; (r.passos||[]).forEach(p=>{ setTimeout(()=>{ passoReacao(C,p,r.cor); },t*1000); t+=Math.max(.25,PASSO_DUR[String(p).split(':')[0]]||1); });
    let foco=r.foco; if(!foco){ const ix=(r.passos||[]).map(p=>String(p).split(':')[1]).find(a=>a!=null&&!isNaN(+a)); const o=ix!=null&&C.objs[+ix]; if(o) foco=[(o.g.position.x+(C.foco?C.foco[0]:2))/2,1,o.g.position.z]; else if((r.passos||[]).some(p=>/^extras_acordam/.test(p))){ const d=C.extras.find(e=>e.pose==='dormindo'); if(d) foco=[(d.g.position.x+C.foco[0])/2,1,d.g.position.z]; } }
    return {dur:Math.min(6,Math.max(2.4,t+.9)), foco, dist:r.dist||(r.passos||[]).some(p=>/junta|embora|fogem/.test(p))?(r.dist||8):undefined, ang:r.ang};
  }
  const PASSO_DUR={solta:1.2,junta:2.1,vai_embora:1.6,foge:1,some:1.1,levado:1,comemora:1.1,aceno:1,triste:1.2,bravo:1.2,cai:.8,extras_fogem:1.2,extras_caem:1.1,extras_juntam:1.6,extras_comemoram:1.1,extras_acordam:1.2,quebra:1.1,pega:1.6,brilha:1,apaga:1,fogo:1.6,abre:1,cura:1.2,dano:1.2,pocoes:1.6,ouro:1.6,tremor:.6,luz:.4,espera:.8};
  // reações ao resultado da votação (só visual; o motor já decidiu tudo)
  const REACAO={
    gaiola:(f,C)=>{ const t=f.tobias, pr=C.npc;
      if(t==='leal'||t==='traidor'){ C.solto=true; R.balanco=null; const g=C.gaiola, y0=g.position.y; g.rotation.z=0;
        tween(1,k=>{ g.position.y=y0-(y0-.92)*k*k; },()=>{ shake=Math.max(shake,.3); fumaca(2,0,-2.6,'#8a8278',12); C.portinha.forEach(b=>b.visible=false);
          sala.attach(pr.g); pr.g.position.y=0; pr.g.scale.set(.9,.9,.9); pr.p.bracoe.rotation.x=0; pr.p.bracod.rotation.x=0;
          setTimeout(()=>caminhar(pr,-.1,1,1.4,()=>{ olhar(pr,GRUPO[0],GRUPO[1]); pular(pr.g,1,.25); }),250); });
        return {dur:3.8, dist:7}; }
      if(t==='desmascarado'){ C.quieto=true; pr.p.bracoe.rotation.x=0; pr.p.bracod.rotation.x=0; R.balancoForte=3; shake=Math.max(shake,.3);
        tween(1.8,k=>pr.mats.forEach(m=>m.emissive&&m.emissive.setRGB(.7*Math.sin(k*Math.PI),0,0))); return {dur:3}; }
      if(t==='abandonado'){ R.balancoForte=4; setTimeout(()=>{ C.quieto=true; tween(1.5,k=>{ pr.p.bracoe.rotation.x=-1.6*(1-k); pr.p.bracod.rotation.x=-1.6*(1-k); pr.p.cabeca.rotation.x=k*.5; }); },1400); return {dur:3.4, dist:8.5}; }
      R.balancoForte=2; return {dur:2.6};
    },
    relicario:(f,C)=>{ const p={x:2,z:-3};
      if(f.filacterio_destruido){ setTimeout(()=>{ C.item.visible=false; R.pulsar=null; explosao(p,'#9b7bff',26); explosao(p,'#e8e2d2',10); anel(p,'#9b7bff',5); shake=.7; R.flare=1; },700); return {dur:3}; }
      if(f.filacterio_levado){ R.pulsar=null; voarAte(C.item,GRUPO[0],1.1,GRUPO[1],1.3,()=>sumir(C.item,.3)); return {dur:2.8}; }
      R.pulsoForte=1.5; return {dur:2.4};
    },
    fonte:(f,C)=>{ const p={x:2,z:-2.5};
      if(f.fonte==='bebeu'){ subir(p,'#dfe8ff',16); heroisFx(a=>{ anel(a.raiz.position,'#c8d8f0',1.2); subir(a.raiz.position,'#c8d8f0',8); }); return {dur:3, foco:[.4,.8,-.4], dist:8}; }
      if(f.fonte==='frascos'){ frascos(2,'#e8404a',[2,.8,-2.5]); return {dur:3.2, foco:[.4,.9,-.6], dist:8}; }
      if(f.fonte==='frascos_falhou'){ const m=C.agua.material; tween(.8,k=>m.color.lerpColors(new THREE.Color('#c8d8f0'),new THREE.Color('#2a2040'),k)); setTimeout(()=>heroisFx(a=>{ explosao(a.raiz.position,'#3a2a5a',8); piscar(a); }),600); return {dur:3, foco:[.4,.8,-.4], dist:8}; }
      const m=C.agua.material; tween(1.5,k=>m.color.lerpColors(new THREE.Color('#c8d8f0'),new THREE.Color('#6a7890'),k)); return {dur:2.4};
    },
    ovo:(f,C)=>{ const o=C.ovo, p={x:o.position.x,z:o.position.z};
      if(f.ovo==='destruido'){ setTimeout(()=>{ o.visible=false; R.pulsar=null; for(let i=0;i<16;i++) part(p.x,.8,p.z,i%3?'#b8321f':'#ffd24a',new THREE.Vector3((Math.random()-.5)*4,1+Math.random()*3,(Math.random()-.5)*4),.9,7,.14); shake=.5; },500); setTimeout(()=>{ shake=.9; R.flare=1; },1600); return {dur:3.2}; }
      if(f.ovo==='refem'){ R.pulsar=null; voarAte(o,GRUPO[0]+.5,1.1,GRUPO[1]-.6,1.4); return {dur:2.8, foco:[.6,.9,-.6], dist:7.5}; }
      tween(1.6,k=>{ o.rotation.z=Math.sin(k*28)*.18*(1-k); }); R.pulsoForte=1; return {dur:2.6};
    },
    negociar_ovo:(f,C)=>{ const dr=C.dragao, o=C.ovo, v=new THREE.Vector3();
      if(f.negociacao==='acordo'){ C.voando=true; R.pulsar=null; dr.p.cabeca.getWorldPosition(v);
        voarAte(o,v.x,v.y-.3,v.z,1.4,()=>{ dr.p.cabeca.attach(o); const y0=dr.g.position.y; tween(2.4,k=>{ dr.g.position.y=y0+k*k*14; const s=Math.sin(k*30)*.6; dr.p.asa0.rotation.z=s; dr.p.asa1.rotation.z=-s; }); fumaca(4.3,0,-2.4,'#8a8278',20); shake=.4; });
        return {dur:4.4, foco:[3.4,3,-2], dist:10, ang:.15}; }
      if(f.negociacao==='blefe'){ tween(1.4,k=>{ dr.p.pescoco.rotation.x=-Math.sin(k*Math.PI)*.6; }); setTimeout(()=>{ dr.p.cabeca.getWorldPosition(v); for(let i=0;i<26;i++) part(v.x,v.y,v.z,i%2?'#ff7a2a':'#ffd24a',new THREE.Vector3((Math.random()-.5)*2,3+Math.random()*3,(Math.random()-.5)*2),.8,-1,.16); shake=.8; R.flare=1; },500); return {dur:3}; }
      R.pulsar=null; voarAte(o,-3.5,.6,-1.5,1.2); setTimeout(()=>tween(1,k=>{ dr.p.pescoco.rotation.y=k*.8; }),300); return {dur:3};
    },
    mineiros:(f,C)=>{ const m=f.mineiros;
      if(m==='livres'){ C.corrente.visible=false; C.mineiros.forEach((h,i)=>{ h.livre=true; h.p.bracoe.rotation.x=0; h.p.bracod.rotation.x=0; olhar(h,GRUPO[0],GRUPO[1]); setTimeout(()=>{ pular(h.g,2,.35); maosAoAlto(h); },200+i*120); setTimeout(()=>{ h.p.bracoe.rotation.set(0,0,0); h.p.bracod.rotation.set(0,0,0); caminhar(h,-8.6,-3+i*.3,2.2,()=>{ h.g.visible=false; }); },1300+i*250); }); return {dur:3.6, dist:9}; }
      if(m==='sabotagem'){ C.mineiros.forEach((h,i)=>{ h.livre=true; olhar(h,GRUPO[0],GRUPO[1]); h.p.bracoe.rotation.x=0; h.p.bracod.rotation.x=0; setTimeout(()=>tween(.9,k=>{ h.p.cabeca.rotation.x=Math.sin(k*Math.PI*3)*.3; },()=>{ h.g.rotation.y=Math.PI; h.livre=false; }),i*150); }); return {dur:3}; }
      if(m==='alarme'){ const k=C.kobold; C.acordou=true; k.g.scale.set(.6,.6,.6); tween(.4,q=>{ k.g.rotation.z=Math.PI/2*(1-q); k.g.position.y=.72-q*.12; },()=>{ olhar(k,GRUPO[0],GRUPO[1]); pular(k.g,3,.4); maosAoAlto(k); anel({x:5,z:-3.3},'#ff3a2a',2.5); shake=.5; R.flare=.8; });
        C.mineiros.forEach(h=>{ h.livre=true; h.p.bracoe.rotation.x=-2.6; h.p.bracod.rotation.x=-2.6; }); return {dur:3, foco:[3.6,1,-3.3]}; }
      return {dur:2.4};
    },
    pip:(f,C)=>{ const p=C.npc; C.livre=true;
      if(f.pip==='solto'){ p.p.bracoe.rotation.set(0,0,0); p.p.bracod.rotation.set(0,0,0); tween(1.2,k=>{ p.p.bracod.rotation.x=-1.4-Math.abs(Math.sin(k*Math.PI*4))*.5; },()=>{ p.p.bracod.rotation.x=0; caminhar(p,8.5,-1.5,1.4,()=>{ p.g.visible=false; }); }); return {dur:3.4}; }
      if(f.pip==='aliado'){ p.p.bracoe.rotation.set(0,0,0); p.p.bracod.rotation.set(0,0,0); pular(p.g,2,.5); setTimeout(()=>caminhar(p,GRUPO[0]+1.3,GRUPO[1]-.4,1.6,()=>olhar(p,GRUPO[0],GRUPO[1]-2)),900); return {dur:3.6, foco:[.6,.7,-.4], dist:8, ang:.55}; }
      if(f.pip==='fugiu'){ setTimeout(()=>{ fumaca(2.2,.1,-2.3,'#5a5560',26); fumaca(2.2,.3,-2.3,'#8a8790',14); shake=.25; p.g.visible=false; },700); return {dur:2.8}; }
      p.p.bracoe.rotation.set(0,0,0); p.p.bracod.rotation.set(0,0,0); caminhar(p,6.5,-5,1.1,()=>{ p.g.visible=false; }); for(let i=0;i<6;i++) setTimeout(()=>{ const q=p.g.position; part(q.x,.6,q.z,'#8fd0ff',new THREE.Vector3((Math.random()-.5),.8,0),.6,5,.06); },i*150); return {dur:2.6};
    },
    livro:(f,C)=>{ const p={x:2,z:-3};
      if(f.livro==='lido'){ R.pulsoForte=2; const a=atores[R.ultimoSync&&R.ultimoSync[0].dec&&R.ultimoSync[0].dec.vencedor]; const ok=!!f.resist_psiquico; setTimeout(()=>{ anel(p,ok?'#57d3e0':'#9b7bff',3); if(a){ ok?subir(a.raiz.position,'#57d3e0',14):(explosao(a.raiz.position,'#9b7bff',14),piscar(a,true)); } shake=ok?.15:.45; },600); return {dur:2.8, foco:[1,1,-1.5], dist:7.5}; }
      if(f.livro==='queimado'){ R.pulsar=null; for(let i=0;i<14;i++) setTimeout(()=>part(2+(Math.random()-.5)*.4,1.4,-3+(Math.random()-.5)*.3,i%2?'#ff7a2a':'#ffd24a',new THREE.Vector3((Math.random()-.5)*.6,1.6,(Math.random()-.5)*.6),.7,-.5,.12),i*90); setTimeout(()=>{ shake=.55; R.flare=.8; sumir(C.item,.8); },700); return {dur:2.8}; }
      tween(.6,k=>{ C.item.scale.y=1-k*.5; }); return {dur:2.2};
    },
    altar:(f,C)=>{ const v=C.npc, m=f.marina;
      const levantar=()=>{ v.g.rotation.z=0; v.g.position.set(1.2,0,-2.1); pular(v.g,1,.3); };
      if(m==='aliada'){ C.livre=true; C.cultistas.forEach((h,i)=>{ h.fugindo=true; caminhar(h,8.6,-1+i*.8,1.3,()=>{ h.g.visible=false; }); }); setTimeout(()=>{ levantar(); setTimeout(()=>caminhar(v,GRUPO[0]+1.2,GRUPO[1]-.5,1.4,()=>olhar(v,GRUPO[0],GRUPO[1]-2)),500); },700); return {dur:3.8, dist:8}; }
      C.livre=true; C.cultistas.forEach((h,i)=>setTimeout(()=>{ h.caido=true; piscarH(h); tween(.4,k=>{ h.g.rotation.x=-k*Math.PI/2; h.g.position.y=k*.2; }); anel(h.g.position,'#ff5a4a',1.2); shake=Math.max(shake,.3); },300+i*350));
      if(m==='levada'){ setTimeout(()=>{ fumaca(2,1.2,-3,'#57d3e0',24); sumir(v.g,.4); },1100); return {dur:3}; }
      setTimeout(()=>{ levantar(); setTimeout(()=>caminhar(v,GRUPO[0]+1.2,GRUPO[1]-.5,1.4,()=>olhar(v,GRUPO[0],GRUPO[1]-2)),500); },1100); return {dur:3.8, dist:8};
    },
    farol:(f,C)=>{ const l=C.lente;
      if(f.farol==='aceso'){ tween(1,k=>{ l.material.emissive.setRGB(.1+k*.9,.2+k*.8,.3+k*.6); }); setTimeout(()=>{ const de=l.position.clone(), para=new THREE.Vector3(-1.5,0,1.5), dir=para.clone().sub(de), len=dir.length(); dir.normalize();
          const mb=new THREE.MeshBasicMaterial({color:'#fff6c8',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}); const fx=new THREE.Mesh(new THREE.CylinderGeometry(.35,1.3,len,12,1,true),mb);
          fx.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),dir); fx.position.copy(de).addScaledVector(dir,len/2); sala.add(fx); tween(.6,k=>{ mb.opacity=k*.35; }); R.flare=1; shake=.3; },800); return {dur:3.4, dist:8}; }
      if(f.farol==='falhou'){ for(let i=0;i<14;i++) part(1.1,1.2,-3.3,'#ffd24a',new THREE.Vector3((Math.random()-.5)*3,1+Math.random()*2,(Math.random()-.5)*3),.5,8,.06); shake=.5; return {dur:2.4}; }
      if(f.farol==='oleo'){ frascos(3,'#d8a84a',[3.5,.9,-3]); return {dur:3.2, foco:[1,1,-1.2], dist:8}; }
      return {dur:2.2};
    },
  };
  function piscarH(h){ h.mats.forEach(m=>m.emissive&&m.emissive.set('#ff2a1a')); setTimeout(()=>h.mats.forEach(m=>m.emissive&&m.emissive.set('#000000')),180); }
  function reagirDecisao(G){
    const C=R.dcena; if(!C||!(G.dec||G.inv)) return; const fn=C.dados?reagirDados:REACAO[C.d]; if(!fn) return;
    const o=fn(G.flags||{},C)||{};
    R.cinema({foco:o.foco||C.foco, dist:o.dist||C.dist, ang:o.ang==null?C.ang:o.ang, dur:o.dur||3});
  }
  // cutscene de chegada em cada sala importante
  function cenaChegada(G,S){
    const t=S.tipo, av=AVENTURAS[S.av];
    if(t==='entrada') return {foco:[0,1.2,-2.4],dist:10.5,ang:.42,dur:3.4,titulo:av?av.nome:'',sub:'começa a aventura'};
    if(t==='investigacao'&&R.dcena) return {foco:R.dcena.foco,dist:R.dcena.dist,ang:R.dcena.ang,dur:3,titulo:(INVESTIGACOES[S.inv]||{}).titulo||'',sub:'investigação'};
    if(t==='decisao'&&R.dcena) return {foco:R.dcena.foco,dist:R.dcena.dist,ang:R.dcena.ang,dur:3,titulo:(DECISOES[S.d]||{}).titulo||''};
    if(t==='puzzle'){ const F={enigma:[[0,1.6,-4.6],5.4,.3],codigo:[[0,1.4,-4.6],5.6,.3],portas:[[0,1.3,-4.6],8,.32],ordem:[[0,1.3,-3.8],8.6,.4],luzes:[[0,0,-.4],8,.95],contas:[[0,1.1,-4.4],6.4,.35],memoria:[[0,0,-1.6],8,.85],reflexo:[[0,2.4,-3.4],6.6,.3]}[S.p]||[[0,1.2,-4],7,.4];
      return {foco:F[0],dist:F[1],ang:F[2],dur:3,titulo:G.puz&&G.puz.titulo||''}; }
    if(t==='descanso'){ const no=G.run&&G.run.nos&&G.run.nos[G.run.i]; return {foco:[0,.5,0],dist:6.2,ang:.42,dur:2.8,titulo:no&&no.longo?'Acampamento':'Descanso',sub:no&&no.longo?'antes do fim':'um fôlego no escuro'}; }
    if(t==='vitoria'||t==='derrota'){ const js=Object.values(atores).filter(a=>a.lado==='jog'); if(!js.length) return null; let cx=0,cz=0; js.forEach(a=>{ cx+=a.raiz.position.x; cz+=a.raiz.position.z; }); cx/=js.length; cz/=js.length;
      if(t==='vitoria') setTimeout(()=>js.forEach((a,k)=>{ if(a.estado!=='morto') setTimeout(()=>pular(a.g,2,.5),k*140); }),500);
      return {foco:[cx,.9,cz],dist:6,ang:.3,dur:3.8,titulo:t==='vitoria'?'Vitória':'Derrota',sub:av?av.nome:'',lento:t==='derrota'?.5:1,lentoDur:2}; }
    return null;
  }
  function filaCine(x){ (R.filaCine=R.filaCine||[]).push(x); }

  // ---------- sincronizar com o estado ----------
  // DES-1: anel pulsando sob quem age e empurrão curto da câmera
  R.marcarVez=(id,lado,raio)=>{
    if(!R.anelVez){ const m=new THREE.MeshBasicMaterial({color:'#ffd24a',transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false}); const r=new THREE.Mesh(new THREE.RingGeometry(.55,.66,40),m); r.rotation.x=-Math.PI/2; r.position.y=.04; r.visible=false; scene.add(r); R.anelVez=r; }
    const muda=R.vezId!==id; R.vezId=id||null; R.vezRaio=Math.max(1,(raio||.45)/.45);
    R.anelVez.material.color.set(lado==='ini'||lado==='ali_t'?'#ff5a4a':'#ffd24a');
    if(muda&&id&&atores[id]&&!reduzir()){ const p=atores[id].raiz.position; R.empurrao={x:p.x,z:p.z,ate:tempo+.7}; }
  };
  R.sync=(G, extra)=>{
    if(!scene||!G) return;
    R.ultimoSync=[G,extra];
    const S=G.sala;
    if(S&&S.id!==salaId&&!R.trans){
      const anima=salaId>=0&&sala&&tipoSala&&S.tipo!=='vitoria'&&S.tipo!=='derrota'&&G.party.length&&!reduzir()&&G.fase!=='lobby';
      if(anima) R.trans={fase:'saindo',t:0,S}; else R.montarSala(S);
    }
    if(S&&S.id===salaId&&!R.trans&&R.cenaVista!==salaId){ R.cenaVista=salaId; const o=cenaChegada(G,S); if(o) filaCine(o); }
    if(G.fase==='decisao'&&G.dec&&G.dec.sub==='resultado'&&R.dcena&&R.dcena.d===G.dec.id&&R.cenaVista===salaId&&R.decVista!==salaId){ R.decVista=salaId; filaCine(()=>reagirDecisao(G)); }
    if(G.fase==='investigacao'&&G.inv&&G.inv.sub==='resultado'&&R.dcena&&R.dcena.d==='inv:'+G.inv.id&&R.cenaVista===salaId&&R.decVista!==salaId){ R.decVista=salaId; filaCine(()=>reagirDecisao(G)); }
    const vistos={};
    const emCombate=G.fase==='combate'&&G.cmb;
    R.combate=!!emCombate;
    const party=G.party.map(id=>G.ents[id]).filter(Boolean);
    const compacto=!!emCombate&&wrap.clientWidth<420;
    const linhasNovas={}; const miras={}; if(G.fase==='combate') Object.values(G.ents).forEach(x=>{ if(x.lado==='ini'&&!x.morto&&x.cond&&x.cond.mira) miras[x.cond.mira]=(miras[x.cond.mira]||0)+1; });
    const abrev={}, cont={}, grupos={};
    Object.values(G.ents).forEach(e=>{ if(e.lado==='ini'){ const n=e.nome.split(',')[0]; (grupos[n]=grupos[n]||[]).push(e.id); } });
    Object.values(G.ents).forEach(e=>{ const n=e.nome.split(',')[0]; if(e.lado==='ini'){ const gr=grupos[n]; const ws=n.split(/\s+/).filter(w=>!['a','o','as','os','de','da','do','das','dos','sob','sem','e'].includes(w.toLowerCase())); abrev[e.id]=gr.length>1?ws[0].slice(0,1).toUpperCase()+(gr.indexOf(e.id)+1):(ws.length>1?ws[0][0]+ws[1][0]:ws[0].slice(0,2)).toUpperCase().slice(0,2); } else abrev[e.id]=e.nome.slice(0,2); });
    Object.values(G.ents).forEach(e=>{
      if(!emCombate&&e.lado!=='jog'&&!(G.fase==='cena'&&G.pend&&G.pend.t==='combate')) return;
      if(e.lado!=='jog'&&R.trans&&R.trans.fase==='saindo') return;
      vistos[e.id]=true;
      let a=atores[e.id]; if(!a) a=criarAtor(e);
      if(emCombate||e.lado!=='jog'){ a.tx=e.pos[0]; a.tz=e.pos[1]; }
      else if(R.trans&&R.trans.fase==='saindo'&&e.lado==='jog'){ const i=party.indexOf(e), n=party.length; a.tx=7.3; a.tz=(i-(n-1)/2)*.8; }
      else {
        const i=party.indexOf(e), n=party.length;
        if(G.fase==='roleta'||G.fase==='lobby'){ a.tx=(i-(n-1)/2)*1.5; a.tz=.4; }
        else if(extra&&extra.posLivre&&extra.posLivre[e.id]){ a.tx=extra.posLivre[e.id][0]; a.tz=extra.posLivre[e.id][1]; }
        else { a.tx=-2.5+(i%3)*1.4-(Math.floor(i/3))*.7; a.tz=1.4+Math.floor(i/3)*1.3-(i%3)*.4; }
      }
      const morto=e.morto, caido=!morto&&e.pv<=0;
      if(!morto&&a.fade<1){ a.fade=1; a.fadeRapido=false; a.raiz.visible=true; a.raiz.position.y=0; }
      a.estado=morto?'morto':caido?'caido':'';
      a.escondido=!!(e.cond&&e.cond.oculto&&!R.revelados[e.id]);
      a.lado=e.lado;
      // etiqueta
      const nome=e.lado==='jog'?e.nome:e.nome.split(',')[0];
      if(a.nome!==nome&&!a.oculto){ a.label.querySelector('.nm').textContent=nome; a.nome=nome; }
      const hp=Math.max(0,e.pv)/e.pvMax;
      if(a.hp!==hp){ a.label.querySelector('.hp i').style.width=(hp*100).toFixed(0)+'%'; a.hp=hp; }
      a.label.classList.toggle('vez',!!(emCombate&&G.cmb.turno&&G.cmb.turno.id===e.id));
      a.label.classList.toggle('alvoOk',!!(extra&&extra.alvos&&extra.alvos.includes(e.id)));
      a.label.classList.toggle('morto',!!morto);
      a.label.classList.toggle('carga',!!(e.cond&&e.cond.carga&&!morto));
      a.label.classList.toggle('desafiado',!!(emCombate&&e.cond&&e.cond.desafiado&&!morto));
      a.label.classList.toggle('protegido',!!(emCombate&&e.cond&&e.cond.protegidoPor&&!morto));
      if(emCombate&&e.cond&&e.cond.desafiado&&!morto) linhasNovas[e.cond.desafiado+'>'+e.id]=[e.cond.desafiado,e.id];
      { const nm=(emCombate&&!morto&&e.lado!=='ini')?miras[e.id]||0:0; const t=nm?'⚔'+nm:''; if(a.mira!==t){ a.mira=t; a.label.querySelector('.nm').dataset.mira=t; a.label.querySelector('.ab').dataset.mira=t; a.label.classList.toggle('mirado',!!nm); } }
      if(emCombate&&!morto&&e.lado==='ini'&&e.cond&&e.cond.mira&&R.verMira&&R.verMira.id===e.id&&performance.now()<R.verMira.ate) linhasNovas['m:'+e.id]=[e.id,e.cond.mira];
      a.carga=!!(e.cond&&e.cond.carga&&!morto);
      a.furia=!!((e.furia||(e.cond&&e.cond.furiosa))&&!morto);
      const ab=abrev[e.id]||''; if(a.ab!==ab){ a.label.querySelector('.ab').textContent=ab; a.ab=ab; }
      const comp=compacto&&!a.label.classList.contains('vez')&&!a.label.classList.contains('alvoOk');
      a.label.classList.toggle('compacta',comp);
      a.lw=a.label.offsetWidth||a.lw; a.lh=(a.label.offsetHeight||a.lh+4)-4;
    });
    Object.keys(atores).forEach(id=>{ if(!vistos[id]) removerAtor(id); });
    Object.keys(linhas).forEach(k=>{ if(!linhasNovas[k]){ scene.remove(linhas[k].l); linhas[k].l.geometry.dispose(); delete linhas[k]; } });
    Object.keys(linhasNovas).forEach(k=>{ if(!linhas[k]){ const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]); const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:k.indexOf('m:')===0?'#ffd24a':'#ff4a3a',transparent:true,opacity:.8})); scene.add(l); linhas[k]={l,a:linhasNovas[k][0],b:linhasNovas[k][1]}; } });
    // câmera
    if(G.fase==='roleta'||G.fase==='lobby'){ modoCam='roleta'; focoAlvo.set(0,.9,0); distAlvo=Math.max(5.5,party.length*1.9+3); }
    else { modoCam='sala'; focoAlvo.set(emCombate?.4:-.5,0,emCombate?0:.6); distAlvo=emCombate?18.5:15.5; }
    if(R.trans&&R.trans.fase==='saindo'){ focoAlvo.set(3,0,0); distAlvo=13; }
    R.meiaLargura=0;
    // círculo de movimento (estilo BG3)
    if(!R.anelMov){ const g=new THREE.Group(); const m1=new THREE.MeshBasicMaterial({color:'#7fd6ff',transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}); const r1=new THREE.Mesh(new THREE.RingGeometry(.97,1,64),m1); r1.rotation.x=-Math.PI/2; g.add(r1); const m2=new THREE.MeshBasicMaterial({color:'#7fd6ff',transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false}); const d=new THREE.Mesh(new THREE.CircleGeometry(1,64),m2); d.rotation.x=-Math.PI/2; d.position.y=-.005; g.add(d); g.position.y=.03; g.visible=false; scene.add(g); R.anelMov=g; }
    const om=extra&&extra.mov; const eMov=om&&G.ents[om.id];
    if(emCombate&&eMov&&om.r>.3&&!R.trans){ R.anelMov.visible=true; R.anelMov.position.x=eMov.pos[0]; R.anelMov.position.z=eMov.pos[1]; const rr=om.r; R.anelMov.scale.set(rr,1,rr); } else R.anelMov.visible=false;
    if(emCombate){ let mn=1e9, mx=-1e9; Object.values(G.ents).forEach(e=>{ if(e.morto&&e.lado!=='jog') return; const a=atores[e.id]; const m=a&&a.grande?2.2:1.2; mn=Math.min(mn,e.pos[0]-m); mx=Math.max(mx,e.pos[0]+m); }); if(mx>mn){ focoAlvo.x=(mn+mx)/2; R.meiaLargura=(mx-mn)/2; } }
    // placas do puzzle de luzes
    if(R.placas&&G.puz&&G.puz.tipo==='luzes'){ R.placas.forEach((pl,i)=>{ const on=G.puz.grid[i]; pl.material.color.set(on?'#3a3446':'#22222a'); pl.material.emissive.set(on?tema.acento:'#000000'); pl.material.emissiveIntensity=on?.8:0; }); }
  };

  // ---------- cinema: faixas pretas, câmera dirigida, câmera lenta e animações curtas ----------
  let faixas=null, cartela=null; const tweens=[];
  function tween(dur,fn,fim){ tweens.push({t:0,dur,fn,fim}); }
  function faixasDom(){ if(faixas) return; faixas=[0,1].map(i=>{ const d=document.createElement('div'); d.className='faixa '+(i?'fb':'ft'); wrap.appendChild(d); return d; }); cartela=document.createElement('div'); cartela.className='cartela'; wrap.appendChild(cartela); }
  R.cinema=o=>{
    if(R.trans){ filaCine(o); return; }
    faixasDom(); const agora=performance.now(), dur=(o.dur||2.5)*1000;
    R.cine={foco:new THREE.Vector3(o.foco[0],o.foco[1],o.foco[2]), dist:o.dist||6, ang:o.ang==null?.5:o.ang, ate:agora+dur, lento:o.lento||1, lentoAte:agora+(o.lentoDur||o.dur||2.5)*1000};
    if(reduzir()){ R.cine.foco=focoAlvo.clone(); R.cine.dist=distAlvo; R.cine.ang=.82; R.cine.lento=1; }
    wrap.classList.add('cine');
    if(o.titulo){ cartela.innerHTML='<b></b><small></small>'; cartela.querySelector('b').textContent=o.titulo; cartela.querySelector('small').textContent=o.sub||''; cartela.classList.remove('on'); void cartela.offsetWidth; cartela.classList.add('on'); }
    clearTimeout(R.cineT); R.cineT=setTimeout(()=>{ wrap.classList.remove('cine'); if(cartela) cartela.classList.remove('on'); },dur);
  };
  function cortarCinema(){ R.cine=null; clearTimeout(R.cineT); wrap.classList.remove('cine'); if(cartela) cartela.classList.remove('on'); }
  // passagem secreta atrás do puzzle: o que bloqueia some e a luz vaza de dentro
  function prepararPassagem(obj,modo,x){
    x=x||0;
    add(sala,box(1.5,2.3,.05,M('#050406')),x,1.15,-5.47);
    const luz=new THREE.PointLight('#ffcf8a',0,9,1.6); luz.position.set(x,1.3,-4.6); scene.add(luz); luzes.push(luz); luz.userData.base=0;
    const brilho=new THREE.Group(); brilho.position.set(x,0,0); sala.add(brilho); const mb=new THREE.MeshBasicMaterial({color:'#ffb85a',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}); add(brilho,new THREE.Mesh(new THREE.PlaneGeometry(1.4,2.2),mb),0,1.12,-5.43); const chaoL=new THREE.Mesh(new THREE.PlaneGeometry(1.5,3.2),mb); chaoL.rotation.x=-Math.PI/2; add(brilho,chaoL,0,.03,-3.8); brilho.material=mb;
    const pocoes=new THREE.Group(); [-.25,.25].forEach(dx=>{ add(pocoes,cil(.1,.13,.28,new THREE.MeshBasicMaterial({color:'#e8404a'}),8),dx,.14,0); add(pocoes,cil(.04,.04,.1,M('#8a6a3a'),6),dx,.33,0); }); pocoes.position.set(x,0,-5.1); pocoes.visible=false; sala.add(pocoes);
    if(!obj){ obj=add(sala,box(1.7,2.5,.15,M(tema.parede)),x,1.25,-5.4); modo=modo||'desce'; }
    R.passagem={obj,modo,x,luz,brilho,pocoes,y0:obj.position.y,x0:obj.position.x,r0:obj.rotation.y};
  }
  function abrirPassagem(G){
    const Q=R.passagem; if(!Q||Q.aberta) return; Q.aberta=true;
    const P=G&&G.puz;
    let alvo=Q.obj, modo=Q.modo, x=Q.x;
    if(P&&P.tipo==='portas'&&R.portas&&R.portas[P.certa]){ const pt=R.portas[P.certa]; alvo=pt.piv; modo='gira'; x=pt.x; Q.luz.position.x=x; Q.brilho.position.x=x; Q.pocoes.position.x=x; }
    if(R.estatuas) R.estatuas.forEach(e=>tween(1.4,k=>{ e.g.rotation.y=k*Math.PI*2; }));
    if(R.pendulo){ const p=R.pendulo; R.pendulo=null; const r0=p.rotation.z; tween(.8,k=>{ p.rotation.z=r0*(1-k); }); }
    if(R.placas) R.placas.forEach((pl,i)=>setTimeout(()=>{ if(pl.material.emissive) pl.material.emissive.set('#ffffff'); },i*60));
    if(R.runas) R.runas.forEach(r=>r.ate=tempo+2);
    setTimeout(()=>{ shake=Math.max(shake,.3);
      if(modo==='desce') tween(1.6,k=>{ alvo.position.y=Q.y0-k*k*2.9; });
      if(modo==='sobe') tween(1.6,k=>{ alvo.position.y=Q.y0+k*k*3.2; });
      if(modo==='lado') tween(1.6,k=>{ alvo.position.x=Q.x0-k*k*3.6; });
      if(modo==='gira') tween(1.2,k=>{ alvo.rotation.y=-k*1.7; });
      for(let i=0;i<14;i++) part(x+(Math.random()-.5)*1.8,.15,-5+Math.random()*.4,'#8a8278',new THREE.Vector3((Math.random()-.5)*2,.6+Math.random()*1.4,Math.random()*1.5),.9,2.5,.09);
    },500);
    setTimeout(()=>{ tween(1.2,k=>{ Q.luz.userData.base=k*2.4; Q.brilho.material.opacity=k*.32; }); Q.pocoes.visible=true; subir({x,z:-5},'#ffcf8a',14); },1500);
    R.cinema({foco:[x,1.2,-4.4],dist:6.2,ang:.38,dur:3.6});
  }
  function chefeSurge(){
    if(R.trans){ filaCine(chefeSurge); return; }
    const b=Object.values(atores).find(a=>a.chefe&&a.raiz.visible); if(!b) return;
    const [nome,sub]=(b.nomeCompleto||'').split(/,\s*/);
    const p=b.raiz.position, h=b.altura;
    R.cinema({foco:[p.x,h*.6,p.z],dist:4+h*1.7,ang:.3,dur:3,titulo:nome,sub:sub||(tipoSala==='final'?'Chefe final':'Chefe')});
    setTimeout(()=>{ if(atores[b.id]){ b.anim={t:'rugir',k:0}; shake=Math.max(shake,.4); R.flare=.8; } },700);
  }
  function chefeMorre(B){
    const p=B.raiz.position.clone(), h=B.altura, cor=(B.mats[1]||B.mats[0]).color.getStyle();
    B.segura=performance.now()+1500; B.tremer=true;
    const [nome]=(B.nomeCompleto||B.nome||'').split(/,\s*/);
    R.cinema({foco:[p.x,h*.5,p.z],dist:4+h*1.6,ang:.32,dur:3.4,lento:.3,lentoDur:1.6,titulo:nome,sub:B.final?'cai para sempre':'foi derrotado'});
    [0,280,560,840].forEach((ms,k)=>setTimeout(()=>{ explosao({x:p.x+(Math.random()-.5),z:p.z+(Math.random()-.5)},k%2?'#ffd24a':cor,10); piscar(B,true); shake=Math.max(shake,.25); },ms));
    setTimeout(()=>{ B.tremer=false; estilhacar(B); explosao(p,'#ffffff',24); anel(p,'#ffd24a',4); shake=.7; if(!reduzir()){ const fl=document.createElement('div'); fl.className='flash'; overlay.appendChild(fl); setTimeout(()=>fl.remove(),260); } },1250);
  }
  // ---------- efeitos ----------
  R.filaAte=0;
  R.fx=(f,G)=>{
    const agora=performance.now();
    if(f.t==='mover'){ const B=atores[f.b], e=G&&G.ents[f.b]; if(B&&e&&e.pos){ let d=0; if(Array.isArray(f.cam)&&f.cam.length>1){ B.way=f.cam.slice(0,-1).map(q=>[q[0],q[1]]); let p=[B.raiz.position.x,B.raiz.position.z]; f.cam.forEach(q=>{ d+=Math.hypot(q[0]-p[0],q[1]-p[1]); p=q; }); } else { B.way=null; d=Math.hypot(B.raiz.position.x-e.pos[0],B.raiz.position.z-e.pos[1]); } R.filaAte=Math.max(R.filaAte,agora)+d/VEL_CMB*1000+60; } return; }
    if(agora<R.filaAte-30){ const w=R.filaAte-agora; setTimeout(()=>R.fxAgora(f,G),w); return; }
    R.fxAgora(f,G);
  };
  const VEL_CMB=5.5;
  R.fxAgora=(f,G)=>{
    const A=atores[f.a], B=atores[f.b];
    if(f.t==='atk'&&A&&B){ A.anim={t:'atk',dx:B.raiz.position.x-A.raiz.position.x,dz:B.raiz.position.z-A.raiz.position.z,k:0}; if(f.hit) setTimeout(()=>{ impacto(B,f.crit,A); golpeFx(B,A,f); },220); else setTimeout(()=>golpeFx(B,A,Object.assign({},f,{erro:true})),220); }
    if((f.t==='mag'||f.t==='flecha')&&A&&B){ A.anim={t:'cast',k:0}; projetil(A,B,f.t==='flecha'?'#e8e2d2':f.cor,f.t==='flecha'); if(f.hit){ setTimeout(()=>{ impacto(B,f.crit,A); explosao(B.raiz.position,f.t==='flecha'?'#e8e2d2':f.cor||'#fff',f.crit?16:9); },420); } }
    if(f.t==='area'&&A){ A.anim={t:'cast',k:0}; (f.alvos||[]).forEach(id=>{ const b=atores[id]; if(b){ anel(b.raiz.position,f.cor||'#fff',1.6); coluna(b.raiz.position,f.cor||'#fff'); setTimeout(()=>piscar(b),250);} }); if(!(f.alvos||[]).length) anel(A.raiz.position,f.cor||'#fff',3); shake=.25; }
    if(f.t==='aura'&&B){ anel(B.raiz.position,f.cor||'#fff',1.1); subir(B.raiz.position,f.cor||'#fff',8); }
    if(f.t==='cura'&&B){ anel(B.raiz.position,'#6fe08a',1.2); subir(B.raiz.position,'#6fe08a',12); }
    if(f.t==='fase2'&&B){ const q=B.raiz.position; R.cinema({foco:[q.x,B.altura*.55,q.z],dist:4+B.altura*1.2,ang:.3,dur:2.4,titulo:'Segunda forma'}); anel(B.raiz.position,'#7ff0c8',4); shake=.6; B.surgir={t:0}; coluna(B.raiz.position,'#9b7bff',30); }
    if(f.t==='furia'&&B){ B.anim={t:'rugir',k:0}; anel(B.raiz.position,'#ff3a2a',3.2); explosao(B.raiz.position,'#ff5a2a',24); shake=Math.max(shake,.55); }
    if(f.t==='surge'&&B){ B.surgir={t:0}; B.raiz.position.y=-1.8; anel(B.raiz.position,f.cor||'#9b7bff',1.6); subir(B.raiz.position,f.cor||'#9b7bff',10); }
    if(f.t==='desafio'){ R.desafioAtivo=true; R.flare=.5; if(f.seq&&R.runas){ f.seq.forEach((r,k)=>setTimeout(()=>{ if(R.runas&&R.runas[r]) R.runas[r].ate=tempo+.55; },700+k*800)); } }
    if(f.t==='armadilha'){ shake=.35; R.desafioAtivo=false; }
    if(f.t==='resolvido'){ shake=.2; abrirPassagem(G); }
    if(f.t==='num'&&B) numero(B,f.txt,f.cor,f);
    if(f.t==='morre'&&B&&B.lado!=='jog'){ if(B.chefe) chefeMorre(B); else estilhacar(B); }
    if(f.t==='morre'&&B&&B.lado==='jog'){ const q=B.raiz.position; R.cinema({foco:[q.x,.7,q.z],dist:4.2,ang:.35,dur:2.6,lento:.35,lentoDur:1.4,titulo:B.nome||'',sub:'tombou para sempre'}); anel(q,'#d94f3d',2.2); R.dim=1; }
    if(f.t==='carga'&&B){ anel(B.raiz.position,f.cor||'#ffd24a',2); B.corCarga=f.cor||'#ffd24a'; }
    if(f.t==='interrompe'&&B){ anel(B.raiz.position,'#7ff0c8',2.5); shake=Math.max(shake,.35); }
    if(f.t==='roleta'&&B){ ocultar(B); setTimeout(()=>revelar(B),reduzir()?400:2200); }
  };
  function piscar(a,forte){ a.flash=forte?.45:.28; }
  const LIM_PART=240;
  function part(x,y,z,cor,v,vida,grav,tam){
    if(projeteis.length>LIM_PART) return;
    const m=new THREE.Mesh(new THREE.BoxGeometry(tam||.09,tam||.09,tam||.09),new THREE.MeshBasicMaterial({color:cor,transparent:true}));
    m.position.set(x,y,z); scene.add(m); projeteis.push({m,t:0,dur:vida||.6,tipo:'part',v:v||new THREE.Vector3(),g:grav||0});
  }
  function explosao(pos,cor,n){ for(let i=0;i<n;i++) part(pos.x,1+Math.random()*.4,pos.z,cor,new THREE.Vector3((Math.random()-.5)*5,Math.random()*3.5,(Math.random()-.5)*5),.55,6); }
  function subir(pos,cor,n){ for(let i=0;i<n;i++){ const a=Math.random()*6.28, r=.3+Math.random()*.4; part(pos.x+Math.cos(a)*r,.2+Math.random()*.6,pos.z+Math.sin(a)*r,cor,new THREE.Vector3(0,1.2+Math.random()*1.4,0),.9,0,.07); } }
  function coluna(pos,cor,n){ for(let i=0;i<(n||14);i++){ const a=Math.random()*6.28, r=Math.random()*.55; part(pos.x+Math.cos(a)*r,Math.random()*.4,pos.z+Math.sin(a)*r,cor,new THREE.Vector3(0,3+Math.random()*3,0),.7,0,.1); } }
  function golpeFx(B,A,f){
    const px=B.raiz.position, dx=px.x-A.raiz.position.x, dz=px.z-A.raiz.position.z, ang=Math.atan2(dx,dz), h=Math.min(1.6,B.altura*.55);
    const cor=f.erro?'#bdbdbd':(f.crit?'#ffd24a':'#ffffff');
    const tipo=f.garras?'garras':f.tipo;
    if(tipo==='cortante'||(!tipo&&!f.erro)){
      const arc=new THREE.Mesh(new THREE.TorusGeometry(f.crit?1:.75,.045,3,14,Math.PI*.9),new THREE.MeshBasicMaterial({color:cor,transparent:true,opacity:.95,side:THREE.DoubleSide}));
      arc.position.set(px.x-Math.sin(ang)*.3,h,px.z-Math.cos(ang)*.3); arc.rotation.y=ang+Math.PI/2; arc.rotation.x=(Math.random()-.5)*.8; scene.add(arc); projeteis.push({m:arc,t:0,dur:.28,tipo:'arco'});
    } else if(tipo==='perfurante'){
      const st=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,1.5),new THREE.MeshBasicMaterial({color:cor,transparent:true})); st.position.set(px.x-Math.sin(ang)*.6,h,px.z-Math.cos(ang)*.6); st.rotation.y=ang; scene.add(st);
      projeteis.push({m:st,t:0,dur:.2,tipo:'risco',dir:new THREE.Vector3(Math.sin(ang),0,Math.cos(ang))});
    } else if(tipo==='garras'){
      for(let k=-1;k<=1;k++){ const st=new THREE.Mesh(new THREE.BoxGeometry(.04,.9,.04),new THREE.MeshBasicMaterial({color:'#ff9a8a',transparent:true})); st.position.set(px.x-Math.sin(ang)*.35+Math.cos(ang)*k*.16,h,px.z-Math.cos(ang)*.35-Math.sin(ang)*k*.16); st.rotation.y=ang; st.rotation.z=.6; scene.add(st); projeteis.push({m:st,t:0,dur:.25,tipo:'risco',dir:new THREE.Vector3(0,-1,0)}); }
    } else if(tipo==='contundente'){
      anel(px,f.erro?'#888':'#d8c8a8',1.2); for(let i=0;i<7;i++) part(px.x,.1,px.z,'#8a7a6a',new THREE.Vector3((Math.random()-.5)*3,1+Math.random()*1.5,(Math.random()-.5)*3),.5,7,.07); if(!f.erro) shake=Math.max(shake,.18);
    } else if(!f.erro){ explosao(px,f.cor||'#fff',8); }
    if(f.crit&&!f.erro) explosao(px,'#ffd24a',10);
  }
  let congelaAte=0;
  function impacto(B,crit,A){
    piscar(B,crit);
    if(!reduzir()) congelaAte=tempo+(crit?.14:.07);
    if(A){ const dx=B.raiz.position.x-A.raiz.position.x, dz=B.raiz.position.z-A.raiz.position.z, n=Math.hypot(dx,dz)||1; B.recuo={dx:dx/n*.25,dz:dz/n*.25,t:0}; }
    shake=Math.max(shake,crit?.4:.12);
  }
  const reduzir=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } };
  function ocultar(a){ a.oculto=true; a.mats.forEach(m=>{ m.color.set('#0b090d'); if(m.emissive) m.emissive.set('#000000'); }); a.label.querySelector('.nm').textContent='???'; a.nome='???'; }
  function revelar(a){
    if(!atores[a.id]) return;
    a.oculto=false; a.mats.forEach((m,i)=>m.color.setHex(a.cores[i])); a.nome='';
    a.anim={t:'pulo',k:0}; anel(a.raiz.position,'#d94f3d',1.6);
    const cs=a.corClasse||['#d94f3d','#ffd24a'], base=a.raiz.position;
    for(let i=0;i<12;i++){ const m=new THREE.Mesh(new THREE.BoxGeometry(.08,.08,.08),new THREE.MeshBasicMaterial({color:cs[i%2]})); m.position.set(base.x,.9,base.z); scene.add(m); projeteis.push({m,t:0,dur:.9,tipo:'caco',v:new THREE.Vector3((Math.random()-.5)*4,2.5+Math.random()*2.5,(Math.random()-.5)*4)}); }
    if(modoCam==='roleta'&&!reduzir()) R.focoHeroi={x:base.x,z:base.z,ate:tempo+1.2};
  }
  function estilhacar(a){
    a.fadeRapido=true;
    const cor=(a.mats[1]||a.mats[0]).color.getHex(), base=a.raiz.position;
    for(let i=0;i<10;i++){
      const m=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,.12),new THREE.MeshLambertMaterial({color:cor}));
      m.position.set(base.x+(Math.random()-.5)*.5,.4+Math.random()*a.altura*.7,base.z+(Math.random()-.5)*.5); scene.add(m);
      projeteis.push({m,t:0,dur:.7,tipo:'caco',v:new THREE.Vector3((Math.random()-.5)*3,2+Math.random()*2.5,(Math.random()-.5)*3)});
    }
  }
  function anel(pos,cor,raio){
    const m=new THREE.Mesh(new THREE.RingGeometry(.2,.35,24),new THREE.MeshBasicMaterial({color:cor,transparent:true,opacity:.9,side:THREE.DoubleSide}));
    m.rotation.x=-Math.PI/2; m.position.set(pos.x,.08,pos.z); scene.add(m);
    projeteis.push({m,t:0,dur:.6,tipo:'anel',raio});
  }
  function projetil(A,B,cor,flecha){
    const m=new THREE.Mesh(flecha?new THREE.BoxGeometry(.5,.05,.05):new THREE.IcosahedronGeometry(.16,0),new THREE.MeshBasicMaterial({color:cor}));
    const de=A.raiz.position.clone().setY(1.1*(A.altura/1.75)), para=B.raiz.position.clone().setY(1);
    m.position.copy(de); scene.add(m); projeteis.push({m,t:0,dur:.4,tipo:'proj',de,para});
  }
  function numero(a,txt,cor,f){
    const agora=performance.now(); const k=agora-a.ultNum<350?Math.min(3,a.numK+1):0; a.ultNum=agora; a.numK=k;
    const d=document.createElement('div'); d.className='num'+(f&&f.crit?' crit':'')+(f&&f.erro?' erro':'');
    if(f&&f.crit){ const sm=document.createElement('small'); sm.textContent='CRÍTICO'; d.appendChild(sm); const b=document.createElement('b'); b.textContent=txt; d.appendChild(b); }
    else d.textContent=txt;
    d.style.color=cor||'#fff';
    const p=a.raiz.position.clone().setY(a.altura+.4);
    const v=p.project(cam); d.style.left=((v.x+1)/2*100)+'%'; d.style.top='calc('+((1-v.y)/2*100)+'% - '+(k*18)+'px)';
    setTimeout(()=>{ overlay.appendChild(d); if(f&&f.crit&&!reduzir()){ const fl=document.createElement('div'); fl.className='flash'; overlay.appendChild(fl); setTimeout(()=>fl.remove(),160); } setTimeout(()=>d.remove(),1200); },k*120);
  }

  // ---------- deixas da narração ----------
  R.revelados={}; R.filaCues=[];
  R.cue=(nome)=>{
    if(R.trans){ (R.filaCues=R.filaCues||[]).push(nome); return; }
    if(nome==='surgem'){ Object.values(atores).forEach(a=>{ if(a.escondido){ R.revelados[a.id]=true; a.escondido=false; a.raiz.visible=true; a.surgir={t:0}; a.raiz.position.y=-1.8; anel(a.raiz.position,tema.acento||'#fff',1.4); } }); shake=Math.max(shake,.2); if(tipoSala==='meio'||tipoSala==='final') setTimeout(chefeSurge,500); }
    if(nome==='tremor') shake=Math.max(shake,.45);
    if(nome==='tochas') R.flare=1;
    if(nome==='escurece') R.dim=1.6;
    if(nome==='olhos'&&R.olhosMat){ R.olhosMat.color.set(R.olhosCor||'#ffd24a'); R.flare=.6; }
    if(nome==='pulso'){ R.pulsoForte=1; shake=Math.max(shake,.15); }
  };
  // ---------- toque no chão ----------
  function toque(ev){
    if(R.cine) return;
    if(!R.aoTocarChao) return;
    const r=canvas.getBoundingClientRect(); const v=new THREE.Vector2(((ev.clientX-r.left)/r.width)*2-1,-((ev.clientY-r.top)/r.height)*2+1);
    raycaster.setFromCamera(v,cam);
    if(R.placas){ const hit=raycaster.intersectObjects(R.placas); if(hit.length){ R.aoTocarPlaca&&R.aoTocarPlaca(hit[0].object.userData.i); return; } }
    const p=new THREE.Vector3(); if(raycaster.ray.intersectPlane(chaoPlano,p)){ R.aoTocarChao(Math.max(-7,Math.min(7,p.x)),Math.max(-4.5,Math.min(4.5,p.z))); }
  }

  // ---------- loop ----------
  let ult=performance.now(), angAtual=.82;
  function loop(t){
    requestAnimationFrame(loop);
    const dtR=Math.min(.05,(t-ult)/1000); ult=t;
    const agoraMs=performance.now(); if(R.cine&&agoraMs>=R.cine.ate) R.cine=null; if(R.cine&&R.trans) cortarCinema();
    const dt=dtR*(R.cine&&agoraMs<R.cine.lentoAte?R.cine.lento:1); tempo+=dt;
    for(let i=tweens.length-1;i>=0;i--){ const w=tweens[i]; w.t+=dtR; const k=Math.min(1,w.t/w.dur); w.fn(k); if(k>=1){ tweens.splice(i,1); if(w.fim) w.fim(); } }
    if(R.anelVez){ const a=R.vezId&&atores[R.vezId]; const ok=!!(a&&R.combate&&!R.trans&&!R.cine); R.anelVez.visible=ok; if(ok){ const p=a.raiz.position; R.anelVez.position.x=p.x; R.anelVez.position.z=p.z; const k=R.vezRaio*(reduzir()?1:1+.1*Math.sin(tempo*7)); R.anelVez.scale.set(k,1,k); } }
    if(R.trans){ const T=R.trans; T.t+=dt;
      if(T.fase==='saindo'){ if(T.t>1.1){ fadeEl.style.opacity='1'; overlay.style.opacity='0'; }
        if(T.t>1.55){ R.montarSala(T.S); T.fase='entrando'; T.t=0;
          Object.values(atores).forEach((a,k)=>{ if(a.lado==='jog'){ a.raiz.position.set(-7.4,0,(k%4-1.5)*.8); a.g.rotation.y=Math.PI/2; } });
          if(R.ultimoSync) R.sync(R.ultimoSync[0],R.ultimoSync[1]);
          focoAtual.set(-2,0,.5);
          setTimeout(()=>{ fadeEl.style.opacity='0'; overlay.style.opacity='1'; },60);
          const fila=R.filaCues||[]; R.filaCues=[]; fila.forEach((n,k)=>setTimeout(()=>R.cue(n),450+k*250)); } }
      else if(T.fase==='entrando'&&T.t>1.4){ R.trans=null; if(R.ultimoSync) R.sync(R.ultimoSync[0],R.ultimoSync[1]); }
    }
    // câmera
    let fa=focoAlvo, da=distAlvo;
    if(R.cine){ fa=R.cine.foco; da=R.cine.dist; }
    if(R.focoHeroi&&tempo<R.focoHeroi.ate&&modoCam==='roleta'){ fa=new THREE.Vector3(R.focoHeroi.x,.9,R.focoHeroi.z); da=3.5; }
    if(R.empurrao&&tempo<R.empurrao.ate&&modoCam==='sala'&&!R.cine) fa=fa.clone().lerp(new THREE.Vector3(R.empurrao.x,fa.y,R.empurrao.z),.35);
    const suave=1-Math.pow(R.cine?.04:.02,dtR); focoAtual.lerp(fa,suave); distAtual+=(da-distAtual)*suave;
    const asp=cam.aspect; const ajuste=modoCam==='sala'?Math.max(1,(R.combate?.75:.62)/asp):Math.max(1,1/asp);
    let d=distAtual*ajuste;
    if(R.cine) d=distAtual;
    else if(R.combate&&R.meiaLargura&&modoCam==='sala'){ const prec=R.meiaLargura/(Math.tan(18*Math.PI/180)*asp)*1.04; d=Math.max(distAtual,prec); }
    const angAlvo=R.cine?R.cine.ang:modoCam==='roleta'?.32:.82; if(modoCam==='roleta'&&!R.cine) angAtual=.32; else angAtual+=(angAlvo-angAtual)*suave; const ang=angAtual;
    cam.position.set(focoAtual.x+Math.sin(tempo*.05)*(modoCam==='roleta'?0:.3), focoAtual.y+Math.sin(ang)*d, focoAtual.z+Math.cos(ang)*d);
    if(shake>0){ cam.position.x+=(Math.random()-.5)*shake; cam.position.y+=(Math.random()-.5)*shake; shake=Math.max(0,shake-dt*1.5); }
    cam.lookAt(focoAtual.x,focoAtual.y+(modoCam==='roleta'?.2:0),focoAtual.z);
    if(scene.fog){ scene.fog.near=d*.95; scene.fog.far=d*2.1; }
    // luzes tremendo
    R.flare=Math.max(0,(R.flare||0)-dt*1.2); R.dim=Math.max(0,(R.dim||0)-dt*.45); R.pulsoForte=Math.max(0,(R.pulsoForte||0)-dt*1.5);
    const multL=(1+R.flare*1.6)*(1-.65*Math.min(1,R.dim));
    luzes.forEach((l,i)=>{ l.intensity=multL*l.userData.base*(.85+.15*Math.sin(tempo*9+i*2.1)+.08*Math.sin(tempo*23+i)); });
    if(sala) sala.traverse(o=>{ if(o.userData.balanca!==undefined) o.rotation.z=Math.sin(tempo*1.4+o.userData.balanca)*.15; if(o.userData.chama){ o.scale.y=1+.15*Math.sin(tempo*12+o.position.x); } if(o.userData.gira) o.rotation.z=tempo*.3; if(o.userData.agua) o.material.opacity=.14+.05*Math.sin(tempo*1.5); });
    if(R.balanco) R.balanco.rotation.z=Math.sin(tempo*1.3*(1+(R.balancoForte||0)*.5))*.06*(1+(R.balancoForte||0)); R.balancoForte=Math.max(0,(R.balancoForte||0)-dt*.8);
    if(R.dcena&&R.dcena.idle) R.dcena.idle(tempo);
    if(R.filaCine&&R.filaCine.length&&!R.trans&&!R.cine){ const x=R.filaCine.shift(); if(typeof x==='function') x(); else R.cinema(x); }
    if(R.pendulo) R.pendulo.rotation.z=Math.sin(tempo*2.4)*.95;
    if(R.ampulheta&&R.desafioAtivo) R.ampulheta.rotation.z+=dt*1.5;
    if(R.runas) R.runas.forEach(r=>{ const on=tempo<r.ate; r.m.emissiveIntensity+=((on?1.4:.08)-r.m.emissiveIntensity)*.35; r.m.color.set(on?'#5a5a66':'#2a2a33'); });
    if(sala) sala.traverse(o=>{ if(o.userData.poco) o.material.opacity=.38+.12*Math.sin(tempo*2); if(o.userData.lava) o.material.color.setHSL(.06,1,.5+.06*Math.sin(tempo*3+o.position.z)); });
    if(R.pulsar&&R.pulsar.material&&R.pulsar.material.emissive){ R.pulsar.material.emissiveIntensity=.6+.5*Math.sin(tempo*4)+R.pulsoForte*2.5; }
    if(particulas){ const ps=particulas.geometry.attributes.position; for(let i=0;i<ps.count;i++){ let y=ps.getY(i)+dt*.18; if(y>4) y=0; ps.setY(i,y); ps.setX(i,ps.getX(i)+Math.sin(tempo+i)*.002); } ps.needsUpdate=true; }
    // atores
    const W=wrap.clientWidth, H=wrap.clientHeight;
    Object.values(atores).forEach(a=>{
      const px=a.raiz.position;
      if(a.way&&a.way.length){ const w=a.way[0]; if(Math.hypot(w[0]-px.x,w[1]-px.z)<.08||Math.hypot(a.tx-w[0],a.tz-w[1])<.02&&a.way.length===1) a.way.shift(); }
      const wt=a.way&&a.way.length?a.way[0]:[a.tx,a.tz];
      const dx=wt[0]-px.x, dz=wt[1]-px.z, dist=Math.hypot(dx,dz);
      const andando=dist>.05&&a.estado!=='morto';
      if(andando){ const v=Math.min(dist,dt*(R.combate?VEL_CMB:3.2)); px.x+=dx/dist*v; px.z+=dz/dist*v; a.g.rotation.y=Math.atan2(dx,dz); }
      else if(!a.anim){ if(modoCam==='roleta') a.g.rotation.y=Math.sin(tempo*.8+a.tx)*.7; else { const alvo=a.lado==='ini'?-Math.PI/2:(R.combate?Math.PI/2:.45); a.g.rotation.y+=(alvo-a.g.rotation.y)*.08; } }
      const p=a.p;
      const fase=tempo*9;
      if(p.pernae&&p.pernad){ const s=andando?Math.sin(fase)*.6:0; p.pernae.rotation.x=s; p.pernad.rotation.x=-s; }
      if(p.bracoe&&!a.anim){ const s=andando?Math.sin(fase)*.4:Math.sin(tempo*2+a.x)*.05; if(p.bracoe.rotation.x>-1) { p.bracoe.rotation.x=-s; p.bracod.rotation.x=s; } }
      if(p.tent) p.tent.forEach((cad,j)=>cad.forEach((s,k)=>{ if(k){ s.rotation.z=Math.sin(tempo*1.8+j+k*.6)*.28; s.rotation.x=Math.cos(tempo*1.4+j*2+k*.5)*.2; } }));
      if(p.asa0){ p.asa0.rotation.z=Math.sin(tempo*2)*.25+.2; p.asa1.rotation.z=-Math.sin(tempo*2)*.25-.2; }
      if(p.cauda0){ p.cauda1.rotation.y=Math.sin(tempo*1.5)*.3; p.cauda2.rotation.y=Math.sin(tempo*1.5+.5)*.3; }
      if(p.pescoco){ p.pescoco.rotation.x=Math.sin(tempo*1.2)*.08; }
      if(p.corpo){ p.corpo.scale.y=.8+Math.sin(tempo*1.5)*.04; }
      if(p.fole){ p.fole.scale.y=.75+.25*Math.abs(Math.sin(tempo*2.2+a.tz)); }
      // animação de ataque / conjurar
      let off=0, offy=0;
      const congelado=tempo<congelaAte;
      if(a.anim){ if(!congelado) a.anim.k+=dt;
        if(a.anim.t==='atk'){ const k=a.anim.k/.5; const f=Math.sin(Math.min(1,k)*Math.PI)*.55; px.x=a.tx+(a.anim.dx)*f*.6; px.z=a.tz+(a.anim.dz)*f*.6; if(p.bracod) p.bracod.rotation.x=-2.2*Math.sin(Math.min(1,k)*Math.PI); if(p.cabeca&&a.quad) p.cabeca.position.z=.75+f*.5; if(k>=1){ a.anim=null; } }
        else if(a.anim.t==='cast'){ const k=a.anim.k/.5; if(p.bracod) p.bracod.rotation.x=-2.6*Math.sin(Math.min(1,k)*Math.PI); if(p.bracoe) p.bracoe.rotation.x=-1.4*Math.sin(Math.min(1,k)*Math.PI); if(k>=1) a.anim=null; }
        else if(a.anim.t==='rugir'){ const k=a.anim.k/.9; a.g.rotation.x=-.35*Math.sin(Math.min(1,k)*Math.PI); if(p.cabeca) p.cabeca.rotation.x=-.6*Math.sin(Math.min(1,k)*Math.PI); if(k>=1){ a.anim=null; a.g.rotation.x=0; if(p.cabeca) p.cabeca.rotation.x=0; } }
        else if(a.anim.t==='pulo'){ const k=a.anim.k/.6; offy=Math.sin(Math.min(1,k)*Math.PI)*.6; a.g.rotation.y+=dt*12; if(k>=1) a.anim=null; }
      }
      // poses
      const bob=a.estado?0:Math.abs(Math.sin(tempo*2+a.x))*.03;
      a.g.position.y=bob+offy;
      if(a.estado==='caido'||(a.estado==='morto'&&a.lado==='jog')){ a.g.rotation.z+=((Math.PI/2)-a.g.rotation.z)*.15; a.g.position.y=.18; }
      else a.g.rotation.z+=(0-a.g.rotation.z)*.2;
      if(a.esc0){ const alvoE=a.esc0*(a.furia?1.12:1); const sc=a.g.scale.x+(alvoE-a.g.scale.x)*Math.min(1,dt*4); a.g.scale.set(sc,sc,sc); }
      if(a.furia&&a.raiz.visible&&Math.random()<dt*14){ const an=Math.random()*6.28, r=.4+Math.random()*.6*(a.grande?2:1); part(px.x+Math.cos(an)*r,.2+Math.random()*a.altura*.6,px.z+Math.sin(an)*r,Math.random()<.5?'#ff5a2a':'#ffb03a',new THREE.Vector3(0,1+Math.random(),0),.8,0,.07); }
      if(a.carga&&a.raiz.visible&&Math.random()<dt*18){ const an=Math.random()*6.28, r=1.6*(a.grande?1.6:1); const cor=a.corCarga||'#ffd24a'; part(px.x+Math.cos(an)*r,.4+Math.random()*a.altura*.8,px.z+Math.sin(an)*r,cor,new THREE.Vector3(-Math.cos(an)*r*1.8,0,-Math.sin(an)*r*1.8),.55,0,.08); }
      if(a.recuo){ if(!congelado) a.recuo.t+=dt; const k=Math.min(1,a.recuo.t/.15), f=Math.sin(k*Math.PI); px.x=a.tx+a.recuo.dx*f; px.z=a.tz+a.recuo.dz*f; if(k>=1) a.recuo=null; }
      if(a.surgir){ a.surgir.t+=dt; const k=Math.min(1,a.surgir.t/.7); a.raiz.position.y=-1.8*(1-k)*(1-k); if(k>=1){ a.surgir=null; a.raiz.position.y=0; } }
      if(a.tremer){ a.g.position.x=(Math.random()-.5)*.12; a.g.position.z=(Math.random()-.5)*.12; } else if(a.g.position.x){ a.g.position.x=0; a.g.position.z=0; }
      if(a.estado==='morto'&&a.lado!=='jog'&&a.segura&&performance.now()<a.segura){ a.raiz.visible=true; }
      else if(a.estado==='morto'&&a.lado!=='jog'){ a.fade=Math.max(0,a.fade-dt*(a.fadeRapido?2.2:.8)); a.raiz.position.y=-(1-a.fade)*1.2; a.raiz.visible=a.fade>0; }
      // piscar
      if(a.flash>0){ a.flash-=dt; a.mats.forEach(m=>m.emissive&&m.emissive.set(a.flash>0?'#ff2a1a':'#000000')); }
      else if(a.carga){ const k=.35+.35*Math.sin(tempo*8); a.mats.forEach(m=>m.emissive&&(m.emissive.set(a.corCarga||'#ffd24a'),m.emissiveIntensity=k)); a.brilhando=true; }
      else if(a.furia){ const k=.18+.14*Math.sin(tempo*5); a.mats.forEach(m=>m.emissive&&(m.emissive.set('#ff2a10'),m.emissiveIntensity=k)); a.brilhando=true; }
      else if(a.brilhando){ a.brilhando=false; a.mats.forEach(m=>m.emissive&&(m.emissive.set('#000000'),m.emissiveIntensity=1)); }
      // cinza quando morto
      // etiqueta HTML (posição resolvida depois, sem sobreposição)
      const v=new THREE.Vector3(px.x,a.altura+.25+(a.estado?-.9:0),px.z).project(cam);
      if(a.escondido) a.raiz.visible=false; else if(a.estado!=='morto'||a.lado==='jog') a.raiz.visible=true;
      a.sx=(v.x+1)/2*W; a.sy=(1-v.y)/2*H; a.vis=v.z<1&&a.raiz.visible;
    });
    const lista=Object.values(atores).filter(a=>a.vis).sort((x,y)=>y.sy-x.sy), postas=[];
    lista.forEach(a=>{
      let off=0;
      for(let t=0;t<4;t++){ const x0=a.sx-a.lw/2, x1=a.sx+a.lw/2, y1=a.sy-off, y0=y1-a.lh; if(!postas.some(b=>x0<b.x1&&x1>b.x0&&y0<b.y1&&y1>b.y0)) break; off+=22; }
      postas.push({x0:a.sx-a.lw/2,x1:a.sx+a.lw/2,y0:a.sy-off-a.lh,y1:a.sy-off});
      a.label.style.transform='translate('+a.sx.toFixed(0)+'px,'+(a.sy-off).toFixed(0)+'px) translate(-50%,-100%)';
      if(a.offAnt!==off){ a.ln.style.height=off+'px'; a.offAnt=off; }
    });
    Object.values(atores).forEach(a=>{ const d=a.vis?'':'none'; if(a.dispAnt!==d){ a.label.style.display=d; a.dispAnt=d; } });
    Object.values(linhas).forEach(q=>{ const A=atores[q.a], B=atores[q.b]; if(!A||!B) return; const pa=q.l.geometry.attributes.position; pa.setXYZ(0,A.raiz.position.x,1.1,A.raiz.position.z); pa.setXYZ(1,B.raiz.position.x,1.1,B.raiz.position.z); pa.needsUpdate=true; q.l.material.opacity=.5+.4*Math.sin(tempo*6); });
    // projéteis/anéis
    for(let i=projeteis.length-1;i>=0;i--){ const q=projeteis[i]; q.t+=dt; const k=Math.min(1,q.t/q.dur);
      if(q.tipo==='proj'){ q.m.position.lerpVectors(q.de,q.para,k); q.m.position.y+=Math.sin(k*Math.PI)*.4; q.m.rotation.y+=dt*10; if(projeteis.length<LIM_PART&&Math.random()<.8) part(q.m.position.x,q.m.position.y,q.m.position.z,q.m.material.color.getHex(),null,.25,0,.06); }
      if(q.tipo==='part'){ if(q.v){ q.v.y-=q.g*dt; q.m.position.addScaledVector(q.v,dt); } const sc=1-k; q.m.scale.set(sc,sc,sc); }
      if(q.tipo==='arco'){ q.m.rotation.z+=dt*9; q.m.material.opacity=.95*(1-k); const sc=1+k*.4; q.m.scale.set(sc,sc,sc); }
      if(q.tipo==='risco'){ q.m.position.addScaledVector(q.dir,dt*5); q.m.material.opacity=1-k; }
      if(q.tipo==='anel'){ const s=1+k*q.raio*4; q.m.scale.set(s,s,s); q.m.material.opacity=.9*(1-k); }
      if(q.tipo==='caco'){ q.v.y-=9.8*dt; q.m.position.addScaledVector(q.v,dt); if(q.m.position.y<.06){ q.m.position.y=.06; q.v.y*=-.3; q.v.x*=.6; q.v.z*=.6; } q.m.rotation.x+=dt*8; q.m.rotation.z+=dt*6; const s=k>.7?(1-k)/.3:1; q.m.scale.set(s,s,s); }
      if(k>=1){ scene.remove(q.m); q.m.geometry.dispose(); projeteis.splice(i,1); } }
    renderer.render(scene,cam);
  }
  R._modelos={jogador:modeloJogador, inimigo:modeloInimigo}; // usado pelos testes (tests/galeria.py)
  return R;
})();

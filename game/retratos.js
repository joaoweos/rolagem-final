// ===== Retratos 2D em pixel art, desenhados por código, com expressões =====
'use strict';
const Retrato=(()=>{
  const cache={};
  const CAB=['#2a1c14','#5a3a1c','#c9a04a','#8a2a1a','#ddd5c5','#1a1a22'];
  const escurecer=(hex,f)=>{ const n=parseInt(hex.slice(1),16); let r=(n>>16)&255,g=(n>>8)&255,b=n&255; r=Math.round(r*f); g=Math.round(g*f); b=Math.round(b*f); return '#'+((1<<24)|(Math.min(255,r)<<16)|(Math.min(255,g)<<8)|Math.min(255,b)).toString(16).slice(1); };
  function tela(){ const c=document.createElement('canvas'); c.width=32; c.height=32; return c; }
  function desenhar(o, exp){
    const c=tela(), x=c.getContext('2d');
    const P=(a,b,w,h,cor)=>{ x.fillStyle=cor; x.fillRect(a,b,w||1,h||1); };
    // fundo
    P(0,0,32,32,o.fundo||'#1d2a33'); P(0,0,32,1,'#000'); P(0,31,32,1,'#000'); P(0,0,1,32,'#000'); P(31,0,1,32,'#000');
    for(let i=1;i<31;i+=4) P(1,i,30,1,escurecer(o.fundo||'#1d2a33',1.15));
    if(o.tipo==='coisa') return coisa(c,x,P,exp);
    if(o.tipo==='dragao') return dragao(c,x,P,exp);
    const pele=o.pele||'#d8a880', pd=escurecer(pele,.78), cab=o.cabelo||'#3a2a1c';
    const olho=o.olho, corpo=o.corpo||'#555', det=o.detalhe||escurecer(corpo,1.3);
    // tronco
    P(5,25,22,7,corpo); P(5,25,22,1,escurecer(corpo,1.25)); P(13,25,6,2,det);
    if(o.manto) P(4,24,24,8,corpo);
    // pescoço e cabeça
    P(14,22,4,3,pd);
    const largura=o.focinho?12:12;
    P(10,9,12,13,pele); P(21,9,1,13,pd); P(11,22,10,1,pd);
    if(o.esqueleto){ P(10,9,12,12,pele); P(11,21,10,2,pele); }
    // cabelo ou chapéu
    const cap=o.capacete||'cabelo';
    if(cap==='cabelo'){ P(10,7,12,3,cab); P(9,9,2,6,cab); P(21,9,2,4,cab); }
    // orelhas
    if(o.orelhas){ P(8,11,2,1,pele); P(7,10,1,1,pele); P(9,12,1,2,pele); P(22,11,2,1,pele); P(24,10,1,1,pele); P(22,12,1,2,pele); }
    if(o.orelhasPont){ P(8,10,2,3,pd); P(22,10,2,3,pd); }
    // focinho (draconato/kobold)
    if(o.focinho){ P(11,17,10,5,pd); P(10,18,1,3,pd); P(13,18,1,1,'#1a1010'); P(18,18,1,1,'#1a1010'); for(let i=11;i<21;i+=3) P(i,10,1,1,pd); }
    // olhos e expressão
    rosto(P,exp,o,olho);
    // barba e presas
    if(o.barba){ P(11,18,10,5,cab); P(10,17,1,4,cab); P(21,17,1,4,cab); P(14,19,4,1,escurecer(cab,.6)); }
    if(o.presas){ P(13,20,1,2,'#f2ead8'); P(18,20,1,2,'#f2ead8'); }
    if(o.chifres){ const h='#2a1f1f'; P(11,7,1,2,h); P(10,5,1,2,h); P(9,4,1,1,h); P(20,7,1,2,h); P(21,5,1,2,h); P(22,4,1,1,h); }
    if(o.costelas){ for(let i=26;i<32;i+=2) P(9,i,14,1,escurecer(corpo,.6)); }
    // capacetes e chapéus
    if(cap==='elmo'||cap==='elmo_escuro'||cap==='elmo_dourado'){
      const m=cap==='elmo'?'#9aa4b1':cap==='elmo_dourado'?'#d8b84a':'#2a2a33', md=escurecer(m,.7);
      P(9,6,14,7,m); P(9,13,2,6,m); P(21,13,2,6,m); P(9,12,14,1,md); P(15,6,2,6,escurecer(m,1.15));
      if(cap==='elmo_dourado'){ P(15,2,2,4,'#c23b30'); P(14,3,1,2,'#c23b30'); }
      if(cap==='elmo_escuro'){ P(10,13,12,4,m); P(11,14,10,1,'#000'); P(12,14,2,1,o.olhoBrilho||'#7ff0c8'); P(18,14,2,1,o.olhoBrilho||'#7ff0c8'); }
    }
    if(cap.indexOf('capuz')===0||cap==='mascara'){
      const hc=o.capuzCor||(cap==='capuz_claro'?'#efe6cf':cap==='capuz_verde'?'#3d5a2c':cap==='capuz_escuro'?'#24201c':'#24403f');
      P(8,5,16,6,hc); P(8,11,3,13,hc); P(21,11,3,13,hc); P(10,10,12,2,escurecer(hc,.55)); P(11,4,10,1,hc);
      if(cap==='mascara'){ P(11,12,10,9,'#e8e2d2'); P(12,14,3,2,'#000'); P(17,14,3,2,'#000'); P(14,18,4,1,'#8a8070'); }
    }
    if(cap==='chapeu_mago'){ P(6,9,20,2,corpo); P(11,6,10,3,corpo); P(13,3,7,3,corpo); P(15,1,4,2,corpo); P(19,0,3,2,corpo); P(11,8,10,1,det); }
    if(cap==='chapeu_pena'){ P(6,8,20,2,'#2b2a3a'); P(10,5,12,3,'#2b2a3a'); P(22,2,1,5,'#e8c35a'); P(23,1,1,3,'#e8c35a'); P(21,4,1,2,'#e8c35a'); }
    if(cap==='coroa'){ const g='#e2c04a'; P(10,6,12,2,g); P(10,4,2,2,g); P(15,3,2,3,g); P(20,4,2,2,g); P(15,4,2,1,'#7ff0c8'); }
    if(cap==='penas'){ ['#d8452c','#e8c35a','#3a8a6a','#d8452c'].forEach((cr,i)=>P(11+i*3,3+i%2,2,5,cr)); }
    if(cap==='panela'){ P(10,5,12,4,'#5a5a60'); P(9,8,14,1,'#3a3a40'); P(22,6,3,1,'#3a3a40'); }
    if(cap==='coral'){ ['#e07a6a','#f09a8a','#e07a6a','#c85a4a'].forEach((cr,i)=>P(10+i*3,3+(i%2)*2,2,6-(i%2)*2,cr)); }
    if(cap==='crista'){ P(15,3,2,6,o.detalhe||'#2a6a6a'); P(14,4,1,4,o.detalhe||'#2a6a6a'); P(17,4,1,4,o.detalhe||'#2a6a6a'); }
    if(o.guelras){ P(10,17,1,3,pd); P(21,17,1,3,pd); }
    return c.toDataURL();
  }
  function rosto(P,exp,o,olhoCor){
    const esc='#1a1214', bri='#f4f0e6';
    const ey=14;
    if(o.esqueleto){ // órbitas escuras
      P(12,13,3,3,'#120c0e'); P(17,13,3,3,'#120c0e'); P(13,14,1,1,olhoCor||'#7ff0c8'); P(18,14,1,1,olhoCor||'#7ff0c8');
      P(15,17,2,2,'#2a2020'); for(let i=12;i<20;i+=2) P(i,20,1,2,'#2a2020');
      if(exp==='medo'){ P(13,14,1,1,'#555'); P(18,14,1,1,'#555'); }
      return;
    }
    if(olhoCor){ // olhos brilhantes (mortos-vivos, monstros)
      const cor=exp==='medo'?escurecer(olhoCor,.6):olhoCor;
      if(exp==='bravo'){ P(12,12,3,1,esc); P(17,12,3,1,esc); P(12,13,1,1,esc); P(19,13,1,1,esc); }
      P(12,ey,2,1,cor); P(18,ey,2,1,cor);
      if(exp==='bravo') P(13,19,6,2,'#2a0e0e'); else if(exp==='medo') P(14,19,4,2,'#2a0e0e'); else P(14,19,4,1,'#2a0e0e');
      return;
    }
    if(exp==='feliz'){
      P(12,ey,1,1,esc); P(13,ey-1,1,1,esc); P(14,ey,1,1,esc); P(17,ey,1,1,esc); P(18,ey-1,1,1,esc); P(19,ey,1,1,esc);
      P(12,11,3,1,esc); P(17,11,3,1,esc);
      P(13,18,1,1,esc); P(14,19,4,1,esc); P(18,18,1,1,esc); P(14,18,4,1,'#f2ead8');
      P(11,17,2,1,'#e88a7a'); P(19,17,2,1,'#e88a7a');
    } else if(exp==='bravo'){
      P(12,ey,2,1,bri); P(18,ey,2,1,bri); P(13,ey,1,1,esc); P(18,ey,1,1,esc);
      P(12,11,1,1,esc); P(13,12,1,1,esc); P(14,13,1,1,esc); P(19,11,1,1,esc); P(18,12,1,1,esc); P(17,13,1,1,esc);
      P(13,20,1,1,esc); P(14,19,4,1,esc); P(18,20,1,1,esc);
    } else if(exp==='medo'){
      P(12,ey-1,2,3,bri); P(18,ey-1,2,3,bri); P(13,ey,1,1,esc); P(18,ey,1,1,esc);
      P(12,11,1,1,esc); P(13,10,1,1,esc); P(14,10,1,1,esc); P(19,11,1,1,esc); P(18,10,1,1,esc); P(17,10,1,1,esc);
      P(14,18,4,3,esc); P(15,19,2,1,'#7a2a2a');
      P(22,10,1,2,'#8fd3ff'); P(22,12,1,1,'#cfeeff');
    } else {
      P(12,ey,2,2,bri); P(18,ey,2,2,bri); P(13,ey,1,2,esc); P(18,ey,1,2,esc);
      P(12,12,3,1,esc); P(17,12,3,1,esc);
      P(14,19,4,1,esc);
    }
  }
  function dragao(c,x,P,exp){
    const r='#b8321f', rd='#8a2214', b='#e0a050';
    P(4,8,22,14,r); P(18,13,12,9,r); P(20,19,10,3,b); P(4,22,24,10,rd);
    P(6,4,3,5,'#2a1a12'); P(14,3,3,6,'#2a1a12'); P(5,3,2,2,'#2a1a12');
    const oc=exp==='medo'?'#b89a3a':'#ffd24a';
    P(11,12,4,2,oc); P(12,12,2,2,'#1a0a00');
    if(exp==='bravo'){ P(10,10,6,1,rd); P(26,17,2,1,'#ff8a3d'); P(28,16,2,1,'#ffd24a'); }
    P(27,15,2,1,'#1a0a00'); for(let i=20;i<29;i+=2) P(i,22,1,2,'#f2ead8');
    return c.toDataURL();
  }
  function coisa(c,x,P,exp){
    P(3,6,26,26,'#3b4a5a'); P(5,4,22,4,'#3b4a5a'); P(3,26,26,6,'#2d3a48');
    for(let i=0;i<5;i++) P(2+i*6,26,3,6,'#4d6a5a');
    const olhos=[[8,10],[19,9],[13,15],[23,15],[7,19],[17,20]];
    olhos.forEach(([a,b],i)=>{ const cor=exp==='bravo'?'#ff4a3a':exp==='medo'?'#8a8a50':'#ffe066'; P(a,b,3,3,cor); P(a+1,b+1,1,1,'#120c0e'); });
    P(11,24,10,2,'#120c0e'); for(let i=11;i<21;i+=2) P(i,24,1,1,'#d8d0b8');
    return c.toDataURL();
  }
  // especificações por personagem
  function specHeroi(e){
    const ra=RACAS[e.raca], cl=CLASSES[e.classe];
    return {pele:e.pele, cabelo:CAB[e.id.length%6], capacete:cl.capacete==='nenhum'?'cabelo':cl.capacete, corpo:cl.cores.corpo, detalhe:cl.cores.detalhe,
      orelhas:ra.orelhas, barba:ra.barba, presas:ra.presas, chifres:ra.chifres, focinho:ra.focinho, manto:cl.manto, fundo:'#1d2a33'};
  }
  const MONSTROS={
    esqueleto:{pele:'#e6dfca',corpo:'#d9d2bd',esqueleto:true,costelas:true,capacete:'nenhum',olho:'#7ff0c8',fundo:'#2a1d22'},
    zumbi:{pele:'#7f9a6a',corpo:'#5a5040',capacete:'cabelo',cabelo:'#2a2a1c',olho:'#d8e86a',fundo:'#2a1d22'},
    carnical:{pele:'#b9b6a3',corpo:'#6e6a5c',capacete:'nenhum',orelhasPont:true,olho:'#ff5a3a',fundo:'#2a1d22'},
    cavaleiro:{pele:'#7a8a90',corpo:'#2a2a33',detalhe:'#4a3a6a',capacete:'elmo_escuro',olhoBrilho:'#7ff0c8',fundo:'#2a1d22'},
    lich:{pele:'#d8d0b8',corpo:'#2b1f3a',detalhe:'#d8b84a',esqueleto:true,capacete:'coroa',olho:'#7ff0c8',manto:true,fundo:'#24162e'},
    kobold:{pele:'#a8532e',corpo:'#6a4a2a',focinho:true,chifres:true,capacete:'nenhum',olho:'#ffd24a',fundo:'#2e1a14'},
    kobold_alado:{pele:'#b0603a',corpo:'#6a4a2a',focinho:true,capacete:'nenhum',olho:'#ffd24a',fundo:'#2e1a14'},
    xama:{pele:'#9a4a2a',corpo:'#4a6a3a',focinho:true,capacete:'penas',olho:'#ffd24a',fundo:'#2e1a14'},
    guarda:{pele:'#8a3a22',corpo:'#8a2f22',detalhe:'#d8a03a',focinho:true,chifres:true,capacete:'nenhum',olho:'#ffb03a',fundo:'#2e1a14'},
    cultista:{pele:'#d8b08a',corpo:'#2a4a4f',capacete:'capuz_culto',capuzCor:'#24403f',fundo:'#142226'},
    homem_peixe:{pele:'#3f7f7a',corpo:'#2f5f5a',detalhe:'#1f8a8a',capacete:'crista',guelras:true,olho:'#fff2a0',fundo:'#142226'},
    fanatico:{pele:'#d8b08a',corpo:'#1f3a3a',capacete:'mascara',capuzCor:'#1f3a3a',fundo:'#142226'},
    sacerdotisa:{pele:'#c89a78',corpo:'#356a72',capacete:'coral',cabelo:'#1a2a2a',fundo:'#142226'},
    dragao:{tipo:'dragao',fundo:'#2e1a14'},
    coisa:{tipo:'coisa',fundo:'#0e1a1e'},
  };
  const NPCS={
    tobias:{nome:'Tobias', pele:'#d8a880', corpo:'#6b5a44', capacete:'cabelo', cabelo:'#5a4a3a', fundo:'#2a2a1e'},
    pip:{nome:'Pip', pele:'#a8532e', corpo:'#6a4a2a', focinho:true, capacete:'panela', olho:'#ffd24a', fundo:'#2e1a14'},
    marina:{nome:'Marina', pele:'#c89a78', corpo:'#2f6f7a', capacete:'cabelo', cabelo:'#1a1a22', fundo:'#142226'},
    mineiro:{nome:'Mineiro', pele:'#b98060', corpo:'#5a4a3a', capacete:'cabelo', cabelo:'#2a2a1c', barba:true, fundo:'#2a2a1e'},
  };
  // personagens declarados pela aventura em data.js (PERSONAGENS), usados também nos modelos 3D
  const ext=k=>typeof PERSONAGENS!=='undefined'&&PERSONAGENS[k];
  function de(quem, exp, G){
    exp=exp||'neutro';
    let spec, chave, nome;
    if(typeof quem==='string'&&quem.indexOf('npc:')===0){ const k=quem.slice(4); spec=NPCS[k]||ext(k)||NPCS.mineiro; chave=quem; nome=spec.nome; }
    else { const e=G&&G.ents[quem]; if(!e) return null; nome=e.lado==='jog'?e.nome:e.nome.split(',')[0];
      if(e.lado==='jog'){ spec=specHeroi(e); chave='h:'+e.id+':'+e.raca+e.classe; }
      else if(e.aliadoKey&&(NPCS[e.aliadoKey]||ext(e.aliadoKey))){ spec=NPCS[e.aliadoKey]||ext(e.aliadoKey); chave='npc:'+e.aliadoKey; }
      else { spec=MONSTROS[e.modelo]||ext(e.modelo)||MONSTROS.cultista; chave='m:'+e.modelo; } }
    const k=chave+':'+exp; if(!cache[k]) cache[k]=desenhar(spec,exp);
    return {img:cache[k], nome};
  }
  return {de, NPCS};
})();

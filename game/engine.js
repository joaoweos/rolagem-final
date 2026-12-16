// ===== Motor do jogo: regras, combate, puzzles, decisões =====
// Roda só no anfitrião; os outros recebem o estado pronto.
'use strict';

const RNG = {
  int:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),
  pick:a=>a[Math.floor(Math.random()*a.length)],
  shuffle:a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;},
};
function dados(expr, crit){
  const m=String(expr).replace(/\s/g,'').match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if(!m){const n=parseInt(expr)||0;return {total:n,rolls:[],mod:n};}
  let n=+(m[1]||1); const s=+m[2], mod=+(m[3]||0); if(crit) n*=2;
  const rolls=[]; for(let i=0;i<n;i++) rolls.push(RNG.int(1,s));
  return {total:Math.max(0,rolls.reduce((a,b)=>a+b,0)+mod), rolls, mod};
}
const sinal=n=>(n>=0?'+':'')+n;
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,'').replace(/^(o|a|os|as|um|uma) /,'').trim();
const LIM_INT=(typeof process!=='undefined'&&process.env&&process.env.LIM)?+process.env.LIM:.35;
const DIF = {normal:{pv:.85,atk:0,qtd:0,nome:'Normal'}, dificil:{pv:1,atk:1,qtd:0,nome:'Difícil'}, mortal:{pv:1.2,atk:2,qtd:1,nome:'Mortal'}};

function novoEstado(modo, hostPid){
  return {v:1, fase:'lobby', modo, host:hostPid, dif:'dificil', jogadores:[], ents:{}, party:[], aliados:[],
    aventura:null, ultimaAv:null, run:null, flags:{}, pocoes:2, oleo:0, sala:null, narr:null, pend:null,
    cmb:null, puz:null, dec:null, log:[], fx:[], seq:{log:0,fx:0,narr:0,sala:0,ent:0}, fim:null};
}

// ================= Engine =================
const Engine = (()=>{
  let G=null;
  const E={};
  E.get=()=>G; E.set=s=>{G=s;};
  E.novo=(modo,host)=>{G=novoEstado(modo,host);return G;};

  // ---------- registro ----------
  function log(txt,k){const o={id:++G.seq.log,txt,k:k||''}; G.log.push(o); if(G.log.length>40) G.log.splice(0,G.log.length-40); return o;}
  function fx(o){ if(o.t==='mover'){ const e=G.ents[o.b]; if(e&&e._cam){ o.cam=e._cam; delete e._cam; } } o.id=++G.seq.fx; G.fx.push(o); if(G.fx.length>24) G.fx.splice(0,G.fx.length-24);}
  function falar(quem,exp,txt){ if(txt) fx({t:'fala',quem,exp:exp||'neutro',txt}); }
  function falaChefe(b,sit){ const fl=INIMIGOS[b.tipo].falas; if(!fl) return null; for(const e of (fl.ecos||[])){ try{ if(e[sit]&&e.se(G.flags)) return e[sit]; }catch(_){} } return fl[sit]; }
  function bark(c,sit,exp){ const L=c&&FALAS.classe[c.classe]&&FALAS.classe[c.classe][sit]; if(L) falar(c.id,exp,RNG.pick(L)); }
  function podeBark(){ if(!G.cmb) return true; if(G.cmb.falaRodada===G.cmb.rodada) return false; G.cmb.falaRodada=G.cmb.rodada; return true; }
  function narr(titulo,txt){G.narr={id:++G.seq.narr,titulo,txt};}
  const ent=id=>G.ents[id];
  const vivos=lado=>Object.values(G.ents).filter(e=>e.lado===lado&&!e.morto);
  const partyEnts=()=>G.party.map(ent).filter(Boolean);
  const dePe=e=>e&&!e.morto&&e.pv>0;

  // ---------- personagens ----------
  function modsDe(at){const m={};ATTRS.forEach(a=>m[a]=Math.floor((at[a]-10)/2));return m;}
  function criarPersonagem(nome, owner, rk, ck){
    const ra=RACAS[rk], cl=CLASSES[ck], at={};
    cl.ordem.forEach((a,i)=>at[a]=ARRAY_PADRAO[i]);
    for(const k in ra.bonus) at[k]+=ra.bonus[k];
    const mod=modsDe(at);
    const pvMax=Math.max(8, cl.dv + 2*(cl.dv/2+1) + 3*mod.con + (ra.pvExtra||0));
    const rec=Object.assign({},cl.rec||{});
    if(rk==='draconato') rec.sopro=1;
    if(rk==='tiefling') rec.repreensao=1;
    if(rk==='meio_orc') rec.implacavel=1;
    if(rk==='humano') rec.heroica=1;
    if(rk==='elfo') rec.fadas=1;
    if(ck==='bardo') rec.inspiracao=Math.max(2,mod.car);
    const c={id:'p'+(++G.seq.ent), lado:'jog', nome, owner, raca:rk, classe:ck, at, mod, prof:2,
      pvMax, pv:pvMax, ca:cl.ca({mod}), slots:Object.assign({},cl.slots||{}), slotsMax:Object.assign({},cl.slots||{}),
      rec, recMax:Object.assign({},rec), dv:3, cond:{}, ds:{s:0,f:0}, morto:false,
      pele:RNG.pick(ra.pele), pos:[0,0], stats:{dano:0,cura:0,abates:0,quedas:0}};
    return c;
  }
  function criarInimigo(key, mult){
    const t=INIMIGOS[key], d=DIF[G.dif];
    const pv=Math.round(t.pv*(t.chefe?mult*d.pv:d.pv*(key==='tentaculo'?1:1)));
    const e={id:'e'+(++G.seq.ent), lado:'ini', tipo:key, nome:t.nome, ca:t.ca, pv, pvMax:pv, des:t.des||0,
      ataques:t.ataques.map(a=>Object.assign({},a,{bonus:a.bonus+d.atk})), multi:t.multi||1,
      hab:(t.hab||[]).map(h=>Object.assign({},h,{pronta:true,usada:false})), leg:t.leg||0, legRest:0,
      resist:t.resist||[], imune:t.imune||[], vuln:t.vuln||[], tags:t.tags||[], chefe:!!t.chefe, final:!!t.final,
      vel:t.vel, raio:t.raio, alc:t.alc, objeto:!!t.objeto, matilha:!!t.matilha, frenesi:!!t.frenesi, tenaz:!!t.tenaz, modelo:t.modelo, cor:t.cor, cond:{}, morto:false, pos:[0,0], fase2:t.fase2?1:0};
    return e;
  }
  function criarAliado(key, traidor){
    const e=criarInimigo(key,1); e.lado=traidor?'ali_t':'ali'; e.aliadoKey=key; return e;
  }

  // ---------- testes e dados ----------
  function d20(c, vant, desv){
    let nota='';
    if(c&&c.cond&&c.cond.heroica){ c.cond.heroica=false; if(!vant) nota+=' Inspiração Heroica!'; vant=true; }
    let a=RNG.int(1,20), b=RNG.int(1,20);
    if(c&&c.raca==='halfling'){ const usa=(vant&&!desv)?(a===1&&b===1):(desv&&!vant)?(a===1||b===1):a===1;
      if(usa){ if(a===1){ const n=RNG.int(1,20); nota+=' Sortudo! 1 vira '+n; a=n; } else if(b===1){ const n=RNG.int(1,20); nota+=' Sortudo! 1 vira '+n; b=n; } } }
    const fim=x=>nota?x+' ('+nota.trim()+')':x;
    if(vant&&!desv) return {v:Math.max(a,b), txt:fim('('+a+','+b+')'), nota};
    if(desv&&!vant) return {v:Math.min(a,b), txt:fim('('+a+','+b+')'), nota};
    return {v:a, txt:fim(''+a), nota};
  }
  function bonusSalv(e, attr){
    if(e.lado==='jog'){
      let b=e.mod[attr]+(CLASSES[e.classe].salv.includes(attr)?e.prof:0);
      if(e.cond.abenc) b+=dados('1d4').total;
      return b;
    }
    const base=e.chefe?4:(e.pvMax>=30?2:0);
    return base+(attr==='des'?e.des:attr==='con'?Math.max(1,Math.floor(e.pvMax/40)):0);
  }
  function salvaguarda(e, attr, cd, vantExtra){
    const gnomo=e.raca==='gnomo'&&['int','sab','car'].includes(attr), anao=e.raca==='anao'&&attr==='con';
    const vant=!!vantExtra||gnomo||anao||(e.classe==='barbaro'&&attr==='des');
    const r=d20(e,vant,false), b=bonusSalv(e,attr), tot=r.v+b;
    return {ok:tot>=cd, txt:r.txt+sinal(b)+'='+tot+(gnomo?' (Esperteza gnômica: vantagem)':anao?' (Resiliência anã: vantagem)':'')};
  }
  function teste(c, attr, cd, extra){
    const b=c.mod[attr]+2+(extra||0)+(c.cond.insp?dados(c.cond.insp).total:0);
    c.cond.insp=null;
    const r=d20(c,false,false), tot=r.v+b;
    return {ok:tot>=cd, v:r.v, tot, txt:'d20 '+r.v+(r.nota?' ('+r.nota.trim()+')':'')+' '+sinal(b)+' = '+tot+' vs CD '+cd};
  }

  // ---------- dano e cura ----------
  const FISICO=['cortante','perfurante','contundente'];
  function aplicarDano(alvo, qtd, tipo, crit, fonte){
    if(!alvo||alvo.morto) return 0;
    let n=qtd;
    const resist=(alvo.resist||[]).concat(alvo.lado==='jog'?(RACAS[alvo.raca].resist||[]):[]);
    if(alvo.lado==='jog'&&tipo==='psiquico'&&G.flags.resist_psiquico) resist.push('psiquico');
    if((alvo.imune||[]).includes(tipo)) n=0;
    else if(resist.includes(tipo)||(alvo.cond.furia&&FISICO.includes(tipo))) n=Math.floor(n/2);
    else if((alvo.vuln||[]).includes(tipo)) n*=2;
    if(n<=0){fx({t:'num',b:alvo.id,txt:'imune',cor:'#bbb'});return 0;}
    if(fonte&&fonte.stats) fonte.stats.dano+=n;
    fx({t:'num',b:alvo.id,txt:'-'+n,cor:crit?'#ffd24a':'#ff5a4a',crit:!!crit});
    if(alvo.lado==='jog'){
      if(alvo.pv<=0){ // já caído
        alvo.ds.f+=crit?2:1; log(alvo.nome+' sofre dano caído: falha no teste contra a morte ('+alvo.ds.f+'/3).','mal');
        alvo.cond.estavel=false;
        if(alvo.ds.f>=3) morrer(alvo); return n;
      }
      alvo.pv-=n;
      if(alvo.pv<=0){
        const sobra=-alvo.pv;
        if(sobra>=alvo.pvMax){alvo.pv=0; morrer(alvo,'O golpe é tão violento que '+alvo.nome+' morre na hora.'); return n;}
        if(alvo.rec.implacavel){alvo.rec.implacavel=0; alvo.pv=1; log(alvo.nome+' se recusa a cair! Resistência implacável: fica com 1 PV.','bom'); return n;}
        alvo.pv=0; alvo.ds={s:0,f:0}; alvo.cond.estavel=false; alvo.stats.quedas++;
        alvo.cond.furia=false; alvo.cond.agarrado=null;
        fx({t:'cai',b:alvo.id}); log(alvo.nome+' cai inconsciente!','mal'); if(podeBark()) bark(alvo,'cai','medo');
      }
      return n;
    }
    // inimigos e aliados
    alvo.pv-=n;
    if(alvo.chefe&&!alvo.furia&&alvo.pv>0&&alvo.pv<=alvo.pvMax*.5){ alvo.furia=true; alvo.ca=Math.max(10,alvo.ca-1); if(alvo.caBase) alvo.caBase--; fx({t:'furia',b:alvo.id}); const ft=INIMIGOS[alvo.tipo].furiaTxt||(alvo.nome.split(',')[0]+' entra em fúria!'); narr('Fúria!', ft+' (+2 de dano, −1 de CA)'); log(alvo.nome.split(',')[0]+' entra em FÚRIA: +2 de dano, −1 de CA.','mal'); if(INIMIGOS[alvo.tipo].falas) falar(alvo.id,'bravo',falaChefe(alvo,'furia')); }
    if(alvo.cond.carga&&alvo.pv>0){ alvo.cond.carga.dano+=n; const lim=Math.ceil(alvo.pvMax*LIM_INT); if(alvo.cond.carga.dano>=lim){ const h=(alvo.hab||[]).find(x=>x.id===alvo.cond.carga.id); if(h) h.pronta=false; alvo.cond.carga=null; fx({t:'num',b:alvo.id,txt:'INTERROMPIDO',erro:true,cor:'#7ff0c8'}); fx({t:'interrompe',b:alvo.id}); log('Interrompido! '+alvo.nome.split(',')[0]+' perde o '+(h?h.nome:'golpe')+' com a pancada.','bom'); } }
    if(alvo.pv<=0){
      if(alvo.tenaz&&tipo!=='radiante'&&!crit){
        const s=salvaguarda(alvo,'con',5+n);
        if(s.ok){alvo.pv=1; log(alvo.nome+' se recusa a cair (Tenacidade de morto-vivo).','mal'); return n;}
      }
      if(alvo.fase2===1&&INIMIGOS[alvo.tipo].fase2.cond(G.flags)){
        alvo.fase2=2; alvo.cond.carga=null; alvo.pv=Math.round(alvo.pvMax*(alvo.tipo==='lich'&&G.flags.relicario_intacto?.8:INIMIGOS[alvo.tipo].fase2.pv));
        alvo.hab.forEach(h=>{h.pronta=true; h.usada=!!(h.tipo==='invocar'&&G.flags.relicario_intacto);});
        narr('Segunda forma', INIMIGOS[alvo.tipo].fase2.texto); fx({t:'fase2',b:alvo.id}); log(alvo.nome+' se ergue de novo!','mal');
        return n;
      }
      alvo.pv=0; alvo.morto=true; fx({t:'morre',b:alvo.id}); if(alvo.chefe&&INIMIGOS[alvo.tipo].falas) falar(alvo.id,'medo',falaChefe(alvo,'morte'));
      if(fonte&&fonte.stats&&!alvo.objeto) fonte.stats.abates++;
      if(alvo.objeto){ log(alvo.nome+' se parte!','bom'); atualizarArena(); }
      else log(alvo.nome+' é derrotado!','bom');
      if(alvo.tipo==='tentaculo'){ const ct=Object.values(G.ents).find(x=>x.tipo==='coisa'&&!x.morto); if(ct){ const perda=Math.min(12,ct.pv-1); if(perda>0){ ct.pv-=perda; fx({t:'num',b:ct.id,txt:'-'+perda,cor:'#ffd24a'}); fx({t:'aura',b:ct.id,cor:'#57d3e0'}); } log('Corpo ligado: o tentáculo arrancado faz a Coisa estremecer inteira (-'+perda+' PV).','bom'); } }
      // fim de efeitos ligados a ele
      Object.values(G.ents).forEach(x=>{ if(x.cond.agarrado===alvo.id) x.cond.agarrado=null; });
    }
    return n;
  }
  const c_pv=c=>Math.max(1,c.pv-1);
  function morrer(c, txt){ c.morto=true; c.pv=0; fx({t:'morre',b:c.id}); log(txt||(c.nome+' morreu.'),'mal'); }
  function curar(c, n, fonte){
    if(!c||c.morto) return 0;
    const antes=c.pv; c.pv=Math.min(c.pvMax, Math.max(0,c.pv)+n); const ganho=c.pv-antes;
    if(antes<=0&&c.pv>0){c.ds={s:0,f:0}; c.cond.estavel=false; fx({t:'levanta',b:c.id}); log(c.nome+' volta a ficar de pé!','bom');}
    if(fonte&&fonte.stats) fonte.stats.cura+=ganho;
    fx({t:'num',b:c.id,txt:'+'+ganho,cor:'#6fe08a'}); fx({t:'cura',b:c.id});
    return ganho;
  }

  // API exposta para os efeitos das decisões
  const api={
    d:n=>RNG.int(1,n),
    dano:(c,expr,tipo)=>aplicarDano(c,dados(expr).total,tipo,false,null),
    curar:(c,n)=>curar(c,n),
    danoTodos:(expr,tipo,o)=>{
      const partes=[];
      partyEnts().filter(dePe).forEach(c=>{
        let n=dados(expr).total, extra='';
        if(o&&o.save){const s=salvaguarda(c,o.save,o.cd); if(s.ok){n=Math.floor(n/2); extra=' (resistiu)';}}
        const t=aplicarDano(c,n,tipo,false,null); partes.push(c.nome+' -'+t+extra);
      });
      return partes.length?'Dano: '+partes.join(', ')+'.':'';
    },
    porJogador:fn=>partyEnts().filter(dePe).map(fn).join(' '),
    aliado:(key,traidor)=>{G.aliados.push({key,traidor});},
    pularProximoCombate:()=>{G.flags.pularCombate=true;},
  };

  // ---------- lobby / roleta ----------
  function addJogador(pid,nome,cpu){
    if(G.jogadores.find(j=>j.pid===pid)) return;
    if(G.jogadores.length>=6) return;
    G.jogadores.push({pid,nome:String(nome||'Aventureiro').slice(0,16),charId:null,giros:0,cpu:!!cpu});
  }
  const NOMES_CPU=['Kael','Brisa','Tormund','Lyra','Gorak','Nim','Sava','Orin'];
  function girarCPUs(){ G.filaRoleta=G.jogadores.filter(j=>j.cpu).map(j=>j.pid); }
  function girar(pid){
    const j=G.jogadores.find(x=>x.pid===pid); if(!j||j.giros>=2) return;
    const usadas=G.party.map(id=>ent(id)&&ent(id).classe);
    let ck=RNG.pick(Object.keys(CLASSES)); for(let k=0;k<3&&usadas.includes(ck);k++) ck=RNG.pick(Object.keys(CLASSES));
    const rk=RNG.pick(Object.keys(RACAS));
    if(j.charId){delete G.ents[j.charId]; G.party=G.party.filter(x=>x!==j.charId);}
    const c=criarPersonagem(j.nome,pid,rk,ck); if(j.cpu) c.cpu=true;
    G.ents[c.id]=c; G.party.push(c.id); j.charId=c.id; j.giros++;
    fx({t:'roleta',b:c.id}); bark(c,'roleta','feliz');
    log(j.nome+' tirou '+RACAS[rk].nome+' '+CLASSES[ck].nome+'!','bom');
  }

  // ---------- montar a run ----------
  function montarRun(){
    let chaves=Object.keys(AVENTURAS).filter(k=>k!==G.ultimaAv); if(!chaves.length) chaves=Object.keys(AVENTURAS);
    const ak=G.forcarAv&&AVENTURAS[G.forcarAv]?G.forcarAv:RNG.pick(chaves), av=AVENTURAS[ak]; // forcarAv: só para testes
    G.aventura=ak; G.ultimaAv=ak; G.flags={}; G.aliados=[]; G.pocoes=2; G.oleo=0;
    const outras=RNG.shuffle(av.decisoes.filter(d=>d!==av.obrigatoria));
    const ds=RNG.shuffle([av.obrigatoria,outras[0]]);
    const pz=av.puzzles?av.puzzles.slice():RNG.shuffle([RNG.pick(DESAFIOS),RNG.pick(['enigma','ordem','luzes','portas','codigo'])]);
    const nos=[{t:'intro'}];
    if(av.investigacao) nos.push({t:'investigacao',inv:av.investigacao});
    nos.push({t:'combate',enc:'lacaios'});
    nos.push(...RNG.shuffle([{t:'puzzle',p:pz[0]},{t:'decisao',d:ds[0]}]));
    nos.push({t:'combate',enc:'elite'},{t:'descanso'},{t:'chefe',enc:'meio'},{t:'decisao',d:ds[1]});
    nos.push(av.puzzles||Math.random()<.55?{t:'puzzle',p:pz[1]}:{t:'combate',enc:'lacaios2'});
    nos.push({t:'descanso',longo:true});
    if(av.preChefe) nos.push({t:'decisao',d:av.preChefe});
    nos.push({t:'chefe',enc:'final'},{t:'fim'});
    G.run={nos,i:-1,salasUsadas:[]};
  }
  function setSala(tipo, extra){ G.sala=Object.assign({id:++G.seq.sala, tipo, seed:RNG.int(1,1e6), av:G.aventura},extra||{}); }
  function irPara(i){
    G.run.i=i; const no=G.run.nos[i]; const av=AVENTURAS[G.aventura];
    G.cmb=null; G.puz=null; G.dec=null; G.pend=null; G.inv=null;
    partyEnts().forEach(c=>{ if(!c.morto&&c.pv<=0){ c.pv=1; c.ds={s:0,f:0}; c.cond={}; } });
    if(!no) return;
    if(no.t==='intro'){ setSala('entrada'); G.fase='cena'; narr(av.nome, av.intro); return; }
    if(no.t==='combate'){
      if(G.flags.pularCombate){G.flags.pularCombate=false; log('O túnel secreto evita a sala da guarda.','bom'); return irPara(i+1);}
      let pool=av.salas.filter(s=>!G.run.salasUsadas.includes(s)); if(!pool.length) pool=av.salas;
      const txt=RNG.pick(pool); G.run.salasUsadas.push(txt);
      setSala('combate'); G.fase='cena'; G.pend={t:'combate',enc:no.enc}; prepararEncontro(no.enc); narr('Combate', txt+' [[surgem]]Rolem iniciativa!'); return;
    }
    if(no.t==='chefe'){
      if(no.enc==='final'&&G.flags.acordo){ return finalizar('acordo'); }
      setSala(no.enc==='final'?'final':'meio'); G.fase='cena'; G.pend={t:'combate',enc:no.enc}; prepararEncontro(no.enc);
      narr(no.enc==='final'?'Chefe final':'Chefe', (no.enc==='final'?(typeof av.finalTxt==='function'?av.finalTxt(G.flags):av.finalTxt):av.meioTxt)+'[[surgem]]'); return;
    }
    if(no.t==='puzzle'){ criarPuzzle(no.p); setSala('puzzle',{p:no.p}); G.fase='puzzle'; narr(G.puz.titulo, G.puz.intro); return; }
    if(no.t==='decisao'){
      const d=DECISOES[no.d]; if(d.cond&&!d.cond(G)) return irPara(i+1);
      if(d.prep) d.prep(G);
      G.dec={id:no.d, sub:'votando', votos:{}, rolls:{}, vencedor:null, escolha:null, placar:''};
      setSala('decisao',{d:no.d}); G.fase='decisao'; narr(d.titulo, typeof d.txt==='function'?d.txt(G):d.txt);
      if(d.npc) falar(d.npc.quem,d.npc.exp,d.npc.txt); else if(Math.random()<.6){ const v=partyEnts().filter(dePe); if(v.length) falar(RNG.pick(v).id,'neutro',RNG.pick(FALAS.decisao)); }
      partyEnts().filter(c=>c.cpu&&dePe(c)).forEach(c=>votar(c,cpuEscolha(c))); checarVotos(); return;
    }
    if(no.t==='investigacao'){ return iniciarInvestigacao(no.inv); }
    if(no.t==='descanso'){ setSala('descanso'); G.fase='cena'; narr(no.longo?'Acampamento antes do fim':'Descanso curto', descansar(no.longo)); return; }
    if(no.t==='fim'){ return finalizar('vitoria'); }
  }
  function avancar(){ irPara(G.run.i+1); }
  function finalizar(tipo){
    const av=AVENTURAS[G.aventura];
    G.fase='fim'; G.cmb=null; setSala(tipo==='derrota'?'derrota':'vitoria');
    let txt;
    if(tipo==='derrota') txt=av.finais.derrota?av.finais.derrota(G.flags):'A escuridão se fecha sobre o grupo. Lá em cima, alguém risca mais alguns nomes na lista de quem desceu e não voltou. Talvez a próxima equipe tenha mais sorte.';
    else txt=(av.finais[tipo]||av.finais.vitoria)(G.flags);
    G.fim={tipo, txt, titulos:titulosFim(), brinde:{votos:{}, venc:null}};
    narr(tipo==='derrota'?'Derrota':'Vitória', txt);
    heroisFim().filter(c=>c.cpu).forEach(c=>brindeVotar(c, cpuBrinde(c)));
  }
  // ---------- brinde da taverna (MEC-2) ----------
  function heroisFim(){ return G.party.map(i=>G.ents[i]).filter(Boolean); }
  const notaBrinde=c=>c.stats.dano+1.5*c.stats.cura+5*c.stats.abates;
  function titulosFim(){
    const ps=heroisFim(), t={}, livre=c=>!t[c.id];
    const dar=(nome,val,cond)=>{ const cs=ps.filter(c=>livre(c)&&(!cond||cond(c))); if(!cs.length) return; const b=cs.reduce((a,c)=>val(c)>val(a)?c:a); if(val(b)>0) t[b.id]=nome; };
    dar('Açougue Ambulante',c=>c.stats.dano); dar('Anjo da Guarda',c=>c.stats.cura); dar('Ceifa Certeira',c=>c.stats.abates); dar('Ímã de Pancada',c=>c.stats.quedas);
    ps.forEach(c=>{ if(livre(c)) t[c.id]=c.morto?'Saudade Eterna':'Figurante de Luxo'; });
    return t;
  }
  function cpuBrinde(c){ const os=heroisFim().filter(o=>o.id!==c.id); return os.reduce((a,o)=>notaBrinde(o)>notaBrinde(a)?o:a).id; }
  function brindeVotar(c,alvo){
    const B=G.fim&&G.fim.brinde; if(!B||B.venc||B.votos[c.id]!==undefined||alvo===c.id||!G.party.includes(alvo)) return false;
    B.votos[c.id]=alvo; log(c.nome+' ergue o caneco.','info');
    const ps=heroisFim(); if(ps.some(o=>B.votos[o.id]===undefined)) return true;
    const n={}; Object.values(B.votos).forEach(v=>n[v]=(n[v]||0)+1);
    const v=ps.slice().sort((a,b)=>(n[b.id]||0)-(n[a.id]||0)||(b.stats.dano+b.stats.cura)-(a.stats.dano+a.stats.cura))[0];
    B.venc=v.id; B.n=n[v.id]||0;
    log('🍺 '+v.nome+' é o Herói da Noite ('+B.n+' voto'+(B.n>1?'s':'')+')!','bom');
    fx({t:'aura',b:v.id}); bark(v,'vitoria','feliz');
    return true;
  }

  // ---------- descanso ----------
  function descansar(longo){
    const linhas=[];
    partyEnts().forEach(c=>{
      if(c.morto){
        // um aventureiro perdido entra no lugar
        const j=G.jogadores.find(x=>x.charId===c.id);
        const rk=RNG.pick(Object.keys(RACAS)), ck=RNG.pick(Object.keys(CLASSES));
        const n=criarPersonagem(c.nome,c.owner,rk,ck); if(c.cpu) n.cpu=true;
        G.ents[n.id]=n; G.party[G.party.indexOf(c.id)]=n.id; delete G.ents[c.id]; if(j) j.charId=n.id;
        fx({t:'roleta',b:n.id});
        linhas.push('Um aventureiro perdido nos túneis se junta ao grupo: '+n.nome+' agora joga como '+RACAS[rk].nome+' '+CLASSES[ck].nome+'.');
        return;
      }
      if(c.pv<=0) c.pv=1;
      let cur=0;
      while(c.dv>0&&c.pv+cur<c.pvMax*.85){ c.dv--; cur+=Math.max(1,dados('1d'+CLASSES[c.classe].dv).total+c.mod.con); }
      c.pv=Math.min(c.pvMax,c.pv+cur); const piso=Math.ceil(c.pvMax*.75); if(c.pv<piso){ cur+=piso-c.pv; c.pv=piso; } c.ds={s:0,f:0}; c.cond={};
      if(c.slotsMax[1]&&c.slots[1]<c.slotsMax[1]) c.slots[1]++;
      if(longo){ c.pv=c.pvMax; c.dv=3; c.slots=Object.assign({},c.slotsMax); c.rec=Object.assign({},c.recMax); }
      ['surto','folego','sopro'].forEach(k=>{ if(c.recMax[k]) c.rec[k]=c.recMax[k]; });
      linhas.push(c.nome+' recupera '+cur+' PV ('+c.pv+'/'+c.pvMax+').');
    });
    const av=AVENTURAS[G.aventura]||{}, ds=av.descanso&&av.descanso[longo?'longo':'curto'], cena=ds&&ds.length?RNG.pick(ds):null, eco=ecoDescanso(av);
    const ex=eco?' '+eco.txt:'';
    if(longo) return (cena?cena+' Todos acordam com PV cheios, magias e habilidades recuperadas.':'Antes da última porta, o grupo monta acampamento. Vocês dormem em turnos, comem o que sobrou e afiam as armas. Todos acordam com PV cheios, magias e habilidades recuperadas. Do outro lado da porta, algo espera, e sabe que vocês estão aqui.')+ex+(linhas.some(l=>l.indexOf('perdido')>=0)?'\n'+linhas.filter(l=>l.indexOf('perdido')>=0).join('\n'):'');
    return (cena||'Vocês encontram um canto seguro, acendem uma pequena fogueira e tratam os ferimentos.')+ex+' Habilidades de descanso curto voltam, e quem usa magia recupera um espaço de 1º nível.\n'+linhas.join('\n');
  }

  // eco das escolhas na fogueira (NAR-2): até 2 por run, sem repetir
  function ecoDescanso(av){
    const R=G.run; if(!R) return null; R.ecos=R.ecos||[]; if(R.ecos.length>=2||!av.ecos) return null;
    const ok=av.ecos.map((e,i)=>i).filter(i=>{ if(R.ecos.includes(i)) return false; try{ return av.ecos[i].se(G.flags); }catch(_){ return false; } });
    if(!ok.length) return null; const i=RNG.pick(ok); R.ecos.push(i); const e=av.ecos[i];
    if(e.fala) falar(e.fala.quem, e.fala.exp, e.fala.txt);
    return e;
  }

  // =================== COMBATE ===================
  function posicionar(){
    const lados={jog:[],ini:[]};
    Object.values(G.ents).forEach(e=>{ if(e.objeto||(e.morto&&e.lado!=='jog')) return; (e.lado==='ini'||e.lado==='ali_t'?lados.ini:lados.jog).push(e); });
    const col=(arr,x0,dir)=>arr.forEach((e,i)=>{ const porLinha=4, lin=Math.floor(i/porLinha), k=i%porLinha, n=Math.min(porLinha,arr.length-lin*porLinha);
      e.pos=[x0+dir*lin*1.7 + (e.final?dir*.6:0), (k-(n-1)/2)*2.2]; });
    col(lados.jog,-3,-1); col(lados.ini,2.6,1);
  }
  function prepararEncontro(enc){
    const av=AVENTURAS[G.aventura], n=Math.max(1,partyEnts().filter(c=>!c.morto).length);
    const mult=Math.min(1.5,Math.max(.55,n/4));
    // limpa inimigos antigos
    Object.keys(G.ents).forEach(id=>{ if(G.ents[id].lado!=='jog') delete G.ents[id]; });
    let lista=[];
    const dq=DIF[G.dif].qtd;
    if(enc==='lacaios'||enc==='lacaios2'){ const q=Math.max(2,n+dq); for(let i=0;i<q;i++) lista.push(RNG.pick(av.lacaios)); }
    if(enc==='elite'){ lista.push(av.elite); if(n>=5) lista.push(av.elite); for(let i=0;i<Math.max(1,Math.floor(n/2)+dq);i++) lista.push(RNG.pick(av.lacaios)); }
    if(enc==='meio'){ lista.push(av.meio); for(let i=0;i<Math.max(0,Math.floor((n-1)/2)+dq);i++) lista.push(RNG.pick(av.lacaios)); }
    if(enc==='final'){ lista.push(av.final); if(av.final==='coisa'){ lista.push('tentaculo'); if(n>=5) lista.push('tentaculo'); } }
    if(G.flags.emboscada&&enc!=='final'){ lista.push(av.lacaios[0],av.lacaios[0]); G.flags.emboscada=false; log('O alarme foi dado: mais inimigos esperam por vocês.','mal'); }
    lista.forEach(k=>{ const e=criarInimigo(k,mult); G.ents[e.id]=e; });
    if(enc==='final'&&av.arena){ av.arena.pos.forEach(p=>{ const o=criarInimigo(av.arena.obj,1); o.pos=p.slice(); G.ents[o.id]=o; }); }
    const meio=enc==='meio'&&Object.values(G.ents).find(e=>e.chefe&&!e.final);
    if(meio&&meio.tipo==='ramiro'){ let pv=meio.pvMax; if(G.flags.pista_falsa) pv+=5; if(G.flags.cartas==='lidas') pv=Math.round(pv*1.1); meio.pvMax=meio.pv=pv; }
    if(enc==='final'&&av.extraFinal){ av.extraFinal(G).forEach(k=>{ const e=criarInimigo(k,mult); G.ents[e.id]=e; }); }
    const chefe=Object.values(G.ents).find(e=>e.final);
    if(chefe){
      if(G.flags.chefe_pv){ chefe.pvMax=chefe.pv=Math.round(chefe.pvMax*Math.max(.5,G.flags.chefe_pv)); }
      if(G.flags.chefe_furiosa){ chefe.ca-=2; chefe.cond.furiosa=2; }
      if(G.flags.farol==='aceso') chefe.cond.ofuscado=2;
      if(G.flags.relicario_intacto&&chefe.tipo==='lich') chefe.hab.forEach(h=>{ if(h.tipo==='invocar') h.usada=true; });
      if(G.flags.surpresa) chefe.cond.surpreso=true;
      chefe.caBase=chefe.ca;
      chefe.hab.forEach(h=>{ h.danoBase=h.dano; h.recargaBase=h.recarga; if(h.tipo==='invocar') h.nBase=h.n; });
      atualizarArena(true);
    }
    // aliados (e traidores no chefe final)
    G.aliados.forEach(a=>{ const vira=a.traidor&&enc==='final'; const e=criarAliado(a.key, vira); if(vira){e.lado='ini';} G.ents[e.id]=e; if(vira) log(e.nome+' sorri e muda de lado: "O rei me prometeu a vida eterna!"','mal'); });
    if(G.flags.surpresa_prox&&enc!=='final'){ Object.values(G.ents).filter(e=>e.lado==='ini').forEach(e=>e.cond.surpreso=true); G.flags.surpresa_prox=false; }
    posicionar();
    Object.values(G.ents).forEach(e=>{ if(e.lado==='ini'&&!e.objeto&&!e.aliadoKey) e.cond.oculto=true; });
    G.prep=enc;
  }
  function iniciarCombate(enc){
    if(G.prep!==enc) prepararEncontro(enc);
    G.prep=null;
    Object.values(G.ents).forEach(e=>{ e.cond.oculto=false; });
    posicionar();
    // iniciativa
    const ini=[];
    Object.values(G.ents).forEach(e=>{
      if(e.morto||e.objeto) return;
      const b=e.lado==='jog'?e.mod.des:e.des; const r=RNG.int(1,20); e.ini=r+b+Math.random()*.1;
      ini.push(e);
    });
    ini.sort((a,b)=>b.ini-a.ini);
    G.cmb={ordem:ini.map(e=>e.id), vez:-1, rodada:1, turno:null, fim:null, auto:false, enc};
    G.fase='combate';
    log('Iniciativa: '+ini.map(e=>e.nome.split(',')[0]+' '+Math.floor(e.ini)).join(' · '),'info');
    if(enc==='meio'||enc==='final'){ const b=Object.values(G.ents).find(e=>e.chefe&&!e.morto&&e.lado==='ini'); const fl=b&&INIMIGOS[b.tipo].falas; if(fl){ falar(b.id,'bravo',falaChefe(b,'inicio')); const v=partyEnts().filter(dePe); if(v.length) bark(RNG.pick(v),'chefe','bravo'); } }
    fx({t:'combate'});
    marcarMiras();
    proximoTurno();
  }
  function checarFim(){
    if(!G.cmb||G.cmb.fim) return true;
    const inis=Object.values(G.ents).filter(e=>e.lado==='ini'&&!e.morto&&!e.objeto);
    if(!inis.length){
      G.cmb.fim='vitoria'; G.cmb.auto=false;
      partyEnts().forEach(c=>{ c.cond.furia=false; c.cond.marca=null; c.cond.agarrado=null; c.cond.esquiva=false; c.cond.imprudente=false; c.cond.escondido=false; c.cond.abenc=false; c.cond.armaEsp=false; if(c.pv<=0&&!c.morto){c.pv=1; c.ds={s:0,f:0}; fx({t:'levanta',b:c.id});} });
      const fin=G.cmb.enc==='final';
      narr(fin?'O chefe caiu!':'Vitória', fin?'O último golpe ecoa pelas paredes. Por um instante, ninguém respira.':'O último inimigo cai. Quem estava inconsciente acorda com 1 PV. Respirem, contem as feridas e sigam em frente.');
      fx({t:'vitoria'}); { const v=partyEnts().filter(dePe); if(v.length) bark(RNG.pick(v),'vitoria','feliz'); }
      return true;
    }
    if(!partyEnts().some(dePe)){
      G.cmb.fim='derrota'; G.cmb.auto=false; finalizar('derrota'); return true;
    }
    return false;
  }
  function proximoTurno(){
    if(checarFim()) return;
    const C=G.cmb, ant=C.turno&&ent(C.turno.id);
    // ações lendárias depois do turno de outra criatura
    if(ant&&ant.cond.escondido&&ant.cond.escondidoEm!==C.rodada){ ant.cond.escondido=false; }
    if(ant) acoesLendarias(ant);
    if(checarFim()) return;
    for(let guard=0;guard<40;guard++){
      C.vez++;
      if(C.vez>=C.ordem.length){ C.vez=0; C.rodada++; Object.values(G.ents).forEach(e=>{ if(e.cond.furiosa) e.cond.furiosa--; if(e.cond.ofuscado) e.cond.ofuscado--; }); log('— Rodada '+C.rodada+' —','info'); efeitosDeRodada(); marcarMiras(); }
      const e=ent(C.ordem[C.vez]);
      if(e&&!e.morto) break;
    }
    const e=ent(C.ordem[C.vez]);
    C.turno={id:e.id, acao:false, bonus:false, furtivo:false, colosso:false, mov:e.cond.paralisado?0:velocidade(e)};
    // início de turno
    Object.values(G.ents).forEach(x=>{ if(x.cond.desafiado===e.id) x.cond.desafiado=null; if(x.cond.protegidoPor===e.id) x.cond.protegidoPor=null; });
    e.cond.esquiva=false; e.cond.imprudente=false;
    if(e.leg) e.legRest=e.leg;
    (e.hab||[]).forEach(h=>{ if(h.recarga&&!h.pronta&&RNG.int(1,6)>=h.recarga){h.pronta=true;} });
    if(e.cond.agarrado&&dePe(e)){ const g=ent(e.cond.agarrado); if(g&&!g.morto){ const n=aplicarDano(e,dados('1d6').total,'contundente',false,g); log(e.nome+' é esmagado pelo tentáculo (-'+n+').','mal'); if(checarFim()) return; } else e.cond.agarrado=null; }
    const jogTurno=e.lado==='jog'&&e.pv>0&&!e.cond.paralisado;
    C.auto=!jogTurno||!!e.cpu;
  }
  function objetosDePe(tipo){ return Object.values(G.ents).filter(e=>e.objeto&&!e.morto&&(!tipo||e.tipo===tipo)).length; }
  function atualizarArena(inicio){
    const chefe=Object.values(G.ents).find(e=>e.final&&!e.morto); if(!chefe) return;
    if(chefe.tipo==='lich'){ const u=objetosDePe('urna'); chefe.ca=chefe.caBase+u; chefe.hab.forEach(h=>{ if(h.tipo==='invocar') h.n=h.nBase+(u>=2?1:0); if(h.tipo==='area') h.recarga=u?h.recargaBase:6; });
      if(!inicio) log(u?'O Rei Sem Nome perde um pouco da proteção (CA '+chefe.ca+').':'A última urna se apaga. A coroa do Rei Sem Nome falha e escurece.','bom'); }
    if(chefe.tipo==='dragoa'){ const f=objetosDePe('fole'); chefe.hab.forEach(h=>{ if(h.tipo!=='area') return; const m=String(h.danoBase).match(/^(\d+)d(\d+)(.*)$/); h.dano=m?(+m[1]+f)+'d'+m[2]+m[3]:h.danoBase; h.recarga=f?h.recargaBase:6; });
      if(!inicio) log(f?'Um fole a menos: o sopro de Brasaviva perde força.':'Os foles param. A fornalha esfria, e o sopro de Brasaviva demora a voltar.','bom'); }
    if(chefe.tipo==='severina'){ const s=objetosDePe('escultura'); chefe.ca=chefe.caBase+s; chefe.hab.forEach(h=>{ if(h.tipo==='area') h.recarga=s?h.recargaBase:6; });
      if(!inicio){ const n=RNG.pick(['Teodoro','Clarinda','Anselmo','Leonor','Baltasar','Inês']); log('A escultura se parte com um suspiro: "'+n+'...". '+(s?'Severina perde um pouco da proteção (CA '+chefe.ca+').':'O último pacto se desfaz. O frio de Severina fica mais lento.'),'bom'); } }
    if(chefe.tipo==='coisa'&&!inicio){ log(objetosDePe('runa')?'Uma runa se apaga. A Coisa recebe menos força do poço.':'A última runa se apaga. O poço para de alimentar a Coisa.','bom'); }
  }
  function efeitosDeRodada(){
    const sev=Object.values(G.ents).find(e=>e.tipo==='severina'&&!e.morto), s=objetosDePe('escultura');
    if(sev&&s){ const cura=Math.min(s,sev.pvMax-sev.pv); if(cura>0){ sev.pv+=cura; fx({t:'num',b:sev.id,txt:'+'+cura,cor:'#9ad8ff'}); fx({t:'aura',b:sev.id,cor:'#9ad8ff'}); log('As esculturas de gelo alimentam Severina (+'+cura+' PV).','mal'); } }
    const coisa=Object.values(G.ents).find(e=>e.tipo==='coisa'&&!e.morto); if(!coisa) return;
    const r=objetosDePe('runa'); if(!r) return;
    const cura=Math.min(2*r,coisa.pvMax-coisa.pv); if(cura>0){ coisa.pv+=cura; fx({t:'num',b:coisa.id,txt:'+'+cura,cor:'#57d3e0'}); fx({t:'aura',b:coisa.id,cor:'#57d3e0'}); log('As runas alimentam a Coisa (+'+cura+' PV).','mal'); }
    const t=(r>=2&&G.cmb.rodada%3===0)?Object.values(G.ents).find(e=>e.tipo==='tentaculo'&&e.morto):null;
    if(t){ t.morto=false; t.pv=t.pvMax; t.cond={}; fx({t:'surge',b:t.id,cor:'#57d3e0'}); log('Um tentáculo novo brota do poço!','mal'); }
  }
  function acoesLendarias(ant){
    Object.values(G.ents).filter(b=>b.lado==='ini'&&!b.morto&&b.leg&&b.legRest>0&&b.id!==ant.id).forEach(b=>{
      if(Math.random()<.45){
        const atk=b.ataques[0], alc=atk.dist?12:'corpo'; let alvo=escolherAlvo(b); if(alvo&&folgaAlcance(b,alvo,alc)>.02){ const c2=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0&&folgaAlcance(b,x,alc)<=.02); alvo=c2.length?RNG.pick(c2):null; } if(!alvo) return; b.legRest--;
        log('Ação lendária de '+b.nome.split(',')[0]+'!','mal');
        ataqueInimigo(b,b.ataques[0],alvo);
      }
    });
  }
  // ---------- passo automático (inimigos, aliados, caídos) ----------
  E.precisaAuto=()=>{
    if(!G) return 0;
    if(G.fase==='roleta'&&G.filaRoleta&&G.filaRoleta.length) return 2600;
    if(G.fase==='combate'&&G.cmb&&!G.cmb.fim&&G.cmb.auto){ const e=ent(G.cmb.turno.id); return e&&e.lado==='jog'&&!e.cpu?750:1150; }
    if(G.fase==='puzzle'&&G.puz&&G.puz.status==='aberto'&&G.puz.desafio){ const P=G.puz, c=ent(P.desafiante);
      if(!c||!dePe(c)||c.cpu) return 3200;
      if(P.sub==='jogando'&&Date.now()-P.t0>(P.limite+(P.mostrar||0)+45)*1000) return 400;
      return 0; }
    if(G.fase==='puzzle'&&G.puz&&G.puz.status==='aberto'&&G.puz.dicasPossiveis.length&&partyEnts().some(c=>c.cpu&&dePe(c)&&!G.puz.investigou[c.id])) return 2600;
    return 0;
  };
  E.passoAuto=()=>{
    if(!G) return false;
    if(G.fase==='roleta'&&G.filaRoleta&&G.filaRoleta.length){ girar(G.filaRoleta.shift()); G.v++; return true; }
    if(G.fase==='puzzle'&&G.puz&&G.puz.status==='aberto'&&G.puz.desafio){ const P=G.puz, c=ent(P.desafiante);
      if(!c||!dePe(c)){ rolarDesafiante(P); G.v++; return true; }
      if(c.cpu){ const ok=Math.random()<chanceCPU(P,c); resultadoDesafio(P,ok,ok?'resolve o desafio de primeira!':'hesita no momento errado e falha.'); G.v++; return true; }
      if(P.sub==='jogando'&&Date.now()-P.t0>(P.limite+(P.mostrar||0)+45)*1000){ resultadoDesafio(P,false,'deixa o tempo acabar.'); G.v++; return true; }
      return false; }
    if(G.fase==='puzzle'&&G.puz&&G.puz.status==='aberto'){ const c=partyEnts().find(c=>c.cpu&&dePe(c)&&!G.puz.investigou[c.id]); if(!c||!G.puz.dicasPossiveis.length) return false; investigar(c); G.v++; return true; }
    if(G.fase!=='combate'||!G.cmb||G.cmb.fim||!G.cmb.auto) return false;
    const e=ent(G.cmb.turno.id);
    if(e.lado==='jog'&&e.cpu&&e.pv>0&&!e.cond.paralisado){ cpuTurno(e); if(G.cmb&&!G.cmb.fim&&G.cmb.turno.id===e.id) proximoTurno(); G.v++; return true; }
    if(e.lado==='jog'){
      if(e.cond.paralisado){ e.cond.paralisado=0; log(e.nome+' está paralisado e perde o turno.','mal'); }
      else if(e.pv<=0&&!e.morto&&!e.cond.estavel){
        const r=RNG.int(1,20);
        if(r===20){ e.pv=1; e.ds={s:0,f:0}; fx({t:'levanta',b:e.id}); log(e.nome+' tira 20 no teste contra a morte e se levanta!','bom'); }
        else if(r>=10){ e.ds.s++; log(e.nome+' — teste contra a morte: '+r+' (sucesso '+e.ds.s+'/3)','info'); if(e.ds.s>=3){e.cond.estavel=true; log(e.nome+' está estável.','bom');} }
        else { e.ds.f+=(r===1?2:1); log(e.nome+' — teste contra a morte: '+r+' (falha '+e.ds.f+'/3)','mal'); if(e.ds.f>=3) morrer(e); }
        fx({t:'d20',quem:e.id,v:r,txt:'Teste contra a morte'});
      }
    } else if(e.cond.surpreso){ e.cond.surpreso=false; log(e.nome+' foi pego de surpresa e perde o turno.','bom'); }
    else if(e.cond.paralisado){ e.cond.paralisado=0; }
    else if(e.lado==='ali') turnoAliado(e);
    else turnoInimigo(e);
    proximoTurno(); G.v++; return true;
  };

  function escolherAlvo(e, incluirCaidos){
    if(e.cond.desafiado){ const d=ent(e.cond.desafiado); if(d&&!d.morto&&d.pv>0) return d; e.cond.desafiado=null; }
    let alvos=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0);
    { const vis=alvos.filter(x=>!x.cond.escondido); if(vis.length) alvos=vis; }
    if(!alvos.length){ return Object.values(G.ents).find(x=>x.lado==='jog'&&!x.morto)||null; }
    if(e.chefe&&incluirCaidos!==false&&Math.random()<.08){ const caido=partyEnts().find(c=>!c.morto&&c.pv<=0); if(caido) return caido; }
    const r=Math.random();
    if(r<.45) return alvos.slice().sort((a,b)=>a.pv-b.pv)[0];
    if(r<.45) return alvos.slice().sort((a,b)=>a.ca-b.ca)[0];
    return RNG.pick(alvos);
  }
  // GAM-2: no começo de cada rodada, cada inimigo anuncia quem vai atacar (e.cond.mira)
  function marcarMiras(){ Object.values(G.ents).forEach(e=>{ if(e.lado!=='ini'||e.morto||e.objeto||!e.ataques||!e.ataques[0]) return; const t=alvoDoInimigo(e,e.ataques[0].dist?12:'corpo'); e.cond.mira=t?t.id:null; }); }
  function turnoInimigo(e){
    const alvosVivos=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&x.pv>0&&!x.morto);
    // golpe carregado no turno anterior
    if(e.cond.carga){ const h=e.hab.find(x=>x.id===e.cond.carga.id), mira=e.cond.carga.alvo; e.cond.carga=null; if(h&&alvosVivos.length){ h.pronta=false; dispararArea(e,h,alvosVivos,mira); return; } }
    // invocação
    const inv=e.hab.find(h=>h.tipo==='invocar'&&!h.usada&&e.pv<=e.pvMax*h.quando);
    if(inv){ inv.usada=true; const novos=[]; for(let i=0;i<inv.n;i++){ const s=criarInimigo(inv.criatura,1); G.ents[s.id]=s; s.ini=0; G.cmb.ordem.push(s.id); novos.push(s.id); s.pos=e.pos.slice(); for(let k=0;k<16;k++){ const an=k/16*Math.PI*2+i, r=raioE(e)+1.1+(k>7?1:0); const x=e.pos[0]+Math.cos(an)*r, z=e.pos[1]+Math.sin(an)*r; if(Math.abs(x)<7.2&&Math.abs(z)<4.5&&livreEm(s,x,z)){ s.pos=[+x.toFixed(2),+z.toFixed(2)]; break; } } } novos.forEach(id=>fx({t:'surge',b:id,cor:'#9b7bff'}));
      log(e.nome+' usa '+inv.nome+': '+inv.n+' novos inimigos surgem!','mal'); fx({t:'area',a:e.id,alvos:[],cor:'#9b7bff'}); return; }
    // cura
    const cura=e.hab.find(h=>h.tipo==='cura'&&h.pronta);
    if(cura){ const ferido=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&x.pv<x.pvMax*.5).sort((a,b)=>a.pv/a.pvMax-b.pv/b.pvMax)[0];
      if(ferido){ cura.pronta=false; const n=dados(cura.dano).total; ferido.pv=Math.min(ferido.pvMax,ferido.pv+n); fx({t:'mag',a:e.id,b:ferido.id,cor:'#6fe08a'}); fx({t:'num',b:ferido.id,txt:'+'+n,cor:'#6fe08a'}); log(e.nome+' usa '+cura.nome+' e cura '+ferido.nome+' em '+n+'.','mal'); return; } }
    // área
    const area=e.hab.find(h=>h.tipo==='area'&&h.pronta);
    if(area&&alvosVivos.length>=2){
      e.cond.carga={id:area.id,dano:0};
      if(area.alvo==='desafiado'){ const mira=escolherAlvo(e)||RNG.pick(alvosVivos); e.cond.carga.alvo=mira.id; fx({t:'aura',b:mira.id,cor:'#ff4a3a'}); }
      const aviso=(area.aviso||(e.nome.split(',')[0]+' começa a reunir poder...')).replace('{alvo}',e.cond.carga.alvo?ent(e.cond.carga.alvo).nome:'alguém')+' No próximo turno vem '+area.nome+'. Esquivem, ou causem '+Math.ceil(e.pvMax*LIM_INT)+' de dano para interromper!';
      narr(area.nome, aviso); log(e.nome.split(',')[0]+' está carregando '+area.nome+'!','mal'); fx({t:'carga',b:e.id,cor:corTipo(area.dtipo)});
    }
    const toque=e.hab.find(h=>h.tipo==='toque'&&h.pronta);
    const atk0=e.ataques[0]; if(!atk0) return;
    const alc0=atk0.dist?12:'corpo';
    const mm=e.cond.mira&&ent(e.cond.mira); e.cond.mira=null;
    const alvo=(!e.cond.desafiado&&mm&&!mm.morto&&mm.pv>0&&!mm.cond.escondido&&folgaAlcance(e,mm,alc0)<=velocidade(e))?mm:alvoDoInimigo(e,alc0); if(!alvo) return;
    if(velocidade(e)===0&&folgaAlcance(e,alvo,alc0)>.02){
      const perto=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0&&folgaAlcance(e,x,alc0)<=.02);
      if(!perto.length){ if(e.tipo==='coisa'){ const v=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0).sort((a,b)=>distE(e,a)-distE(e,b))[0]; if(v) puxar(e,v); } return; }
    }
    if(toque&&Math.random()<.6){ if(moverInimigo(e,alvo,'corpo')){ toque.pronta=false; ataqueInimigo(e,{nome:toque.nome,bonus:toque.bonus,dano:toque.dano,tipo:toque.dtipo},alvo); } return; }
    let foco=alvo;
    if(!moverInimigo(e,foco,alc0)){ const perto=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0&&folgaAlcance(e,x,alc0)<=.02); if(!perto.length){ return; } foco=RNG.pick(perto); }
    for(let i=0;i<e.multi;i++){
      const atk=e.ataques[i%e.ataques.length], alc=atk.dist?12:'corpo';
      let t=foco;
      if(t.morto||t.pv<=0&&t.lado==='ali'||folgaAlcance(e,t,alc)>.02){ const perto=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0&&folgaAlcance(e,x,alc)<=.02); if(!perto.length) break; t=RNG.pick(perto); }
      ataqueInimigo(e,atk,t);
      if(checarFim()) return;
    }
  }
  function dispararArea(e,area,alvosVivos,mira){
    const m=mira&&alvosVivos.find(a=>a.id===mira); const prim=m||RNG.pick(alvosVivos), R=area.raio||2.6;
    const alvos=alvosVivos.filter(a=>distE(a,prim)<=R).sort((a,b)=>distE(a,prim)-distE(b,prim)).slice(0,area.alvos);
    log(e.nome.split(',')[0]+' solta '+area.nome+'!','mal'); fx({t:'area',a:e.id,alvos:alvos.map(a=>a.id),cor:corTipo(area.dtipo)});
    alvos.forEach(a=>{ const total=dados(area.dano).total; const esq=!!a.cond.esquiva; const s=salvaguarda(a,area.save,area.cd,esq); const n=s.ok?Math.floor(total/2):total; const L=log('','mal'); const d=aplicarDano(a,n,area.dtipo,false,e); L.txt='  '+a.nome+': salvaguarda de '+ATTR_NOME[area.save]+(esq?' com vantagem (esquivando)':'')+' '+s.txt+(s.ok?' (metade)':'')+' → '+d+' de dano.'; });
  }
  function turnoAliado(e){
    const alvos=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto); if(!alvos.length) return;
    const atk=e.ataques[0], alc=atk.dist?12:'corpo'; let t=alvos.sort((a,b)=>distE(e,a)-distE(e,b))[0];
    if(!moverInimigo(e,t,alc)) return;
    const r=d20(null,!!t.cond.fadas,false), tot=r.v+atk.bonus; const crit=r.v===20;
    fx({t:atk.dist?'mag':'atk',a:e.id,b:t.id,hit:tot>=t.ca,cor:'#ffb04a',tipo:atk.tipo});
    if(r.v!==1&&(crit||tot>=t.ca)){ const n=dados(atk.dano,crit).total; const L=log('','bom'); const d=aplicarDano(t,n,atk.tipo,crit,e); L.txt=e.nome+' ataca '+t.nome+' com '+atk.nome+': '+r.v+sinal(atk.bonus)+'='+tot+' — acerta, '+d+' de dano.'; }
    else log(e.nome+' ataca '+t.nome+': '+r.v+sinal(atk.bonus)+'='+tot+' — erra.','info');
  }
  function ataqueInimigo(e, atk, alvo){
    let vant=false, desv=false, protTxt='';
    if(alvo.cond.protegidoPor){ const pr=ent(alvo.cond.protegidoPor); if(pr&&!pr.morto&&pr.pv>0){ desv=true; protTxt=' (o escudo de '+pr.nome+' atrapalha)'; fx({t:'aura',b:alvo.id,cor:'#6aa8ff'}); } alvo.cond.protegidoPor=null; }
    if(alvo.pv<=0) vant=true;
    if(alvo.cond.imprudente) vant=true;
    if(alvo.cond.esquiva) desv=true;
    if(e.cond.zomb){ desv=true; e.cond.zomb=false; }
    if(e.cond.ofuscado) desv=true;
    if(e.cond.furiosa) vant=true;
    if(e.matilha&&Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto).length>1) vant=true;
    if(e.frenesi&&alvo.pv<alvo.pvMax) vant=true;
    const r=d20(null,vant,desv), tot=r.v+atk.bonus;
    let crit=r.v===20; if(alvo.pv<=0&&!atk.dist&&tot>=alvo.ca) crit=true;
    const acerta=r.v!==1&&(crit||tot>=alvo.ca);
    fx({t:atk.dist?'mag':'atk',a:e.id,b:alvo.id,hit:acerta,crit,cor:corTipo(atk.tipo),tipo:atk.tipo,garras:!!(atk.nome&&/Garra/.test(atk.nome))});
    const nomeE=e.nome.split(',')[0];
    if(!acerta){ log(nomeE+' ataca '+alvo.nome+' ('+atk.nome+'): '+r.txt+sinal(atk.bonus)+'='+tot+' vs CA '+alvo.ca+protTxt+' — erra.','info'); fx({t:'num',b:alvo.id,txt:'ERROU',erro:true,cor:'#a8a8a8'}); return; }
    const n=dados(atk.dano,crit).total+(e.furia?2:0);
    const L=log('','mal');
    const d=aplicarDano(alvo,n,atk.tipo,crit,e);
    L.txt=nomeE+' ataca '+alvo.nome+' ('+atk.nome+'): '+r.txt+sinal(atk.bonus)+'='+tot+protTxt+' — '+(crit?'CRÍTICO! ':'acerta, ')+d+' de dano.';
    if(atk.paralisa&&dePe(alvo)){ const s=salvaguarda(alvo,'con',atk.paralisa.cd); if(!s.ok){ alvo.cond.paralisado=1; log('  '+alvo.nome+' fica paralisado! ('+s.txt+')','mal'); } }
    if(atk.agarra&&dePe(alvo)&&!alvo.cond.agarrado&&Math.random()<.5){ alvo.cond.agarrado=e.id; log('  '+alvo.nome+' é agarrado pelo tentáculo!','mal'); }
  }
  function corTipo(t){ return {fogo:'#ff8a3d',necrotico:'#9b7bff',radiante:'#ffe27a',psiquico:'#ff6bd6',trovejante:'#9ad1ff',forca:'#c6a4ff',frio:'#8fe3ff',veneno:'#8fd14f',eletrico:'#fff27a'}[t]||'#ffffff'; }

  // =================== MOVIMENTO (1 unidade = 1,5 m) ===================
  const LIMX=7.2, LIMZ=4.5;
  const raioE=e=>e.raio||.45;
  const distE=(a,b)=>Math.hypot(a.pos[0]-b.pos[0],a.pos[1]-b.pos[1]);
  function velocidade(e){ if(e.lado==='jog') return ['halfling','gnomo','anao'].includes(e.raca)?5:6; return e.vel!=null?e.vel:6; }
  const alcCorpoE=e=>e.alc!=null?e.alc:1;
  function livreEm(e,x,z){ return !Object.values(G.ents).some(o=>{ if(o===e||o.morto||!o.pos) return false; const rb=raioE(o)+raioE(e), dn=Math.hypot(o.pos[0]-x,o.pos[1]-z); if(dn>=rb+.1) return false; if(!e.pos) return true; const dc=Math.hypot(o.pos[0]-e.pos[0],o.pos[1]-e.pos[1]); if(dc>=rb+.1) return true; return dn<rb-.12&&dn<dc-.001; }); }
  function moverAte(e,x,z,max){
    x=Math.max(-LIMX,Math.min(LIMX,x)); z=Math.max(-LIMZ,Math.min(LIMZ,z));
    const dx=x-e.pos[0], dz=z-e.pos[1], d=Math.hypot(dx,dz); if(d<.05||max<=.05) return 0;
    let t=Math.min(1,max/d);
    for(let k=0;k<40&&t>0;k++){ const nx=e.pos[0]+dx*t, nz=e.pos[1]+dz*t; if(livreEm(e,nx,nz)){ const de=e.pos.slice(); e.pos=[+nx.toFixed(2),+nz.toFixed(2)]; delete e._cam; return Math.hypot(e.pos[0]-de[0],e.pos[1]-de[1]); } t-=.03; }
    return 0;
  }
  const TOQUE=['maos','curar','estabilizar','proteger','pocao','desfazer'];
  function alcanceDe(c,k){
    const a=ACOES[k];
    if(k==='atacar'||k==='imprudente'||k==='golpe') return CLASSES[c.classe].arma.corpo?'corpo':16;
    if(TOQUE.includes(k)) return 'corpo';
    if(k==='onda'||k==='sopro') return 3;
    if(k==='desafiar') return 6;
    if(k==='oleo') return 8;
    return 12;
  }
  function folgaAlcance(c,alvo,alc){
    if(alvo===c) return 0;
    const d=distE(c,alvo);
    if(alc==='corpo') return d-(raioE(c)+raioE(alvo)+alcCorpoE(c));
    return d-raioE(alvo)-alc;
  }
  // rota em grade (Dijkstra, 8 direções) — contorna quem estiver no caminho
  const GS=.25, GNX=Math.round(2*LIMX/GS)+1, GNZ=Math.round(2*LIMZ/GS)+1;
  function rota(e, meta, h, max){
    const obs=Object.values(G.ents).filter(o=>o!==e&&!o.morto&&o.pos).map(o=>[o.pos[0],o.pos[1],raioE(o)+raioE(e)+.04]);
    const N=GNX*GNZ, cx=i=>-LIMX+(i%GNX)*GS, cz=i=>-LIMZ+Math.floor(i/GNX)*GS;
    const livre=new Int8Array(N); for(let i=0;i<N;i++){ const x=cx(i), z=cz(i); let ok=1; for(const o of obs){ if((o[0]-x)*(o[0]-x)+(o[1]-z)*(o[1]-z)<o[2]*o[2]){ ok=0; break; } } livre[i]=ok; }
    const dist=new Float32Array(N).fill(1e9), prev=new Int32Array(N).fill(-1), feito=new Int8Array(N);
    const heap=[]; const push=(d,i)=>{ heap.push([d,i]); let k=heap.length-1; while(k>0){ const p=(k-1)>>1; if(heap[p][0]<=heap[k][0]) break; [heap[p],heap[k]]=[heap[k],heap[p]]; k=p; } };
    const pop=()=>{ const top=heap[0], last=heap.pop(); if(heap.length){ heap[0]=last; let k=0; for(;;){ const l=2*k+1, r=l+1; let m=k; if(l<heap.length&&heap[l][0]<heap[m][0]) m=l; if(r<heap.length&&heap[r][0]<heap[m][0]) m=r; if(m===k) break; [heap[m],heap[k]]=[heap[k],heap[m]]; k=m; } } return top; };
    // conecta a posição atual às células vizinhas
    const i0=Math.round((e.pos[0]+LIMX)/GS), j0=Math.round((e.pos[1]+LIMZ)/GS);
    for(let di=-1;di<=1;di++) for(let dj=-1;dj<=1;dj++){ const i=i0+di, j=j0+dj; if(i<0||j<0||i>=GNX||j>=GNZ) continue; const id=j*GNX+i; const d=Math.hypot(cx(id)-e.pos[0],cz(id)-e.pos[1]); if(d<dist[id]&&(livre[id]||d<.2)){ dist[id]=d; push(d,id); } }
    let fim=-1, melhor=-1, melhorH=1e9;
    const LIM=max*3+4;
    while(heap.length){ const [d,id]=pop(); if(feito[id]) continue; feito[id]=1; if(d>LIM) break;
      const x=cx(id), z=cz(id);
      if(meta(x,z)){ fim=id; break; }
      const hv=h(x,z)+d*.02; if(hv<melhorH){ melhorH=hv; melhor=id; }
      const i=id%GNX, j=(id-i)/GNX;
      for(let di=-1;di<=1;di++) for(let dj=-1;dj<=1;dj++){ if(!di&&!dj) continue; const a=i+di, b=j+dj; if(a<0||b<0||a>=GNX||b>=GNZ) continue; const nid=b*GNX+a; if(!livre[nid]||feito[nid]) continue; if(di&&dj&&(!livre[j*GNX+a]||!livre[b*GNX+i])) continue; const nd=d+(di&&dj?GS*1.4142:GS); if(nd<dist[nid]){ dist[nid]=nd; prev[nid]=id; push(nd,nid); } } }
    const alvoC=fim>=0?fim:melhor; if(alvoC<0) return null;
    const pts=[]; for(let k=alvoC;k>=0;k=prev[k]) pts.unshift([cx(k),cz(k)]);
    // suaviza: pula pontos com linha livre
    const linhaLivre=(a,b)=>{ const L=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.ceil(L/.12); for(let t=1;t<=n;t++){ const x=a[0]+(b[0]-a[0])*t/n, z=a[1]+(b[1]-a[1])*t/n; for(const o of obs){ if((o[0]-x)*(o[0]-x)+(o[1]-z)*(o[1]-z)<o[2]*o[2]*.97){ const dc=Math.hypot(o[0]-a[0],o[1]-a[1]), dn=Math.hypot(o[0]-x,o[1]-z); if(dn<dc-.001) return false; } } } return true; };
    const ini=[e.pos[0],e.pos[1]], cam=[]; let cur=ini, k=0;
    while(k<pts.length){ let far=k; for(let q=pts.length-1;q>k;q--){ if(linhaLivre(cur,pts[q])){ far=q; break; } } cam.push(pts[far]); cur=pts[far]; k=far+1; }
    // percorre até gastar o movimento
    let resto=max, p=ini; const out=[];
    for(const q of cam){ const L=Math.hypot(q[0]-p[0],q[1]-p[1]); if(L<=resto){ out.push(q); resto-=L; p=q; } else { const t=resto/L; out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]); resto=0; break; } }
    return {cam:out, gasto:max-resto};
  }
  function seguirRota(e, r){
    if(!r||!r.cam.length) return 0;
    const de=e.pos.slice(); let cam=r.cam.slice();
    // não termina em cima de ninguém: recua pelo caminho
    for(let t=0;t<30&&cam.length;t++){ const q=cam[cam.length-1]; if(livreEm(e,q[0],q[1])||Math.hypot(q[0]-de[0],q[1]-de[1])<.05) break; const p=cam.length>1?cam[cam.length-2]:de; const L=Math.hypot(q[0]-p[0],q[1]-p[1]); if(L<.1){ cam.pop(); continue; } cam[cam.length-1]=[q[0]+(p[0]-q[0])*.1/L,q[1]+(p[1]-q[1])*.1/L]; }
    if(!cam.length) return 0;
    const fim=cam[cam.length-1]; let gasto=0, p=de; cam.forEach(q=>{ gasto+=Math.hypot(q[0]-p[0],q[1]-p[1]); p=q; });
    if(gasto<.05) return 0;
    e.pos=[+fim[0].toFixed(2),+fim[1].toFixed(2)];
    e._cam=cam.map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]);
    return gasto;
  }
  function aproximar(c,alvo,alc,max){
    if(folgaAlcance(c,alvo,alc)<=0||max<=.05) return 0;
    const meta=(x,z)=>{ const d=Math.hypot(alvo.pos[0]-x,alvo.pos[1]-z); return alc==='corpo'?d<=raioE(c)+raioE(alvo)+alcCorpoE(c)-.03:d<=raioE(alvo)+alc-.03; };
    const r=rota(c,meta,(x,z)=>Math.hypot(alvo.pos[0]-x,alvo.pos[1]-z),max);
    return seguirRota(c,r);
  }
  function andarAte(c,x,z,max){
    const r=rota(c,(a,b)=>Math.hypot(a-x,b-z)<=.18,(a,b)=>Math.hypot(a-x,b-z),max);
    return seguirRota(c,r);
  }
  E.alcancavel=(c,k,alvo)=>{ if(!alvo||alvo===c) return true; const T=G.cmb&&G.cmb.turno; const f=folgaAlcance(c,alvo,alcanceDe(c,k)); return f<=0||(!!T&&T.id===c.id&&f<=T.mov+.01); };
  E.emAlcance=(c,k,alvo)=>!alvo||alvo===c||folgaAlcance(c,alvo,alcanceDe(c,k))<=0;
  E.metros=(a,b)=>distE(a,b)*1.5;
  E.velocidade=e=>velocidade(e);
  function alvoDoInimigo(e,alc){
    let base=escolherAlvo(e); if(!base) return null;
    if(e.cond.desafiado) return base;
    const mov=velocidade(e), cands=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0);
    if(folgaAlcance(e,base,alc)>mov){ const ok=cands.filter(x=>folgaAlcance(e,x,alc)<=mov); if(ok.length&&Math.random()<.75) base=ok.sort((a,b)=>distE(e,a)-distE(e,b))[0]; }
    return base;
  }
  function moverInimigo(e,alvo,alc){
    const T=G.cmb.turno; const m=aproximar(e,alvo,alc,T.mov); T.mov=Math.max(0,T.mov-m); if(m>0) fx({t:'mover',b:e.id});
    return folgaAlcance(e,alvo,alc)<=.02;
  }
  function puxar(e,alvo){ // A Coisa puxa alguém com um tentáculo
    const dx=e.pos[0]-alvo.pos[0], dz=e.pos[1]-alvo.pos[1], d=Math.hypot(dx,dz)||1;
    const m=moverAte(alvo,alvo.pos[0]+dx/d*3,alvo.pos[1]+dz/d*3,3);
    if(m>0){ fx({t:'mover',b:alvo.id}); fx({t:'aura',b:alvo.id,cor:'#57d3e0'}); log('Um tentáculo agarra '+alvo.nome+' e o arrasta '+(m*1.5).toFixed(1).replace('.',',')+' m para perto do poço!','mal'); }
  }

  // ---------- ações dos jogadores ----------
  const ACOES={
    atacar:{nome:'Atacar', tipo:'acao', alvo:'ini', desc:c=>CLASSES[c.classe].arma.nome+' ('+CLASSES[c.classe].arma.dado+sinal(c.mod[CLASSES[c.classe].arma.attr])+')', fn:(c,a)=>ataqueArma(c,a,{})},
    imprudente:{nome:'Ataque Imprudente', tipo:'acao', alvo:'ini', desc:()=>'Vantagem no ataque, mas inimigos têm vantagem contra você', fn:(c,a)=>{c.cond.imprudente=true; ataqueArma(c,a,{vant:true});}},
    furia:{nome:'Fúria', tipo:'bonus', rec:'furia', ok:c=>!c.cond.furia, desc:()=>'+2 de dano corpo a corpo e metade do dano físico', fn:c=>{c.cond.furia=true; log(c.nome+' entra em FÚRIA!','bom'); fx({t:'aura',b:c.id,cor:'#ff4a3a'});}},
    surto:{nome:'Surto de Ação', tipo:'livre', rec:'surto', ok:(c,T)=>T.acao, desc:()=>'Ganha mais uma ação neste turno', fn:(c,a,T)=>{T.acao=false; log(c.nome+' usa Surto de Ação!','bom'); fx({t:'aura',b:c.id,cor:'#ffd24a'});}},
    folego:{nome:'Retomar Fôlego', tipo:'bonus', rec:'folego', ok:c=>c.pv<c.pvMax, desc:()=>'Recupera 1d10+3 PV', fn:c=>{const n=curar(c,dados('1d10+3').total,c); log(c.nome+' retoma o fôlego (+'+n+' PV).','bom');}},
    golpe:{nome:'Golpe Divino', tipo:'acao', alvo:'ini', slot:1, desc:()=>'Ataque com +2d8 radiante se acertar (+1d8 contra mortos-vivos)', fn:(c,a)=>ataqueArma(c,a,{golpe:true})},
    maos:{nome:'Cura pelas Mãos', tipo:'acao', alvo:'ali', rec:'maos', desc:c=>'Cura até '+c.rec.maos+' PV (reserva)', fn:(c,a)=>{const falta=Math.max(1,a.pvMax-Math.max(0,a.pv)); const n=Math.min(c.rec.maos,falta,10); c.rec.maos-=n; curar(a,n,c); log(c.nome+' impõe as mãos em '+a.nome+' (+'+n+' PV).','bom');}},
    chama:{nome:'Chama Sagrada', tipo:'acao', alvo:'ini', desc:()=>'Salvaguarda de Destreza ou 1d8 radiante', fn:(c,a)=>magiaSalv(c,a,{nome:'Chama Sagrada',save:'des',dano:'1d8',tipo:'radiante',metade:false})},
    curar:{nome:'Curar Ferimentos', tipo:'acao', alvo:'ali', slot:1, desc:c=>'Cura 1d8'+sinal(c.mod[conjAttr(c)]+(c.classe==='clerigo'?3:0)), fn:(c,a)=>{const n=curar(a,dados('1d8').total+c.mod[conjAttr(c)]+(c.classe==='clerigo'?3:0),c); log(c.nome+' cura '+a.nome+' (+'+n+' PV).','bom'); fx({t:'mag',a:c.id,b:a.id,cor:'#6fe08a'});}},
    palavra:{nome:'Palavra Curativa', tipo:'bonus', alvo:'ali', slot:1, desc:c=>'Cura 1d4'+sinal(c.mod[conjAttr(c)]+(c.classe==='clerigo'?3:0))+' à distância', fn:(c,a)=>{const n=curar(a,dados('1d4').total+c.mod[conjAttr(c)]+(c.classe==='clerigo'?3:0),c); log(c.nome+' pronuncia uma Palavra Curativa em '+a.nome+' (+'+n+').','bom'); fx({t:'mag',a:c.id,b:a.id,cor:'#6fe08a'});}},
    bencao:{nome:'Bênção', tipo:'acao', slot:1, ok:()=>!partyEnts().some(x=>x.cond.abenc), desc:()=>'Grupo ganha +1d4 em ataques e salvaguardas neste combate', fn:c=>{partyEnts().filter(dePe).forEach(x=>{x.cond.abenc=true; fx({t:'aura',b:x.id,cor:'#ffe27a'});}); log(c.nome+' abençoa o grupo!','bom');}},
    raio_fogo:{nome:'Raio de Fogo', tipo:'acao', alvo:'ini', desc:c=>'Ataque mágico, 1d10 de fogo', fn:(c,a)=>ataqueMagico(c,a,{nome:'Raio de Fogo',dano:'1d10',tipo:'fogo'})},
    misseis:{nome:'Mísseis Mágicos', tipo:'acao', alvo:'ini', slot:1, desc:()=>'3 dardos que nunca erram (1d4+1 cada)', fn:(c,a)=>{let tot=0; for(let i=0;i<3;i++){ if(a.morto){ const o=Object.values(G.ents).find(x=>x.lado==='ini'&&!x.morto); if(!o) break; a=o; } fx({t:'mag',a:c.id,b:a.id,cor:'#c6a4ff'}); tot+=aplicarDano(a,dados('1d4+1').total,'forca',false,c);} log(c.nome+' dispara Mísseis Mágicos ('+tot+' de dano).','bom');}},
    despedacar:{nome:'Despedaçar', tipo:'acao', alvo:'ini', slot:2, desc:()=>'3d8 trovejante no alvo e em até 2 vizinhos (Con reduz à metade)', fn:(c,a)=>magiaArea(c,a,{nome:'Despedaçar',save:'con',dano:'3d8',tipo:'trovejante',extras:2})},
    corrida_ardilosa:{nome:'Corrida Ardilosa', tipo:'bonus', desc:c=>'Ação Ardilosa: ganha mais '+(velocidade(c)*1.5).toFixed(1).replace('.',',')+' m de movimento', fn:(c,a,T)=>{ T.mov+=velocidade(c); log(c.nome+' dispara pelas sombras (Ação Ardilosa).','info'); }},
    arma_esp:{nome:'Arma Espiritual', tipo:'bonus', alvo:'ini', slot:2, ok:c=>!c.cond.armaEsp, desc:()=>'2º círculo: uma maça de luz ataca (1d8 de força) e fica até o fim do combate', fn:(c,a)=>{ c.cond.armaEsp=true; fx({t:'aura',b:c.id,cor:'#ffe27a'}); ataqueMagico(c,a,{nome:'Arma Espiritual',dano:'1d8',tipo:'forca'}); }},
    golpe_esp:{nome:'Arma Espiritual: atacar', tipo:'bonus', alvo:'ini', ok:c=>!!c.cond.armaEsp, desc:()=>'A maça de luz ataca de novo (1d8 de força), sem gastar magia', fn:(c,a)=>ataqueMagico(c,a,{nome:'Arma Espiritual',dano:'1d8',tipo:'forca'})},
    preservar:{nome:'Preservar a Vida', tipo:'acao', rec:'canalizar', ok:()=>partyEnts().some(x=>!x.morto&&x.pv<Math.floor(x.pvMax/2)), desc:()=>'Canalizar Divindade: 15 PV divididos entre os aliados, primeiro os caídos, sem passar da metade do PV de cada', fn:c=>{
      let pool=15; const alvos=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv<Math.floor(x.pvMax/2)).sort((a,b)=>(a.pv<=0?-1:0)-(b.pv<=0?-1:0)||a.pv/a.pvMax-b.pv/b.pvMax);
      const ls=[]; alvos.forEach(x=>{ if(pool<=0) return; const n=Math.min(pool,Math.floor(x.pvMax/2)-Math.max(0,x.pv)); if(n<=0) return; pool-=n; const g=curar(x,n,c); ls.push(x.nome+' +'+g); });
      fx({t:'aura',b:c.id,cor:'#ffe27a'}); log(c.nome+' canaliza a divindade: Preservar a Vida! '+(ls.join(', ')||'ninguém precisava')+'.','bom'); }},
    esconder:{nome:'Esconder-se', tipo:'bonus', ok:(c,T)=>!c.cond.escondido&&!!T.acao&&!inimigoColado(c), desc:()=>'Ação Ardilosa: depois de agir e sem inimigo colado. Os inimigos procuram outro alvo, e o próximo ataque tem vantagem', fn:c=>{const r=d20(c,false,false), tot=r.v+c.mod.des+4; if(tot>=13){c.cond.escondido=true; c.cond.escondidoEm=G.cmb.rodada; log(c.nome+' some nas sombras (Furtividade '+tot+').','bom'); fx({t:'aura',b:c.id,cor:'#444'});} else log(c.nome+' tenta se esconder, mas é visto (Furtividade '+tot+').','info');}},
    zombaria:{nome:'Zombaria Viciosa', tipo:'acao', alvo:'ini', desc:()=>'1d4 psíquico e desvantagem no próximo ataque do alvo', fn:(c,a)=>{fx({t:'mag',a:c.id,b:a.id,cor:'#ff6bd6'}); const s=salvaguarda(a,'sab',dcDe(c)); if(s.ok){log(c.nome+' zomba de '+a.nome+', que ignora ('+s.txt+').','info');return;} a.cond.zomb=true; const n=aplicarDano(a,dados('1d4').total,'psiquico',false,c); log(c.nome+' humilha '+a.nome+' com uma rima cruel: '+n+' de dano e desvantagem no próximo ataque.','bom');}},
    onda:{nome:'Onda Trovejante', tipo:'acao', alvo:'ini', slot:1, desc:()=>'2d8 trovejante no alvo e em 1 vizinho (Con reduz à metade)', fn:(c,a)=>magiaArea(c,a,{nome:'Onda Trovejante',save:'con',dano:'2d8',tipo:'trovejante',extras:1})},
    inspirar:{nome:'Inspiração Bárdica', tipo:'bonus', alvo:'ali_outro', rec:'inspiracao', desc:()=>'Aliado soma +1d6 no próximo ataque ou teste', fn:(c,a)=>{a.cond.insp='1d6'; fx({t:'aura',b:a.id,cor:'#e8c35a'}); log(c.nome+' inspira '+a.nome+' com uma canção (+1d6).','bom');}},
    marca:{nome:'Marca do Caçador', tipo:'bonus', alvo:'ini', slot:1, ok:c=>{const m=c.cond.marca&&ent(c.cond.marca); return !(m&&!m.morto);}, desc:()=>'+1d6 de dano contra o alvo marcado', fn:(c,a)=>{c.cond.marca=a.id; fx({t:'aura',b:a.id,cor:'#9bff6a'}); log(c.nome+' marca '+a.nome+' como presa.','bom');}},
    sopro:{nome:'Sopro Dracônico', tipo:'acao', alvo:'ini', rec:'sopro', desc:()=>'2d6 de fogo no alvo e em até 2 vizinhos (Des reduz)', fn:(c,a)=>magiaArea(c,a,{nome:'Sopro Dracônico',save:'des',dano:'2d6',tipo:'fogo',extras:2,cd:8+c.mod.con+2})},
    repreensao:{nome:'Repreensão Infernal', tipo:'acao', alvo:'ini', rec:'repreensao', desc:()=>'2d10 de fogo (Des reduz à metade)', fn:(c,a)=>magiaSalv(c,a,{nome:'Repreensão Infernal',save:'des',dano:'2d10',tipo:'fogo',metade:true,cd:8+c.mod.car+2})},
    pocao:{nome:'Poção de Cura', tipo:'bonus', alvo:'ali', item:'pocoes', desc:()=>'Cura 2d4+2 ('+G.pocoes+' no grupo)', fn:(c,a)=>{G.pocoes--; const n=curar(a,dados('2d4+2').total,c); log(c.nome+' usa uma poção em '+a.nome+' (+'+n+').','bom');}},
    oleo:{nome:'Frasco de Óleo', tipo:'acao', alvo:'ini', item:'oleo', desc:()=>'2d6 de fogo (Des 12 reduz) ('+G.oleo+' restantes)', fn:(c,a)=>{G.oleo--; magiaSalv(c,a,{nome:'Frasco de óleo',save:'des',dano:'2d6',tipo:'fogo',metade:true,cd:12});}},
    estabilizar:{nome:'Estabilizar', tipo:'acao', alvo:'caido', desc:()=>'Teste de Medicina (CD 10) em um aliado caído', fn:(c,a)=>{const t=teste(c,'sab',10); if(t.ok){a.cond.estavel=true; log(c.nome+' estabiliza '+a.nome+' ('+t.txt+').','bom');} else log(c.nome+' tenta estancar o sangramento de '+a.nome+', sem sucesso ('+t.txt+').','info');}},
    escapar:{nome:'Escapar', tipo:'acao', ok:c=>!!c.cond.agarrado, desc:()=>'Atletismo ou Acrobacia (CD 14) para se soltar', fn:c=>{const attr=c.mod.for>=c.mod.des?'for':'des'; const t=teste(c,attr,14); if(t.ok){c.cond.agarrado=null; log(c.nome+' se solta do tentáculo! ('+t.txt+')','bom');} else log(c.nome+' não consegue se soltar ('+t.txt+').','mal');}},
    desfazer:{nome:'Desfazer', tipo:'acao', alvo:'obj', desc:()=>'Teste de Força, Inteligência ou Sabedoria (CD 13) para destruir um objeto da arena', fn:(c,a)=>{ const attr=['for','int','sab'].sort((x,y)=>c.mod[y]-c.mod[x])[0]; const t=teste(c,attr,13); fx({t:'d20',quem:c.id,v:t.v,txt:'Desfazer — '+(t.ok?'sucesso':'falha')}); if(t.ok){ fx({t:'atk',a:c.id,b:a.id,hit:true,cor:'#fff'}); const L=log('','bom'); aplicarDano(a,a.pv,'forca',false,c); L.txt=c.nome+' desfaz '+a.nome+' ('+ATTR_NOME[attr]+' '+t.txt+').'; } else log(c.nome+' tenta desfazer '+a.nome+', sem sucesso ('+ATTR_NOME[attr]+' '+t.txt+').','info'); }},
    desafiar:{nome:'Desafiar', tipo:'bonus', alvo:'ini', semObjeto:true, ok:c=>c.pv>0, desc:c=>'Inimigo faz salvaguarda de Sabedoria (CD '+(8+c.prof+c.mod.for)+') ou só ataca você até seu próximo turno (regra da casa)', fn:(c,a)=>{ const cd=8+c.prof+c.mod.for, s=salvaguarda(a,'sab',cd); fx({t:'aura',b:a.id,cor:'#ff4a3a'}); if(s.ok){ log(c.nome+' desafia '+a.nome.split(',')[0]+', que ignora a provocação (Sabedoria '+s.txt+' vs CD '+cd+').','info'); return; } a.cond.desafiado=c.id; log(c.nome+' desafia '+a.nome.split(',')[0]+'! Até o próximo turno, ele só tem olhos para '+c.nome+' (Sabedoria '+s.txt+' vs CD '+cd+').','bom'); }},
    proteger:{nome:'Proteger', tipo:'bonus', alvo:'ali_outro', desc:()=>'O primeiro ataque contra o aliado escolhido tem desvantagem até seu próximo turno', fn:(c,a)=>{ Object.values(G.ents).forEach(x=>{ if(x.cond.protegidoPor===c.id) x.cond.protegidoPor=null; }); a.cond.protegidoPor=c.id; fx({t:'aura',b:a.id,cor:'#6aa8ff'}); log(c.nome+' ergue o escudo na frente de '+a.nome+'.','bom'); }},
    heroica:{nome:'Inspiração Heroica', tipo:'livre', rec:'heroica', racial:true, ok:(c,T)=>!T.acao&&!c.cond.heroica, desc:()=>'Seu próximo d20 (ataque, salvaguarda ou teste) rola com vantagem', fn:c=>{ c.cond.heroica=true; fx({t:'aura',b:c.id,cor:'#ffd24a'}); log(c.nome+' respira fundo: Inspiração Heroica!','bom'); }},
    fadas:{nome:'Fogo das Fadas', tipo:'acao', alvo:'ini', semObjeto:true, rec:'fadas', racial:true, desc:c=>'Alvo e 1 vizinho: salvaguarda de Destreza (CD '+(8+c.prof+c.mod.sab)+') ou ficam marcados, e ataques contra eles têm vantagem', fn:(c,a)=>{ const cd=8+c.prof+c.mod.sab; const viz=RNG.shuffle(Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&!x.objeto&&x.id!==a.id)).slice(0,1); const alvos=[a].concat(viz); fx({t:'area',a:c.id,alvos:alvos.map(x=>x.id),cor:'#c58cff'}); const res=alvos.map(x=>{ const s=salvaguarda(x,'des',cd); if(!s.ok){ x.cond.fadas=true; fx({t:'aura',b:x.id,cor:'#c58cff'}); } return x.nome.split(',')[0]+(s.ok?' escapa':' fica marcado')+' ('+s.txt+')'; }); log(c.nome+' lança Fogo das Fadas (CD '+cd+'): '+res.join(', ')+'.','bom'); }},
    disparada:{nome:'Disparada', tipo:'acao', desc:c=>'Ganha mais '+(velocidade(c)*1.5).toFixed(1).replace('.',',')+' m de movimento neste turno', fn:(c,a,T)=>{ T.mov+=velocidade(c); log(c.nome+' corre (Disparada).','info'); }},
    esquivar:{nome:'Esquivar', tipo:'acao', desc:()=>{ const b=Object.values(G.ents).find(x=>x.lado==='ini'&&!x.morto&&x.cond.carga); const h=b&&b.hab.find(y=>y.id===b.cond.carga.id); return 'Ataques contra você têm desvantagem até seu próximo turno'+(h?', e vantagem contra '+h.nome:''); }, fn:c=>{c.cond.esquiva=true; log(c.nome+' assume postura defensiva.','info');}},
  };
  E.ACOES=ACOES;
  function conjAttr(c){ return CLASSES[c.classe].conj||'sab'; }
  function dcDe(c){ return 8+c.prof+c.mod[conjAttr(c)]; }
  function slotDisp(c,lv){ for(let l=lv;l<=2;l++) if(c.slots[l]>0) return l; return 0; }
  E.acoesDe=c=>{
    const lista=CLASSES[c.classe].acoes.slice();
    if(c.rec.sopro!==undefined) lista.push('sopro');
    if(c.rec.repreensao!==undefined) lista.push('repreensao');
    if(c.rec.heroica!==undefined) lista.push('heroica');
    if(c.rec.fadas!==undefined) lista.push('fadas');
    { const i=lista.indexOf(c.cond.armaEsp?'arma_esp':'golpe_esp'); if(i>=0) lista.splice(i,1); }
    lista.push('pocao'); if(G.oleo>0) lista.push('oleo');
    if(partyEnts().some(x=>x.id!==c.id&&x.pv<=0&&!x.morto&&!x.cond.estavel)) lista.push('estabilizar');
    if(c.cond.agarrado) lista.push('escapar');
    if(Object.values(G.ents).some(e=>e.objeto&&!e.morto)) lista.push('desfazer');
    lista.push('disparada','esquivar');
    return lista;
  };
  E.podeUsar=(c,k)=>{
    const a=ACOES[k], T=G.cmb&&G.cmb.turno; if(!a||!T||T.id!==c.id) return false;
    if(a.tipo==='acao'&&T.acao) return false;
    if(a.tipo==='bonus'&&T.bonus) return false;
    if(a.rec&&!(c.rec[a.rec]>0)) return false;
    if(a.slot&&!slotDisp(c,a.slot)) return false;
    if(a.item&&!(G[a.item]>0)) return false;
    if(a.ok&&!a.ok(c,T)) return false;
    return true;
  };
  function feridoAlvo(a){ return a.pv<a.pvMax; }
  // PER-1: flanco = um aliado de pé colado no alvo (regra do SRD para o Ataque Furtivo)
  function flanco(c,alvo){ return Object.values(G.ents).some(x=>x!==c&&(x.lado==='jog'||x.lado==='ali')&&!x.morto&&x.pv>0&&x.pos&&folgaAlcance(x,alvo,'corpo')<=.05); }
  function inimigoColado(c){ return Object.values(G.ents).some(x=>x.lado==='ini'&&!x.morto&&!x.objeto&&x.pv>0&&folgaAlcance(x,c,'corpo')<=0); }
  E.furtivoEm=(c,alvo)=>{ const T=G.cmb&&G.cmb.turno; if(!c||!alvo||c.classe!=='ladino'||(T&&T.furtivo)) return false; const arma=CLASSES[c.classe].arma;
    const vant=c.cond.escondido||alvo.cond.paralisado||alvo.cond.fadas||(arma.corpo&&alvo.cond.caido)||(alvo.final&&G.flags.vant_chefe); const desv=alvo.cond.esquiva||c.cond.agarrado;
    return !desv&&(!!vant||flanco(c,alvo)); };
  function ataqueArma(c, alvo, o){
    const T=G.cmb.turno, arma=CLASSES[c.classe].arma;
    let vant=!!o.vant, desv=false;
    if(c.cond.escondido){vant=true; c.cond.escondido=false;}
    if(arma.corpo&&alvo.cond.caido) vant=true;
    if(alvo.cond.paralisado) vant=true;
    if(alvo.cond.fadas) vant=true;
    if(alvo.final&&G.flags.vant_chefe){vant=true; G.flags.vant_chefe=false;}
    if(alvo.cond.esquiva) desv=true;
    if(c.cond.agarrado) desv=true;
    let bonus=c.mod[arma.attr]+c.prof;
    let extraTxt='';
    if(c.cond.abenc){const b=dados('1d4').total; bonus+=b; extraTxt+=' +bênção';}
    if(c.cond.insp){const b=dados(c.cond.insp).total; bonus+=b; c.cond.insp=null; extraTxt+=' +inspiração';}
    const r=d20(c,vant,desv), tot=r.v+bonus;
    const faixa=(CLASSES[c.classe].crit||20); const faixaChefe=(alvo.final&&G.flags.crit_chefe)?19:20;
    let crit=r.v>=Math.min(faixa,faixaChefe);
    if(alvo.cond.paralisado&&arma.corpo&&tot>=alvo.ca) crit=true;
    const acerta=r.v!==1&&(crit||tot>=alvo.ca);
    fx({t:arma.corpo?'atk':'flecha',a:c.id,b:alvo.id,hit:acerta,crit,cor:'#ffffff',tipo:arma.tipo,arma:arma.modelo});
    const base=c.nome+' ataca '+alvo.nome+' ('+arma.nome+'): '+r.txt+sinal(bonus)+'='+tot+' vs CA '+alvo.ca+extraTxt;
    if(!acerta){ log(base+' — erra.','info'); fx({t:'num',b:alvo.id,txt:'ERROU',erro:true,cor:'#a8a8a8'}); return; }
    const partes={}; const add=(t,n)=>partes[t]=(partes[t]||0)+n;
    let dmg=dados(arma.dado,crit).total+c.mod[arma.attr];
    if(crit&&c.raca==='meio_orc') dmg+=dados(arma.dado).total;
    if(arma.corpo&&c.cond.furia) dmg+=2;
    if(arma.corpo&&c.raca==='meio_ogro') dmg+=dados('1d4').total;
    if(c.classe==='ladino'&&!T.furtivo&&!desv&&(vant||flanco(c,alvo))){T.furtivo=true; dmg+=dados('2d6',crit).total; extraTxt=' (Ataque Furtivo!)';}
    else extraTxt='';
    if(c.classe==='patrulheiro'&&!T.colosso&&feridoAlvo(alvo)){T.colosso=true; dmg+=dados('1d8',crit).total;}
    if(c.cond.marca===alvo.id) dmg+=dados('1d6',crit).total;
    add(arma.tipo,dmg);
    if(o.golpe){ const l=slotDisp(c,1); c.slots[l]--; add('radiante',dados(alvo.tags.includes('morto-vivo')?'3d8':'2d8',crit).total); fx({t:'aura',b:alvo.id,cor:'#ffe27a'}); extraTxt+=' (Golpe Divino!)'; }
    const L=log('','bom'); let total=0; for(const t in partes) total+=aplicarDano(alvo,partes[t],t,crit,c);
    L.txt=base+' — '+(crit?'CRÍTICO! ':'acerta! ')+total+' de dano'+extraTxt+'.';
    if(crit&&Math.random()<.5&&podeBark()) bark(c,'crit','feliz');
  }
  function ataqueMagico(c, alvo, o){
    let vant=!!alvo.cond.fadas, desv=false;
    if(alvo.final&&G.flags.vant_chefe){vant=true; G.flags.vant_chefe=false;}
    if(alvo.cond.esquiva) desv=true;
    let bonus=c.prof+c.mod[conjAttr(c)];
    if(c.cond.insp){bonus+=dados(c.cond.insp).total; c.cond.insp=null;}
    const r=d20(c,vant,desv), tot=r.v+bonus, crit=r.v===20, acerta=r.v!==1&&(crit||tot>=alvo.ca);
    fx({t:'mag',a:c.id,b:alvo.id,hit:acerta,crit,cor:corTipo(o.tipo)});
    const base=c.nome+' lança '+o.nome+' em '+alvo.nome+': '+r.txt+sinal(bonus)+'='+tot+' vs CA '+alvo.ca;
    if(!acerta){log(base+' — erra.','info'); fx({t:'num',b:alvo.id,txt:'ERROU',erro:true,cor:'#a8a8a8'}); return;}
    const L=log('','bom'); const n=aplicarDano(alvo,dados(o.dano,crit).total,o.tipo,crit,c);
    L.txt=base+' — '+(crit?'CRÍTICO! ':'acerta! ')+n+' de dano.';
  }
  function magiaSalv(c, alvo, o){
    const cd=o.cd||dcDe(c); fx({t:'mag',a:c.id,b:alvo.id,cor:corTipo(o.tipo)});
    const s=salvaguarda(alvo,o.save,cd); let n=dados(o.dano).total;
    if(s.ok){ if(!o.metade){log(c.nome+' usa '+o.nome+' em '+alvo.nome+', que resiste ('+s.txt+' vs CD '+cd+').','info'); return;} n=Math.floor(n/2); }
    const L=log('','bom'); const d=aplicarDano(alvo,n,o.tipo,false,c);
    L.txt=c.nome+' usa '+o.nome+' em '+alvo.nome+' ('+ATTR_NOME[o.save]+' '+s.txt+' vs CD '+cd+'): '+d+' de dano.';
  }
  function magiaArea(c, alvo, o){
    const cd=o.cd||dcDe(c);
    const outros=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&x.id!==alvo.id&&distE(x,alvo)<=raioE(x)+raioE(alvo)+2.2).sort((a,b)=>distE(a,alvo)-distE(b,alvo)).slice(0,o.extras);
    const alvos=[alvo].concat(outros);
    fx({t:'area',a:c.id,alvos:alvos.map(a=>a.id),cor:corTipo(o.tipo)});
    const L=log('','bom');
    const partes=alvos.map(a=>{ const s=salvaguarda(a,o.save,cd); let n=dados(o.dano).total; if(s.ok) n=Math.floor(n/2); const d=aplicarDano(a,n,o.tipo,false,c); return a.nome.split(',')[0]+' '+d+(s.ok?' (metade)':''); });
    L.txt=c.nome+' usa '+o.nome+' (CD '+cd+'): '+partes.join(', ')+'.';
  }
  function usarAcao(c, k, alvoId){
    if(!E.podeUsar(c,k)) return false;
    const a=ACOES[k], T=G.cmb.turno; let alvo=null; if(T.mov==null) T.mov=velocidade(c);
    if(a.alvo){
      alvo=ent(alvoId); if(!alvo||alvo.morto) return false;
      if(a.alvo==='ini'&&alvo.lado!=='ini') return false;
      if(a.alvo==='obj'&&!alvo.objeto) return false;
      if(a.semObjeto&&alvo.objeto) return false;
      if(a.alvo==='ali'&&!(alvo.lado==='jog')) return false;
      if(a.alvo==='ali_outro'&&(alvo.lado!=='jog'||alvo.id===c.id||alvo.pv<=0)) return false;
      if(a.alvo==='caido'&&!(alvo.lado==='jog'&&alvo.pv<=0&&!alvo.cond.estavel)) return false;
    }
    if(alvo&&alvo!==c){ const alc=alcanceDe(c,k); let f=folgaAlcance(c,alvo,alc);
      if(f>0){ if(f>T.mov+.01)return false; const m=aproximar(c,alvo,alc,T.mov); T.mov=Math.max(0,T.mov-m); if(m>0) fx({t:'mover',b:c.id}); f=folgaAlcance(c,alvo,alc); if(f>.02){ log(c.nome+' não conseguiu chegar perto o bastante.','info'); return m>0; } } }
    if(a.slot){ const l=slotDisp(c,a.slot); if(k!=='golpe') c.slots[l]--; }
    if(a.rec&&k!=='maos') c.rec[a.rec]--;
    if(a.tipo==='acao') T.acao=true; else if(a.tipo==='bonus') T.bonus=true;
    a.fn(c,alvo,T);
    if(checarFim()) return true;
    // encerra sozinho quando não sobra nada útil
    if(T.acao&&(c.cpu||T.mov<.5)&&(T.bonus||!E.acoesDe(c).some(x=>ACOES[x].tipo!=='acao'&&E.podeUsar(c,x)))) proximoTurno();
    return true;
  }

  // =================== PUZZLES ===================
  const POS9=['canto de cima à esquerda','meio de cima','canto de cima à direita','meio da esquerda','centro','meio da direita','canto de baixo à esquerda','meio de baixo','canto de baixo à direita'];
  // ---------- desafios de tempo: quem rola a maior iniciativa joga um mini-game ----------
  const DESAFIOS=['contas','memoria','reflexo'];
  const DESAFIO_TXT={
    contas:['O Ábaco do Guardião','Um ábaco de bronze do tamanho de uma porta tranca a passagem. Uma voz rouca começa a contar: [[tremor]]"Quem tiver a cabeça mais rápida que resolva minhas contas antes da areia cair. Errem, e as paredes cospem dardos."'],
    memoria:['As Runas que Piscam','Quatro runas gravadas no chão [[pulso]]acendem uma de cada vez, numa ordem que nunca se repete. A porta só abre para quem repetir a sequência sem errar.'],
    reflexo:['O Pêndulo da Lâmina','Uma lâmina enorme balança de um lado para o outro diante da porta. Atrás dela, uma alavanca. Quem tiver os reflexos mais rápidos precisa acertar o momento exato de passar.'],
  };
  function nivelDif(){ return G.dif==='normal'?0:G.dif==='mortal'?2:1; }
  function rolarDesafiante(P){
    const vivos=partyEnts().filter(dePe); P.rolls={}; let melhor=null;
    vivos.forEach(c=>{ const t=RNG.int(1,20)+c.mod.des; P.rolls[c.id]=t; if(!melhor||t>P.rolls[melhor.id]||(t===P.rolls[melhor.id]&&c.mod.des>melhor.mod.des)) melhor=c; });
    P.desafiante=melhor?melhor.id:null;
  }
  function gerarConta(nd){
    const op=RNG.pick(nd===2?['+','-','x','x','+x']:['+','-','x']);
    let a,b,c=0,txt,r;
    if(op==='+'){ a=RNG.int(12,48+nd*20); b=RNG.int(7,39+nd*10); r=a+b; txt=a+' + '+b; }
    if(op==='-'){ a=RNG.int(25,70+nd*20); b=RNG.int(6,a-4); r=a-b; txt=a+' − '+b; }
    if(op==='x'){ a=RNG.int(3,9); b=RNG.int(3,9+nd*2); r=a*b; txt=a+' × '+b; }
    if(op==='+x'){ a=RNG.int(3,8); b=RNG.int(3,9); c=RNG.int(5,30); r=a*b+c; txt=a+' × '+b+' + '+c; }
    return {txt,r};
  }
  function novaRodada(P){
    const nd=nivelDif(), av=AVENTURAS[G.aventura];
    P.sub='pronto'; P.t0=0; P.rodada=(P.rodada||0)+1;
    if(P.tipo==='contas'){ P.n=5; P.minimo=4; P.limite=[40,32,26][nd]; P.qs=[]; for(let i=0;i<P.n;i++) P.qs.push(gerarConta(nd)); }
    if(P.tipo==='memoria'){ P.runas=av.simbolos.slice(0,4); P.seq=[]; const n=[5,6,7][nd]; for(let i=0;i<n;i++){ let r; do{ r=RNG.int(0,3); }while(i&&r===P.seq[i-1]&&Math.random()<.6); P.seq.push(r); } P.limite=[14,12,10][nd]; P.mostrar=P.seq.length*.8+1; }
    if(P.tipo==='reflexo'){ P.n=5; P.minimo=3; P.vel=[.7,.9,1.1][nd]; P.zona=[.2,.16,.13][nd]; P.limite=25; }
  }
  function textoRolls(P){
    const ord=Object.keys(P.rolls).sort((a,b)=>P.rolls[b]-P.rolls[a]);
    return 'Iniciativa: '+ord.map(id=>ent(id).nome+' '+P.rolls[id]).join(', ')+'. '+(P.desafiante?ent(P.desafiante).nome+' rolou mais alto e encara o desafio!':'');
  }
  function resultadoDesafio(P, ok, resumo){
    log(ent(P.desafiante).nome+' — '+resumo,ok?'bom':'mal');
    if(ok){ puzzleResolvido(); return; }
    puzzleErro();
    if(P.status==='aberto') novaRodada(P);
  }
  function avaliarDesafio(P, a){
    if(P.tipo==='contas'){ const resp=Array.isArray(a.resp)?a.resp.slice(0,P.n):[]; const certas=P.qs.filter((q,i)=>resp[i]!=null&&+resp[i]===q.r).length;
      return [certas>=P.minimo, 'acertou '+certas+' de '+P.n+' contas'+(certas>=P.minimo?'!':' (precisava de '+P.minimo+').')]; }
    if(P.tipo==='memoria'){ const s=Array.isArray(a.seq)?a.seq.map(Number):[]; let k=0; while(k<s.length&&k<P.seq.length&&s[k]===P.seq[k]) k++;
      const ok=k===P.seq.length; return [ok, ok?'repetiu as '+P.seq.length+' runas sem errar!':'acertou '+k+' de '+P.seq.length+' runas e errou a seguinte.']; }
    if(P.tipo==='reflexo'){ const n=Math.max(0,Math.min(P.n,+a.acertos||0)); return [n>=P.minimo, 'passou pela lâmina '+n+' de '+P.n+' vezes'+(n>=P.minimo?'!':' (precisava de '+P.minimo+').')]; }
    return [false,''];
  }
  function chanceCPU(P,c){ const m=P.tipo==='reflexo'?c.mod.des:c.mod.int; return Math.max(.3,Math.min(.9,.6+m*.07-nivelDif()*.06)); }
  function criarPuzzle(tipo){
    const av=AVENTURAS[G.aventura], S=RNG.shuffle(av.simbolos);
    const P={tipo, tentativas:0, max:3, dicas:[], dicasPossiveis:[], investigou:{}, status:'aberto', titulo:'', intro:''};
    const T=av.puzzleTxt&&av.puzzleTxt[tipo]; if(T) P.tema=tipo;
    if(tipo==='enigma'){
      const e=RNG.pick(ENIGMAS); P.titulo=T?T.titulo:'O Rosto de Pedra'; P.intro=(T?T.intro:PUZZLE_TXT.enigma)+'\n\n"'+e.txt+'"';
      P.pergunta=e.txt; P.resp=e.resp.map(norm); P.dicasPossiveis=e.dicas.slice(); P.max=3;
    }
    if(tipo==='ordem'){
      const [a,b,c,d]=S; let sol, linhas;
      if(Math.random()<.5){ sol=[a,b,c,d]; linhas=['"'+c+' não abre nem fecha o caminho."','"'+b+' vem logo depois de '+a+'."','"'+d+' é sempre a última palavra."']; }
      else { sol=[d,a,b,c]; linhas=['"'+d+' fala primeiro."','"'+b+' vem logo depois de '+a+'."','"'+c+' nunca fala logo depois de '+d+'."']; }
      P.titulo='As Quatro Estátuas'; P.simbolos=S.slice().sort(); P.sol=sol; P.linhas=linhas;
      P.intro=PUZZLE_TXT.ordem.replace('{S}',S.join(', '))+'\n\n'+linhas.join('\n')+'\n\nToquem nas estátuas na ordem certa.';
      P.dicasPossiveis=['A primeira estátua é '+sol[0]+'.','A segunda estátua é '+sol[1]+'.'];
    }
    if(tipo==='luzes'){
      let grid; do{ grid=Array(9).fill(true); const k=RNG.int(4,6); P.solucao=RNG.shuffle([0,1,2,3,4,5,6,7,8]).slice(0,k); P.solucao.forEach(i=>toggle9(grid,i)); }while(grid.every(Boolean));
      P.grid=grid; P.cliques=0; P.limite=P.solucao.length+5; P.max=30;
      P.titulo='O Chão de Runas'; P.intro=PUZZLE_TXT.luzes+' Depois de '+P.limite+' pisadas, o chão começa a dar choques.';
      P.dicasPossiveis=['Uma das runas certas fica no '+POS9[P.solucao[0]]+'.','Outra runa certa fica no '+POS9[P.solucao[1]]+'.'];
    }
    if(tipo==='portas'){
      const g=gerarPortas(S.slice(0,3)); Object.assign(P,g); P.max=2;
      P.titulo=T?T.titulo:'As Três Portas'; P.intro=(T?T.intro:PUZZLE_TXT.portas)+' '+g.regra+'\n\n'+g.portas.map(p=>(T&&T.item||'Porta')+' '+p.nome+': "'+p.txt+'"').join('\n');
      const errada=g.portas.findIndex((p,i)=>i!==g.certa);
      P.dicasPossiveis=['Testem cada porta: suponham que ela é a certa e contem quantas inscrições ficariam verdadeiras.','A porta '+g.portas[errada].nome+' não é a certa.'];
    }
    if(tipo==='codigo'){
      const g=gerarCodigo(); Object.assign(P,g); P.max=4;
      P.titulo=T?T.titulo:'O Cadeado de Três Rodas'; P.intro=(T?T.intro:PUZZLE_TXT.codigo)+'\n\n'+g.pistas.map(p=>(T&&T.pista||'')+p.g.split('').join(' ')+' — '+p.txt).join('\n');
      P.dicasPossiveis=['O primeiro dígito é '+g.codigo[0]+'.','O último dígito é '+g.codigo[2]+'.'];
    }
    if(DESAFIOS.includes(tipo)){
      P.desafio=true; P.max=3; const [t,i]=T?[T.titulo,T.intro]:DESAFIO_TXT[tipo]; rolarDesafiante(P); novaRodada(P);
      P.titulo=t; P.intro=i+'\n\n'+textoRolls(P);
    }
    G.puz=P;
  }
  function toggle9(g,i){ const r=Math.floor(i/3), c=i%3; [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr,dc])=>{const rr=r+dr,cc=c+dc; if(rr>=0&&rr<3&&cc>=0&&cc<3) g[rr*3+cc]=!g[rr*3+cc];}); }
  function gerarPortas(nomes){
    for(let tent=0;tent<500;tent++){
      const verdades=RNG.int(1,2);
      const st=nomes.map(()=>({sobre:RNG.int(0,2), eh:Math.random()<.5}));
      const validas=[0,1,2].filter(cand=>st.filter(s=>(cand===s.sobre)===s.eh).length===verdades);
      if(validas.length!==1) continue;
      if(st.every(s=>s.sobre===st[0].sobre)) continue;
      const portas=nomes.map((n,i)=>{ const s=st[i]; const alvo=s.sobre===i?'esta porta':'a porta '+nomes[s.sobre]; return {nome:n, txt:'A saída '+(s.eh?'é ':'não é ')+alvo+'.'}; });
      return {portas, certa:validas[0], regra:verdades===1?'Apenas UMA das inscrições diz a verdade.':'Exatamente UMA das inscrições mente.'};
    }
    return {portas:nomes.map((n,i)=>({nome:n,txt:i===0?'A saída é esta porta.':'A saída não é esta porta.'})), certa:0, regra:'Todas as inscrições dizem a verdade.'};
  }
  function avaliar(g, cod){ let bem=0, mal=0; for(let i=0;i<3;i++){ if(g[i]===cod[i]) bem++; else if(cod.includes(g[i])) mal++; } return [bem,mal]; }
  function gerarCodigo(){
    const todos=[]; for(let a=0;a<10;a++) for(let b=0;b<10;b++) for(let c=0;c<10;c++) if(a!==b&&b!==c&&a!==c) todos.push(''+a+b+c);
    for(let tent=0;tent<200;tent++){
      const codigo=RNG.pick(todos); let cand=todos.slice(); const pistas=[];
      for(let k=0;k<7&&cand.length>1;k++){
        let g, tries=0; do{ g=RNG.pick(todos); tries++; }while(tries<50&&(g===codigo||pistas.some(p=>p.g===g)));
        const [bem,mal]=avaliar(g,codigo);
        const novo=cand.filter(x=>{const [b2,m2]=avaliar(g,x); return b2===bem&&m2===mal;});
        if(novo.length===cand.length) continue;
        cand=novo; pistas.push({g,bem,mal,txt:textoPista(bem,mal)});
      }
      if(cand.length===1&&pistas.length>=4&&pistas.length<=6) return {codigo,pistas};
    }
    return {codigo:'482',pistas:[{g:'482',bem:3,mal:0,txt:textoPista(3,0)}]};
  }
  function textoPista(bem,mal){
    const n=['nenhum','um','dois','três'];
    if(!bem&&!mal) return 'nenhum número aqui está no código.';
    const tot=bem+mal; let t=(tot===1?'um número está':n[tot]+' números estão')+' no código';
    if(bem&&!mal) t+=(tot===1?', e no lugar certo.':', todos no lugar certo.');
    else if(!bem&&mal) t+=(tot===1?', mas no lugar errado.':', todos no lugar errado.');
    else t+=': '+n[bem]+' no lugar certo e '+n[mal]+' no lugar errado.';
    return t;
  }
  const temaPuz=P=>P&&P.tema&&AVENTURAS[G.aventura].puzzleTxt&&AVENTURAS[G.aventura].puzzleTxt[P.tema];
  function puzzleResolvido(){
    const P=G.puz; P.status='ok'; G.pocoes+=2; fx({t:'resolvido'}); const T=temaPuz(P);
    log((P.desafio?'Desafio vencido!':'Enigma resolvido!')+' O grupo encontra 2 poções de cura atrás da passagem.','bom');
    if(T&&T.ok){ narr('Resolvido!',T.ok(G,api)); return; }
    narr('Resolvido!','Um clique profundo ecoa pelas paredes, e a passagem se abre. Atrás dela, num nicho, duas poções de cura esperam por vocês.');
  }
  function puzzleFalhou(txt){
    const P=G.puz; P.status='falhou'; const T=temaPuz(P); if(T&&T.falhou){ const tx=T.falhou(G,api); narr('A sala se vinga',tx); log(tx,'mal'); return; }
    const r=api.danoTodos('2d6','forca',{save:'des',cd:13});
    narr('A sala se vinga', txt+' '+r+' A passagem acaba se abrindo, mas sem recompensa.');
    log('O enigma venceu desta vez. '+r,'mal');
  }
  function puzzleErro(){
    const P=G.puz; P.tentativas++;
    if(P.tentativas>=P.max){ puzzleFalhou('Tentativas demais. As paredes vibram e uma onda de força atravessa a sala.'); return; }
    const T=temaPuz(P);
    if(T&&T.erro){ const r=T.erro(G,api); log(r+' ('+(P.max-P.tentativas)+' tentativa(s) restante(s))','mal'); fx({t:'armadilha'}); return; }
    const r=api.danoTodos('1d6+1','perfurante',{save:'des',cd:13});
    log('Errado! Dardos disparam das paredes. '+r+' ('+(P.max-P.tentativas)+' tentativa(s) restante(s))','mal');
    fx({t:'armadilha'});
  }

  // ---------- CPU ----------
  function opcoesCPU(c){
    const ops=[];
    E.acoesDe(c).filter(k=>E.podeUsar(c,k)).forEach(k=>{ const a=ACOES[k];
      if(!a.alvo){ ops.push({k}); return; }
      Object.values(G.ents).forEach(e=>{ if(e.morto) return;
        if(a.semObjeto&&e.objeto) return;
        const ok=a.alvo==='obj'?!!e.objeto:a.alvo==='ini'?e.lado==='ini':a.alvo==='ali'?e.lado==='jog'&&e.pv<e.pvMax:a.alvo==='ali_outro'?e.lado==='jog'&&e.id!==c.id&&e.pv>0&&!e.cond.insp:a.alvo==='caido'?e.lado==='jog'&&e.pv<=0&&!e.cond.estavel:false;
        if(ok&&E.alcancavel(c,k,e)) ops.push({k,alvo:e.id}); }); });
    return ops;
  }
  function valorCPU(c,o){
    const al=o.alvo&&ent(o.alvo); let v=Math.random()*1.5;
    if(al&&al.lado==='jog'){ const f=1-Math.max(0,al.pv)/al.pvMax; v+=al.pv<=0?20:f>.6?12:f>.4?3:-6; if(o.k==='pocao'&&f<.5) v-=6; }
    if(al&&al.objeto){ return 3.5+Math.random()*2+(o.k==='desfazer'?1.5:0)-(['despedacar','onda','sopro','misseis','golpe','repreensao'].includes(o.k)?4:0); }
    if(al&&al.lado==='ini'){ v+=6-Math.min(5,al.pv/10); if(['despedacar','onda','sopro','misseis','golpe','repreensao'].includes(o.k)) v+=al.chefe||al.pvMax>=20?5:1; if(al.chefe) v+=1; if(c.cond.marca===al.id) v+=2; }
    if(['bencao','furia','marca','inspirar'].includes(o.k)) v+=8;
    if(o.k==='esconder'){ const temFlanco=Object.values(G.ents).some(x=>x.lado==='ini'&&!x.morto&&!x.objeto&&flanco(c,x)); v+=(!temFlanco||c.pv<c.pvMax*.5)?8:1; }
    if(o.k==='corrida_ardilosa') v-=4;
    { const nm=x=>Object.values(G.ents).filter(y=>y.lado==='ini'&&!y.morto&&y.cond.mira===x.id).length;
      if(o.k==='proteger'&&al) v+=nm(al)>=2?6:nm(al)?2:-3; if(o.k==='esquivar'&&nm(c)>=2&&c.pv<c.pvMax*.5) v+=10; }
    if(o.k==='arma_esp'){ const nIni=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&!x.objeto).length, chefe=Object.values(G.ents).some(x=>x.lado==='ini'&&x.chefe&&!x.morto); v+=(chefe||nIni>=3)?8:-2; }
    if(o.k==='golpe_esp') v+=2;
    if(o.k==='preservar'){ const ps=Object.values(G.ents).filter(x=>(x.lado==='jog'||x.lado==='ali')&&!x.morto); v+=(ps.some(x=>x.pv<=0)||ps.filter(x=>x.pv<x.pvMax*.5).length>=2)?14:-10; }
    if(o.k==='atacar'&&al&&al.lado==='ini'&&E.furtivoEm(c,al)) v+=4;
    if(o.k==='desafiar'){ const vida=c.pv/c.pvMax; const ferido=partyEnts().some(x=>x.id!==c.id&&dePe(x)&&x.pv<x.pvMax*.5); v+=vida>.6?(ferido?9:5):-3; if(al&&al.chefe) v+=3; if(al&&al.cond.desafiado) v-=20; }
    if(o.k==='fadas'&&al){ v+=(al.chefe||al.pvMax>=20)?7:-2; }
    if(o.k==='heroica'){ const chefeVivo=Object.values(G.ents).some(x=>x.lado==='ini'&&x.chefe&&!x.morto); v+=chefeVivo?5:-6; }
    if(o.k==='proteger'&&al){ v+=4+(al.pvMax<25?2:0)+(al.pv<al.pvMax*.5?2:0); if(al.cond.protegidoPor) v-=20; }
    const carregando=Object.values(G.ents).some(x=>x.lado==='ini'&&!x.morto&&x.cond.carga);
    if(al&&al.lado==='ini'&&al.cond.carga) v+=5;
    if(o.k==='esquivar') v+=(carregando&&c.pv<=18)?14:-4; if(o.k==='surto') v+=2; if(o.k==='folego'&&c.pv<c.pvMax*.5) v+=10;
    if(o.k==='escapar') v+=9; if(o.k==='oleo') v-=1;
    return v;
  }
  function cpuTurno(c){
    const longe=['mago','bardo','clerigo','patrulheiro'].includes(c.classe);
    for(let i=0;i<4;i++){
      if(!G.cmb||G.cmb.fim||G.cmb.turno.id!==c.id) return;
      const ops=opcoesCPU(c).filter(o=>o.k!=='disparada');
      ops.sort((x,y)=>valorCPU(c,y)-valorCPU(c,x));
      const o=ops[0];
      if(!o||valorCPU(c,o)<-2){
        const T=G.cmb.turno, inis=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&!x.objeto);
        if(T.mov>.5&&inis.length&&!longe){ const alvo=inis.sort((a,b)=>distE(c,a)-distE(c,b))[0]; const m=aproximar(c,alvo,'corpo',T.mov); T.mov-=m; if(m>0){ fx({t:'mover',b:c.id}); continue; } }
        if(!T.acao&&inis.length&&!longe&&E.podeUsar(c,'disparada')){ usarAcao(c,'disparada'); continue; }
        return;
      }
      usarAcao(c,o.k,o.alvo);
    }
    // conjuradores e atiradores se afastam de quem estiver colado
    if(G.cmb&&!G.cmb.fim&&G.cmb.turno.id===c.id&&longe&&G.cmb.turno.mov>.5){
      const viz=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&!x.objeto&&folgaAlcance(x,c,'corpo')<=0);
      if(viz.length){ const v=viz[0], dx=c.pos[0]-v.pos[0], dz=c.pos[1]-v.pos[1], d=Math.hypot(dx,dz)||1, T=G.cmb.turno; const m=moverAte(c,c.pos[0]+dx/d*T.mov,c.pos[1]+dz/d*T.mov,Math.min(T.mov,3)); T.mov-=m; if(m>0) fx({t:'mover',b:c.id}); }
    }
  }
  function cpuEscolha(c){
    const d=DECISOES[G.dec.id];
    const pesos=d.opcoes.map(o=>{ if(!o.teste) return 1; const m=c.mod[o.teste.attr]+2; return Math.max(.2,(21-(o.teste.cd-m))/20); });
    let r=Math.random()*pesos.reduce((a,b)=>a+b,0); for(let i=0;i<pesos.length;i++){ r-=pesos[i]; if(r<=0) return i; } return 0;
  }
  function votar(c,i){
    const D=G.dec, d=DECISOES[D.id];
    if(!c||!dePe(c)||D.votos[c.id]!==undefined||!d.opcoes[i]) return false;
    const r=RNG.int(1,20); D.votos[c.id]=i; D.rolls[c.id]=r+c.mod.des+Math.random()*.01;
    fx({t:'d20',quem:c.id,v:r,txt:c.nome+' votou'}); log(c.nome+' votou (iniciativa '+(r+c.mod.des)+').','info');
    return true;
  }
  function checarVotos(){
    const D=G.dec, d=DECISOES[D.id], vivos=partyEnts().filter(dePe);
    if(!vivos.length||!vivos.every(c=>D.votos[c.id]!==undefined)) return;
    // apuração
    const por=d.opcoes.map(()=>[]);
    vivos.forEach(c=>por[D.votos[c.id]].push(c));
    por.forEach(l=>l.sort((x,y)=>D.rolls[y.id]-D.rolls[x.id]));
    const maxV=Math.max(...por.map(l=>l.length));
    const empatadas=por.map((l,i)=>i).filter(i=>por[i].length===maxV);
    const venc=empatadas.sort((a,b)=>D.rolls[por[b][0].id]-D.rolls[por[a][0].id])[0];
    const exec=por[venc][0];
    const unanime=maxV===vivos.length;
    const partes=por.map((l,i)=>({i,l})).filter(x=>x.l.length).sort((a,b)=>b.l.length-a.l.length||(a.i===venc?-1:b.i===venc?1:0));
    let placar;
    if(vivos.length===1) placar=exec.nome+' decide sozinho: '+d.opcoes[venc].txt+'.';
    else if(unanime) placar='Decisão unânime: '+d.opcoes[venc].txt.replace(/ \([^)]*\)$/,'')+'.';
    else {
      placar=partes.map(x=>x.l.length).join(' a ')+'. '+partes.map(x=>d.opcoes[x.i].txt.replace(/ \([^)]*\)$/,'')+' ('+x.l.map(c=>c.nome).join(', ')+')').join(' contra ')+'.';
      if(empatadas.length>1) placar+=' Empate desfeito pela iniciativa de '+exec.nome+'.';
    }
    D.placar=placar; D.unanime=unanime; D.vencedor=exec.id;
    log('Votação: '+placar,'info');
    escolherDecisao(exec,venc,unanime||vivos.length===1?0:-2);
  }
  function escolherDecisao(w,i,extra){
    const d=DECISOES[G.dec.id], op=d.opcoes[i]; if(!op) return false;
    let ok=null, tt='';
    if(op.teste){ const t=teste(w,op.teste.attr,op.teste.cd,extra||0); ok=t.ok; tt=(extra?'O grupo hesita: −2 no teste. ':'')+w.nome+' testa '+ATTR_NOME[op.teste.attr]+': '+t.txt+' — '+(ok?'sucesso!':'falha.')+'\n\n'; fx({t:'d20',quem:w.id,v:t.v,txt:ATTR_NOME[op.teste.attr]+' — '+(ok?'sucesso':'falha')}); }
    const res=op.efeito({G,ch:w,ok,api});
    G.dec.escolha=i; G.dec.sub='resultado';
    narr(d.titulo, (G.dec.placar?G.dec.placar+'\n\n':'')+tt+res);
    return true;
  }

  // ---------- investigação em grupo (INVESTIGACOES em data.js) ----------
  // Cada herói examina um ponto diferente com um teste; depois o grupo vota a resposta da pergunta.
  function iniciarInvestigacao(id){
    const I=INVESTIGACOES[id];
    G.inv={id, sub:'escolhendo', escolhas:{}, res:{}, votos:{}, rolls:{}, resposta:null};
    setSala('investigacao',{inv:id}); G.fase='investigacao'; narr(I.titulo, I.txt);
    if(I.npc) falar(I.npc.quem,I.npc.exp,I.npc.txt);
    invChecar();
  }
  function cpuPonto(c){
    const I=INVESTIGACOES[G.inv.id], livres=I.pontos.map((p,i)=>i).filter(i=>!Object.values(G.inv.escolhas).includes(i));
    if(!livres.length) return -1;
    return livres.sort((a,b)=>(c.mod[I.pontos[b].attr]-c.mod[I.pontos[a].attr])||(Math.random()-.5))[0];
  }
  function invEscolher(c,i){
    const V=G.inv, I=INVESTIGACOES[V.id];
    if(!c||!dePe(c)||V.sub!=='escolhendo'||V.escolhas[c.id]!==undefined) return false;
    if(i!==-1&&(!I.pontos[i]||Object.values(V.escolhas).includes(i))) return false;
    V.escolhas[c.id]=i; if(i>=0) log(c.nome+' vai examinar: '+I.pontos[i].nome+'.','info');
    return true;
  }
  function invChecar(){
    const V=G.inv, I=INVESTIGACOES[V.id], vivos=partyEnts().filter(dePe);
    if(V.sub==='escolhendo'){
      // as CPUs escolhem depois das pessoas, ficando com os pontos que sobraram
      if(vivos.filter(c=>!c.cpu).every(c=>V.escolhas[c.id]!==undefined)) vivos.filter(c=>c.cpu&&V.escolhas[c.id]===undefined).forEach(c=>invEscolher(c,cpuPonto(c)));
      const livres=I.pontos.length-Object.values(V.escolhas).filter(i=>i>=0).length;
      vivos.forEach(c=>{ if(V.escolhas[c.id]===undefined&&!livres) V.escolhas[c.id]=-1; });
      if(!vivos.every(c=>V.escolhas[c.id]!==undefined)) return;
      const linhas=[];
      vivos.forEach(c=>{ const i=V.escolhas[c.id]; if(i<0) return; const pt=I.pontos[i]; const r=teste(c,pt.attr,pt.cd);
        fx({t:'d20',quem:c.id,v:r.v,txt:ATTR_NOME[pt.attr]+' — '+pt.nome});
        V.res[i]={char:c.id, ok:r.ok};
        if(r.ok){ if(!pt.semProva) prova(G,pt.prova); if(pt.flagOk) G.flags[pt.flagOk]=true; linhas.push('✔ '+c.nome+' ('+pt.nome+', '+r.txt+'): '+pt.prova); log(c.nome+' encontra uma prova: '+pt.prova,'bom'); }
        else { if(pt.flagFalha) G.flags[pt.flagFalha]=true; linhas.push('✘ '+c.nome+' ('+pt.nome+', '+r.txt+'): '+pt.falha); log(c.nome+' examina '+pt.nome+' — '+pt.falha,'info'); } });
      V.sub='votando'; V.resumo=linhas.join('\n');
      narr(I.titulo, V.resumo+'\n\n'+I.pergunta);
      partyEnts().filter(c=>c.cpu&&dePe(c)).forEach(c=>invVotar(c,cpuResposta(c)));
    }
    if(V.sub==='votando'){
      if(!vivos.every(c=>V.votos[c.id]!==undefined)) return;
      const por=I.respostas.map(()=>[]); vivos.forEach(c=>por[V.votos[c.id]].push(c));
      const maxV=Math.max(...por.map(l=>l.length)); const emp=por.map((l,i)=>i).filter(i=>por[i].length===maxV);
      const venc=emp.sort((a,b)=>Math.max(...por[b].map(c=>V.rolls[c.id]))-Math.max(...por[a].map(c=>V.rolls[c.id])))[0];
      V.resposta=venc; V.sub='resultado'; const certa=venc===I.certa;
      if(certa&&I.flagCerta) G.flags[I.flagCerta]=true;
      const tx=certa?I.okTxt:I.erroTxt; log('Conclusão do grupo: '+I.respostas[venc]+(certa?' (certo!)':''),certa?'bom':'mal');
      narr(I.titulo, 'O grupo conclui: '+I.respostas[venc]+'.\n\n'+(typeof tx==='function'?tx(G,api):tx)+'\n\nProvas no caderno: '+(G.flags.provas||0)+'.');
    }
  }
  function cpuResposta(c){
    const I=INVESTIGACOES[G.inv.id];
    // a CPU acerta mais quando o grupo achou as provas que apontam a resposta
    const viu=Object.keys(G.inv.res).some(i=>G.inv.res[i].ok&&I.pontos[i].aponta);
    return Math.random()<(viu?.85:.4)?I.certa:RNG.int(0,I.respostas.length-1);
  }
  function invVotar(c,i){
    const V=G.inv, I=INVESTIGACOES[V.id];
    if(!c||!dePe(c)||V.sub!=='votando'||V.votos[c.id]!==undefined||!I.respostas[i]) return false;
    V.votos[c.id]=i; V.rolls[c.id]=RNG.int(1,20)+c.mod.int+Math.random()*.01; log(c.nome+' votou.','info'); return true;
  }
  function investigar(ch){
    const P=G.puz; P.investigou[ch.id]=true;
    if(!P.dicasPossiveis.length){ log(ch.nome+' investiga, mas não há mais nada para descobrir.','info'); return; }
    const cd=12+P.dicas.length*3; const t=teste(ch,'int',cd,ch.raca==='elfo'?2:0);
    fx({t:'d20',quem:ch.id,v:t.v,txt:'Investigação — '+(t.ok?'sucesso':'falha')});
    if(t.ok){ const d=P.dicasPossiveis.shift(); P.dicas.push(d); log(ch.nome+' investiga ('+t.txt+') e descobre: '+d,'bom'); }
    else log(ch.nome+' investiga ('+t.txt+'), mas não encontra nada.','info');
  }

  // ---------- processamento de ações ----------
  E.podeControlar=(pid,c)=>{ if(!c||c.cpu) return false; if(G.modo==='local') return true; return c.owner===pid||pid===G.host; };
  E.act=(a,pid)=>{
    if(!G||!a) return false;
    const ch=a.char?ent(a.char):null;
    switch(a.t){
      case 'entrar': if(G.fase==='lobby'){ addJogador(a.pid||pid,a.nome); break; } return false;
      case 'add_cpu': if(G.fase==='lobby'&&pid===G.host&&G.jogadores.length<6){ const usados=G.jogadores.map(j=>j.nome); const nome=NOMES_CPU.find(n=>!usados.includes(n))||('CPU '+G.jogadores.length); addJogador('cpu'+(++G.seq.ent),nome,true); break; } return false;
      case 'remover': if(G.fase==='lobby'&&pid===G.host){ G.jogadores=G.jogadores.filter(j=>j.pid!==a.pid); break; } return false;
      case 'dif': if(pid===G.host&&DIF[a.d]){ G.dif=a.d; break; } return false;
      case 'iniciar': if(pid===G.host&&G.fase==='lobby'&&G.jogadores.length){ G.fase='roleta'; G.party=[]; G.ents={}; G.jogadores.forEach(j=>{j.charId=null;j.giros=0;}); narr('A Roleta do Destino','Cada aventureiro gira a roleta para descobrir quem vai ser nesta run. Vocês podem girar de novo uma vez.'); setSala('roleta'); girarCPUs(); break; } return false;
      case 'girar': { if(G.fase!=='roleta') return false; const alvo=a.pid||pid; if(G.modo==='online'&&alvo!==pid&&pid!==G.host) return false; girar(alvo); break; }
      case 'comecar': if(pid===G.host&&G.fase==='roleta'&&G.jogadores.every(j=>j.charId)){ montarRun(); irPara(0); break; } return false;
      case 'continuar':
        if(G.fase==='cena'){ if(G.pend&&G.pend.t==='combate'){ const enc=G.pend.enc; G.pend=null; iniciarCombate(enc); } else avancar(); break; }
        if(G.fase==='combate'&&G.cmb&&G.cmb.fim==='vitoria'){ avancar(); break; }
        if(G.fase==='puzzle'&&G.puz.status!=='aberto'){ avancar(); break; }
        if(G.fase==='decisao'&&G.dec.sub==='resultado'){ avancar(); break; }
        if(G.fase==='investigacao'&&G.inv.sub==='resultado'){ avancar(); break; }
        return false;
      case 'acao': if(G.fase!=='combate'||!ch||!E.podeControlar(pid,ch)) return false; if(!usarAcao(ch,a.acao,a.alvo)) return false; break;
      case 'mover': { if(G.fase!=='combate'||!ch||!E.podeControlar(pid,ch)||!G.cmb.turno||G.cmb.turno.id!==ch.id||G.cmb.auto) return false; const T=G.cmb.turno; const m=andarAte(ch,+a.x,+a.z,T.mov); if(m<=0) return false; T.mov=Math.max(0,T.mov-m); fx({t:'mover',b:ch.id}); if(T.acao&&T.mov<.5&&(T.bonus||!E.acoesDe(ch).some(x=>ACOES[x].tipo!=='acao'&&E.podeUsar(ch,x)))) proximoTurno(); break; }
      case 'fim_turno': if(G.fase!=='combate'||!ch||!E.podeControlar(pid,ch)||G.cmb.turno.id!==ch.id) return false; proximoTurno(); break;
      // decisões
      case 'dec_votar': {
        if(G.fase!=='decisao'||G.dec.sub!=='votando'||!ch||ch.cpu||!E.podeControlar(pid,ch)) return false;
        if(!votar(ch,+a.i)) return false;
        checarVotos(); break;
      }
      case 'inv_escolher': { if(G.fase!=='investigacao'||!ch||ch.cpu||!E.podeControlar(pid,ch)) return false; if(!invEscolher(ch,+a.i)) return false; invChecar(); break; }
      case 'inv_votar': { if(G.fase!=='investigacao'||!ch||ch.cpu||!E.podeControlar(pid,ch)) return false; if(!invVotar(ch,+a.i)) return false; invChecar(); break; }
      // puzzles
      case 'puz_invest': {
        const P=G.puz; if(G.fase!=='puzzle'||P.status!=='aberto'||!ch||!dePe(ch)||!E.podeControlar(pid,ch)||P.investigou[ch.id]) return false;
        investigar(ch); break;
      }
      case 'puz_resp': {
        const P=G.puz; if(G.fase!=='puzzle'||P.status!=='aberto') return false;
        if(P.tipo==='enigma'){ const r=norm(a.txt); if(!r) return false; log('Resposta: "'+String(a.txt).slice(0,30)+'"','info'); if(P.resp.includes(r)) puzzleResolvido(); else puzzleErro(); }
        else if(P.tipo==='codigo'){ const r=String(a.txt||'').replace(/\D/g,''); if(r.length!==3) return false; log('Código tentado: '+r,'info'); if(r===P.codigo) puzzleResolvido(); else puzzleErro(); }
        else if(P.tipo==='ordem'){ const seq=a.seq||[]; if(seq.length!==4) return false; log('Ordem tentada: '+seq.join(' → '),'info'); fx({t:'ordem',seq}); if(seq.join()===P.sol.join()) puzzleResolvido(); else puzzleErro(); }
        else if(P.tipo==='portas'){ const i=+a.i; if(!P.portas[i]||P.portas[i].tentada) return false; log('O grupo abre a porta '+P.portas[i].nome+'.','info'); if(i===P.certa) puzzleResolvido(); else { P.portas[i].tentada=true; G.flags.emboscada=true; puzzleErro(); } }
        else return false;
        break;
      }
      case 'puz_pisar': {
        const P=G.puz; if(G.fase!=='puzzle'||P.status!=='aberto'||P.tipo!=='luzes') return false;
        const i=+a.i; if(!(i>=0&&i<9)) return false;
        toggle9(P.grid,i); P.cliques++; fx({t:'runa',i});
        if(P.grid.every(Boolean)){ puzzleResolvido(); break; }
        if(P.cliques>=P.max){ puzzleFalhou('As runas sobrecarregam e explodem em luz.'); break; }
        if(P.cliques>P.limite){ const alvos=partyEnts().filter(c=>dePe(c)&&c.pv>3); const v=RNG.pick(alvos); if(v){ const n=aplicarDano(v,Math.min(c_pv(v),dados('1d4').total),'eletrico',false,null); log('A runa dá um choque em '+v.nome+' (-'+n+').','mal'); } }
        break;
      }
      case 'puz_comecar': { const P=G.puz; if(G.fase!=='puzzle'||!P||!P.desafio||P.status!=='aberto'||P.sub!=='pronto') return false;
        const c=ent(P.desafiante); if(!c||c.cpu||!E.podeControlar(pid,c)) return false;
        P.sub='jogando'; P.t0=Date.now(); fx({t:'desafio',tipo:P.tipo,seq:P.tipo==='memoria'?P.seq:null}); break; }
      case 'puz_desafio': { const P=G.puz; if(G.fase!=='puzzle'||!P||!P.desafio||P.status!=='aberto'||P.sub!=='jogando'||a.rodada!==P.rodada) return false;
        const c=ent(P.desafiante); if(!c||!E.podeControlar(pid,c)) return false;
        const [ok,resumo]=avaliarDesafio(P,a); resultadoDesafio(P,ok,resumo); break; }
      case 'puz_reset': { const P=G.puz; if(G.fase!=='puzzle'||P.tipo!=='luzes'||P.status!=='aberto') return false; break; }
      case 'brinde_votar': { if(G.fase!=='fim'||!ch||ch.cpu||!E.podeControlar(pid,ch)||!G.party.includes(ch.id)) return false; if(!brindeVotar(ch,a.alvo)) return false; break; }
      case 'nova_run': if(pid===G.host&&G.fase==='fim'){ G.fase='roleta'; G.party=[]; G.ents={}; G.jogadores.forEach(j=>{j.charId=null;j.giros=0;}); G.log=[]; setSala('roleta'); narr('A Roleta do Destino','Nova run, novos heróis. Girem a roleta!'); girarCPUs(); break; } return false;
      case 'lobby': if(pid===G.host){ G.fase='lobby'; G.party=[]; G.ents={}; G.cmb=null; setSala('roleta'); break; } return false;
      default: return false;
    }
    G.v++; return true;
  };
  E.ent=ent; E.partyEnts=partyEnts; E.dePe=dePe; E.DIF=DIF;
  E.slotDisp=slotDisp;
  return E;
})();

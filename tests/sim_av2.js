const fs=require('fs'),vm=require('vm');
const ctx={console,Math,JSON,Object,Array,String,Number,parseInt,Date,setTimeout};vm.createContext(ctx);
for(const f of ['data.js','engine.js']) vm.runInContext(fs.readFileSync(__dirname+'/../game/'+f,'utf8')+'\n;this.Engine=typeof Engine!=="undefined"?Engine:undefined;this.DECISOES=DECISOES;this.INVESTIGACOES=typeof INVESTIGACOES!=="undefined"?INVESTIGACOES:undefined;',ctx,{filename:f});
const E=ctx.Engine;
function g_cpu(G){const w=G.ents[G.dec.vencedor]; return w&&w.cpu;}
function bot(G){
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  if(G.fase==='cena') return {t:'continuar'};
  if(G.fase==='combate'){
    if(G.cmb.fim==='vitoria') return {t:'continuar'};
    if(G.cmb.auto) return 'auto';
    const c=G.ents[G.cmb.turno.id];
    const ks=E.acoesDe(c).filter(k=>E.podeUsar(c,k));
    const ops=[];
    ks.forEach(k=>{const a=E.ACOES[k]; if(!a.alvo){ops.push({t:'acao',char:c.id,acao:k});return;}
      Object.values(G.ents).forEach(e=>{ if(e.morto) return; if(a.semObjeto&&e.objeto) return;
        const ok=a.alvo==='obj'?!!e.objeto:a.alvo==='ini'?e.lado==='ini':a.alvo==='ali'?e.lado==='jog'&&(e.pv<e.pvMax):a.alvo==='ali_outro'?e.lado==='jog'&&e.id!==c.id&&e.pv>0:a.alvo==='caido'?e.lado==='jog'&&e.pv<=0&&!e.cond.estavel:false;
        if(ok&&E.alcancavel(c,k,e)) ops.push({t:'acao',char:c.id,acao:k,alvo:e.id}); });});
    const T=G.cmb.turno; const uteis=ops.filter(o=>o.acao!=='disparada'&&o.acao!=='esquivar'&&o.acao!=='corrida_ardilosa');
    if(!uteis.length){ const inis=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&!x.objeto);
      if(T.mov>.5&&!T.bf&&inis.length){ T.bf=1; const al=inis.sort((a,b)=>Math.hypot(a.pos[0]-c.pos[0],a.pos[1]-c.pos[1])-Math.hypot(b.pos[0]-c.pos[0],b.pos[1]-c.pos[1]))[0]; const dx=al.pos[0]-c.pos[0], dz=al.pos[1]-c.pos[1], d=Math.hypot(dx,dz)||1; const m=Math.min(T.mov,Math.max(0,d-1.6)); CNT.mv=(CNT.mv||0)+1; return {t:'mover',char:c.id,x:c.pos[0]+dx/d*m,z:c.pos[1]+dz/d*m}; }
      if(!T.acao&&!T.bd&&ops.some(o=>o.acao==='disparada')){ T.bd=1; T.bf=0; return {t:'acao',char:c.id,acao:'disparada'}; }
      return {t:'fim_turno',char:c.id}; }
    ops.splice(0,ops.length,...uteis);
    const val=o=>{ const a=E.ACOES[o.acao]; const al=o.alvo&&G.ents[o.alvo]; let v=Math.random()*2;
      if(al&&al.lado==='jog'){ const f=1-al.pv/al.pvMax; v+= al.pv<=0?20:f>.6?12:f>.4?4:-5; }
      if(al&&al.objeto){ return 3.5+Math.random()*2; }
      if(al&&al.lado==='ini'){ v+=6-al.pv/10; if(['despedacar','onda','sopro','misseis','golpe'].includes(o.acao)) v+=4; if(al.chefe) v+=1; }
      if(o.acao==='bencao'||o.acao==='furia'||o.acao==='marca'||o.acao==='esconder'||o.acao==='inspirar') v+=8;
      if(o.acao==='esquivar'||o.acao==='surto') v-=3; if(o.acao==='folego'&&c.pv<c.pvMax*.5) v+=10;
      if(o.acao==='estabilizar') v+=3;
      if(o.acao==='arma_esp') v+=6; if(o.acao==='golpe_esp') v+=2;
      if(o.acao==='preservar'){ const ps=G.party.map(i=>G.ents[i]).filter(x=>x&&!x.morto); v+=(ps.some(x=>x.pv<=0)||ps.filter(x=>x.pv<x.pvMax*.5).length>=2)?14:-10; }
      return v; };
    if(SMART){ ops.sort((x,y)=>val(y)-val(x)); return ops[0]; }
    const atk=ops.filter(o=>o.acao!=='esquivar');
    if(!atk.length||Math.random()<.05) return {t:'fim_turno',char:c.id};
    return pick(atk);
  }
  if(G.fase==='puzzle'){ const P=G.puz; if(P.status!=='aberto') return {t:'continuar'};
    if(P.desafio){ const c=G.ents[P.desafiante]; if(c&&c.cpu) return 'auto'; if(P.sub==='pronto') return {t:'puz_comecar'}; const ok=!SMART||Math.random()<.8;
      if(P.tipo==='contas') return {t:'puz_desafio',rodada:P.rodada,resp:P.qs.map(q=>ok?q.r:0)};
      if(P.tipo==='memoria') return {t:'puz_desafio',rodada:P.rodada,seq:ok?P.seq:[9]};
      return {t:'puz_desafio',rodada:P.rodada,acertos:ok?5:0}; }
    const smart=Math.random()<.6;
    if(Math.random()<.2){ const c=G.party.map(i=>G.ents[i]).find(c=>c.pv>0&&!P.investigou[c.id]); if(c) return {t:'puz_invest',char:c.id}; }
    if(P.tipo==='enigma') return {t:'puz_resp',txt:smart?P.resp[0]:'batata'};
    if(P.tipo==='codigo') return {t:'puz_resp',txt:smart?P.codigo:'123'};
    if(P.tipo==='ordem') return {t:'puz_resp',seq:smart?P.sol:P.simbolos};
    if(P.tipo==='portas') { const i=smart?P.certa:P.portas.findIndex(p=>!p.tentada); return {t:'puz_resp',i}; }
    if(P.tipo==='luzes') return {t:'puz_pisar',i:smart?P.grid.findIndex(x=>!x):Math.floor(Math.random()*9)};
  }
  if(G.fase==='investigacao'){ const V=G.inv, I=ctx.INVESTIGACOES[V.id], hum=G.party.map(i=>G.ents[i]).filter(c=>!c.cpu&&!c.morto&&c.pv>0);
    if(V.sub==='escolhendo'){ const c=hum.find(c=>V.escolhas[c.id]===undefined); if(!c) return null; const usados=Object.values(V.escolhas); const livre=I.pontos.map((p,i)=>i).filter(i=>!usados.includes(i)).sort((a,b)=>c.mod[I.pontos[b].attr]-c.mod[I.pontos[a].attr])[0]; return {t:'inv_escolher',char:c.id,i:livre===undefined?-1:livre}; }
    if(V.sub==='votando'){ const c=hum.find(c=>V.votos[c.id]===undefined); if(!c) return null; const viu=Object.keys(V.res).some(i=>V.res[i].ok&&I.pontos[i].aponta); return {t:'inv_votar',char:c.id,i:Math.random()<(viu?.85:.4)?I.certa:Math.floor(Math.random()*I.respostas.length)}; }
    return {t:'continuar'}; }
  if(G.fase==='decisao'){ const D=G.dec; if(D.sub==='votando'){ const c=G.party.map(i=>G.ents[i]).find(c=>!c.cpu&&!c.morto&&c.pv>0&&D.votos[c.id]===undefined); if(c) return {t:'dec_votar',char:c.id,i:Math.floor(Math.random()*ctx.DECISOES[D.id].opcoes.length)}; return null; } return {t:'continuar'}; }
  return null;
}
const CNT={carga:0,int:0,esq:0};
// TRACE=regex: conta e mostra exemplos de linhas do registro e falas (fx) que batem com a expressão
const TR=process.env.TRACE?new RegExp(process.env.TRACE):null; const TRH={}; let TRN=0;
function trace(t){ if(TR&&TR.test(t)){ TRN++; TRH[t]=(TRH[t]||0)+1; } }
const SMART=process.argv[2]==='smart';
const res={vitoria:0,derrota:0,acordo:0,trava:0,erro:0}; const porAv={}; const nodeDeath={};
const N=+(process.argv[3]||300);
for(let r=0;r<N;r++){
  try{
  const G=E.novo('local','local'); const n=1; E.act({t:'entrar',pid:'L1',nome:'J1'},'local'); for(let i=0;i<3;i++) E.act({t:'add_cpu'},'local');
  G.dif=['normal','dificil','mortal'][r%3]; if(process.env.AV) G.forcarAv=process.env.AV;
  E.act({t:'iniciar'},'local'); for(let i=1;i<=n;i++) E.act({t:'girar',pid:'L'+i},'local'); while(E.precisaAuto()&&E.get().fase==='roleta') E.passoAuto(); E.act({t:'comecar'},'local');
  let steps=0, falhas=0;
  let ult=0, ultFx=0;
  while(E.get().fase!=='fim'&&steps<5000){ steps++; const g=E.get(); g.log.forEach(l=>{ if(l.id>ult){ ult=l.id; if(/está carregando/.test(l.txt)) CNT.carga++; if(/Interrompido!/.test(l.txt)) CNT.int++; if(/com vantagem \(esquivando\)/.test(l.txt)) CNT.esq++; trace(l.txt); } }); if(TR) g.fx.forEach(f=>{ if(f.id>ultFx){ ultFx=f.id; if(f.t==='fala') trace('[fala] '+f.txt); } }); if(TR&&g.narr&&g.narr.txt&&g.narr!==CNT._n){ CNT._n=g.narr; trace('[narr] '+g.narr.txt); } const a=bot(g);
    if(E.precisaAuto()){ E.passoAuto(); continue; }
    if(a==='auto'){ E.passoAuto(); continue; }
    if(!a){ break; }
    const ok=E.act(a,'local'); if(!ok){ if(a.t==='acao'&&(CNT.dbg=(CNT.dbg||0)+1)<6){ const c=g.ents[a.char], al=g.ents[a.alvo]; console.log('FALHA',a.acao,c.pos,al&&al.pos,g.cmb.turno.mov,al&&al.pv,al&&al.lado,E.podeUsar(c,a.acao)); } if(g.fase==='combate'&&g.cmb.turno&&g.ents[g.cmb.turno.id]&&!g.cmb.auto){ E.act({t:'fim_turno',char:g.cmb.turno.id},'local'); } falhas++; if(falhas>200){ console.log('travou',g.fase,JSON.stringify(a), g.cmb&&g.cmb.turno, g.dec&&g.dec.sub); break;} }
  }
  const g=E.get(); const k=g.fase==='fim'?g.fim.tipo:'trava'; res[k]++;
  const key=g.aventura+'/'+n+'p/'+g.dif; porAv[key]=porAv[key]||{v:0,d:0}; if(k==='derrota'){porAv[key].d++; const no=g.run.nos[g.run.i]; nodeDeath[no.t+(no.enc||'')]=(nodeDeath[no.t+(no.enc||'')]||0)+1;} else porAv[key].v++;
  }catch(e){ res.erro++; if(res.erro<4) console.log(e.stack); }
}
console.log(res); console.log(nodeDeath);
const agg={}; Object.entries(porAv).forEach(([k,v])=>{const [a,p,d]=k.split('/'); const kk=p+'/'+d; agg[kk]=agg[kk]||{v:0,d:0}; agg[kk].v+=v.v; agg[kk].d+=v.d;}); console.log(agg);

const av={}; Object.entries(porAv).forEach(([k,v])=>{const [a,p,d]=k.split('/'); const kk=a+'/'+d; av[kk]=av[kk]||{v:0,d:0}; av[kk].v+=v.v; av[kk].d+=v.d;}); Object.keys(av).sort().forEach(k=>console.log(k.padEnd(18), (100*av[k].v/(av[k].v+av[k].d)).toFixed(0)+'%', '('+(av[k].v+av[k].d)+')'));

console.log('cargas',CNT.carga,'interrompidas',CNT.int,(100*CNT.int/Math.max(1,CNT.carga)).toFixed(0)+'%','salvaguardas esquivando',CNT.esq);
if(TR){ console.log('TRACE',TRN); Object.entries(TRH).sort((a,b)=>b[1]-a[1]).slice(0,+(process.env.TRN||12)).forEach(([t,n])=>console.log(String(n).padStart(5),t.slice(0,220))); }

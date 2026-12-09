const fs=require('fs'),vm=require('vm');
const BASE=process.argv[2]==='base', N=+(process.argv[3]||1500);
let data=fs.readFileSync(__dirname+'/../game/data.js','utf8'), eng=fs.readFileSync(__dirname+'/../game/engine.js','utf8');
if(BASE) data=data.replace("acoes:['atacar','surto','folego','desafiar','proteger']","acoes:['atacar','surto','folego']");
eng=eng.replace("let ck=RNG.pick(Object.keys(CLASSES)); for(let k=0;k<3&&usadas.includes(ck);k++) ck=RNG.pick(Object.keys(CLASSES));","const FIX=['guerreiro','mago','bardo','ladino']; let ck=FIX[G.party.filter(id=>ent(id)).length%4];");
const ctx={console,Math,JSON,Object,Array,String,Number,parseInt,Date,setTimeout};vm.createContext(ctx);
vm.runInContext(data+'\n'+eng+'\n;this.Engine=Engine;',ctx);
const E=ctx.Engine; let vit=0,der=0,magoMorre=0,magoQuedas=0,desaf=0,prot=0,esc=0;
for(let r=0;r<N;r++){
  const G=E.novo('local','local'); G.dif='dificil'; for(let i=0;i<4;i++) E.act({t:'add_cpu'},'local');
  E.act({t:'iniciar'},'local'); while(E.precisaAuto()&&E.get().fase==='roleta') E.passoAuto(); E.act({t:'comecar'},'local');
  let ult=0, st=0;
  while(E.get().fase!=='fim'&&st<8000){ st++; const g=E.get(); g.log.forEach(l=>{ if(l.id>ult){ ult=l.id; if(/desafia .*!/.test(l.txt)) desaf++; if(/ergue o escudo/.test(l.txt)) prot++; if(/escudo de .* atrapalha/.test(l.txt)) esc++; } });
    if(E.precisaAuto()){ E.passoAuto(); continue; }
    if(g.fase==='cena') E.act({t:'continuar'},'local');
    else if(g.fase==='combate'&&g.cmb.fim) E.act({t:'continuar'},'local');
    else if(g.fase==='puzzle'){ const P=g.puz; if(P.status!=='aberto') E.act({t:'continuar'},'local'); else { const sm=Math.random()<.6; E.act({t:'puz_resp',txt:sm?(P.resp?P.resp[0]:P.codigo):'x', seq:sm?P.sol:P.simbolos, i:sm?P.certa:P.portas&&P.portas.findIndex(p=>!p.tentada)},'local')||E.act({t:'puz_pisar',i:sm?P.grid.findIndex(x=>!x):Math.floor(Math.random()*9)},'local'); } }
    else if(g.fase==='decisao') E.act({t:'continuar'},'local');
    else break; }
  const g=E.get(); if(g.fim&&g.fim.tipo!=='derrota') vit++; else der++;
  const m=g.party.map(id=>g.ents[id]).find(c=>c.classe==='mago'); if(m){ if(m.morto) magoMorre++; magoQuedas+=m.stats.quedas; }
}
console.log(BASE?'BASE':'PER-1','vitória',(100*vit/N).toFixed(1)+'%','mago morre',(100*magoMorre/N).toFixed(1)+'%','quedas mago/run',(magoQuedas/N).toFixed(2),'| desafios',desaf,'proteções',prot,'escudos usados',esc);

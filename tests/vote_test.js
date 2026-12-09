const fs=require('fs'),vm=require('vm');const ctx={console,Math,JSON,Object,Array,String,Number,parseInt,Date,setTimeout};vm.createContext(ctx);
for(const f of ['data.js','engine.js']) vm.runInContext(fs.readFileSync(__dirname+'/../game/'+f,'utf8')+'\n;this.Engine=typeof Engine!=="undefined"?Engine:undefined;this.DECISOES=typeof DECISOES!=="undefined"?DECISOES:undefined;',ctx);
const E=ctx.Engine;
for(let t=0;t<200;t++){
 const G=E.novo('local','local'); ['Ana','Bia','Rui'].forEach((n,i)=>E.act({t:'entrar',pid:'L'+(i+1),nome:n},'local')); E.act({t:'add_cpu'},'local');
 E.act({t:'iniciar'},'local'); [1,2,3].forEach(i=>E.act({t:'girar',pid:'L'+i},'local')); E.act({t:'comecar'},'local');
 // avançar até decisão
 let g=E.get(), k=0;
 while(g.fase!=='decisao'&&k<3000){ k++; if(E.precisaAuto()){E.passoAuto();continue;} if(g.fase==='cena') E.act({t:'continuar'},'local'); else if(g.fase==='combate'){ if(g.cmb.fim) E.act({t:'continuar'},'local'); else { const c=g.ents[g.cmb.turno.id]; const e=Object.values(g.ents).find(x=>x.lado==='ini'&&!x.morto); if(!E.act({t:'acao',char:c.id,acao:E.acoesDe(c).find(a=>E.podeUsar(c,a)&&E.ACOES[a].alvo==='ini'),alvo:e.id},'local')) E.act({t:'fim_turno',char:c.id},'local'); } } else if(g.fase==='puzzle'){ const P=g.puz; if(P.status!=='aberto') E.act({t:'continuar'},'local'); else E.act({t:'puz_resp',txt:P.resp?P.resp[0]:P.codigo, seq:P.sol, i:P.certa},'local')||E.act({t:'puz_pisar',i:P.grid.findIndex(x=>!x)},'local'); } else break; }
 if(g.fase!=='decisao') continue;
 const humanos=g.party.map(i=>g.ents[i]).filter(c=>!c.cpu&&c.pv>0);
 humanos.forEach((c,j)=>E.act({t:'dec_votar',char:c.id,i:j%2},'local'));
 // second vote by same char must fail
 if(E.act({t:'dec_votar',char:humanos[0].id,i:0},'local')) console.log('ERRO: votou duas vezes');
 console.log(g.dec.sub, '|', g.narr.txt.split('\n')[0].slice(0,170));
 if(t>3) break;
}

const fs=require('fs'),vm=require('vm');const ctx={console,Math,JSON,Object,Array,String,Number,parseInt,Date,setTimeout};vm.createContext(ctx);
for(const f of ['data.js','engine.js']) vm.runInContext(fs.readFileSync(__dirname+'/../game/'+f,'utf8')+'\n;this.Engine=typeof Engine!=="undefined"?Engine:undefined;',ctx);
const E=ctx.Engine; const G=E.novo('local','local'); ['A','B','C'].forEach((n,i)=>E.act({t:'entrar',pid:'L'+(i+1),nome:n},'local'));
E.act({t:'iniciar'},'local'); [1,2,3].forEach(i=>E.act({t:'girar',pid:'L'+i},'local')); E.act({t:'comecar'},'local');
const g=E.get(); g.aventura='mare'; g.run.nos=[{t:'chefe',enc:'final'},{t:'fim'}]; g.run.i=-1; E.act({t:'continuar'},'local'); E.act({t:'continuar'},'local');
const ents=Object.values(E.get().ents); console.log('fase',E.get().fase,'tentáculos:',ents.filter(e=>e.tipo==='tentaculo').length);
const t=ents.find(e=>e.tipo==='tentaculo'), c=ents.find(e=>e.tipo==='coisa'); const antes=c.pv;
// apply lethal damage via a player's attack path: use internal by setting pv then attacking repeatedly
t.pv=1; t.ca=1; const p=E.get().ents[E.get().party[0]];
E.get().cmb.turno={id:p.id,acao:false,bonus:false}; E.get().cmb.auto=false;
for(let k=0;k<10&&!t.morto;k++){ E.get().cmb.turno={id:p.id,acao:false,bonus:false}; const a=E.acoesDe(p).find(a=>E.ACOES[a].alvo==='ini'&&E.podeUsar(p,a)); E.act({t:'acao',char:p.id,acao:a,alvo:t.id},'local'); }
console.log('tentáculo morto:',t.morto,'Coisa PV',antes,'→',c.pv); console.log(E.get().log.filter(l=>/Corpo ligado/.test(l.txt)).map(l=>l.txt).join('\n'));

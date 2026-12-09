const fs=require('fs'),vm=require('vm');const ctx={console,Math,JSON,Object,Array,String,Number,parseInt,Date,setTimeout};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+'/../game/data.js','utf8')+'\n'+fs.readFileSync(__dirname+'/../game/engine.js','utf8')+'\n;this.Engine=Engine;',ctx);
const E=ctx.Engine; const vistos={};
for(let r=0;r<300;r++){ const G=E.novo('local','local'); G.dif='normal'; for(let i=0;i<4;i++) E.act({t:'add_cpu'},'local'); E.act({t:'iniciar'},'local'); while(E.precisaAuto()&&E.get().fase==='roleta') E.passoAuto(); E.act({t:'comecar'},'local');
 let st=0; while(E.get().fase!=='fim'&&st<8000){ st++; const g=E.get(); if(E.precisaAuto()){E.passoAuto();continue;} if(g.fase==='puzzle'&&g.puz.status==='aberto'){ const P=g.puz; E.act({t:'puz_resp',txt:P.resp?P.resp[0]:P.codigo,seq:P.sol,i:P.certa},'local')||E.act({t:'puz_pisar',i:P.grid.findIndex(x=>!x)},'local'); continue;} if(!E.act({t:'continuar'},'local')) break; }
 const g=E.get(); if(g.fim){ const k=g.aventura+':'+g.fim.tipo; vistos[k]=(vistos[k]||0)+1; if(r<3||(g.fim.tipo==='derrota'&&!vistos['ex_'+g.aventura])){ vistos['ex_'+g.aventura]=1; console.log('['+k+'] '+g.fim.txt.slice(0,260)); } } }
console.log(JSON.stringify(vistos));

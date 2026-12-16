// ===== Interface, som e rede =====
'use strict';
{
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}},del(k){try{localStorage.removeItem(k);}catch(e){}}};

// ---------------- Som (gerado na hora, sem arquivos) ----------------
const Som=(()=>{
  let ctx=null, mudo=store.get('rf_mudo')==='1', drone=null;
  const S={};
  S.init=()=>{ if(ctx) return; try{ ctx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ ctx=null; } };
  S.mudo=()=>mudo;
  S.alternar=()=>{ mudo=!mudo; store.set('rf_mudo',mudo?'1':'0'); if(mudo) pararDrone(); else S.ambiente(); return mudo; };
  function ruido(dur,freq,q,vol,t0){ if(!ctx||mudo) return; const t=t0||ctx.currentTime; const n=Math.floor(ctx.sampleRate*dur); const b=ctx.createBuffer(1,n,ctx.sampleRate); const d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
    const s=ctx.createBufferSource(); s.buffer=b; const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq; f.Q.value=q; const g=ctx.createGain(); g.gain.value=vol; s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t); }
  function tom(f1,f2,dur,vol,tipo,t0){ if(!ctx||mudo) return; const t=t0||ctx.currentTime; const o=ctx.createOscillator(); o.type=tipo||'sine'; o.frequency.setValueAtTime(f1,t); o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dur); const g=ctx.createGain(); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.001,t+dur); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t+dur+.02); }
  S.tecla=()=>ruido(.025,1800+Math.random()*900,3,.18);
  S.dado=()=>{ if(!ctx) return; for(let i=0;i<6;i++) ruido(.03,2600+Math.random()*1500,6,.14,ctx.currentTime+i*.06+Math.random()*.02); };
  S.golpe=()=>{ tom(140,45,.16,.35,'triangle'); ruido(.08,600,1,.25); };
  S.erro=()=>{ if(!ctx||mudo) return; const t=ctx.currentTime, n=Math.floor(ctx.sampleRate*.25), b=ctx.createBuffer(1,n,ctx.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/n); const s=ctx.createBufferSource(); s.buffer=b; const f=ctx.createBiquadFilter(); f.type='bandpass'; f.Q.value=1.2; f.frequency.setValueAtTime(900,t); f.frequency.exponentialRampToValueAtTime(300,t+.25); const g=ctx.createGain(); g.gain.value=.22; s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t); };
  S.rugido=()=>{ tom(110,45,.9,.3,'sawtooth'); tom(160,60,.7,.15,'square'); ruido(.8,300,.6,.25); };
  S.carga=()=>{ tom(80,320,1.1,.16,'sawtooth'); ruido(1,500,.5,.08); };
  S.critico=()=>{ S.golpe(); tom(880,1320,.15,.1,'square'); };
  S.quebra=()=>{ ruido(.3,250,.8,.3); tom(220,55,.35,.14,'triangle'); };
  S.magia=()=>{ tom(300,1200,.25,.12,'sine'); tom(450,1800,.25,.06,'triangle'); };
  S.cura=()=>{ if(!ctx) return; [523,659,784].forEach((f,i)=>tom(f,f,.25,.08,'sine',ctx.currentTime+i*.08)); };
  S.vitoria=()=>{ if(!ctx) return; [392,494,587,784].forEach((f,i)=>tom(f,f,.5,.09,'square',ctx.currentTime+i*.12)); };
  S.derrota=()=>{ if(!ctx) return; [330,262,196,131].forEach((f,i)=>tom(f,f*.98,.6,.1,'sawtooth',ctx.currentTime+i*.22)); };
  S.porta=()=>{ tom(80,40,.6,.25,'sawtooth'); ruido(.5,300,1,.15); };
  S.passos=()=>{ if(!ctx||mudo) return; for(let i=0;i<4;i++) ruido(.05,180+(i%2)*60,2,.09,ctx.currentTime+i*.22); };
  S.tique=k=>ruido(.02,2400+Math.min(1000,k*60),8,.13);
  S.trava=()=>{ tom(180,90,.12,.3,'square'); ruido(.08,400,1,.2); };
  S.revela=()=>{ if(!ctx) return; [392,494,587].forEach(f=>tom(f,f,.35,.08,'triangle')); };
  S.roleta=()=>{ if(!ctx) return; for(let i=0;i<12;i++) ruido(.02,3000,8,.12,ctx.currentTime+i*(.04+i*.006)); setTimeout(()=>tom(660,880,.3,.1,'square'),900); };
  S.vez=()=>{ if(!ctx) return; tom(392,392,.18,.09,'square'); tom(523,523,.25,.09,'square',ctx.currentTime+.12); };
  S.vezIni=()=>tom(90,50,.2,.2,'triangle');
  // ---------- trilha gerada (DES-2): base da aventura + tensão (combate, chefe, fúria) + coração com herói caído ----------
  const MENU={base:[55,55.6,82.4],tipo:'sawtooth',filtro:380};
  let T=null;
  function trilhaInit(){ if(T||!ctx) return; const g=ctx.createGain(); g.gain.value=0; const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=380; f.connect(g); g.connect(ctx.destination);
    const lfo=ctx.createOscillator(), lg=ctx.createGain(); lfo.frequency.value=.07; lg.gain.value=120; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    T={g,f,os:[],chave:null,nivel:-9,prox:0,beat:0,motivo:0,coracao:0,caido:false,cfg:null,nota:0}; T.iv=setInterval(agendar,100); }
  function trocarBase(cfg,chave){ const t=ctx.currentTime;
    T.os.forEach(x=>{ try{ x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0,t,.4); x.o.stop(t+2.5); }catch(e){} });
    T.os=cfg.base.map(fr=>{ const o=ctx.createOscillator(); o.type=cfg.tipo||'sawtooth'; o.frequency.value=fr; const g=ctx.createGain(); g.gain.value=0; g.gain.setTargetAtTime(1/cfg.base.length,t,.5); o.connect(g); g.connect(T.f); o.start(); return {o,g}; });
    if(cfg.ondas){ const n=ctx.sampleRate*2, b=ctx.createBuffer(1,n,ctx.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=Math.random()*2-1;
      const src=ctx.createBufferSource(); src.buffer=b; src.loop=true; const g=ctx.createGain(); g.gain.value=0; g.gain.setTargetAtTime(.35,t,.5);
      const lfo=ctx.createOscillator(), lg=ctx.createGain(); lfo.frequency.value=.12; lg.gain.value=.3; lfo.connect(lg); lg.connect(g.gain); src.connect(g); g.connect(T.f); src.start(); lfo.start(); T.os.push({o:src,g},{o:lfo,g:lg}); }
    T.chave=chave; T.cfg=cfg; }
  function motivo(cfg,t0){ const m=cfg.motivo;
    if(m==='sino') tom(1046,1040,2.5,.025,'sine',t0);
    else if(m==='bigorna'){ ruido(.05,2600,8,.06,t0); tom(880,860,.4,.02,'square',t0); }
    else if(m==='gota') tom(1400,700,.08,.035,'sine',t0);
    else if(m==='caixa'){ const ns=[1175,1319,1397,1568]; T.nota=(T.nota+1+Math.floor(Math.random()*2))%4; const fr=ns[T.nota]*(1+(Math.random()-.5)*.012); tom(fr,fr,.5,.03,'sine',t0); } }
  function agendar(){ if(!T||!ctx||mudo) return; const t=ctx.currentTime, ate=t+.3, n=T.nivel;
    const bpm=n===2?96:n===3?120:n>=4?150:0;
    if(bpm){ if(T.prox<t) T.prox=t+.05; while(T.prox<ate){ const k=T.beat++; tom(90,45,.15,k%4===0?.075:.045,'triangle',T.prox); if(n>=3&&k%8===0){ tom(110,104,2.2,.035,'sine',T.prox); tom(165,160,1.6,.015,'sine',T.prox); } T.prox+=60/bpm; } }
    if(n>=1&&T.cfg&&T.cfg.motivo){ if(!T.motivo||T.motivo<t) T.motivo=t+1.5; while(T.motivo<ate){ motivo(T.cfg,T.motivo); T.motivo+=(T.cfg.int||6)*(T.cfg.motivo==='gota'?.7+Math.random()*.6:1); } } else T.motivo=0;
    if(T.caido){ if(!T.coracao||T.coracao<t) T.coracao=t+.05; while(T.coracao<ate){ tom(62,40,.12,.14,'sine',T.coracao); tom(62,40,.12,.1,'sine',T.coracao+.18); T.coracao+=1.1; } } else T.coracao=0; }
  S.clima=G=>{ if(!ctx||mudo) return; trilhaInit();
    let nivel=0, av=null;
    if(G&&G.aventura&&G.fase!=='lobby'&&G.fase!=='roleta'){ av=G.aventura; nivel=1;
      if(G.fase==='fim') nivel=-1;
      else if(G.fase==='combate'&&G.cmb&&!G.cmb.fim){ const b=Object.values(G.ents).find(e=>e.chefe&&e.lado==='ini'&&!e.morto); nivel=b?((b.furia||b.fase2)?4:3):2; } }
    T.caido=nivel>=1&&!!(G&&G.party&&G.party.some(i=>{ const c=G.ents[i]; return c&&c.pv<=0&&!c.morto; }));
    const cfg=nivel===0?MENU:((typeof AVENTURAS!=='undefined'&&AVENTURAS[av]&&AVENTURAS[av].som)||AVENTURAS.cripta.som||MENU), chave=nivel===0?'menu':av;
    if(nivel>=0&&chave!==T.chave) trocarBase(cfg,chave);
    if(nivel!==T.nivel){ const t=ctx.currentTime; T.nivel=nivel;
      T.g.gain.cancelScheduledValues(t); T.g.gain.setValueAtTime(T.g.gain.value,t); T.g.gain.linearRampToValueAtTime(nivel<0?0:nivel>=2?.045:.035,t+(nivel<0?2:1.5));
      T.f.frequency.cancelScheduledValues(t); T.f.frequency.setValueAtTime(T.f.frequency.value,t); T.f.frequency.linearRampToValueAtTime(nivel>=4?900:(T.cfg&&T.cfg.filtro)||380,t+1.5); } };
  S.ambiente=()=>S.clima(typeof UI!=='undefined'?UI.G:null);
  S._trilha=()=>T&&{nivel:T.nivel,chave:T.chave,caido:T.caido,beat:T.beat,ganho:T.g.gain.value,filtro:T.f.frequency.value};
  function pararDrone(){ if(!T) return; const t=ctx.currentTime; T.g.gain.cancelScheduledValues(t); T.g.gain.setValueAtTime(0,t); T.nivel=-9; T.caido=false; }
  return S;
})();

// ---------------- Estado da interface ----------------
const novoPid=()=>'u'+Math.random().toString(36).slice(2,10);
let pid=store.get('rf_pid'); if(!pid){ pid=novoPid(); store.set('rf_pid',pid); }
// Duas abas do mesmo navegador dividem o localStorage: a aba aberta depois ganha um pid próprio (guardado no sessionStorage).
try{ const pa=sessionStorage.getItem('rf_pid_aba'); if(pa) pid=pa; }catch(e){}
try{ const bcAbas=new BroadcastChannel('rf_abas');
  bcAbas.onmessage=e=>{ const m=e.data||{}; if(m.quem===pid) bcAbas.postMessage({uso:pid}); else if(m.uso===pid&&!NET.on){ pid=novoPid(); try{ sessionStorage.setItem('rf_pid_aba',pid); }catch(e){} } };
  bcAbas.postMessage({quem:pid}); }catch(e){}
const UI={filaFalas:[], falando:false, revelando:{}, rolosEst:{}, recem:{}, G:null, nome:store.get('rf_nome')||'', modo:null, host:false, sel:null, assumir:{}, posLivre:{}, ultFx:0, narrId:-1, ordemSel:[], codigo:[0,0,0], salaId:-1, local:{n:0}, digitando:false, verLog:false};
const NET={on:false, epoch:Math.random().toString(36).slice(2,8), seq:0, acts:[], lastN:{}, buf:{}, cur:{e:null,v:-1}, code:null, hb:null, envT:null, peers:[]};

const ent=id=>UI.G&&UI.G.ents[id];
const meuPid=()=>UI.modo==='local'?'local':pid;
function controla(c){ const G=UI.G; if(!G||!c||c.cpu) return false; if(UI.modo==='local') return true; if(c.owner===pid) return true; return UI.host&&!!UI.assumir[c.id]; }

// ---------------- Aplicar ações ----------------
function agir(a){
  Som.init();
  if(UI.host){ if(Engine.act(a,meuPid())) mudou(); else if(a.t==='mover'||a.t==='acao'){ aviso(a.t==='mover'?'Não dá para andar até ali.':'Caminho bloqueado ou fora de alcance.'); pintar(); } }
  else enviarAcao(a);
}
function aviso(txt,bom){ let el=document.getElementById('aviso'); if(!el){ el=document.createElement('div'); el.id='aviso'; el.style.cssText='position:absolute;left:50%;top:44px;transform:translateX(-50%);background:#1a1420ee;color:#ffd9a0;border:1px solid #ffd9a055;padding:6px 12px;font:14px Alegreya,serif;z-index:30;pointer-events:none;border-radius:4px;transition:opacity .4s'; (document.getElementById('palco')||document.body).appendChild(el); } el.textContent=txt; el.style.opacity=1; clearTimeout(el._t); el._t=setTimeout(()=>el.style.opacity=0,1600); if(!bom&&Som.erro) Som.erro(); }
function mudou(){
  const G=Engine.get(); UI.G=G;
  pintar();
  if(UI.host){ agendarAuto(); transmitir(); if(UI.modo==='local') salvar(); }
}
let tAuto=null;
function agendarAuto(){
  if(tAuto||!UI.G) return; const d=Engine.precisaAuto(); if(!d) return;
  tAuto=setTimeout(()=>{ tAuto=null; if(Engine.passoAuto()) mudou(); },d);
}
let tSalvar=null;
function salvar(){ clearTimeout(tSalvar); tSalvar=setTimeout(()=>{ try{ const G=Engine.get(); if(G&&G.fase!=='lobby') store.set('rf_save',JSON.stringify(G)); }catch(e){} },400); }

// ---------------- Rede (adaptador em rede.js: room do artifact ou Supabase) ----------------
function compactar(G){ const c=Object.assign({},G); c.log=G.log.slice(-25); c.fx=G.fx.slice(-12); return c; }
function transmitir(){
  if(!NET.on||!UI.host) return;
  clearTimeout(NET.envT);
  NET.envT=setTimeout(()=>{
    const G=Engine.get(); if(!G) return;
    const s=JSON.stringify(compactar(G)), tam=Rede.pedaco; const partes=[]; for(let i=0;i<s.length;i+=tam) partes.push(s.slice(i,i+tam));
    partes.forEach((d,i)=>Rede.emitir('s',{e:NET.epoch,v:G.v,n:partes.length,i,d}).catch(()=>{}));
  },60);
}
function enviarAcao(a){
  if(!NET.on) return;
  NET.seq++; NET.acts.push({n:NET.seq,e:NET.cur.e,a}); if(NET.acts.length>6) NET.acts.shift();
  // as últimas 6 ações vão juntas: se uma mensagem se perder, a próxima leva de novo (o anfitrião ignora as repetidas)
  (Rede.acoesPorBroadcast?Rede.emitir('a',{pid,acts:NET.acts}):Rede.atualizarPresenca({acts:NET.acts})).catch(()=>{});
}
function aplicarAcoes(quem,acts){
  let mudouAlgo=false;
  (Array.isArray(acts)?acts:[]).forEach(x=>{ if(!x||x.e!==NET.epoch||typeof x.n!=='number') return; if(x.n>(NET.lastN[quem]||0)){ NET.lastN[quem]=x.n; if(Engine.act(x.a,quem)) mudouAlgo=true; } });
  return mudouAlgo;
}
async function abrirSala(host, code){
  await Rede.entrar(code, pid, {pid,nome:UI.nome,host:!!host,acts:[]});
  NET.on=true; NET.code=code; NET.viuHost=false;
  if(host){
    Rede.aoMudarPresenca(ch=>{
      NET.peers=ch.peers; let mudouAlgo=false; const G=Engine.get();
      ch.peers.forEach(p=>{
        if(p.eu) return; const pr=p.dados||{}; if(typeof pr.pid!=='string'||pr.pid===pid) return;
        if(G.fase==='lobby'&&!G.jogadores.find(j=>j.pid===pr.pid)&&typeof pr.nome==='string'){ if(Engine.act({t:'entrar',pid:pr.pid,nome:pr.nome},pid)) mudouAlgo=true; }
        if(aplicarAcoes(pr.pid,pr.acts)) mudouAlgo=true;
        if(Array.isArray(pr.pos)&&pr.pos.length===3){ UI.posLivre[pr.pos[0]]=[+pr.pos[1]||0,+pr.pos[2]||0]; }
      });
      if(ch.entraram.length) transmitir();
      if(mudouAlgo) mudou(); else pintarLobbyRede();
      atualizarCabecalho();
    });
    Rede.aoReceber('a',d=>{ if(!d||typeof d.pid!=='string'||d.pid===pid) return; if(aplicarAcoes(d.pid,d.acts)) mudou(); });
    clearInterval(NET.hb); NET.hb=setInterval(transmitir,2500);
  } else {
    Rede.aoReceber('s',d=>{
      if(!d||typeof d.d!=='string') return;
      const k=d.e+':'+d.v; const b=NET.buf[k]||(NET.buf[k]={n:d.n,p:[]}); b.p[d.i]=d.d;
      if(b.p.filter(x=>x!=null).length===b.n){
        delete NET.buf[k]; Object.keys(NET.buf).forEach(x=>{ if(x.split(':')[0]!==d.e||+x.split(':')[1]<d.v) delete NET.buf[x]; });
        if(d.e!==NET.cur.e||d.v>NET.cur.v){ try{ const G=JSON.parse(b.p.join('')); const novo=d.e!==NET.cur.e; NET.cur={e:d.e,v:d.v}; if(novo){ UI.ultFx=G.fx.length?G.fx[G.fx.length-1].id:0; } UI.G=G; Engine.set(G); pintar(); }catch(e){} }
      }
    });
    Rede.aoMudarPresenca(ch=>{ NET.peers=ch.peers; ch.peers.forEach(p=>{ const pr=p.dados||{}; if(!p.eu&&Array.isArray(pr.pos)&&pr.pos.length===3) UI.posLivre[pr.pos[0]]=[+pr.pos[1]||0,+pr.pos[2]||0]; }); atualizarCabecalho(); verAnfitriao(); });
  }
}
function pintarLobbyRede(){ if(UI.G&&UI.G.fase==='lobby') pintar(); }
// Fora do artifact: lista de quem está na sala (presence) e botão de convite no cabeçalho.
const foraDoArtifact=()=>UI.modo==='online'&&Rede.tipo&&Rede.tipo!=='claude';
function linkConvite(){ const u=new URL(location.href); u.hash=''; u.search='?sala='+encodeURIComponent(NET.code||''); return u.toString(); }
async function copiarConvite(){
  const link=linkConvite();
  try{ await navigator.clipboard.writeText(link); aviso('Convite copiado! Mande o link para os amigos.',true); }
  catch(e){ window.prompt('Copie o convite:',link); }
}
function atualizarCabecalho(){
  const ver=!!(foraDoArtifact()&&NET.on);
  $('header').classList.toggle('online',ver); $('#bConvite').hidden=!ver; const el=$('#pessoas'); el.hidden=!ver; if(!ver){ el.innerHTML=''; return; }
  const ps=NET.peers.map(p=>Object.assign({eu:p.eu},p.dados||{})).filter(p=>typeof p.nome==='string');
  ps.sort((a,b)=>(b.host?1:0)-(a.host?1:0));
  el.innerHTML=ps.map(p=>`<i class="${p.host?'anf':''} ${p.eu?'eu':''}" title="${esc(p.nome)}${p.host?' (anfitrião)':''}${p.eu?' (você)':''}">${esc((p.nome.trim()[0]||'?').toUpperCase())}</i>`).join('');
  el.title='Na sala: '+ps.map(p=>p.nome+(p.host?' (anfitrião)':'')).join(', ');
  el.setAttribute('aria-label',el.title);
}
$('#bConvite').onclick=copiarConvite;
// Cliente: se o anfitrião some da sala, avisa sem travar a tela.
function verAnfitriao(){
  if(UI.host||!NET.on) return;
  const tem=NET.peers.some(p=>!p.eu&&p.dados&&p.dados.host);
  if(tem){ NET.viuHost=true; clearTimeout(NET.tSaiu); mostrarAvisoSala(false); return; }
  if(NET.viuHost&&!NET.tSaiu) NET.tSaiu=setTimeout(()=>{ NET.tSaiu=null; if(NET.on&&!NET.peers.some(p=>!p.eu&&p.dados&&p.dados.host)) mostrarAvisoSala(true); },1500);
}
function mostrarAvisoSala(ver){
  let el=document.getElementById('avisoSala');
  if(!el){ el=document.createElement('div'); el.id='avisoSala'; el.setAttribute('role','alert'); el.hidden=true;
    el.innerHTML='<p><b>O anfitrião saiu.</b> A partida parou aqui. Se ele voltar e criar a sala de novo, é só entrar com o novo código.</p>';
    el.appendChild(botao('Voltar ao menu','pri',sairDaSala)); $('#palco').appendChild(el); }
  el.hidden=!ver;
}
async function sairDaSala(){
  clearInterval(NET.hb); clearTimeout(NET.tSaiu); NET.tSaiu=null;
  Object.assign(NET,{on:false,code:null,peers:[],acts:[],lastN:{},buf:{},cur:{e:null,v:-1},viuHost:false});
  mostrarAvisoSala(false); try{ await Rede.sair(); }catch(e){}
  UI.G=null; UI.modo=null; UI.host=false; UI.assumir={}; UI.posLivre={}; Engine.set(null);
  if(location.search) history.replaceState(null,'',location.pathname);
  atualizarCabecalho(); telaInicial();
}
addEventListener('pagehide',()=>{ if(NET.on) Rede.sair(); });

// ---------------- Telas ----------------
const ctrl=$('#ctrl');
function setNarr(titulo,txt,id){
  if(id===UI.narrId) return; UI.narrId=id;
  $('#narrH').textContent=titulo||''; digitar(txt||'');
}
let tDig=null;
function digitar(bruto){
  clearInterval(tDig); const el=$('#narrT'); el.textContent=''; el.classList.add('dig'); UI.digitando=true; let i=0;
  // deixas [[nome]] no texto disparam ações na cena quando a escrita chega nelas
  const cues=[]; let txt='';
  String(bruto).split(/(\[\[\w+\]\])/).forEach(p=>{ const m=p.match(/^\[\[(\w+)\]\]$/); if(m) cues.push({pos:txt.length,nome:m[1]}); else txt+=p; });
  const disparar=c=>{ Render.cue(c.nome); somCue(c.nome); };
  const dispararAte=n=>{ while(cues.length&&cues[0].pos<=n) disparar(cues.shift()); };
  tDig=setInterval(()=>{ const passo=txt[i]===' '?2:1; i+=passo; el.textContent=txt.slice(0,i); dispararAte(i); if(txt[i-1]&&/\S/.test(txt[i-1])&&i%2===0) Som.tecla(); if(i>=txt.length){ clearInterval(tDig); el.classList.remove('dig'); UI.digitando=false; dispararAte(1e9); } },24);
  el.onclick=()=>{ clearInterval(tDig); el.textContent=txt; el.classList.remove('dig'); UI.digitando=false; dispararAte(1e9); };
}
function somCue(n){ if(n==='surgem') Som.porta(); if(n==='tremor') Som.carga(); if(n==='tochas'||n==='olhos') Som.magia(); if(n==='pulso') Som.golpe(); }
function telaInicial(){
  $('#sub').textContent='masmorras aleatórias';
  $('#narrH').textContent=''; $('#narrT').textContent=''; UI.narrId=-1;
  const temSave=!!store.get('rf_save');
  const online=Rede.disponivel();
  const convite=online?(new URLSearchParams(location.search).get('sala')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4):'';
  if(convite.length===4){ telaConvite(convite); return; }
  ctrl.innerHTML=`
  <div><p class="titulo">Rolagem Final</p><p style="margin:0 0 4px">Masmorras geradas na hora, inspiradas em one-shots de RPG. O jogo é o mestre: gira a roleta das suas classes, narra a aventura, rola os dados dos monstros e cobra caro pelos erros.</p></div>
  <label class="rot" for="iNome">Seu nome de aventureiro</label>
  <input type="text" id="iNome" maxlength="16" placeholder="Ex.: João" value="${esc(UI.nome)}">
  <div class="grade">
    <button class="btn pri" id="bLocal">Mesmo aparelho<small>Passem o celular ou compartilhem a tela</small></button>
    ${online?'<button class="btn" id="bCriar">Criar sala online<small>Seus amigos entram com um código ou link</small></button>':''}
  </div>
  ${online?'<div class="lin"><input type="text" id="iCod" maxlength="4" placeholder="Código" style="max-width:130px;text-transform:uppercase"><button class="btn" id="bEntrar">Entrar na sala</button></div>':''}
  ${temSave?'<button class="btn sec" id="bCont">Continuar a partida salva neste aparelho</button>':''}
  <p class="nota" id="msg"></p>`;
  const lerNome=()=>{ const n=$('#iNome').value.trim().slice(0,16); if(!n){ $('#msg').textContent='Escreva seu nome primeiro.'; $('#iNome').focus(); return null; } UI.nome=n; store.set('rf_nome',n); return n; };
  $('#bLocal').onclick=()=>{ if(!lerNome()) return; Som.init(); Som.ambiente(); UI.modo='local'; UI.host=true; Engine.novo('local','local'); UI.local.n=1; Engine.act({t:'entrar',pid:'L1',nome:UI.nome},'local'); mudou(); };
  ligarBotoesOnline(lerNome);
  if(temSave) $('#bCont').onclick=()=>{ try{ const G=JSON.parse(store.get('rf_save')); Engine.set(G); UI.modo='local'; UI.host=true; UI.local.n=G.jogadores.length; UI.ultFx=G.fx.length?G.fx[G.fx.length-1].id:0; Som.init(); Som.ambiente(); mudou(); }catch(e){ store.del('rf_save'); telaInicial(); } };
}
function ligarBotoesOnline(lerNome){
  if($('#bCriar')) $('#bCriar').onclick=async()=>{ if(!lerNome()) return; Som.init(); Som.ambiente(); $('#msg').textContent='Abrindo a sala...';
    const code=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random()*24)]).join('');
    UI.modo='online'; UI.host=true; Engine.novo('online',pid); Engine.act({t:'entrar',pid,nome:UI.nome},pid);
    try{ await abrirSala(true,code); mudou(); atualizarCabecalho(); }catch(e){ UI.modo=null; UI.host=false; $('#msg').textContent=e.message; } };
  if($('#bEntrar')) $('#bEntrar').onclick=async()=>{ if(!lerNome()) return; const code=$('#iCod').value.trim().toUpperCase(); if(code.length!==4){ $('#msg').textContent='O código tem 4 letras.'; return; } Som.init(); Som.ambiente(); $('#msg').textContent='Conectando...';
    UI.modo='online'; UI.host=false;
    try{ await abrirSala(false,code); NET.code=code; telaAguardando(); atualizarCabecalho(); }catch(e){ UI.modo=null; $('#msg').textContent=e.message; } };
  if($('#iCod')) $('#iCod').onkeydown=e=>{ if(e.key==='Enter') $('#bEntrar').click(); };
}
// Quem abre o link de convite (?sala=CODIGO) cai direto aqui, com o código preenchido.
function telaConvite(code){
  $('#sub').textContent='convite para a sala '+code;
  ctrl.innerHTML=`
  <div><p class="titulo">Rolagem Final</p><p style="margin:0 0 4px">Você foi chamado para uma masmorra. Escreva seu nome e entre na sala.</p></div>
  <div class="caixa"><p class="rot">Sala</p><p class="cod">${esc(code)}</p></div>
  <label class="rot" for="iNome">Seu nome de aventureiro</label>
  <input type="text" id="iNome" maxlength="16" placeholder="Ex.: Maria" value="${esc(UI.nome)}">
  <input type="hidden" id="iCod" value="${esc(code)}">
  <button class="btn pri" id="bEntrar">Entrar na sala<small>O anfitrião começa a partida quando todos chegarem</small></button>
  <button class="btn sec" id="bOutras">Outras opções</button>
  <p class="nota" id="msg"></p>`;
  const lerNome=()=>{ const n=$('#iNome').value.trim().slice(0,16); if(!n){ $('#msg').textContent='Escreva seu nome primeiro.'; $('#iNome').focus(); return null; } UI.nome=n; store.set('rf_nome',n); return n; };
  ligarBotoesOnline(lerNome);
  $('#iNome').onkeydown=e=>{ if(e.key==='Enter') $('#bEntrar').click(); };
  $('#bOutras').onclick=()=>{ history.replaceState(null,'',location.pathname); telaInicial(); };
  if(!UI.nome) $('#iNome').focus();
}
function telaAguardando(){
  $('#sub').textContent='sala '+NET.code;
  ctrl.innerHTML=`<div class="caixa"><p class="rot">Sala</p><p class="cod">${esc(NET.code)}</p><p class="nota" id="notaEsp">Conectado. Esperando o anfitrião aparecer e mandar o estado do jogo...</p></div>`;
  ctrl.appendChild(botao('Voltar ao menu','sec',sairDaSala));
  clearTimeout(NET.tEsp); NET.tEsp=setTimeout(()=>{ const n=document.getElementById('notaEsp'); if(n&&NET.on&&!UI.G) n.textContent='Ninguém abriu esta sala ainda. Confira o código, ou peça ao anfitrião um convite novo.'; },12000);
}

function pintar(){
  const G=UI.G; if(!G){ telaInicial(); return; }
  Engine.set(G);
  if(Desafio.aberto&&!(G.fase==='puzzle'&&G.puz&&G.puz.desafio&&G.puz.status==='aberto'&&G.puz.sub==='jogando'&&G.puz.rodada===Desafio.rodada)) Desafio.fechar();
  // efeitos novos
  const novos=G.fx.filter(f=>f.id>UI.ultFx); if(G.fx.length) UI.ultFx=Math.max(UI.ultFx,G.fx[G.fx.length-1].id);
  // sala nova limpa posições livres
  if(G.sala&&G.sala.id!==UI.salaId){ UI.salaId=G.sala.id; UI.posLivre={}; UI.filaFalas=[]; UI.ordemSel=[]; UI.codigo=[0,0,0]; }
  const alvos=alvosValidos();
  Render.sync(G,{posLivre:UI.posLivre,alvos,mov:movInfo(G)});
  novos.forEach(f=>{ Render.fx(f,G); efeitoUI(f); });
  if(G.narr) setNarr(G.narr.titulo,G.narr.txt,G.narr.id);
  $('#sub').textContent=(G.aventura&&G.fase!=='lobby'&&G.fase!=='roleta'?AVENTURAS[G.aventura].nome:G.modo==='online'?'sala '+(NET.code||''):'mesmo aparelho')+(G.fase==='combate'&&G.cmb?' · rodada '+G.cmb.rodada:'');
  $('#bLog').hidden=!(G.log&&G.log.length);
  pintarParty(); pintarIni(); anunciarVez(G); Som.clima(G);
  const f={lobby:pLobby,roleta:pRoleta,cena:pCena,combate:pCombate,puzzle:pPuzzle,decisao:pDecisao,investigacao:pInvestigacao,fim:pFim}[G.fase];
  ctrl.innerHTML=''; if(f) f(G);
  if(UI.verLog) abrirLog();
}
// DES-1: anúncio de vez (faixa no palco, som, anel e vibração)
function anunciarVez(G){
  const T=G.fase==='combate'&&G.cmb&&!G.cmb.fim&&G.cmb.turno, c=T&&G.ents[T.id];
  Render.marcarVez(c?c.id:null, c&&c.lado, c&&c.raio);
  if(!c){ UI.ultVez=null; return; }
  const chave=G.cmb.rodada+':'+c.id; if(chave===UI.ultVez) return; UI.ultVez=chave;
  if(c.lado!=='jog'){ if(c.lado==='ini'||c.lado==='ali_t') Som.vezIni(); return; }
  Som.vez(); if(c.cpu||c.pv<=0) return;
  const humanos=G.party.map(i=>G.ents[i]).filter(x=>x&&!x.cpu&&!x.morto).length;
  const meu=UI.modo==='local'?humanos<=1:c.owner===pid;
  const tit=UI.modo==='local'&&humanos>1?'Passe para '+c.nome:meu?'Sua vez!':'Vez de '+c.nome;
  const r=Retrato.de(c.id,'neutro',G);
  const mostrar=(n)=>{ if(UI.ultVez!==chave) return; if((Render.cine||Render.trans)&&n<10){ setTimeout(()=>mostrar(n+1),300); return; }
    const el=$('#vez'); el.innerHTML=(r?`<img src="${r.img}" alt="">`:'')+`<div><b>${esc(tit)}</b><small>${esc(RACAS[c.raca].nome+' '+CLASSES[c.classe].nome)} · PV ${c.pv}/${c.pvMax}</small></div>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(UI.vezT); UI.vezT=setTimeout(()=>el.classList.remove('on'),1700); };
  mostrar(0);
  if(meu&&UI.modo!=='local'){ try{ navigator.vibrate&&navigator.vibrate(60); }catch(e){}
    if(document.hidden&&!UI.piscaT){ const t0=document.title; let k=0; UI.piscaT=setInterval(()=>{ document.title=(k++%2)?t0:'▶ Sua vez'; },900);
      document.addEventListener('visibilitychange',function f(){ if(!document.hidden){ clearInterval(UI.piscaT); UI.piscaT=null; document.title=t0; document.removeEventListener('visibilitychange',f); } }); } }
}
function efeitoUI(f){
  if(f.t==='mover'){ Som.passos&&Som.passos(); return; }
  if(['atk','flecha','mag','area','cura'].includes(f.t)){ const w=Render.filaAte-performance.now(); if(w>30&&!f._esp){ f._esp=1; setTimeout(()=>efeitoUI(f),w); return; } }
  if(f.t==='atk'||f.t==='flecha'){ setTimeout(()=>f.hit?(f.crit?Som.critico():Som.golpe()):Som.erro(),200); }
  if(f.t==='mag'){ Som.magia(); }
  if(f.t==='area'){ Som.magia(); setTimeout(Som.golpe,250); }
  if(f.t==='cura') Som.cura();
  if(f.t==='d20') mostrarDado(f.v,f.txt);
  if(f.t==='roleta'&&UI.G&&UI.G.fase==='roleta'){ UI.revelando[f.b]=performance.now(); UI.rolosEst[f.b]={}; animarRolos(); }
  if(f.t==='vitoria'||f.t==='resolvido') Som.vitoria();
  if(f.t==='combate') Som.porta();
  if(f.t==='armadilha') Som.erro();
  if(f.t==='fase2') Som.derrota();
  if(f.t==='fala'){ UI.filaFalas.push(f); if(UI.filaFalas.length>4) UI.filaFalas.splice(0,UI.filaFalas.length-4); proximaFala(); }
  if(f.t==='carga') Som.carga();
  if(f.t==='furia') Som.rugido();
  if(f.t==='surge') Som.porta();
  if(f.t==='interrompe') Som.vitoria();
  if(f.t==='morre'){ const e=ent(f.b); if(e&&e.lado==='jog') Som.derrota(); else setTimeout(Som.quebra,150); }
}
// ---------- diálogos com retrato ----------
let tFala=null, tFalaFim=null;
function proximaFala(){
  if(UI.falando) return;
  const f=UI.filaFalas[0]; if(!f){ $('#fala').hidden=true; return; }
  if(UI.revelando[f.quem]){ setTimeout(proximaFala,400); return; }
  const r=Retrato.de(f.quem,f.exp,UI.G); if(!r){ UI.filaFalas.shift(); proximaFala(); return; }
  UI.filaFalas.shift(); UI.falando=true;
  const box=$('#fala'), nm=$('#falaNome'), tx=$('#falaTxt');
  $('#falaImg').src=r.img; nm.textContent=r.nome; const e=UI.G&&UI.G.ents[f.quem];
  nm.className=String(f.quem).indexOf('npc:')===0?'npc':(e&&e.lado==='ini'?'ini':'');
  box.hidden=false; box.style.animation='none'; void box.offsetWidth; box.style.animation='';
  let i=0; const txt=String(f.txt); tx.textContent='';
  const fechar=()=>{ clearTimeout(tFalaFim); clearInterval(tFala); UI.falando=false; if(!UI.filaFalas.length) box.hidden=true; proximaFala(); };
  const fim=()=>{ clearInterval(tFala); tx.textContent=txt; clearTimeout(tFalaFim); tFalaFim=setTimeout(fechar,1200+txt.length*28); };
  clearInterval(tFala); tFala=setInterval(()=>{ i++; tx.textContent=txt.slice(0,i); if(i%3===0) Som.tecla(); if(i>=txt.length) fim(); },18);
  box.onclick=()=>{ if(tx.textContent.length<txt.length) fim(); else fechar(); };
}
let tDado=null;
function mostrarDado(v,txt){
  Som.dado(); const el=$('#dado'), n=$('#dadoN'); $('#dadoL').textContent=txt||''; el.classList.add('on'); let k=0;
  clearInterval(tDado); tDado=setInterval(()=>{ k++; n.textContent=k<9?String(1+Math.floor(Math.random()*20)):String(v); if(k>=9){ clearInterval(tDado); setTimeout(()=>el.classList.remove('on'),1100); } },60);
}
function pintarParty(){
  const G=UI.G, el=$('#party');
  if(!G.party.length||G.fase==='lobby'){ el.innerHTML=''; return; }
  const vez=G.cmb&&G.cmb.turno&&G.cmb.turno.id;
  el.innerHTML=G.party.map(id=>{ const c=G.ents[id]; if(!c) return ''; const p=Math.max(0,c.pv)/c.pvMax*100; const cls=c.morto?'morto':c.pv<=0?'caido':'';
    if(UI.revelando[id]) return `<button class="chip" data-id="${esc(id)}"><b>${esc(c.nome)}</b><em>???</em><span class="bar"><i style="width:100%"></i></span></button>`;
    return `<button class="chip ${cls} ${vez===id?'vez':''}" data-id="${esc(id)}"><b>${esc(c.nome)}</b><em>${esc(RACAS[c.raca].nome)} ${esc(CLASSES[c.classe].nome)} · ${c.morto?'morto':c.pv<=0?'caído':Math.max(0,c.pv)+'/'+c.pvMax}</em><span class="bar"><i style="width:${p.toFixed(0)}%"></i></span></button>`; }).join('');
  el.querySelectorAll('.chip').forEach(b=>b.onclick=()=>ficha(b.dataset.id));
}
function pintarIni(){
  const G=UI.G, el=$('#ini');
  if(G.fase!=='combate'||!G.cmb){ el.hidden=true; return; }
  el.hidden=false;
  el.innerHTML=G.cmb.ordem.map(id=>{ const e=G.ents[id]; if(!e) return ''; return `<span class="${e.lado==='ini'?'i':''} ${G.cmb.turno&&G.cmb.turno.id===id?'v':''} ${e.morto?'x':''} ${e.cond&&e.cond.carga&&!e.morto?'c':''}">${esc(e.nome.split(',')[0])}${e.cond&&e.cond.carga&&!e.morto?' · carregando':''}</span>`; }).join('');
  const v=el.querySelector('.v'); if(v) v.scrollIntoView({inline:'center',block:'nearest'});
}
function ficha(id){
  const c=ent(id); if(!c) return; const cl=CLASSES[c.classe], ra=RACAS[c.raca];
  const acoes=Engine.acoesDe?CLASSES[c.classe].acoes:[];
  const rec=Object.keys(c.rec).filter(k=>k!=='implacavel').map(k=>({surto:'Surto de Ação',folego:'Retomar Fôlego',maos:'Cura pelas Mãos',furia:'Fúria',inspiracao:'Inspiração',sopro:'Sopro',repreensao:'Repreensão',canalizar:'Canalizar Divindade'}[k]||k)+': '+c.rec[k]).join(' · ');
  const slots=Object.keys(c.slots).map(l=>'nível '+l+': '+c.slots[l]+'/'+c.slotsMax[l]).join(' · ');
  $('#modalIn').innerHTML=`<p class="rot">${esc(ra.nome)} ${esc(cl.nome)} · nível 3</p><h2 style="font:700 24px var(--px);margin:0 0 6px">${esc(c.nome)}</h2>
  <p style="margin:0">PV <b>${Math.max(0,c.pv)}/${c.pvMax}</b> · CA <b>${c.ca}</b> · Dados de vida ${c.dv}/3 · ${esc(cl.arma.nome)} ${esc(cl.arma.dado)}</p>
  <div class="attrs">${ATTRS.map(a=>`<span>${a.toUpperCase()}<b>${c.at[a]}</b>${c.mod[a]>=0?'+':''}${c.mod[a]}</span>`).join('')}</div>
  <p><b>Raça:</b> ${esc(ra.traco)}</p><p><b>Classe:</b> ${esc(cl.traco)}</p>
  ${slots?`<p><b>Espaços de magia:</b> ${esc(slots)}</p>`:''}${rec?`<p><b>Recursos:</b> ${esc(rec)}</p>`:''}
  <p class="rot" style="margin-top:10px">Ações</p><div class="log">${acoes.concat(['sopro','repreensao','heroica','fadas'].filter(k=>c.rec[k]!==undefined)).map(k=>{ const a=Engine.ACOES[k]; return `<div><b>${esc(a.nome)}</b> <span class="info">(${a.tipo==='bonus'?'ação bônus':a.tipo==='livre'?'livre':'ação'})</span> — ${esc(a.desc(c))}</div>`; }).join('')}</div>
  <p style="margin-top:14px"><button class="btn pri" id="bFecha">Fechar</button></p>`;
  $('#modal').classList.add('on'); $('#bFecha').onclick=fecharModal;
}
function fecharModal(){ $('#modal').classList.remove('on'); UI.verLog=false; }
$('#modal').addEventListener('click',e=>{ if(e.target.id==='modal') fecharModal(); });
function abrirLog(){
  const G=UI.G; if(!G) return; UI.verLog=true;
  $('#modalIn').innerHTML=`<h2 style="font:700 20px var(--px);margin:0 0 8px">Registro de dados</h2><div class="log">${G.log.slice().reverse().map(l=>`<div class="${esc(l.k)}">${esc(l.txt)}</div>`).join('')}</div><p style="margin-top:14px"><button class="btn pri" id="bFecha">Fechar</button></p>`;
  $('#modal').classList.add('on'); $('#bFecha').onclick=fecharModal;
}
$('#bLog').onclick=abrirLog;
$('#bSom').onclick=()=>{ Som.init(); const m=Som.alternar(); $('#bSom').textContent='Som: '+(m?'desligado':'ligado'); };
$('#bSom').textContent='Som: '+(Som.mudo()?'desligado':'ligado');

const botao=(txt,cls,fn,extra)=>{ const b=document.createElement('button'); b.className='btn '+(cls||''); b.innerHTML=txt; if(extra&&extra.disabled) b.disabled=true; b.onclick=fn; return b; };
const bloco=html=>{ const d=document.createElement('div'); d.innerHTML=html; return d; };
function continuar(){ const b=botao('Continuar ▸','pri',()=>agir({t:'continuar'})); b.style.justifySelf='start'; ctrl.appendChild(b); }

// ---------- lobby ----------
function pLobby(G){
  const souHost=UI.host;
  if(G.modo==='online'){
    if(Rede.tipo==='claude') ctrl.appendChild(bloco(`<div class="caixa"><p class="rot">Código da sala</p><p class="cod">${esc(NET.code||'')}</p><p class="nota">Seus amigos abrem este mesmo link (logados no Claude), tocam em "Entrar na sala" e digitam o código.</p></div>`));
    else { const cx=bloco(`<div class="caixa"><p class="rot">Código da sala</p><p class="cod">${esc(NET.code||'')}</p><p class="nota">Mande o convite: quem abrir o link cai direto na sala. Também dá para entrar digitando o código na tela inicial.</p></div>`);
      const bc=botao('Copiar convite','pri',copiarConvite); bc.id='bConviteLobby'; bc.style.marginTop='8px'; cx.firstChild.appendChild(bc); ctrl.appendChild(cx); }
  } else {
    setNarr('Quem vai descer?','Adicione os nomes de todo mundo que vai jogar neste aparelho. Cada um vai girar a própria roleta.',-5);
  }
  const lista=bloco(`<p class="rot">Aventureiros (${G.jogadores.length}/6)</p>`); const lg=document.createElement('div'); lg.className='grade';
  G.jogadores.forEach(j=>{ const anf=j.pid===G.host||(G.modo==='local'&&j.pid==='L1'); const b=botao(esc(j.nome)+`<small>${j.cpu?'CPU, joga sozinho':anf?'anfitrião':'jogador'}</small>`,'',()=>{ if(UI.host&&!anf) agir({t:'remover',pid:j.pid}); },{disabled:!UI.host||anf}); if(UI.host&&!anf) b.title='Tocar para remover'; lg.appendChild(b); });
  lista.appendChild(lg); ctrl.appendChild(lista);
  if(UI.host&&G.jogadores.length<6) ctrl.appendChild(botao('Adicionar jogador CPU<small>O computador controla o personagem: luta, investiga e decide sozinho</small>','',()=>agir({t:'add_cpu'})));
  if(UI.host&&G.jogadores.length>1) ctrl.appendChild(bloco('<p class="nota">Toque num nome para remover.</p>'));
  if(G.modo==='local'&&G.jogadores.length<6){
    const d=bloco(`<div class="lin"><input type="text" id="iNovo" maxlength="16" placeholder="Nome do próximo jogador" style="flex:1;min-width:160px"><button class="btn" id="bAdd">Adicionar</button></div>`); ctrl.appendChild(d);
    const add=()=>{ const n=$('#iNovo').value.trim(); if(!n) return; UI.local.n++; agir({t:'entrar',pid:'L'+UI.local.n,nome:n}); };
    $('#bAdd').onclick=add; $('#iNovo').onkeydown=e=>{ if(e.key==='Enter') add(); };
  }
  if(souHost){
    const dif=bloco(`<p class="rot">Dificuldade</p>`); const lin=document.createElement('div'); lin.className='lin';
    Object.keys(Engine.DIF).forEach(k=>lin.appendChild(botao(Engine.DIF[k].nome+(G.dif===k?' ✓':''),G.dif===k?'pri':'',()=>agir({t:'dif',d:k}))));
    dif.appendChild(lin); ctrl.appendChild(dif);
    ctrl.appendChild(botao('Girar a roleta ▸','pri',()=>agir({t:'iniciar'}),{disabled:!G.jogadores.length}));
  } else ctrl.appendChild(bloco('<p class="nota">Esperando o anfitrião começar.</p>'));
}
// ---------- roleta ----------
const reduzMov=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } };
const NOMES_RACA=Object.keys(RACAS), NOMES_CLASSE=Object.keys(CLASSES);
function tempos(stop){ const t=[]; let x=stop, g=260; while(x>0){ t.unshift(x); x-=g; g=Math.max(50,g/1.18); } return t; }
function rolo(c, tipo, el){
  const stop=reduzMov()?(tipo==='raca'?250:400):(tipo==='raca'?1400:2200);
  const ts=tempos(stop), lista=tipo==='raca'?NOMES_RACA:NOMES_CLASSE, fim=lista.indexOf(tipo==='raca'?c.raca:c.classe);
  const n=ts.filter(t=>t<=el).length, idx=((fim-(ts.length-n))%lista.length+lista.length)%lista.length;
  return {nome:(tipo==='raca'?RACAS:CLASSES)[lista[idx]].nome, n, parado:el>=stop, stop};
}
let rafRolos=null;
function animarRolos(){
  if(rafRolos) return;
  const passo=()=>{
    rafRolos=null; const agora=performance.now(); let ativo=false;
    Object.keys(UI.revelando).forEach(id=>{
      const c=ent(id); if(!c){ delete UI.revelando[id]; return; }
      const el=agora-UI.revelando[id], st=UI.rolosEst[id]||(UI.rolosEst[id]={});
      ['raca','classe'].forEach(tp=>{
        const r=rolo(c,tp,el), box=document.querySelector('.rolo[data-c="'+id+'"][data-r="'+tp+'"]');
        if(st[tp]!==r.n){ if(!r.parado) Som.tique(r.n); st[tp]=r.n; }
        if(r.parado&&!st['t'+tp]){ st['t'+tp]=true; Som.trava(); if(box) box.classList.add('trava'); }
        if(box){ box.querySelector('b').textContent=r.nome; }
      });
      const fimTot=reduzMov()?450:2300;
      if(el>=fimTot){ delete UI.revelando[id]; UI.recem[id]=agora; Som.revela(); setTimeout(()=>{ if(UI.G) pintar(); },10); }
      else ativo=true;
    });
    if(ativo) rafRolos=requestAnimationFrame(passo);
  };
  rafRolos=requestAnimationFrame(passo);
}
function pRoleta(G){
  const cards=document.createElement('div'); cards.className='cards';
  G.jogadores.forEach(j=>{
    const c=j.charId&&G.ents[j.charId]; const meu=!j.cpu&&(UI.modo==='local'||j.pid===pid);
    const d=document.createElement('div'); d.className='caixa card';
    const tagCpu=j.cpu?' <span style="font:400 13px var(--px);color:var(--mut)">CPU</span>':'';
    const girando=c&&UI.revelando[c.id];
    if(girando){
      d.innerHTML=`<h3>${esc(j.nome)}${tagCpu}</h3><div class="rolos"><div class="rolo" data-c="${esc(c.id)}" data-r="raca"><span>Raça</span><b>...</b></div><div class="rolo" data-c="${esc(c.id)}" data-r="classe"><span>Classe</span><b>...</b></div></div><p class="nota">A roleta está girando...</p>`;
      const st=UI.rolosEst[c.id]||{}; ['raca','classe'].forEach(tp=>{ if(st['t'+tp]) d.querySelector('.rolo[data-r="'+tp+'"]').classList.add('trava','parado'); });
    } else if(c){ const cl=CLASSES[c.classe], ra=RACAS[c.raca]; const novo=UI.recem[c.id]&&performance.now()-UI.recem[c.id]<1500;
      d.innerHTML=`<h3>${esc(j.nome)}${tagCpu}</h3><p class="cl">${esc(ra.nome)} ${esc(cl.nome)}</p><p>PV ${c.pvMax} · CA ${c.ca} · ${esc(cl.arma.nome)}</p><div class="attrs${novo?' surge':''}">${ATTRS.map(a=>`<span>${a.toUpperCase()}<b>${c.at[a]}</b></span>`).join('')}</div><p>${esc(ra.traco)}</p><p>${esc(cl.traco)}</p>`;
    } else d.innerHTML=`<h3>${esc(j.nome)}${tagCpu}</h3><p class="cl">?</p><p>${j.cpu?'Esperando a vez na roleta...':'Ainda não girou a roleta.'}</p>`;
    if(meu&&j.giros<2&&!girando) d.appendChild(botao(j.giros?'Girar de novo (última chance)':'Girar a roleta',j.giros?'':'pri',()=>agir({t:'girar',pid:UI.modo==='local'?j.pid:undefined})));
    if(c&&!girando) d.appendChild(botao('Ver ficha completa','sec',()=>ficha(c.id)));
    cards.appendChild(d);
  });
  ctrl.appendChild(cards);
  if(Object.keys(UI.revelando).length) animarRolos();
  if(UI.host) ctrl.appendChild(botao('Descer à masmorra ▸','pri',()=>agir({t:'comecar'}),{disabled:!G.jogadores.every(j=>j.charId)||Object.keys(UI.revelando).length>0}));
  else ctrl.appendChild(bloco('<p class="nota">Quando todos girarem, o anfitrião abre a masmorra.</p>'));
}
// ---------- cena ----------
function pCena(G){ continuar(); if(G.pend&&G.pend.t==='combate') ctrl.appendChild(bloco('<p class="nota">Toque no chão para andar com seu personagem.</p>')); }
// ---------- combate ----------
function alvosValidos(){
  const G=UI.G; if(!G||G.fase!=='combate'||!UI.sel) return [];
  const a=Engine.ACOES[UI.sel]; const c=ent(G.cmb.turno.id); if(!a||!c) return [];
  return Object.values(G.ents).filter(e=>{
    if(e.morto) return false;
    if(a.alvo==='obj') return !!e.objeto;
    if(a.semObjeto&&e.objeto) return false;
    if(a.alvo==='ini') return e.lado==='ini';
    if(a.alvo==='ali') return e.lado==='jog';
    if(a.alvo==='ali_outro') return e.lado==='jog'&&e.id!==c.id&&e.pv>0;
    if(a.alvo==='caido') return e.lado==='jog'&&e.pv<=0;
    return false; }).filter(e=>Engine.alcancavel(c,UI.sel,e)).map(e=>e.id);
}
Render.aoTocarAtor=id=>{ const G=UI.G; const e=G&&G.ents[id]; if(e&&e.lado==='ini'&&e.cond&&e.cond.mira){ Render.verMira={id,ate:performance.now()+3000}; Render.sync(G,{posLivre:UI.posLivre,alvos:alvosValidos(),mov:movInfo(G)}); setTimeout(()=>{ if(UI.G) Render.sync(UI.G,{posLivre:UI.posLivre,alvos:alvosValidos(),mov:movInfo(UI.G)}); },3100); } if(!G||!UI.sel) { if(e&&!e.classe) return; ficha(id); return; } const al=alvosValidos(); if(al.includes(id)){ const k=UI.sel; UI.sel=null; agir({t:'acao',char:G.cmb.turno.id,acao:k,alvo:id}); } };
function movInfo(G){
  if(!G||G.fase!=='combate'||!G.cmb||G.cmb.fim||G.cmb.auto) return null;
  const T=G.cmb.turno, c=T&&G.ents[T.id]; if(!c||c.lado!=='jog'||c.cpu||!controla(c)) return null;
  return T.mov>.3?{id:c.id,r:T.mov}:null;
}
const mFmt=v=>(Math.round(v*1.5*10)/10).toFixed(1).replace('.',',')+' m';
Render.aoTocarChao=(x,z)=>{
  const G=UI.G;
  if(G&&G.fase==='combate'){ const mi=movInfo(G); if(!mi) return; UI.sel=null; agir({t:'mover',char:mi.id,x:+x.toFixed(2),z:+z.toFixed(2)}); return; }
  if(!G||G.fase==='roleta'||G.fase==='lobby') return;
  const meu=UI.modo==='local'?(UI.selLocal||G.party[0]):(G.party.find(id=>G.ents[id]&&G.ents[id].owner===pid));
  if(!meu) return; UI.posLivre[meu]=[x,z]; Render.sync(G,{posLivre:UI.posLivre,alvos:[]});
  if(NET.on) Rede.atualizarPresenca({pos:[meu,+x.toFixed(2),+z.toFixed(2)]}).catch(()=>{});
};
Render.aoTocarPlaca=i=>{ const G=UI.G; if(G&&G.fase==='puzzle'&&G.puz.tipo==='luzes'&&G.puz.status==='aberto') agir({t:'puz_pisar',i}); };
function pCombate(G){
  const C=G.cmb;
  if(C.fim==='vitoria'){ continuar(); return; }
  const c=ent(C.turno.id); if(!c) return;
  if(c.lado!=='jog'||C.auto){ ctrl.appendChild(bloco(`<p class="rot">${c.lado==='jog'?esc(c.nome)+(c.pv<=0?' está caído e rola contra a morte...':c.cpu?' (CPU) está pensando...':' não pode agir...'):'Vez de '+esc(c.nome.split(',')[0])+'...'}</p>`)); UI.sel=null; return; }
  if(!controla(c)){
    ctrl.appendChild(bloco(`<p class="rot">Vez de ${esc(c.nome)} (${esc(CLASSES[c.classe].nome)}). Esperando a jogada...</p>`));
    if(UI.host&&G.modo==='online') ctrl.appendChild(botao('Assumir este turno (jogador ausente)','sec',()=>{ UI.assumir[c.id]=true; pintar(); }));
    UI.sel=null; return;
  }
  UI.selLocal=c.id;
  const T=C.turno;
  const nMira=Object.values(G.ents).filter(x=>x.lado==='ini'&&!x.morto&&x.cond&&x.cond.mira===c.id).length;
  ctrl.appendChild(bloco(`<p class="rot">Sua vez: <b style="color:var(--ink)">${esc(c.nome)}</b> · ${esc(RACAS[c.raca].nome)} ${esc(CLASSES[c.classe].nome)} · PV ${c.pv}/${c.pvMax} · CA ${c.ca}${Object.keys(c.slots).length?' · magias '+Object.keys(c.slots).map(l=>c.slots[l]).join('/'):''} · ${T.acao?'ação usada':'ação livre'}${T.bonus?', bônus usado':''}${nMira?` · <b style="color:#ff7a6a">⚔ miram em você: ${nMira}</b>`:''}</p><p class="rot" style="color:#7fd6ff">Movimento: <b>${mFmt(T.mov)}</b> de ${mFmt(Engine.velocidade(c))} · toque no chão dentro do círculo para andar</p>`));
  if(UI.sel){
    const k=UI.sel, a=Engine.ACOES[k]; const al=alvosValidos();
    ctrl.appendChild(bloco(`<p class="rot">${esc(a.nome)}: escolha o alvo (toque no nome em cima da cabeça ou aqui)</p>`));
    const g=document.createElement('div'); g.className='grade';
    al.forEach(id=>{ const e=ent(id); const d=e===c?'':' · '+mFmt(Engine.metros(c,e)/1.5)+(Engine.emAlcance(c,k,e)?'':' (anda até lá)'); g.appendChild(botao(esc(e.nome.split(',')[0])+`<small>PV ${Math.max(0,e.pv)}/${e.pvMax}${e.lado==='ini'?' · CA '+e.ca:''}${d}${(k==='atacar'||k==='imprudente')&&e.lado==='ini'&&Engine.furtivoEm(c,e)?' · furtivo ✓':''}</small>`,'',()=>{ UI.sel=null; agir({t:'acao',char:c.id,acao:k,alvo:id}); })); });
    ctrl.appendChild(g);
    if(!al.length) ctrl.appendChild(bloco('<p class="nota">Nenhum alvo ao alcance. Ande mais perto ou use Disparada.</p>'));
    ctrl.appendChild(botao('Voltar','sec',()=>{ UI.sel=null; pintar(); }));
    return;
  }
  const g=document.createElement('div'); g.className='grade';
  Engine.acoesDe(c).forEach(k=>{
    const a=Engine.ACOES[k]; const pode=Engine.podeUsar(c,k);
    let custo=a.tipo==='bonus'?'Bônus':a.tipo==='livre'?'Livre':'Ação';
    if(a.slot) custo+=' · magia'; if(a.rec&&k!=='maos') custo+=' · '+c.rec[a.rec]+'x';
    const bt=botao(esc(a.nome)+`<small>${esc(custo)} — ${esc(a.desc(c))}</small>`,'',()=>{ if(a.alvo){ UI.sel=k; pintar(); } else agir({t:'acao',char:c.id,acao:k}); },{disabled:!pode});
    if(a.racial||k==='sopro'||k==='repreensao'){ bt.style.borderColor=c.pele; bt.style.borderStyle='dashed'; }
    g.appendChild(bt);
  });
  ctrl.appendChild(g);
  const nada=!Engine.acoesDe(c).some(k=>Engine.podeUsar(c,k));
  ctrl.appendChild(botao(nada?'Encerrar turno ▸':'Encerrar turno',nada?'':'sec',()=>{ UI.sel=null; agir({t:'fim_turno',char:c.id}); }));
  if(nada&&T.mov>.5) ctrl.appendChild(bloco('<p class="nota">Ainda dá para andar '+mFmt(T.mov)+' antes de encerrar (recuar, se proteger atrás de um aliado...).</p>'));
}
// ---------- desafios de tempo (mini-games) ----------
// Roda só no aparelho de quem encara o desafio; numa camada própria para o cronômetro não reiniciar a cada pintura.
const Desafio=(()=>{
  const D={aberto:false, rodada:0}; let el=null, timer=null, raf=null, tecla=null, toques=[];
  D.fechar=()=>{ D.aberto=false; clearInterval(timer); cancelAnimationFrame(raf); toques.forEach(clearTimeout); toques=[]; if(tecla) window.removeEventListener('keydown',tecla); tecla=null; if(el){ el.remove(); el=null; } };
  function enviar(extra){ const r=D.rodada; D.fechar(); agir(Object.assign({t:'puz_desafio',rodada:r},extra)); }
  function relogio(seg,fim){ const t0=performance.now(), bar=el.querySelector('.tempo i'), num=el.querySelector('.tempo b'); let ult=-1;
    timer=setInterval(()=>{ const rest=seg-(performance.now()-t0)/1000, f=rest/seg; bar.style.width=Math.max(0,f*100)+'%'; bar.classList.toggle('pouco',f<.25); const s=Math.max(0,Math.ceil(rest)); if(s!==ult){ ult=s; num.textContent=s+' s'; if(s<=5&&s>0) Som.tique(10-s); } if(rest<=0){ clearInterval(timer); fim(); } },100); }
  function base(titulo,dica){
    el=document.createElement('div'); el.id='desafio'; el.setAttribute('role','dialog'); el.setAttribute('aria-label',titulo);
    el.innerHTML=`<div class="dz"><p class="rot">${esc(titulo)}</p><p class="nota">${esc(dica)}</p><div class="tempo"><i></i><b></b></div><div class="corpo"></div></div>`;
    document.body.appendChild(el); return el.querySelector('.corpo');
  }
  function contas(P){
    const c=base(P.titulo,'Acerte '+P.minimo+' de '+P.n+' contas antes da areia acabar.'); const resp=[]; let txt='';
    c.innerHTML='<p class="prog"></p><p class="conta"></p><p class="digito"></p><div class="teclado"></div>';
    const pinta=()=>{ c.querySelector('.conta').textContent=P.qs[resp.length].txt+' = ?'; c.querySelector('.digito').textContent=txt||'_'; c.querySelector('.prog').innerHTML=P.qs.map((q,i)=>i<resp.length?(resp[i]===q.r?'<b class="ok">✓</b>':'<b class="mal">✗</b>'):i===resp.length?'<b>●</b>':'<b>○</b>').join(' '); };
    const ok=()=>{ if(!txt) return; resp.push(+txt); txt=''; Som.tecla(); if(resp.length>=P.n){ enviar({resp}); return; } pinta(); };
    const dig=d=>{ if(txt.length<4){ txt+=d; Som.tecla(); pinta(); } };
    const ap=()=>{ txt=txt.slice(0,-1); pinta(); };
    const tec=c.querySelector('.teclado');
    ['1','2','3','4','5','6','7','8','9','⌫','0','OK'].forEach(k=>{ const b=botao(k,k==='OK'?'pri':'',()=>k==='OK'?ok():k==='⌫'?ap():dig(k)); b.setAttribute('aria-label',k==='⌫'?'Apagar':k==='OK'?'Confirmar':k); tec.appendChild(b); });
    tecla=e=>{ if(/^[0-9]$/.test(e.key)) dig(e.key); else if(e.key==='Backspace') ap(); else if(e.key==='Enter') ok(); else return; e.preventDefault(); };
    window.addEventListener('keydown',tecla);
    pinta(); relogio(P.limite,()=>{ const r=resp.slice(); if(txt) r.push(+txt); while(r.length<P.n) r.push(null); enviar({resp:r}); });
  }
  function memoria(P){
    const c=base(P.titulo,'Observe as runas acenderem e repita a ordem.'); const ent=[]; let pode=false;
    c.innerHTML='<p class="fase">Observe...</p><div class="runas4"></div><p class="prog"></p>';
    const bs=P.runas.map((n,k)=>{ const b=botao(esc(n),'runa',()=>{ if(!pode) return; acende(k,180); ent.push(k); Som.tecla();
      const i=ent.length-1; c.querySelector('.prog').textContent=ent.length+' de '+P.seq.length;
      if(ent[i]!==P.seq[i]){ Som.erro(); pode=false; setTimeout(()=>enviar({seq:ent}),300); } else if(ent.length===P.seq.length){ pode=false; setTimeout(()=>enviar({seq:ent}),250); } });
      b.style.setProperty('--cor',Render.RUNA_CORES[k]); b.disabled=true; c.querySelector('.runas4').appendChild(b); return b; });
    function acende(k,ms){ bs[k].classList.add('acesa'); toques.push(setTimeout(()=>bs[k].classList.remove('acesa'),ms)); }
    P.seq.forEach((r,k)=>toques.push(setTimeout(()=>{ acende(r,550); Som.tique(r*3); },700+k*800)));
    toques.push(setTimeout(()=>{ pode=true; bs.forEach(b=>b.disabled=false); c.querySelector('.fase').textContent='Agora repita! ('+P.seq.length+' runas)'; c.querySelector('.prog').textContent='0 de '+P.seq.length; relogio(P.limite,()=>enviar({seq:ent})); },700+P.seq.length*800+200));
    el.querySelector('.tempo b').textContent='';
  }
  function reflexo(P){
    const c=base(P.titulo,'Toque em AGORA quando o marcador estiver na faixa verde. Precisa de '+P.minimo+' acertos em '+P.n+'.'); let acertos=0, feitos=0, zona=.5, trava=0;
    c.innerHTML='<div class="trilho"><b class="zona"></b><i class="cursor"></i></div><p class="prog"></p>';
    const z=c.querySelector('.zona'), cur=c.querySelector('.cursor'), prog=c.querySelector('.prog'), marcas=[];
    const novaZona=()=>{ zona=.12+Math.random()*.76; z.style.left=((zona-P.zona/2)*100)+'%'; z.style.width=(P.zona*100)+'%'; };
    const pintaProg=()=>{ prog.innerHTML=Array.from({length:P.n},(_,i)=>i<feitos?(marcas[i]?'<b class="ok">✓</b>':'<b class="mal">✗</b>'):'<b>○</b>').join(' '); };
    const t0=performance.now(); let x=0;
    const passo=t=>{ const f=((t-t0)/1000*P.vel)%2; x=f<1?f:2-f; cur.style.left=(x*100)+'%'; raf=requestAnimationFrame(passo); };
    const agora=()=>{ if(performance.now()<trava||feitos>=P.n) return; trava=performance.now()+350; const hit=Math.abs(x-zona)<=P.zona/2; marcas.push(hit); feitos++; if(hit){ acertos++; Som.golpe(); } else Som.erro(); pintaProg(); if(feitos>=P.n||acertos>=P.minimo||P.n-feitos<P.minimo-acertos){ setTimeout(()=>enviar({acertos}),350); return; } novaZona(); };
    const b=botao('AGORA!','pri agora',agora); c.appendChild(b);
    tecla=e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); agora(); } }; window.addEventListener('keydown',tecla);
    novaZona(); pintaProg(); raf=requestAnimationFrame(passo); relogio(P.limite,()=>enviar({acertos}));
  }
  D.abrir=P=>{ if(D.aberto&&D.rodada===P.rodada) return; D.fechar(); D.aberto=true; D.rodada=P.rodada; Som.init();
    if(P.tipo==='contas') contas(P); else if(P.tipo==='memoria') memoria(P); else reflexo(P); };
  return D;
})();
function pDesafio(G){
  const P=G.puz, c=G.ents[P.desafiante]; if(!c) return;
  const ord=Object.keys(P.rolls).sort((a,b)=>P.rolls[b]-P.rolls[a]);
  ctrl.appendChild(bloco(`<p class="rot">Tentativas restantes: ${P.max-P.tentativas}</p><p class="nota">Iniciativa: ${ord.map(id=>esc(G.ents[id].nome)+' <b>'+P.rolls[id]+'</b>'+(id===P.desafiante?' ★':'')).join(' · ')}</p>`));
  const meu=controla(c);
  if(P.sub==='pronto'){
    if(c.cpu){ ctrl.appendChild(bloco(`<p class="nota">${esc(c.nome)} (CPU) se concentra e tenta...</p>`)); return; }
    if(!meu){ ctrl.appendChild(bloco(`<p class="nota">Esperando ${esc(c.nome)} começar o desafio. Torçam!</p>`)); return; }
    const tempo=P.tipo==='memoria'?'Você vê a sequência e tem '+P.limite+' s para repetir.':'Você tem '+P.limite+' s.';
    ctrl.appendChild(bloco(`<p class="rot">${UI.modo==='local'&&G.party.length>1?'Passe o aparelho para ':'Sua vez, '}<b style="color:var(--ink)">${esc(c.nome)}</b></p><p class="nota">${tempo} Quando tocar em começar, o tempo corre.</p>`));
    const b=botao('Começar o desafio ▸','pri',()=>agir({t:'puz_comecar'})); b.style.justifySelf='start'; ctrl.appendChild(b); return;
  }
  if(meu){ if(!Desafio.aberto) Desafio.abrir(P); ctrl.appendChild(bloco(`<p class="nota">${esc(c.nome)} está no desafio!</p>`)); }
  else ctrl.appendChild(bloco(`<p class="nota">${esc(c.nome)} está no desafio agora. ⏳ Olhem a sala e torçam!</p>`));
}
// ---------- puzzle ----------
function pPuzzle(G){
  const P=G.puz;
  if(P.status!=='aberto'){ continuar(); return; }
  if(P.desafio){ pDesafio(G); return; }
  const info=bloco(`<p class="rot">${P.tipo==='luzes'?'Pisadas: '+P.cliques+' (choques depois de '+P.limite+')':'Tentativas restantes: '+(P.max-P.tentativas)}</p>${P.dicas.map(d=>`<p class="dica">Pista: ${esc(d)}</p>`).join('')}`);
  ctrl.appendChild(info);
  if(P.tipo==='enigma'){
    const d=bloco(`<div class="lin"><input type="text" id="iResp" maxlength="30" placeholder="Sua resposta" style="flex:1;min-width:160px"><button class="btn pri" id="bResp">Responder</button></div>`); ctrl.appendChild(d);
    const env=()=>{ const v=$('#iResp').value.trim(); if(v) agir({t:'puz_resp',txt:v}); }; $('#bResp').onclick=env; $('#iResp').onkeydown=e=>{ if(e.key==='Enter') env(); };
  }
  if(P.tipo==='codigo'){
    const d=document.createElement('div'); d.className='lin';
    [0,1,2].forEach(i=>{ const r=document.createElement('div'); r.className='roda';
      r.appendChild(botao('▲','',()=>{ UI.codigo[i]=(UI.codigo[i]+1)%10; pintar(); })); const b=document.createElement('b'); b.textContent=UI.codigo[i]; r.appendChild(b); r.appendChild(botao('▼','',()=>{ UI.codigo[i]=(UI.codigo[i]+9)%10; pintar(); })); d.appendChild(r); });
    d.appendChild(botao('Tentar o código','pri',()=>agir({t:'puz_resp',txt:UI.codigo.join('')}))); ctrl.appendChild(d);
  }
  if(P.tipo==='ordem'){
    ctrl.appendChild(bloco(`<p class="seq">${UI.ordemSel.length?UI.ordemSel.map(esc).join(' → '):'Toque nas estátuas na ordem'}</p>`));
    const d=document.createElement('div'); d.className='lin';
    P.simbolos.forEach(s=>d.appendChild(botao(esc(s),'',()=>{ if(UI.ordemSel.length<4&&!UI.ordemSel.includes(s)){ UI.ordemSel.push(s); pintar(); } },{disabled:UI.ordemSel.includes(s)})));
    ctrl.appendChild(d);
    const l2=document.createElement('div'); l2.className='lin';
    l2.appendChild(botao('Limpar','sec',()=>{ UI.ordemSel=[]; pintar(); }));
    l2.appendChild(botao('Girar as estátuas','pri',()=>{ const s=UI.ordemSel.slice(); UI.ordemSel=[]; agir({t:'puz_resp',seq:s}); },{disabled:UI.ordemSel.length!==4}));
    ctrl.appendChild(l2);
  }
  if(P.tipo==='luzes'){
    const d=document.createElement('div'); d.className='pz9';
    P.grid.forEach((on,i)=>{ const b=document.createElement('button'); b.className=on?'on':''; b.textContent=on?'✦':'·'; b.setAttribute('aria-label','Runa '+(i+1)+(on?' acesa':' apagada')); b.onclick=()=>agir({t:'puz_pisar',i}); d.appendChild(b); });
    ctrl.appendChild(d); ctrl.appendChild(bloco('<p class="nota">Também dá para tocar nas placas no chão da sala.</p>'));
  }
  if(P.tipo==='portas'){
    const d=document.createElement('div'); d.className='grade';
    P.portas.forEach((p,i)=>d.appendChild(botao('Abrir a porta '+esc(p.nome)+`<small>"${esc(p.txt)}"</small>`,'',()=>agir({t:'puz_resp',i}),{disabled:p.tentada})));
    ctrl.appendChild(d);
  }
  // investigar
  const inv=G.party.map(id=>G.ents[id]).filter(c=>c&&Engine.dePe(c)&&!P.investigou[c.id]&&controla(c));
  if(inv.length&&P.dicasPossiveis.length){
    const d=bloco(`<p class="rot">Investigar (teste de Inteligência, uma vez por aventureiro)</p>`); const l=document.createElement('div'); l.className='lin';
    inv.forEach(c=>l.appendChild(botao('Investigar: '+esc(c.nome),'sec',()=>agir({t:'puz_invest',char:c.id}))));
    d.appendChild(l); ctrl.appendChild(d);
  }
}
// ---------- decisão ----------
function pDecisao(G){
  const D=G.dec, d=DECISOES[D.id];
  if(d.caderno) ctrl.appendChild(bloco(caderno(G)));
  if(D.sub==='votando'){
    const vivos=G.party.map(id=>G.ents[id]).filter(c=>c&&Engine.dePe(c));
    ctrl.appendChild(bloco(`<p class="rot">Conselho da mesa: cada um vota em segredo. Vence a maioria; no empate, a maior iniciativa. Quem rolou mais alto no lado vencedor executa a escolha, e se o grupo não for unânime o teste leva −2.</p><div class="log">${vivos.map(c=>`<div>${esc(c.nome)}${c.cpu?' <span class="info">(CPU)</span>':''}: ${D.votos[c.id]!==undefined?'<b>votou ✓</b>':'<span class="info">pensando...</span>'}</div>`).join('')}</div>`));
    const pend=vivos.filter(c=>D.votos[c.id]===undefined&&controla(c));
    if(pend.length){
      const c=pend[0];
      ctrl.appendChild(bloco(`<p class="rot">${UI.modo==='local'&&pend.length+vivos.filter(x=>D.votos[x.id]!==undefined).length>1?'Passe o aparelho para ':'Seu voto, '}<b style="color:var(--ink)">${esc(c.nome)}</b>${UI.modo==='local'?' (os outros não olham!)':''}</p>`));
      const g=document.createElement('div'); g.className='grade';
      d.opcoes.forEach((o,i)=>g.appendChild(botao(esc(o.txt),'',()=>agir({t:'dec_votar',char:c.id,i}))));
      ctrl.appendChild(g);
    } else {
      const meu=vivos.find(c=>!c.cpu&&(c.owner===pid)&&D.votos[c.id]!==undefined);
      if(meu&&UI.modo!=='local') ctrl.appendChild(bloco(`<p class="nota">Seu voto: ${esc(d.opcoes[D.votos[meu.id]].txt)}. Esperando os outros...</p>`));
      if(UI.host&&G.modo==='online'){ const aus=vivos.filter(c=>!c.cpu&&D.votos[c.id]===undefined&&!controla(c)); aus.forEach(c=>ctrl.appendChild(botao('Votar no lugar de '+esc(c.nome)+' (ausente)','sec',()=>{ UI.assumir[c.id]=true; pintar(); }))); }
    }
    return;
  }
  continuar();
}
// ---------- investigação em grupo ----------
const sinalM=n=>(n>=0?'+':'')+n;
function caderno(G){
  const c=(G.flags&&G.flags.caderno)||[];
  return `<p class="rot">Caderno de provas (${c.length})</p><div class="log">${c.length?c.map(x=>'<div>• '+esc(x)+'</div>').join(''):'<div class="info">Nenhuma prova ainda.</div>'}${G.flags&&G.flags.pista_falsa?'<div class="info">• Um bilhete com o nome de Ramiro (será verdade?)</div>':''}</div>`;
}
function pInvestigacao(G){
  const V=G.inv, I=INVESTIGACOES[V.id];
  const vivos=G.party.map(id=>G.ents[id]).filter(c=>c&&Engine.dePe(c));
  const dono=i=>{ const id=Object.keys(V.escolhas).find(k=>V.escolhas[k]===i); return id&&G.ents[id]; };
  if(V.sub==='escolhendo'){
    ctrl.appendChild(bloco(`<p class="rot">Cada um examina um ponto diferente e faz o teste indicado. As CPUs ficam com os pontos que sobrarem.</p><div class="log">${I.pontos.map((p,i)=>{ const d=dono(i); return `<div>${esc(p.nome)} <span class="info">(${ATTR_NOME[p.attr]}, CD ${p.cd})</span>${d?' — <b>'+esc(d.nome)+'</b>':''}</div>`; }).join('')}</div>`));
    const pend=vivos.filter(c=>!c.cpu&&V.escolhas[c.id]===undefined&&controla(c));
    if(pend.length){
      const c=pend[0];
      ctrl.appendChild(bloco(`<p class="rot">${UI.modo==='local'&&vivos.filter(x=>!x.cpu).length>1?'Vez de ':'Onde você vai olhar, '}<b style="color:var(--ink)">${esc(c.nome)}</b>? <span class="info">(For ${sinalM(c.mod.for)}, Int ${sinalM(c.mod.int)}, Sab ${sinalM(c.mod.sab)})</span></p>`));
      const g=document.createElement('div'); g.className='grade';
      I.pontos.forEach((p,i)=>{ if(!dono(i)) g.appendChild(botao(esc(p.nome)+' <span class="info">'+ATTR_NOME[p.attr].slice(0,3)+' CD '+p.cd+'</span>','',()=>agir({t:'inv_escolher',char:c.id,i}))); });
      ctrl.appendChild(g);
    } else {
      ctrl.appendChild(bloco('<p class="nota">Esperando os outros escolherem...</p>'));
      if(UI.host&&G.modo==='online'){ vivos.filter(c=>!c.cpu&&V.escolhas[c.id]===undefined&&!controla(c)).forEach(c=>ctrl.appendChild(botao('Escolher no lugar de '+esc(c.nome)+' (ausente)','sec',()=>{ UI.assumir[c.id]=true; pintar(); }))); }
    }
    return;
  }
  ctrl.appendChild(bloco(caderno(G)));
  if(V.sub==='votando'){
    ctrl.appendChild(bloco(`<p class="rot">Votação da causa: cada um vota em segredo; vence a maioria.</p><div class="log">${vivos.map(c=>`<div>${esc(c.nome)}${c.cpu?' <span class="info">(CPU)</span>':''}: ${V.votos[c.id]!==undefined?'<b>votou ✓</b>':'<span class="info">pensando...</span>'}</div>`).join('')}</div>`));
    const pend=vivos.filter(c=>!c.cpu&&V.votos[c.id]===undefined&&controla(c));
    if(pend.length){
      const c=pend[0];
      ctrl.appendChild(bloco(`<p class="rot">${UI.modo==='local'&&vivos.filter(x=>!x.cpu).length>1?'Passe o aparelho para ':'Seu voto, '}<b style="color:var(--ink)">${esc(c.nome)}</b></p>`));
      const g=document.createElement('div'); g.className='grade';
      I.respostas.forEach((r,i)=>g.appendChild(botao(esc(r),'',()=>agir({t:'inv_votar',char:c.id,i}))));
      ctrl.appendChild(g);
    } else if(UI.host&&G.modo==='online'){ vivos.filter(c=>!c.cpu&&V.votos[c.id]===undefined&&!controla(c)).forEach(c=>ctrl.appendChild(botao('Votar no lugar de '+esc(c.nome)+' (ausente)','sec',()=>{ UI.assumir[c.id]=true; pintar(); }))); }
    return;
  }
  continuar();
}
// ---------- fim ----------
function pFim(G){
  const ps=G.party.map(id=>G.ents[id]).filter(Boolean);
  const F=G.fim||{}, T=F.titulos||{}, B=F.brinde;
  ctrl.appendChild(bloco(`<table class="st"><thead><tr><th>Herói</th><th>Dano</th><th>Cura</th><th>Abates</th><th>Quedas</th></tr></thead><tbody>${ps.map(c=>`<tr><td>${B&&B.venc===c.id?'🍺 ':''}${esc(c.nome)} <span class="info" style="color:var(--mut)">${esc(CLASSES[c.classe].nome)}${c.morto?' †':''}</span>${T[c.id]?`<br><span class="tfim">${esc(T[c.id])}</span>`:''}</td><td>${c.stats.dano}</td><td>${c.stats.cura}</td><td>${c.stats.abates}</td><td>${c.stats.quedas}</td></tr>`).join('')}</tbody></table>`));
  if(B) pBrinde(G,ps,B);
  if(UI.host){ const l=document.createElement('div'); l.className='lin'; l.appendChild(botao('Nova run ▸','pri',()=>agir({t:'nova_run'}))); l.appendChild(botao('Voltar ao lobby','sec',()=>agir({t:'lobby'}))); ctrl.appendChild(l); }
  else ctrl.appendChild(bloco('<p class="nota">O anfitrião pode começar uma nova run.</p>'));
  if(UI.modo==='local') ctrl.appendChild(botao('Sair para o menu','sec',()=>{ store.del('rf_save'); UI.G=null; UI.modo=null; Engine.set(null); location.hash=''; telaInicial(); }));
}

function pBrinde(G,ps,B){
  if(B.venc){ const v=G.ents[B.venc]; ctrl.appendChild(bloco(`<p class="rot">Brinde da taverna</p><p class="brinde">🍺 <b>${esc(v.nome)}</b> é o Herói da Noite (${B.n} voto${B.n>1?'s':''}).</p>`)); return; }
  const pend=ps.filter(c=>B.votos[c.id]===undefined&&controla(c));
  const falta=ps.filter(c=>B.votos[c.id]===undefined).length;
  let h=`<p class="rot">Brinde da taverna: quem foi o herói da noite? <span class="info">(faltam ${falta} voto${falta>1?'s':''}; não vale votar em si)</span></p>`;
  if(pend.length){ const c=pend[0]; h+=`<p class="rot">${UI.modo==='local'&&falta>1?'Passe o aparelho para ':'Seu voto, '}<b style="color:var(--ink)">${esc(c.nome)}</b></p>`; ctrl.appendChild(bloco(h));
    const g=document.createElement('div'); g.className='grade'; ps.filter(o=>o.id!==c.id).forEach(o=>g.appendChild(botao(esc(o.nome)+(F_T(G,o)?' · '+esc(F_T(G,o)):''),'',()=>agir({t:'brinde_votar',char:c.id,alvo:o.id})))); ctrl.appendChild(g); }
  else { ctrl.appendChild(bloco(h+'<p class="nota">Esperando os outros erguerem o caneco...</p>'));
    if(UI.host&&G.modo==='online') ps.filter(c=>!c.cpu&&B.votos[c.id]===undefined&&!controla(c)).forEach(c=>ctrl.appendChild(botao('Votar no lugar de '+esc(c.nome)+' (ausente)','sec',()=>{ UI.assumir[c.id]=true; pintar(); }))); }
}
const F_T=(G,o)=>G.fim&&G.fim.titulos&&G.fim.titulos[o.id];

// ---------------- início ----------------
Render.init($('#palco'),$('#ov'));
// sala decorativa no menu
{ const demo=novoEstado('local','local'); demo.sala={id:-9,tipo:'roleta',seed:7,av:'cripta'}; Render.sync(demo,{}); }
telaInicial();
document.addEventListener('pointerdown',()=>{ Som.init(); },{once:true});
window.RF={Engine,UI,agir,pintar,pid:()=>pid,Som};
}

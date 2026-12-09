// ===== Rede: adaptador da sala online =====
// Dentro do artifact do Claude usa a capacidade "room" (window.claude.use('room')).
// Fora dele usa o Supabase Realtime (Broadcast + Presence, sem banco), configurado em config.js.
// Interface: entrar(codigo, pid, dados), emitir(topico, payload), aoReceber(topico, fn),
// atualizarPresenca(dados), aoMudarPresenca(fn), sair().
'use strict';
window.Rede=(()=>{
  const SB_JS='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  const cfg=()=>window.RF_CONFIG||{};
  const noArtifact=()=>!!(window.claude&&typeof window.claude.use==='function');
  const temSupabase=()=>{ const c=cfg(); return !!(c.SUPABASE_URL&&c.SUPABASE_KEY); };
  const espera=(ms,v)=>new Promise(r=>setTimeout(()=>r(v),ms));

  // tipo: 'claude' | 'supabase' | null. pedaco: tamanho máximo de cada pedaço do estado.
  // acoesPorBroadcast: no Supabase as ações dos clientes vão por broadcast ('a'), porque o presence tem limite de frequência.
  const R={tipo:null, pedaco:1800, acoesPorBroadcast:false, peers:[]};
  let impl=null, ouvintes={}, presOuv=[];

  R.noArtifact=noArtifact;
  R.disponivel=()=>noArtifact()||temSupabase();
  R.conectado=()=>!!impl;

  function disparar(t,d){ (ouvintes[t]||[]).forEach(f=>{ try{ f(d); }catch(e){ console.error(e); } }); }
  function avisarPresenca(peers,entraram,sairam){ R.peers=peers; presOuv.forEach(f=>{ try{ f({peers,entraram,sairam}); }catch(e){ console.error(e); } }); }

  // ---------- room do artifact ----------
  async function entrarClaude(codigo,pid,dados){
    let room=null;
    try{ room=await Promise.race([window.claude.use('room'),espera(20000,null)]); }catch(e){ room=null; }
    if(!room) throw new Error('A sala online não está disponível nesta visualização. Use o modo "mesmo aparelho", ou abra o jogo pelo link do Claude com a sua conta.');
    const sala=await room.join('rf-'+codigo);
    const topicos={};
    const ouvir=t=>{ if(topicos[t]) return; topicos[t]=true; sala.on(t,m=>disparar(t,m&&m.data)); };
    await sala.presence(dados).catch(()=>{});
    sala.onPeers(ch=>{
      // "eu" = esta mesma aba (sameTab); isMe pode ser outra aba da mesma conta.
      const peers=(ch.peers||[]).map(p=>({id:p.peer, eu:!!p.sameTab, dados:p.presence||{}}));
      avisarPresenca(peers,(ch.joined||[]).map(j=>j.peer),(ch.left||[]).map(j=>j.peer));
    });
    return {
      ouvir,
      emitir:(t,d)=>sala.emit(t,d),
      presenca:d=>sala.presence(d),
      sair:async()=>{ try{ if(typeof sala.leave==='function') await sala.leave(); else await sala.presence({host:null,acts:null,pos:null}); }catch(e){} }
    };
  }

  // ---------- Supabase Realtime ----------
  let carregando=null, cliente=null;
  function carregarSupabase(){
    if(window.supabase&&window.supabase.createClient) return Promise.resolve();
    if(carregando) return carregando;
    carregando=new Promise((ok,erro)=>{
      const s=document.createElement('script'); s.src=SB_JS; s.async=true;
      s.onload=()=>ok(); s.onerror=()=>{ carregando=null; s.remove(); erro(new Error('Não deu para carregar a sala online. Confira a internet e tente de novo.')); };
      document.head.appendChild(s);
    });
    return carregando;
  }
  async function entrarSupabase(codigo,pid,dados){
    await carregarSupabase();
    const c=cfg();
    if(!cliente) cliente=window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const ch=cliente.channel('rf-'+codigo,{config:{broadcast:{self:false},presence:{key:pid,enabled:true}}});
    const meu=Object.assign({},dados); let antes=new Set(); let ativo=true;
    ch.on('broadcast',{event:'*'},m=>disparar(m.event,m.payload));
    ch.on('presence',{event:'sync'},()=>{
      const st=ch.presenceState();
      const peers=Object.keys(st).map(k=>{ const metas=st[k]||[]; const d=Object.assign({},metas[metas.length-1]||{}); delete d.presence_ref; return {id:k, eu:k===pid, dados:d}; });
      const agora=new Set(peers.map(p=>p.id));
      const entraram=peers.filter(p=>!p.eu&&!antes.has(p.id)).map(p=>p.id);
      const sairam=[...antes].filter(k=>!agora.has(k));
      antes=agora; avisarPresenca(peers,entraram,sairam);
    });
    await new Promise((ok,erro)=>{
      let pronto=false;
      const t=setTimeout(()=>{ if(!pronto){ pronto=true; cliente.removeChannel(ch); erro(new Error('A sala online não respondeu. Confira a internet e tente de novo.')); } },15000);
      ch.subscribe(st=>{
        // a cada (re)conexão o presence é enviado de novo
        if(st==='SUBSCRIBED'){ if(ativo) ch.track(meu).catch(()=>{}); if(!pronto){ pronto=true; clearTimeout(t); ok(); } }
        else if((st==='CHANNEL_ERROR'||st==='TIMED_OUT')&&!pronto){ pronto=true; clearTimeout(t); cliente.removeChannel(ch); erro(new Error('Não deu para entrar na sala online agora. Tente de novo em instantes.')); }
      });
    });
    return {
      ouvir:()=>{},
      emitir:(t,d)=>ch.send({type:'broadcast',event:t,payload:d}).then(r=>{ if(r!=='ok') throw new Error(r); }),
      presenca:d=>{ for(const k in d){ if(d[k]===null) delete meu[k]; else meu[k]=d[k]; } return ch.track(meu); },
      sair:async()=>{ ativo=false; try{ await ch.untrack(); }catch(e){} try{ await cliente.removeChannel(ch); }catch(e){} }
    };
  }

  // ---------- interface pública ----------
  R.entrar=async(codigo,pid,dados)=>{
    if(impl) await R.sair();
    codigo=String(codigo).toLowerCase();
    if(noArtifact()){ impl=await entrarClaude(codigo,pid,dados); R.tipo='claude'; R.pedaco=1800; R.acoesPorBroadcast=false; }
    else if(temSupabase()){ impl=await entrarSupabase(codigo,pid,dados); R.tipo='supabase'; R.pedaco=60000; R.acoesPorBroadcast=true; }
    else throw new Error('A sala online não está configurada neste site. Use o modo "mesmo aparelho".');
    Object.keys(ouvintes).forEach(t=>impl.ouvir(t));
  };
  R.emitir=(t,d)=>impl?Promise.resolve().then(()=>impl.emitir(t,d)):Promise.reject(new Error('fora da sala'));
  R.aoReceber=(t,fn)=>{ (ouvintes[t]=ouvintes[t]||[]).push(fn); if(impl) impl.ouvir(t); };
  R.atualizarPresenca=d=>impl?Promise.resolve().then(()=>impl.presenca(d)):Promise.reject(new Error('fora da sala'));
  // quem chega depois do primeiro "sync" recebe na hora o último estado conhecido
  R.aoMudarPresenca=fn=>{ presOuv.push(fn); if(impl&&R.peers.length){ const ps=R.peers; setTimeout(()=>{ if(presOuv.includes(fn)) try{ fn({peers:ps,entraram:[],sairam:[]}); }catch(e){ console.error(e); } },0); } };
  R.sair=async()=>{ const i=impl; impl=null; ouvintes={}; presOuv=[]; R.peers=[]; R.tipo=null; if(i) await i.sair(); };
  return R;
})();

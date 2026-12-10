# Rolagem Final

Jogo de masmorra cooperativo de João para jogar com os amigos, inspirado em D&D 5e e em one-shots. **O próprio jogo é o mestre**: narra com efeito de máquina de escrever, rola os dados e controla os monstros. Responda sempre em português do Brasil.

## Pilares (não quebrar)
1. Jogar com amigos: 3 a 5 pessoas no mesmo aparelho, sala online por código, ou CPUs completando o grupo.
2. Roguelike de one-shots: cada run sorteia aventura, puzzles e decisões.
3. Roleta de raça e classe, nível 3, SRD 5e simplificado.
4. **Difícil de propósito** (meta: cerca de 50% de vitória no Difícil).
5. 3D low-poly, câmera inclinada por cima, pensado primeiro para o celular.
6. Custo zero. Textos originais: nunca copiar one-shots publicadas.

## Onde ele roda
- **Site próprio (principal):** https://joaoweos.github.io/rolagem-final/ — GitHub Pages, publicado pelo workflow `.github/workflows/deploy.yml` a cada push na `main` (sobe só a pasta `game/`). Para publicar: commit + push na `main` e esperar o check "deploy" ficar verde (cerca de 1 minuto). O Pages está com origem "GitHub Actions" (Settings › Pages).
- **Artifact no app Claude (continua funcionando):** slug `69080a4a-d8cb-44e2-995f-0d192a890d0a` (https://claude.ai/artifact/DyFAASeLdaZJgQjhwe42nm). Para atualizar, os arquivos de `game/` são republicados numa conversa do app Claude. Limites do artifact: scripts só de cdnjs/jsdelivr/unpkg, sem fetch/WebSocket externos, mensagens da sala até 4 KiB.
- O modo "mesmo aparelho" funciona em qualquer navegador, sem rede.

## Sala online (`game/rede.js`)
Adaptador único: `Rede.entrar(codigo, pid, dados)`, `emitir(topico, payload)`, `aoReceber(topico, fn)`, `atualizarPresenca(dados)`, `aoMudarPresenca(fn)`, `sair()`.
- Se `window.claude` existe (artifact): usa `window.claude.use('room')`. Estado em pedaços de 1800 caracteres; ações dos clientes vão pela presence (`acts`).
- Senão, se `game/config.js` tem URL e chave: usa **Supabase Realtime** (Broadcast + Presence, sem banco e sem tabelas). Canal `rf-<codigo>` com `broadcast {self:false}` e `presence {key: pid}`. Estado em pedaços de 60 mil caracteres (o estado tem uns 8 KB, então vai numa mensagem). Ações dos clientes vão por broadcast no evento `'a'` (`{pid, acts}`), porque a presence tem limite de frequência. supabase-js 2.120.0 carregado do jsdelivr só quando alguém entra numa sala.
- Sem nenhum dos dois, os botões online somem e só aparece "mesmo aparelho".
- Protocolo (igual nos dois): o anfitrião roda o `Engine` e transmite `G` no tópico `'s'` com `epoch` e versão; o cliente manda as últimas 6 ações numeradas e o anfitrião ignora as repetidas (`NET.lastN`). Batimento a cada 2,5 s.
- Fora do artifact: lista de quem está na sala (presence) e botão "Copiar convite" no cabeçalho (`<claude-people>`/`<claude-share>` só aparecem no artifact). O link `?sala=CODIGO` abre direto em "Entrar na sala". Se o anfitrião sai, o cliente vê "O anfitrião saiu" e pode voltar ao menu.
- O nome é o digitado na tela inicial; o pid fica em `localStorage` (`rf_pid`). Se outra aba do mesmo navegador já usa o mesmo pid, a aba nova ganha um próprio (`sessionStorage` `rf_pid_aba`).

### Configurar o Supabase
- Projeto `rolagem-final` (ref `uuqhioxibixmpjonjybx`, região sa-east-1, plano gratuito, organização JFweos). Nada de tabelas: só o Realtime, com canais públicos permitidos (Realtime Settings › Channel Restrictions deixa canais públicos).
- `game/config.js` tem `SUPABASE_URL` e `SUPABASE_KEY` = chave **publishable** (`sb_publishable_...`). Ela é pública por natureza. **Nunca** colocar a `service_role` nem outra chave secreta no repositório.
- Para trocar de projeto: pegar URL e chave publishable em Project Settings › API Keys e editar `config.js`.
- Limites do gratuito: 200 conexões simultâneas, 100 mensagens/s, presence 20/s, payload de broadcast até 256 KB.
- Projetos gratuitos pausam depois de uns 7 dias sem uso: se a sala online parar de conectar, reativar o projeto no painel do Supabase.

## Arquitetura (`game/`)
- `index.html` — layout e CSS; carrega Three.js r128 do cdnjs e os scripts abaixo.
- `data.js` — `RACAS`, `CLASSES`, `INIMIGOS` (com `falas`, `furiaTxt`, `vel`/`raio`/`alc`), `FALAS`, `ENIGMAS`, `AVENTURAS` (cripta, forja, mare, casamento), `PERSONAGENS` (fichas de NPCs e inimigos novos: retrato e modelo 3D), `INVESTIGACOES` (salas de investigação em grupo), `DECISOES`, `PUZZLE_TXT`, `prova()`, `epilogo()`.
- `engine.js` — motor autoritativo do anfitrião. Estado `G`; `Engine.act(acao, pid)`; turnos automáticos via `Engine.precisaAuto()`/`Engine.passoAuto()`. Combate (ações, IA de inimigos/aliados/CPUs, fúria, cargas, fase 2, objetos de arena), movimento (rota em grade com Dijkstra, 1 unidade = 1,5 m, 9 m por turno), puzzles (`enigma`, `ordem`, `luzes`, `portas`, `codigo`) e desafios de tempo (`contas`, `memoria`, `reflexo`: a maior iniciativa escolhe quem joga; `puz_comecar`/`puz_desafio`; CPU resolve por chance; cada run tem um desafio e um puzzle clássico), decisões com votação e flags, investigação em grupo (nó `investigacao`: `inv_escolher`/`inv_votar`, provas no caderno), puzzles fixos e com texto da aventura (`av.puzzles`, `av.puzzleTxt`), `montarRun` (`G.forcarAv` força a aventura, só para testes).
- `render.js` — cena Three.js nítida (antialias, devicePixelRatio até 2 com teto de ~2,1 megapixels), modelos low-poly (bonecos de blocos com cabeça grande e quinas em degrau; texturas em pixel `texPadrao` em tons de cinza que multiplicam a cor da peça, rosto desenhado em pixel `texRosto`; traços visuais de raça e classe em `VIS_RACA`/`VIS_CLASSE`, só aparência), salas variadas sorteadas pela semente da run (piso, paredes, colunas, adereços por aventura), mini cutscenes (`Render.cinema`, com fila `filaCine` para não perder cenas durante a transição: chegada na entrada, puzzle, decisão, descanso, vitória e derrota; passagem abrindo depois do puzzle; chefe surgindo e morrendo; herói morrendo; cenas das decisões em `adereçoDecisao`/`REACAO`, com Pip, Tobias, Marina, mineiros, cultistas e a dragoa reagindo ao voto; decisões novas usam `cenaDados`/`reagirDados`, montadas a partir de `DECISOES[id].cena`, `PERSONAGENS` e `AVENTURAS[id].cenario`, no formato de `.claude/skills/criar-one-shot-rolagem-final/references/cenas.md`), transições, efeitos (`Render.fx`), marcações de narração (`Render.cue`), círculo de movimento.
- `retratos.js` — retratos 2D 32×32 gerados em canvas, com expressões (neutro, bravo, feliz, medo).
- `config.js` — configuração pública do Supabase (ver acima).
- `rede.js` — adaptador da sala online (ver acima).
- `ui.js` — som gerado (WebAudio), sala online (usa `Rede`), convite, typewriter (lê `[[surgem]]`, `[[tremor]]`, `[[tochas]]`, `[[escurece]]`, `[[olhos]]`, `[[pulso]]`), caixa de diálogo com retrato, telas de lobby/roleta/combate/puzzle/decisão. Mini-games dos desafios em `Desafio` (camada `#desafio`, só no aparelho de quem joga). `window.RF` expõe `Engine`, `UI`, `agir`, `pintar` para testes.
- Saves: `localStorage` (`rf_save`, `rf_pid`, `rf_nome`, `rf_mudo`).

## Rodar e testar
- `npm install` (só o Three.js local, usado nos testes) e `npm run dev` → http://localhost:8765
- Balanceamento: `npm run sim` (robô joga 300 runs por dificuldade e aventura). Rode depois de qualquer mudança no motor e compare a taxa de vitória.
- Testes visuais em `tests/*.py` (Playwright headless com swiftshader, Three.js servido de `node_modules`). Rode de dentro de `tests/` com o servidor ligado na porta 8765. O Playwright do Python precisa ter a mesma versão do Chromium instalado (`pip install playwright==<versão do playwright do Node>`).
- `tests/net.py` testa a sala online em duas abas (anfitrião e cliente): `python3 net.py supabase` (supabase-js falso, run inteira), `python3 net.py claude` (room falsa do artifact, run inteira) e `python3 net.py real` (Supabase de verdade, convite por link, até o primeiro combate). Confere o cliente andando e agindo no combate e o aviso de anfitrião que saiu.
- `tests/galeria.py [prefixo]` fotografa todos os bonecos (9 raças × 8 classes, de frente e de costas, e os inimigos humanoides) em quadros de 120×156 px. Use antes e depois de mexer nos modelos.
- `tests/site.py [URL]` confere 390 px e 1280 px sem erros no console (tela inicial, convite, lobby, sem config). Com a URL do site publicado, testa o Pages.
- Na nuvem do Claude Code, o proxy precisa liberar `uuqhioxibixmpjonjybx.supabase.co`, `cdn.jsdelivr.net`, `cdnjs.cloudflare.com` e `joaoweos.github.io`; os testes passam `HTTPS_PROXY` ao Chromium (com `localhost` fora do proxy).

## Últimos números (Difícil / Normal / Mortal)
Cripta 62% / 78% / 20% · Forjas 48% / 63% / 17% · Maré 47% / 84% / 10% · Casamento 52% / 70% / 20%.
Para simular uma aventura só: `AV=casamento node tests/sim_av2.js smart 900`. O `tests/net.py` também aceita `AV=`.

## Fluxo de trabalho
- "auditar" → skill `auditar-rolagem-final` (6 especialistas, 2 sugestões cada, documento em `auditorias/`).
- Nova aventura → skill `criar-one-shot-rolagem-final` (documento em `one-shots/`). A skill sorteia e mistura mecânicas da bíblia `.claude/skills/criar-one-shot-rolagem-final/references/mecanicas.md` (cópia do doc https://claude.ai/artifact/QTN92C9PJeMf3f7BePCLe7) e registra os códigos usados no fim de cada one-shot.
- Implementar um item por vez, simular, testar no navegador, commitar.
- Pendentes da última auditoria: NAR-2 e MEC-2 (LVL-1 foi substituída pelo movimento no combate). Ideia anotada: "run curta" para one-shots de nível 1 e 2 (`engine.js › montarRun`).

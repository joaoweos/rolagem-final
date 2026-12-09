# Rolagem Final

Jogo de masmorra cooperativo de João para jogar com os amigos, inspirado em D&D 5e e em one-shots. **O próprio jogo é o mestre**: narra com efeito de máquina de escrever, rola os dados e controla os monstros. Responda sempre em português do Brasil.

## Pilares (não quebrar)
1. Jogar com amigos: 3 a 5 pessoas no mesmo aparelho, sala online por código, ou CPUs completando o grupo.
2. Roguelike de one-shots: cada run sorteia aventura, puzzles e decisões.
3. Roleta de raça e classe, nível 3, SRD 5e simplificado.
4. **Difícil de propósito** (meta: cerca de 50% de vitória no Difícil).
5. 3D low-poly pixelado, câmera inclinada por cima, pensado primeiro para o celular.
6. Custo zero. Textos originais: nunca copiar one-shots publicadas.

## Onde ele roda hoje
- Publicado como artifact no app Claude: slug `69080a4a-d8cb-44e2-995f-0d192a890d0a` (https://claude.ai/artifact/DyFAASeLdaZJgQjhwe42nm).
- O multiplayer online usa a capacidade `room` do artifact (`window.claude.use('room')` em `ui.js › obterRoom`). **Fora do artifact o modo online não existe**; o modo "mesmo aparelho" funciona em qualquer navegador.
- Limites do artifact: scripts só de cdnjs/jsdelivr/unpkg, sem fetch/WebSocket externos, mensagens da sala até 4 KiB (o estado vai em pedaços de 1800 caracteres).
- Para atualizar o jogo publicado, os arquivos de `game/` são republicados numa conversa do app Claude.

## Arquitetura (`game/`)
- `index.html` — layout e CSS; carrega Three.js r128 do cdnjs e os scripts abaixo.
- `data.js` — `RACAS`, `CLASSES`, `INIMIGOS` (com `falas`, `furiaTxt`, `vel`/`raio`/`alc`), `FALAS`, `ENIGMAS`, `AVENTURAS` (cripta, forja, mare), `DECISOES`, `PUZZLE_TXT`, `epilogo()`.
- `engine.js` — motor autoritativo do anfitrião. Estado `G`; `Engine.act(acao, pid)`; turnos automáticos via `Engine.precisaAuto()`/`Engine.passoAuto()`. Combate (ações, IA de inimigos/aliados/CPUs, fúria, cargas, fase 2, objetos de arena), movimento (rota em grade com Dijkstra, 1 unidade = 1,5 m, 9 m por turno), puzzles (`enigma`, `ordem`, `luzes`, `portas`, `codigo`), decisões com votação e flags, `montarRun`.
- `render.js` — cena Three.js em baixa resolução, modelos low-poly, salas, transições, efeitos (`Render.fx`), marcações de narração (`Render.cue`), círculo de movimento.
- `retratos.js` — retratos 2D 32×32 gerados em canvas, com expressões (neutro, bravo, feliz, medo).
- `ui.js` — som gerado (WebAudio), sala online, typewriter (lê `[[surgem]]`, `[[tremor]]`, `[[tochas]]`, `[[escurece]]`, `[[olhos]]`, `[[pulso]]`), caixa de diálogo com retrato, telas de lobby/roleta/combate/puzzle/decisão. `window.RF` expõe `Engine`, `UI`, `agir`, `pintar` para testes.
- Saves: `localStorage` (`rf_save`, `rf_pid`, `rf_nome`, `rf_mudo`).

## Rodar e testar
- `npm install` (só o Three.js local, usado nos testes) e `npm run dev` → http://localhost:8765
- Balanceamento: `npm run sim` (robô joga 300 runs por dificuldade e aventura). Rode depois de qualquer mudança no motor e compare a taxa de vitória.
- Testes visuais em `tests/*.py` (Playwright headless com swiftshader, Three.js servido de `node_modules`). Rode de dentro de `tests/` com o servidor ligado na porta 8765.
- `tests/net.py` simula dois jogadores online com uma sala falsa (BroadcastChannel).

## Últimos números (Difícil / Normal / Mortal)
Cripta 62% / 78% / 20% · Forjas 48% / 63% / 17% · Maré 47% / 84% / 10%.

## Fluxo de trabalho
- "auditar" → skill `auditar-rolagem-final` (6 especialistas, 2 sugestões cada, documento em `auditorias/`).
- Nova aventura → skill `criar-one-shot-rolagem-final` (documento em `one-shots/`).
- Implementar um item por vez, simular, testar no navegador, commitar.
- Pendentes da última auditoria: NAR-2 e MEC-2 (LVL-1 foi substituída pelo movimento no combate). Ideia anotada: "run curta" para one-shots de nível 1 e 2 (`engine.js › montarRun`).

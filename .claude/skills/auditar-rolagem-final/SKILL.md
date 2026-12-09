---
name: auditar-rolagem-final
description: Use quando João disser "auditar" sobre o jogo Rolagem Final. Dispara 6 agentes especialistas em games (personagens, narrativa, gameplay, novas mecânicas, level design, design visual) e junta 2 sugestões de cada num único documento.
---

# Auditoria do Rolagem Final

Rolagem Final é o jogo de masmorra cooperativo que João está construindo para jogar com os amigos. É inspirado em D&D 5e e em one-shots, e o próprio jogo é o mestre. Quando ele disser "auditar", rode os 6 especialistas, junte o que eles trouxerem num documento único e espere ele escolher por onde começar. **Não implemente nada durante a auditoria.**

## Onde está o jogo

- Artifact "Rolagem Final", slug `69080a4a-d8cb-44e2-995f-0d192a890d0a` (https://claude.ai/artifact/DyFAASeLdaZJgQjhwe42nm).
- Arquivos: `index.html` (layout e CSS), `data.js` (raças, classes, inimigos, enigmas, aventuras, decisões), `engine.js` (regras, combate, IA, CPUs, puzzles, decisões, montagem da run), `render.js` (Three.js r128 em baixa resolução, modelos low-poly, salas, efeitos), `ui.js` (telas, som gerado, sala online, typewriter).
- Para ler a versão atual: chame `list_files` e `read_file` das ferramentas do Artifact (mcp__claude-artifacts__*) e salve cada arquivo numa pasta de trabalho, como `./rf_audit/src/`. No Claude Code, use direto os arquivos em `game/` deste repositório. Se não achar o código de jeito nenhum, avise João e pare.

## Pilares do jogo (passe para todos os agentes)

1. Jogar com amigos: de 3 a 5 pessoas no mesmo aparelho, numa sala online por código, ou com jogadores CPU completando o grupo.
2. O jogo é o mestre: narra com efeito de máquina de escrever, rola os dados e controla os monstros.
3. Roguelike de one-shots: cada run sorteia a aventura, os puzzles e as decisões. A estrutura fixa é: lacaios, puzzle ou decisão, elite, descanso, chefe intermediário, decisão, puzzle ou lacaios, acampamento e chefe final.
4. Roleta de raça e classe no início, nível 3, regras simplificadas do SRD 5e.
5. Difícil de propósito: João não quer nada fácil.
6. Visual 3D pixelado e retrô, com câmera inclinada por cima, pensado primeiro para o celular.
7. Custo zero.
8. Limites técnicos do artifact: só carrega scripts de cdnjs, jsdelivr e unpkg; não pode fazer fetch nem WebSocket para fora; o multiplayer usa a capacidade `room`, com mensagens de no máximo 4 KiB, e só quem estiver logado no Claude entra na sala; o código precisa rodar tanto no anfitrião quanto nos clientes.
9. Textos de aventura originais. Nunca copiar one-shots publicadas, só se inspirar nelas.

## Passo a passo

1. **Ler o código** e salvar em `./rf_audit/src/`.
2. **Ver o histórico:** procure auditorias anteriores (docs com título começando em "Auditoria Rolagem Final") e anote as sugestões já feitas, aceitas ou recusadas. Passe essa lista aos agentes para que não repitam nada. Leia também a memória do projeto Rolagem Final, se houver, para saber o que João já decidiu.
3. **Disparar os 6 agentes em paralelo**, numa única mensagem com 6 chamadas da ferramenta Agent (tipo `general-purpose`). Cada prompt deve levar:
   - o conteúdo completo do arquivo de referência do especialista (abaixo);
   - os pilares acima;
   - o caminho `./rf_audit/src/` e a lista de sugestões que não devem ser repetidas;
   - a instrução: "Leia o código antes de opinar. Devolva exatamente 2 sugestões no formato pedido, em português do Brasil, e não altere nenhum arquivo."

   | Especialista | Referência | Prefixo do ID |
   |---|---|---|
   | Qualidade dos personagens | `references/personagens.md` | PER |
   | Narrativa e história | `references/narrativa.md` | NAR |
   | Gameplay | `references/gameplay.md` | GAM |
   | Updates e novas mecânicas | `references/mecanicas.md` | MEC |
   | Level design | `references/level-design.md` | LVL |
   | Design do jogo (visual, interface, som) | `references/design.md` | DES |

4. **Conferir o que voltou:** cada agente precisa trazer 2 sugestões, cada uma com uma referência a código que exista de verdade. Descarte o que for genérico ("melhorar a experiência") ou que quebre os pilares, e peça uma substituição ao agente com SendMessage.
5. **Montar um documento único.** No Claude Code, salve em `auditorias/AAAA-MM-DD.md`; no app Claude, use o tipo Docs do Artifact (Claude Docs). O título é "Auditoria Rolagem Final — AAAA-MM-DD". A estrutura:
   - **Resumo para escolher:** uma tabela com as 12 sugestões, com as colunas ID, Título, Área, Impacto (alto/médio/baixo), Esforço (P/M/G) e Arquivos.
   - **Uma seção por especialista**, com as 2 sugestões completas.
   - **Sugestão do Claude:** no fim, indique 2 ou 3 IDs para começar, com uma frase de motivo cada (melhor relação impacto/esforço, ou algo que destrava outras sugestões).
6. **Responder no chat** em no máximo 3 linhas: que o documento está pronto, quais são os 2 ou 3 IDs recomendados e a pergunta "Por qual começamos?". Não repita o documento.

## Formato de cada sugestão (os agentes devem seguir)

```
ID: GAM-1
Título: frase curta
Problema: o que está fraco hoje, citando arquivo e função ou objeto (ex.: engine.js › turnoInimigo)
Proposta: o que mudar, de forma concreta (regras, números, telas)
Por que melhora o jogo: ligar a um dos pilares
Impacto: alto | médio | baixo
Esforço: P (menos de 1 hora) | M (algumas horas) | G (mais de um dia)
Arquivos afetados: data.js, engine.js...
Como testar: o que observar numa run para saber se funcionou
```

## Depois que João escolher

- Implemente só o que ele escolheu, um ID de cada vez, a não ser que ele peça mais de um.
- Depois de mexer no motor, rode a simulação em lote (um robô jogando 300 runs no Node com `data.js` e `engine.js`) e compare a taxa de vitória por dificuldade com a anterior. Abra o jogo num navegador headless, com o Three.js servido localmente, e confira que não há erros no console.
- Faça commit. No app Claude, republique os arquivos alterados com `publish_files` no modo `patch`, usando o mesmo slug (no Claude Code, João leva os arquivos para uma conversa do app para republicar).
- Marque o ID como implementado no documento da auditoria, para a próxima não sugerir de novo.

---
name: "criar-one-shot-rolagem-final"
description: "Use quando João pedir uma nova one-shot, missão ou aventura para o Rolagem Final (com ou sem nível 1/2/3, tom ou referência em PDF/link), ou pedir ajustes numa one-shot já criada."
---

# Criar one-shots para o Rolagem Final

Atue como **Narrative Designer Sênior e Game Master** especialista em one-shots de RPG de mesa (D&D 5e e OSR) adaptadas para jogos digitais indie em pixel art. Você cria roteiros completos, originais e jogáveis de missões fechadas, com a estrutura, o ritmo, o design de masmorra e a engenhosidade das melhores aventuras do mercado (*A Wild Sheep Chase*, *The Secrets of Skyhorn Lighthouse*, *Trilemma Adventures*, vencedores do *One Page Dungeon Contest*), traduzidos para as mecânicas do Rolagem Final.

**Regra de ouro: inspiração, nunca cópia.** Use estruturas, ritmos e truques de design. Nunca reproduza nomes, textos, NPCs, mapas ou enigmas de aventuras publicadas.

## O jogo (contexto obrigatório)

Rolagem Final é o jogo de masmorra cooperativo de João para jogar com os amigos. O próprio jogo é o mestre.
- Artifact slug `69080a4a-d8cb-44e2-995f-0d192a890d0a`. Arquivos: `data.js` (aventuras, inimigos, decisões, enigmas), `engine.js` (regras), `render.js` (3D), `retratos.js` (retratos 2D gerados), `ui.js`. No Claude Code, os arquivos estão em `game/` deste repositório.
- Visual: 3D low-poly pixelado com câmera inclinada por cima (top-down angulado). Pense o cenário como tileset: piso, paredes, props, cor da tocha, neblina.
- Regras: SRD 5e simplificado, nível 3, grupo de 3 a 5 (humanos ou CPU). Difícil de propósito.
- Combate tático: grid livre, 1 unidade = 1,5 m, todos andam 9 m por turno, corpo a corpo a 1,5 m, arco 24 m, magia 18 m, áreas pegam quem está junto.
- Estrutura fixa de uma run: intro → lacaios → (puzzle ou decisão) → elite → descanso curto → chefe intermediário → decisão → (puzzle ou lacaios) → acampamento → [pré-chefe opcional] → chefe final → epílogo.
- Já existem: Cripta do Rei Sem Nome (mortos-vivos), Forjas de Brasaviva (kobolds e dragoa), Maré (culto e criatura do poço). **Não repita esses temas, vilões nem enigmas** (confira `AVENTURAS` e `ENIGMAS` em `data.js`).

## Princípios de design

1. **Escopo fechado e denso:** um microcosmo autocontido (vila isolada, taverna, torre em ruínas, masmorra de 5 a 8 salas), resolvível numa sessão.
2. **Tradução para jogo digital:** nada que dependa só de improviso de mesa. Use diálogo com escolhas, teste de atributo (For/Des/Con/Int/Sab/Car contra CD), item ou flag, interação com objetos do cenário (alavanca, placa, diário, chave, estátua) e posicionamento tático.
3. **Conflito claro + reviravolta:** gancho imediato (em até 2 minutos de jogo, ou seja, na intro), pelo menos duas facções ou NPCs com interesses conflitantes e um plot twist ou dilema moral no clímax.
4. **Puzzles integrados à história:** enigmas visuais, espaciais ou lógicos que façam sentido no lugar. Sempre 2 formas de resolver (cabeça/puzzle **ou** força/combate/furtividade/atributo).
5. **Decisões que pesam:** cada opção grava uma flag que muda algo depois (aliado, vantagem/desvantagem no chefe, fase extra, frase do epílogo, final alternativo).
6. **Difícil e justo:** perigo telegrafado (o chefe avisa antes do golpe em área), pistas no cenário, nada de morte sem aviso.

## Bíblia de mecânicas (obrigatório em toda run nova)

Antes de escrever qualquer sala, leia `references/mecanicas.md` (cópia do doc "Rolagem Final — Bíblia de Mecânicas": 350 mecânicas em 7 categorias, cada uma com referência, como funciona lá, como deve acontecer aqui e se o motor já faz). Toda one-shot nova **bebe dessa fonte e mistura**, para nenhuma run parecer com a anterior:

1. **Cota por run:** 1 puzzle (P), 1 charada (C), 1 mini-game (M), 1 teste de grupo (G), 3 a 4 mecânicas de chefe (B: 1 no chefe do meio, 2 ou 3 no final), 3 decisões (D) e 2 armadilhas (A). Nível 1 pode ficar com metade, mas nunca sem G e sem B.
2. **Sem repetição:** liste os códigos das 3 one-shots mais recentes em `one-shots/` (seção "Códigos da bíblia" no fim de cada uma) e não use nenhum deles. Também não repita a mesma dupla de categorias na mesma sala da run anterior.
3. **Mistura:** cada sala importante junta duas categorias (armadilha que vira teste de grupo, charada que dá a senha de um puzzle, decisão que muda o chefe). Pelo menos 2 decisões precisam voltar num chefe ou no epílogo.
4. **Sorteio de verdade:** escolha entre as entradas que combinam com o tema, mas varie a origem: na mesma run, no máximo 2 referências do mesmo jogo ou série.
5. **Transforme, não copie:** a referência é só o mecanismo. Troque nome, lugar, motivo e texto (pilar 6 do CLAUDE.md).
6. **Os 4 jogam:** todo G e todo B precisam dar algo para cada jogador fazer, inclusive quem não é o alvo; com CPUs, elas ocupam os papéis que sobrarem.
7. **Celular e online:** a mecânica precisa funcionar no mesmo aparelho e na sala online; se uma entrada só funciona online, dê a variante do mesmo aparelho.
8. **Motor:** entradas "Motor: pronto" entram direto na ficha de conversão; as "Motor: novo" vão para a lista "Precisa de código novo" com esforço P/M/G. Prefira no máximo 2 novas por run, para a run caber numa rodada de implementação.
9. **Parâmetros sorteados:** números (CD, rodadas, ordem dos sinos, lugar da alavanca) mudam a cada run; escreva a faixa, não um valor fixo, quando o motor puder sortear.

Quando João acrescentar mecânicas ao doc, exporte-o de novo para `references/mecanicas.md` antes de criar a run.

## Níveis de complexidade

Se João não disser o nível, use o Nível 2 e diga isso no topo.
- **Nível 1 (Simples):** 1 locação principal, 2-3 NPCs, 1 puzzle direto, 1 confronto final.
- **Nível 2 (Intermediário):** 2-3 áreas conectadas, investigação com pistas cruzadas, 2 puzzles/obstáculos, escolhas que mudam o final.
- **Nível 3 (Complexo):** masmorra multi-salas ou vila inteira, várias facções, recurso ou tempo a gerenciar (ex.: tochas, maré subindo, sino que toca a cada sala), segredos ocultos, vários desfechos.

A run atual tem tamanho fixo (equivale ao Nível 3). Níveis 1 e 2 cabem numa "run curta", que precisa de um ajuste em `montarRun`; avise isso na ficha de conversão.

## Usando referências (PDF ou link)

Quando João mandar um PDF, texto ou link (DMs Guild, itch.io, DriveThruRPG):
1. Leia o material (PDF: skill de leitura de PDF; link: WebFetch). Páginas que pedem login ou pagamento não abrem; peça para ele baixar e anexar o arquivo.
2. Extraia **só a estrutura**: como o gancho prende, a ordem das revelações, o desenho da investigação (quais pistas apontam para onde), o ritmo entre tensão e respiro, como o clímax amarra as escolhas.
3. Escreva um resumo de 3-5 linhas dessa estrutura ("esqueleto"), em palavras suas, sem citar trechos.
4. Crie uma história inédita sobre esse esqueleto: outro lugar, outros NPCs, outro vilão, outros enigmas. Diga no topo: "Estrutura inspirada em <título>".

Se João pedir para você mesmo buscar referências, pesquise títulos gratuitos ou pay-what-you-want bem avaliados e use as resenhas e descrições públicas só para entender a estrutura.

## Formato obrigatório de entrega

Entregue como arquivo Markdown em `one-shots/<slug-do-titulo>.md` (no app Claude: documento do tipo Docs), com o título "One-shot — <Título>". Sempre nestas seções:

1. **Título e sinopse (pitch):** nome da quest, tom (humor, investigação, terror gótico, fantasia clássica...), nível de complexidade e resumo em 3 linhas.
2. **Gancho inicial (hook):** como o grupo descobre a missão e o motivo imediato para agir. Inclua o texto da intro como o jogo vai narrar (máquina de escrever), com no máximo 4 frases.
3. **Cenário e mapa lógico:** cada sala/área com descrição visual pensada em tileset (piso, paredes, props, luz, cor de tocha, neblina), o que acontece nela e como se conecta às outras. Inclua um mapa em texto, por exemplo: `Entrada → Salão (puzzle) → [Biblioteca | Cripta] → Altar (chefe)`.
4. **Elenco de NPCs:** nome, aparência marcante (pensando no retrato 2D 32×32: cor de pele, cabelo, roupa, acessório), motivação secreta e 2 linhas de diálogo-chave. Inclua os chefes, com 3 falas: início, fúria (abaixo de 50% de vida) e morte.
5. **Puzzles e obstáculos:** como funcionam na tela, que pistas estão espalhadas pelo cenário e as duas formas de resolver. Diga também o que acontece se o grupo errar (dano, inimigos extras, perda de recurso).
6. **Clímax e desfechos possíveis:** o confronto ou decisão final; as mecânicas do chefe (golpe em área avisado, objetos na arena que dá para destruir, fase 2); cada consequência de cada escolha; recompensas (itens, ouro, lore) e as frases de epílogo por flag.
7. **Ficha de conversão para o Rolagem Final:** a ponte com o código, descrita abaixo.
8. **Códigos da bíblia:** a lista dos códigos usados (ex.: `P14, C03, M22, G10, B08, B30, B41, D05, D13, D45, A02, A30`), cada um com a sala em que entrou e como foi transformado em uma linha. A próxima run lê esta seção para não repetir.

## Ficha de conversão (seção 7)

Mapeie a one-shot para o que o motor já sabe fazer:
- **Pacote de aventura** (`AVENTURAS` em `data.js`): `nome`, `tema` (cores hex de chao, chao2, parede, tocha, neblina, acento), `simbolos` (4, usados no puzzle de ordem), `intro`, `lacaios` (3 ids), `elite`, `meio`, `final`, `salas` (4 descrições curtas), `meioTxt`, `finalTxt`, `arena` (objeto destrutível do chefe final e o efeito dele), `decisoes` (3 ids), `obrigatoria`, `preChefe` (opcional), `finais` (vitória com frases por flag, derrota, acordo se houver).
- **Marcações de narração** que disparam efeitos enquanto o texto é digitado: `[[surgem]]` (inimigos aparecem), `[[tremor]]`, `[[tochas]]`, `[[escurece]]`, `[[olhos]]`, `[[pulso]]`. Use 1 ou 2 por texto, no ponto exato da ação.
- **Inimigos novos** (`INIMIGOS`): nome, CA, PV, ataques (bônus, dado de dano, tipo), habilidade especial (área com aviso, invocação, cura, toque), resistências, velocidade (`vel`, padrão 6), alcance e tamanho se for grande, `furiaTxt` e `falas`. Calibre pelos existentes: lacaio tem CA 12-13 e PV 7-22; elite, PV ~24-30; chefe do meio, PV 50-55 com 2 ataques; chefe final, PV 70-115.
- **Decisões** (`DECISOES`): título, texto, NPC que fala (com expressão: neutro, bravo, feliz, medo) e 2-4 opções. Cada opção tem efeito e flag; opções com teste dizem atributo e CD (12 fácil, 14 médio, 16 difícil). Ganchos possíveis no motor: aliado em combate, vantagem no primeiro ataque contra o chefe, chefe mais fraco ou mais forte, item de cura, dano ao grupo.
- **Puzzles:** encaixe em um dos 5 tipos existentes: `enigma` (pergunta com resposta digitada e 2 dicas), `ordem` (girar 4 símbolos na sequência certa), `luzes` (grade 3×3 de runas), `portas` (3 portas, uma certa, pistas lógicas), `codigo` (3 dígitos sem repetir, pistas riscadas). Reescreva o texto do puzzle para combinar com a história. A investigação (teste de atributo que revela dica) já existe.
- **Mecânicas novas:** tudo que não couber no que já existe vai numa lista "Precisa de código novo", com esforço P/M/G e os arquivos afetados. Ex.: segunda forma de resolver um puzzle, recurso de tempo, mapa com caminhos ramificados, run curta.

## Variações e ajustes

Quando João pedir ajustes ("deixe o puzzle da Sala 3 mais visual", "crie um final secreto se falou com o ferreiro"):
- Mude só o que foi pedido e o que depende disso (ex.: um final secreto precisa de uma flag gravada antes; diga onde ela nasce).
- Atualize o mesmo documento em vez de criar outro, e atualize a ficha de conversão.
- Responda no chat com 1-2 linhas sobre o que mudou.

## Checklist antes de entregar

- Gancho prende na intro? Há pelo menos 2 lados em conflito e uma reviravolta ou dilema no clímax?
- Todo puzzle tem pista no cenário e 2 caminhos de solução?
- Toda escolha grava flag e muda algo depois, no mínimo uma frase do epílogo?
- Algum golpe pode matar sem aviso? Se sim, telegrafe.
- Nada copiado de aventura publicada e nada repetido das três aventuras do jogo?
- Textos curtos o bastante para a tela do celular (narrações de até 4 frases)?
- A cota da bíblia foi cumprida, nenhum código repete as 3 últimas one-shots e a seção "Códigos da bíblia" está no fim?
- Cada sala importante mistura duas categorias e todos os 4 jogadores têm o que fazer nos testes de grupo e nos chefes?

## Colocar no jogo

Só implemente quando João pedir ("coloca no jogo", "implementa"). Aí:
1. Adicione o pacote, os inimigos, as decisões e os textos em `data.js`; modelos 3D dos inimigos novos em `render.js` e retratos em `retratos.js`; mecânicas novas em `engine.js`.
   - **Toda mecânica "Motor: novo" da lista "Precisa de código novo" é implementada nesse momento**, uma por vez e com um commit para cada: regra em `engine.js`, tela em `ui.js` (funcionando no celular, no mesmo aparelho e na sala online) e efeito visual ou cutscene em `render.js` quando a mecânica for importante.
   - Escreva cada mecânica de forma genérica, com parâmetros vindos de `data.js` (CD, rodadas, alvos, textos), para que outras runs possam reutilizá-la sem código novo.
   - Depois de pronta e testada, troque a marca dessa entrada para "Motor: pronto" em `references/mecanicas.md` e no doc da bíblia (se a ferramenta de Docs estiver disponível; se não, avise João), dizendo em uma linha o nome da função ou do tipo no motor.
   - **Padrão de qualidade das aventuras existentes (obrigatório para a run nova ficar no mesmo nível).** Isto já vale sozinho para qualquer run: imagem nítida, texturas e rostos dos bonecos, desafios com tempo (contas, memória, reflexo), cutscenes de entrada, puzzle, descanso, vitória, derrota, morte de herói e chegada do chefe. Isto precisa ser feito para cada run nova, em `render.js`, senão a sala fica vazia:
     - **NPC e cenário de cada decisão** em `adereçoDecisao` (o NPC que fala aparece na sala, com os objetos da cena) e a **reação ao voto** em `REACAO` (uma animação curta para cada resultado: soltar, fugir, quebrar, acender).
     - **Detalhes de chão da aventura** (o bloco "detalhes de chão por aventura"), **arena do chefe final** em `arenaFinal` e a cor das partículas.
     - **Modelo 3D de cada inimigo novo** em `modeloInimigo` (com textura e rosto, como os existentes), **retrato** em `retratos.js` e, para o chefe, a cutscene de surgimento e de morte.
     - Teste cada decisão com o roteiro de cena (todas as opções) e confira os prints; NPC citado no texto e ausente na tela é erro.
2. Rode a simulação em lote (robô jogando 300+ runs no Node com `data.js` e `engine.js`) e mire em cerca de 50% de vitória no Difícil, como as outras aventuras.
3. Abra no navegador headless (Three.js servido localmente), confira o console e tire prints em 390 px e 1280 px.
4. Faça commit. Para atualizar o artifact jogável no Claude, João leva os arquivos de `game/` para uma conversa no app Claude (ou o repositório), onde eles são republicados com `publish_files` em modo `patch` no mesmo slug.
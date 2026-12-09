---
name: "gerador-sprites-rpg"
description: "Use quando João descrever um personagem, classe, inimigo ou NPC para virar sprite 2D (ex.: \"um ladino humano com capuz escuro e adaga\"), pedir uma spritesheet LPC 64x64, ou pedir para trocar ou refazer um sprite de personagem. Monta o personagem camada por camada no Universal LPC Spritesheet Character Generator, confere a prévia, baixa a spritesheet com os créditos e integra no projeto (assets, CREDITS.md, registro de personagens)."
---

# Gerador de sprites de RPG (LPC 64x64)

Transforma a descrição de um personagem numa spritesheet 2D modular do **Universal LPC Spritesheet Character Generator** e coloca o resultado no projeto, com créditos e metadados. Responda em português do Brasil.

O script `scripts/lpc.py` faz o trabalho mecânico (catálogo, montagem, prévia, download e integração). Você faz a parte de julgamento: traduzir a descrição, escolher substitutos, olhar as prévias e decidir se está bom.

## O gerador (fatos conferidos)
- URL: `https://liberatedpixelcup.github.io/Universal-LPC-Spritesheet-Character-Generator/`. O endereço antigo `sanderfrenken.github.io/...` só redireciona para esse.
- Cada item tem um **id** (ex.: `hat_hood_cloth`), um **tipo** (ex.: `hat`; só cabe um item por tipo), os **corpos** em que existe e as **animações** que tem. Os itens podem ter variantes fixas (ex.: a adaga tem `dagger`) ou cores de recolor (ex.: o capuz tem `charcoal`, `all.lpcr.midnight`...).
- Corpos: `male`, `female`, `teen`, `child`, `muscular`, `pregnant`.
- A montagem fica na URL (`#sex=male&body=Body_Color_light&hat=Hood_charcoal&...`). O script monta por **id**, pelo botão "Import from Clipboard (JSON)", e devolve a URL para reproduzir depois.
- Downloads usados: "Spritesheet (PNG)", "Credits (TXT)", "Credits (CSV)" e "ZIP: Split by animation". O JSON do botão "Export to Clipboard (JSON)" traz as camadas, as animações que cada uma suporta e os créditos estruturados.
- **Folha padrão: 832×3456 px = 13 colunas × 54 linhas de quadros 64×64.** Cada animação tem 4 linhas, na ordem cima, esquerda, baixo, direita (hurt e climb têm 1 linha):

| Animação | Linha inicial | Quadros | | Animação | Linha inicial | Quadros |
|---|---|---|---|---|---|---|
| spellcast | 0 | 7 | | idle | 22 | 2 |
| thrust | 4 | 8 | | jump | 26 | 5 |
| walk | 8 | 9 (o 0 é parado) | | sit | 30 | 3 |
| slash | 12 | 6 | | emote | 34 | 3 |
| shoot | 16 | 13 | | run | 38 | 8 |
| hurt | 20 | 6 | | combat_idle | 42 | 2 |
| climb | 21 | 6 | | backslash / halfslash | 46 / 50 | 13 / 6 |

- Armas grandes (espada longa, sabre, rapieira, katana, lanças...) têm golpes **oversize** com quadros de 128 ou 192 px, colados **abaixo** da grade padrão. A folha fica maior (ex.: 1536×5760 com espada longa). A grade 64×64 continua no canto superior esquerdo, e o `integrar` registra a posição de cada animação grande.
- Licenças: as peças são CC-BY-SA 3.0, GPL 2.0/3.0, OGA-BY 3.0, CC-BY ou CC0, conforme o autor. CC-BY-SA e GPL pedem atribuição e mantêm a mesma licença em obras derivadas. Por isso o crédito completo vai para o `CREDITS.md`.

## Antes de começar
1. **Rede:** o navegador precisa chegar em `liberatedpixelcup.github.io` (e `sanderfrenken.github.io`, se usar o link antigo). Na nuvem do Claude Code esses hosts já estão liberados no ambiente "Rolagem Final". Se der bloqueio do proxy, peça a liberação com as ferramentas de ambiente, nunca com gambiarra. O script passa o `HTTPS_PROXY` ao Chromium sozinho.
2. **Dependências:** `python3 -c "import playwright, PIL"`. O pacote `playwright` do Python precisa ter a mesma versão do Playwright do Node já instalado (`node -e "console.log(require('playwright/package.json').version)"` e depois `pip install playwright==<versão>`). Não rode `playwright install`. Se faltar o Pillow: `pip install pillow`.
3. Atalho: `L=".claude/skills/gerador-sprites-rpg/scripts/lpc.py"` (a partir da raiz do projeto). O catálogo fica em cache por 7 dias; use `--atualizar` se um item parecer sumido.

## Fluxo

### 1. Traduzir a descrição em camadas
Leia `references/mapeamento.md` (raças, classes do Rolagem Final, equipamentos e cores em português) e monte as camadas **nesta ordem**:
1. **Corpo e raça:** `corpo` (masculino, feminino, musculoso...), `body` com a cor da pele, cabeça da raça (`heads_*`). Esqueleto e zumbi usam `body_skeleton`/`body_zombie`.
2. **Cabeça, cabelo e rosto:** `expression`, `hair`, `beard`/`mustache`, `ears` (pontudas), `horns`.
3. **Torso e armadura:** camisa, túnica, couro, malha, placas, tabardo.
4. **Pernas e pés:** calças, saias, grevas; botas, sapatos.
5. **Acessórios:** capuz/chapéu/elmo (`hat`), capa (`cape` + fecho `neck_*`), luvas, cinto, ombreiras, braçadeiras, mochila.
6. **Armas e escudos:** a arma (`weapon`) e o escudo (`shield`), compatíveis com as animações que importam para o personagem.

Para cada peça, confirme no catálogo antes de usar:
```bash
python3 $L catalogo hood       # o catálogo está em inglês: hood, dagger, cape, leather, staff...
python3 $L catalogo hood --tipo hat --corpo male
```
A saída mostra id, tipo, cores/variantes, corpos e quais das 6 animações padrão (spellcast, thrust, walk, slash, shoot, hurt) o item **não** tem.

**Peça que não existe:** escolha a alternativa visualmente mais próxima (outro item do mesmo tipo, outra cor, ou uma combinação: "manto de mago" masculino = camisa longa + cinto de robe) e anote para o resumo final. Nunca invente id.

Escreva a ficha num arquivo temporário (fora do repositório, ex.: no scratchpad):
```json
{"nome": "ladino_humano", "descricao": "um ladino humano com capuz escuro e adaga", "corpo": "male",
 "camadas": [
  {"tipo": "body", "item": "body", "cor": "light"},
  {"tipo": "head", "item": "heads_human_male", "cor": "light"},
  {"tipo": "expression", "item": "face_neutral", "cor": "light"},
  {"tipo": "hair", "item": "hair_plain", "cor": "dark_brown"},
  {"tipo": "armour", "item": "torso_armour_leather", "cor": "leather"},
  {"tipo": "legs", "item": "legs_pants", "cor": "black"},
  {"tipo": "shoes", "item": "feet_boots_basic", "cor": "brown"},
  {"tipo": "hat", "item": "hat_hood_cloth", "cor": "all.lpcr.midnight"},
  {"tipo": "cape", "item": "cape_solid", "cor": "black"},
  {"tipo": "belt", "item": "belt_leather", "cor": "brown"},
  {"tipo": "weapon", "item": "weapon_sword_dagger", "cor": "dagger"}]}
```
`nome` em snake_case, sem acento, no padrão `classe_raca` ou o nome do NPC (`ladino_humano`, `guarda_orc`, `mestre_ferreiro`).

### 2. Montar e conferir a prévia (sem baixar)
```bash
python3 $L montar ficha.json --saida <scratchpad>/sprite_<nome>
```
O script valida a ficha (id, tipo repetido, corpo, cor). Se a validação falhar, ele lista as opções; corrija e repita. Depois ele monta no gerador e gera:
- `relatorio.json`, com a URL da montagem, os `avisos` (o gerador não aplicou algo ou acrescentou algo sozinho), `animacoes_faltando_por_camada`, `animacoes_grandes_por_camada` e `imagens_que_o_gerador_nao_achou`;
- `previa_animacoes.png`: as 6 animações padrão, de frente e de lado, ampliadas 2×;
- `previa_pagina.png`: a tela do gerador com as seleções.

**Olhe as duas imagens com a ferramenta Read antes de baixar.** Procure:
- arma, capa ou capuz cortados, flutuando ou na frente do rosto de um jeito errado;
- arma sumindo numa animação que a classe usa (ex.: mago sem cajado no spellcast, arqueiro sem arco no shoot);
- peças com cor que brigam com o pedido;
- `avisos` não vazio.

Sumir arma em animações que ela não tem é normal: a adaga não aparece em spellcast e shoot, e a espada longa só golpeia na área oversize. Registre isso no resumo. Se algo estiver quebrado, troque a peça (ou a arma por uma que tenha a animação) e rode `montar` de novo.

### 3. Baixar
```bash
python3 $L baixar ficha.json --saida <scratchpad>/sprite_<nome>
```
Ele monta de novo e salva `spritesheet.png`, `credits.txt`, `credits.csv`, `animacoes.zip` (uma imagem por animação, inclusive as grandes) e `gerador.json`. Confira em `relatorio.json › png` que largura e altura são múltiplos de 64.

### 4. Integrar no projeto
1. **Pasta de destino:** use a que João pedir. Senão, procure a pasta de sprites existente (`git ls-files | grep -iE 'sprites?/|characters?/'`). Sem nenhuma, use `assets/sprites/characters/` **dentro da pasta que o jogo publica**. No Rolagem Final o site publica só `game/`, então o destino é `game/assets/sprites/characters/`.
2. Rode:
   ```bash
   python3 $L integrar --saida <scratchpad>/sprite_<nome> --projeto . --pasta game/assets/sprites/characters --nome <nome>
   ```
   Ele cria `<nome>.png` e `<nome>.json` na pasta, e cria ou atualiza o `CREDITS.md` na pasta `assets` correspondente (uma seção por sprite, trocada no lugar se o sprite for refeito). Se o arquivo já existir, ele recusa; só use `--sobrescrever` quando a troca foi pedida.
   O `<nome>.json` descreve o quadro (64×64), a grade, a ordem das direções, a linha e o número de quadros de cada animação, as animações grandes (y, tamanho do quadro, colunas), as camadas, a URL do gerador e as licenças.
3. **Registro de personagens:** procure um registro existente antes de criar qualquer coisa:
   `grep -rniE "spritesheet|frameWidth|frame_width|load\.spritesheet|sprites/characters|SPRITES|PERSONAGENS" --include=*.{js,ts,json,gd,tres,cs,lua,py} .`
   - Se existir (JSON de personagens, `load.spritesheet` do Phaser, `.tres`/`SpriteFrames` do Godot, tabela em código), acrescente o novo sprite **no mesmo formato**, com quadro 64×64, e as linhas e quadros do `<nome>.json`.
   - Se não existir, não invente código nem sistema novo: o `<nome>.json` ao lado do PNG já serve de registro. Diga isso no resumo.
   - **Rolagem Final hoje:** o jogo é 3D (Three.js em `render.js`) e os retratos são gerados em `retratos.js`. Não há registro de sprites 2D. Não mexa em `render.js`, `engine.js` nem `data.js` para usar o sprite, a não ser que João peça.
4. Não faça commit nem push por conta própria, a não ser que João peça (no Rolagem Final, push na `main` publica o site). Mostre o que mudou com `git status`.

### 5. Resumo final (sempre neste formato)
1. **Onde foi salvo:** caminho do PNG, do JSON de metadados e do `CREDITS.md`.
2. **Camadas aplicadas:** tabela na ordem das 6 etapas (pedido → item usado → cor). Marque as substituições ("pedido: manto; não existe para corpo masculino; usei camisa longa + cinto de robe").
3. **Dimensões e grade:** largura×altura em px, colunas×linhas de 64×64, as 6 animações padrão com linha inicial e quadros, e a área oversize (se houver).
4. **Avisos:** animações em que a arma ou peça não aparece, peças que o gerador não aplicou, licenças envolvidas (destaque CC-BY-SA/GPL), e a URL da montagem para refazer ou ajustar à mão.

## Regras
- Confirme a prévia visualmente antes de baixar, sempre.
- Nunca use item, cor ou id que o catálogo não mostrou. Substituições sempre vão para o resumo.
- Créditos são obrigatórios: nunca integre um sprite sem a seção dele no `CREDITS.md`.
- Não apague nem sobrescreva sprites existentes sem pedido.
- Para refazer ou ajustar um sprite, reutilize a ficha (ou a URL do `relatorio.json`), mude só o necessário e rode de novo os passos 2 a 4 com `--sobrescrever`.
- Se o gerador mudar (botão renomeado, módulo de metadados com outro nome), o script falha com uma mensagem clara. Abra a página com o Playwright, descubra o novo nome e corrija `scripts/lpc.py`, em vez de contornar na mão.

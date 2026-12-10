# Cenas por dados (sem código novo)

Uma aventura nova descreve em `data.js` tudo o que aparece na tela fora do combate. O `render.js` monta a cena e anima a reação ao voto sozinho. Só escreva código em `render.js` para um efeito que não exista nesta lista (e, nesse caso, acrescente o efeito à lista para as próximas runs).

## Personagens (`PERSONAGENS`)

Declare em `data.js` um objeto global com cada NPC e cada inimigo humanoide novo. A mesma ficha desenha o retrato 2D e o modelo 3D.

```js
const PERSONAGENS={
  ellen:{nome:'Ellen', pele:'#e0b896', corpo:'#4a6a3a', capacete:'cabelo', cabelo:'#c86a2a', fundo:'#1e2a1a'},
  espantalho:{nome:'Espantalho', pele:'#c8a868', corpo:'#6a5a3a', pernas:'#4a3a2a', capacete:'cabelo', cabelo:'#d8c070', olhosBrilham:'#ff8a2a', arma:'maca'},
};
```

- Campos do retrato: `pele`, `corpo`, `capacete` (`cabelo`, `panela`, `capuz_culto`, `coroa`, `mascara`, `penas`, `crista`, `nenhum`…), `cabelo`, `barba`, `focinho` (vira kobold), `olho`, `fundo`.
- Campos extras do 3D (opcionais, direto na ficha ou em `corpo3d:{…}`): `pernas`, `detalhe`, `escala`, `largura`, `manto`, `saia`, `capa`, `arma` (`espada`, `adaga`, `maca`, `machado`, `lanca`, `cajado`, `arco`, `garras`), `escudo`, `olhosBrilham`, `curvado`, `cauda`, `chifres`, `asas`, `cabeloLongo`.
- Inimigo novo: em `INIMIGOS`, use `modelo:'espantalho'` com a mesma chave da ficha.
- NPC da decisão: `npc:{quem:'npc:ellen', exp:'medo', txt:'…'}`, como já é hoje.

## Cena da decisão (`DECISOES[id].cena`)

```js
cena:{
  npc:{quem:'ellen', pose:'na_gaiola'},            // ou só 'ellen'
  objetos:['gaiola', {tipo:'barris', x:4, z:-3.4}, {tipo:'livro', principal:true, cor:'#3a6a2a'}],
  extras:[{quem:'espantalho', n:2, pose:'guarda'}, {quem:'kobold', pose:'dormindo', x:5, z:-3}],
  reacoes:{
    'ellen=aliada':['extras_caem','junta'],
    'ellen=foi':['solta','vai_embora'],
    'tesouro':['abre:1','ouro:1'],                  // flag verdadeira
    'op3':['bravo'],                                // 3ª opção escolhida
    '*':['triste'],                                 // qualquer outro resultado
  },
  // opcionais: foco:[x,y,z], dist, ang
}
```

- **Sem `cena`:** se a decisão tem `npc`, ele aparece sozinho na sala (com medo se `exp:'medo'`); sem NPC, aparece um cristal. Funciona, mas fica pobre: sempre descreva a cena.
- **Posições:** a sala da decisão usa x de −1 a 6 e z de −4,5 a −1 (o grupo fica em −1,2; 1,5). Sem `x`/`z`, os objetos ocupam vagas automáticas e os figurantes ficam dos lados do NPC.
- **Poses do NPC:** `em_pe`, `medo` (mãos ao alto e tremendo), `maos`, `na_gaiola` (precisa do objeto `gaiola`), `deitado` (em cima do `altar` ou `mesa`), `ajoelhado`, `acorrentado` (põe uma corrente ao lado), `trabalhando`.
- **Poses dos figurantes:** `guarda`, `dormindo`, `trabalhando`, `maos`, `medo`.
- **`quem`:** uma chave de `PERSONAGENS`, um NPC antigo (`tobias`, `pip`, `marina`, `mineiro`), `kobold` ou um modelo de inimigo existente (`cultista`, `esqueleto`, `zumbi`, `guarda`, `homem_peixe`, `fanatico`…).

### Objetos

`altar`, `mesa`, `gaiola`, `corrente`, `fonte`, `poco`, `cristal`, `orbe`, `livro`, `bau`, `ovo`, `estatua`, `pilar`, `trono`, `tumulo`, `fogueira`, `velas`, `barris`, `caixas`, `alavanca`, `estandarte`, `ossos`, `portao`. Cada um aceita `cor`, `x`, `z`, `giro` e `principal:true` (o objeto que pulsa e que os passos usam por padrão).

### Passos de reação

Rodam em sequência, na ordem da lista. `:n` aponta para o objeto de índice n em `objetos` (sem número, vale o principal). A câmera olha o objeto citado.

- NPC: `solta`, `junta` (vem até o grupo), `vai_embora`, `foge` (some na fumaça), `some` (some brilhando), `levado`, `comemora`, `aceno`, `triste`, `bravo`, `cai`.
- Figurantes: `extras_fogem`, `extras_caem`, `extras_juntam`, `extras_comemoram`, `extras_acordam`.
- Objetos: `quebra`, `pega` (voa até o grupo), `brilha`, `apaga`, `fogo`, `abre`.
- Grupo e tela: `cura`, `dano`, `pocoes`, `ouro`, `tremor`, `luz`, `espera`.

Toda opção da decisão precisa de uma reação. Teste cada uma com o roteiro de cena e confira os prints.

## Cenário da aventura (`AVENTURAS[id].cenario`)

```js
cenario:{
  chao:['folhas','raizes','cogumelos'],   // detalhes espalhados nas bordas de toda sala
  particulas:'#c8f08a',                    // cor da poeira no ar
  corPoca:'#2fb8c8',                       // se usar 'pocas'
  arena:[{tipo:'trono', x:7.4, z:0, giro:-1.57}, {tipo:'pilar', x:4.8, z:-3}, {tipo:'fogueira', x:5.4, z:0}],
  props:[{tipo:'velas'}, {tipo:'estandarte', cor:'#6a1e2a'}, {tipo:'mesa'}, {tipo:'barris'}],  // adereços nas bordas de toda sala
}
```

- Chão: `ossos`, `brasas`, `pocas`, `cristais`, `raizes`, `teias`, `moedas`, `folhas`, `cogumelos`, `neve`, `areia`, `trilhos`, `runas`, `pedras`.
- Arena do chefe final: lista de objetos (os mesmos da cena) na área do chefe, x de 4 a 8. Sem `arena`, entra um estrado com pilares, estandartes e velas na cor de acento.
- Sem `cenario`, o chão recebe pedras e runas na cor do tema.
- Adereços de borda (`props`): objetos da lista de cena espalhados junto às paredes de toda sala. Sem `props`, entram barris, caixotes, velas e estátuas neutras (nunca as lápides da cripta).

## Investigação em grupo (`INVESTIGACOES` e `AVENTURAS[id].investigacao`)

Com `investigacao:'quarto'` no pacote, a run ganha uma sala de investigação logo depois da intro. Cada herói escolhe um ponto diferente e rola o teste; as CPUs ficam com os pontos que sobram (depois das pessoas). Cada sucesso vira uma prova no caderno do grupo (`G.flags.provas` e `G.flags.caderno`). Depois o grupo vota a resposta da pergunta.

```js
const INVESTIGACOES={
  quarto:{titulo:'O Quarto Trancado', txt:'…', npc:{quem:'npc:brites',exp:'bravo',txt:'…'},
    pontos:[
      {nome:'A tranca e a poça', attr:'int', cd:12, prova:'…', falha:'…', aponta:true},   // aponta: ajuda as CPUs a votar certo
      {nome:'O bilhete na mesa', attr:'int', cd:14, prova:'…', falha:'…', flagOk:'bilhete_falso', flagFalha:'pista_falsa'},
    ],
    pergunta:'…', respostas:['Lâmina','Veneno','Frio'], certa:2, flagCerta:'causa_certa', okTxt:'…', erroTxt:'…',
    cena:{ /* mesmo formato da cena de decisão */ } },
};
```

- `prova(G, txt)` (global em data.js) soma uma prova ao caderno; use nos `efeito` das decisões e no `ok` dos puzzles.
- Uma decisão com `caderno:true` mostra o caderno na tela de voto, e `txt` pode ser uma função `G=>texto` (por exemplo, para listar as provas na acusação).

## Puzzles fixos e com texto da aventura

- `puzzles:['codigo','memoria']`: a run usa esses dois tipos (o 1º e o 2º puzzle), e o 2º sempre acontece.
- `puzzleTxt:{codigo:{titulo, intro, pista:'Página do diário: ', erro(G,api), ok(G,api), falhou(G,api)}}`: troca título, introdução, prefixo das pistas do `codigo` (ou `item` no lugar de "Porta" no `portas`) e o que acontece ao errar, resolver e falhar. `ok` e `falhou` devolvem o texto narrado; `erro` devolve a linha do registro. As 2 poções de recompensa continuam.

## Ganchos de chefe

- Golpe em área com `alvo:'desafiado'` e `alvos:1`: o chefe mira quem o desafiou (ou o alvo que escolheria); `{alvo}` no `aviso` vira o nome.
- `extraFinal:G=>['criado_gelado']` no pacote: inimigos a mais no chefe final, conforme as flags.
- Objeto de arena com efeito próprio precisa de um ramo em `atualizarArena`/`efeitosDeRodada` (engine.js); `escultura` (Severina: +1 de CA e 1 PV por rodada por escultura de pé) é o exemplo mais simples.


# Mapeamento: descrição em português → itens do gerador LPC

Ids conferidos no catálogo do gerador em dezembro de 2026 (657 itens). O catálogo muda: **confirme sempre com `lpc.py catalogo <termo>`** antes de usar um id. Entre `<...>` estão os corpos permitidos quando o item não serve para todos.

## Corpo (`corpo` da ficha)
| Pedido | corpo |
|---|---|
| homem, masculino | `male` |
| mulher, feminina | `female` |
| musculoso, brutamontes, meio-ogro | `muscular` (atenção: armaduras de couro/placa/malha e muitas roupas não existem para `muscular`) |
| jovem, baixinho (halfling, gnomo) | `teen` (atenção: adaga, espadas curtas e espada longa não existem para `teen`; arco, cajado, lança e arming sword existem) |
| criança | `child` (poucas roupas e armas) |

## Raça (camadas `body` + `head` + extras)
`body` = `body` (Body Color) com a cor da pele; a cabeça segue a mesma cor se tiver "segue a cor do corpo".

| Raça | Camadas sugeridas |
|---|---|
| Humano | `heads_human_male` / `heads_human_female` (variações: `_elderly`, `_gaunt`, `_plump`, `_small`) |
| Elfo | cabeça humana + `head_ears_elven` (ou `head_ears_medium`, `head_ears_hang`, `head_ears_down`) |
| Anão | `heads_human_male_plump` ou `_small` + barba (`beards_winter`, `beards_medium`) — não existe cabeça de anão |
| Halfling / Gnomo | corpo `teen` + cabeça humana; gnomo pode ganhar `head_ears_big` — não existem cabeças próprias |
| Orc / Meio-orc | `heads_orc_male` / `heads_orc_female`, pele `green`, `dark_green` ou `olive` |
| Goblin | `heads_goblin`, pele `green` ou `bright_green` |
| Troll / Meio-ogro | `heads_troll` (ou `heads_orc_male`) com corpo `muscular` |
| Tiefling | cabeça humana + `head_horns_curled` ou `head_horns_backwards` + `tail_lizard_alt`; pele `lavender` ou `all.lpcr.red` |
| Draconato | `heads_lizard_male` / `heads_lizard_female` + `tail_lizard` (+ `wings_lizard` se pedir asas), pele `green`, `dark_green` ou `blue` |
| Esqueleto | `body_skeleton` + `heads_skeleton` <male,female,teen> |
| Zumbi | `body_zombie` + `heads_zombie`, cor `zombie_green` |
| Vampiro | cabeça `heads_vampire` |
| Homem-lobo / homem-fera | `heads_wolf_male`, `heads_minotaur`, `heads_boarman`, `heads_rat`... + `tail_wolf` |

Peles (`body.ulpc`): light, amber, olive, taupe, bronze, brown, black, blue, bright_green, dark_green, green, lavender, pale_green, zombie, zombie_green, fur_*. Também `lpcr.ivory`, `lpcr.porcelain`, `lpcr.peach`, `lpcr.tan`, `lpcr.tawny`, `lpcr.honey`, `lpcr.bronze`, `lpcr.brown`, `lpcr.coffee` e a paleta `all.lpcr.*`.

## Cabeça, cabelo e rosto
- Expressão (`expression`): `face_neutral`, `face_angry`, `face_happy`, `face_sad`, `face_shock`, `face_shame`... (sem `hurt` na expressão: é normal o relatório acusar).
- Cabelo (`hair`, 91 opções): curto `hair_plain`, `hair_buzzcut`, `hair_messy1`, `hair_parted`; longo `hair_long`, `hair_long_straight`, `hair_xlong`; preso `hair_ponytail`, `hair_braid`, `hair_topknot_long`; careca `hair_balding`. Cores `hair.ulpc`: black, raven, dark_brown, chestnut, light_brown, blonde, platinum, white, gray, red, ginger, redhead...
- Barba (`beard`): `beards_beard`, `beards_medium`, `beards_trimmed`, `beards_winter`, `beards_5oclock_shadow`. Bigode (`mustache`): `beards_mustache`, `beards_handlebar`, `beards_walrus`...
- Orelhas pontudas (`ears`): `head_ears_elven`, `head_ears_medium`, `head_ears_long`. Chifres (`horns`): `head_horns_curled`, `head_horns_backwards`.

## Torso
| Pedido | Item (tipo) |
|---|---|
| armadura de couro, gibão | `torso_armour_leather` (armour) <male,female,teen> |
| cota de malha | `torso_chainmail` (chainmail) <male,female,teen> — pode ir junto com uma camisa ou tabardo |
| armadura de placas | `torso_armour_plate` (armour) <male,female,teen> + `arms_armour` + `shoulders_pauldrons` + `legs_armour` + `feet_armour` |
| armadura romana/legionário | `torso_armour_legion` |
| tabardo, sobreveste | `torso_jacket_tabard` (jacket) |
| túnica | `torso_clothes_tunic` <female>; para homem use `torso_clothes_longsleeve_laced` ou `torso_clothes_longsleeve` |
| manto de mago, robe | `torso_clothes_robe` <female>; para homem: `torso_clothes_longsleeve` comprida + `belt_robe`, ou `torso_jacket_iverness` (capa-casaco) <male> |
| camisa simples | `torso_clothes_shortsleeve`, `torso_clothes_tshirt`, `torso_clothes_sleeveless` |

Metais (`metal.ulpc`): ceramic, brass, copper, bronze, iron, steel, silver, gold. Tecido (`cloth.ulpc`): brown, leather, walnut, yellow, tan, orange, rose, maroon, red, pink, lavender, purple, blue, navy, teal, bluegray, forest, green, white, sky, slate, gray, black, charcoal.

## Pernas e pés
- Calças: `legs_pants`, `legs_pants2` (longa), `legs_pantaloons`, `legs_cuffed`; músculos: `legs_widepants` <muscular>; saias: `legs_skirts_plain`, `legs_skirts_slit`, `legs_skirts_legion`; grevas/armadura: `legs_armour`.
- Pés: botas `feet_boots_basic`, `feet_boots_fold`, `feet_boots_rim`, `feet_boots_revised`; sapatos `feet_shoes_basic`, `feet_shoes_ghillies`; sandálias `feet_sandals`; armadura `feet_armour`.

## Acessórios
- Capuz: `hat_hood_cloth` (Hood), `hat_hood_sack_cloth`. Capa: `cape_solid`, `cape_tattered` (+ fecho no pescoço `neck_capeclip` ou `neck_capetie`).
- Chapéu de mago: `hat_magic_wizard` (variantes `base_*`), `hat_magic_celestial`. Coroa: `hat_formal_crown`. Elmos: `hat_helmet_*` (`nasal`, `barbarian`, `barbarian_viking`, `horned`, `greathelm`, `bascinet`, `armet`, `kettle`, `legion`...).
- Luvas `arms_gloves`; braçadeiras `arms_bracers`; ombreiras `shoulders_pauldrons`, `shoulders_mantal`, `shoulders_legion`; cintos `belt_leather`, `belt_double`, `belt_loose`, `belt_robe`; mochila `backpack`, `backpack_squarepack`; cachecol `neck_scarf`; tapa-olho: tipo `facial_eyes` (busque `lpc.py catalogo eyepatch`).

## Armas e escudos (confira as animações!)
O gerador mostra a arma só nas animações que ela tem. O relatório de `montar` lista o que falta.
| Pedido | Item | Observação |
|---|---|---|
| adaga, punhal | `weapon_sword_dagger` | thrust, walk, slash, hurt; sem spellcast/shoot; não existe para `teen` |
| espada curta / arming sword | `weapon_sword_arming` (cores de metal) | 7 animações, serve para `teen` |
| espada longa | `weapon_sword_longsword` | golpes só em "oversize" (192 px): slash_oversize, thrust_oversize |
| sabre, cimitarra, rapieira, katana | `weapon_sword_saber`, `_scimitar`, `_rapier`, `_katana` | golpes oversize |
| maça, mangual, machado de guerra | `weapon_blunt_mace`, `_flail`, `_waraxe` | |
| clava | `weapon_blunt_club` | |
| cajado | `weapon_magic_simple`, `weapon_magic_gnarled`, `weapon_magic_diamond` (cores light/medium/dark/red...) | spellcast e thrust |
| varinha | `weapon_magic_wand` | |
| arco | `weapon_ranged_bow_normal`, `_recurve`, `_great` | shoot |
| besta | `weapon_ranged_crossbow` | |
| lança, tridente, alabarda | `weapon_polearm_spear`, `_trident`, `_halberd`, `_longspear` | thrust |
| escudo | `shield_heater_wood`, `shield_round`, `shield_kite`, `shield_crusader`, `shield_spartan` | ocupa a mão esquerda |

## Classes do Rolagem Final (ponto de partida)
| Classe | Sugestão |
|---|---|
| Guerreiro | malha ou placas, `hat_helmet_nasal`, `weapon_sword_arming` + `shield_heater_wood` |
| Paladino | placas + `torso_jacket_tabard` branco/dourado, `hat_helmet_greathelm`, maça + `shield_crusader` |
| Clérigo | túnica ou camisa longa + `torso_jacket_tabard`, `weapon_blunt_mace`, `shield_round` |
| Mago | camisa longa ou robe, `hat_magic_wizard`, `weapon_magic_gnarled` |
| Ladino | couro, `hat_hood_cloth` escuro, `cape_solid`, `weapon_sword_dagger` |
| Bardo | camisa com laço, `hat_tricorne`/`hat_cap_bonnie`, `weapon_sword_rapier` (não há alaúde) |
| Patrulheiro | couro verde/marrom, `hat_hood_cloth` `forest`, `cape_tattered`, `weapon_ranged_bow_normal` |
| Bárbaro | corpo `muscular`, sem camisa ou `torso_clothes_sleeveless`, `legs_widepants`, `hat_helmet_barbarian`, `weapon_blunt_waraxe` |

## Cores em português
preto `black` · branco `white` · cinza `gray` · grafite/escuro `charcoal` (ou `all.lpcr.midnight`/`all.lpcr.soot`) · vermelho `red` · vinho `maroon` · azul `blue` · azul-marinho `navy` · verde `green` · verde-escuro `forest` · marrom `brown` · couro `leather` · bege `tan` · amarelo `yellow` · laranja `orange` · roxo `purple` · lilás `lavender` · rosa `pink` · dourado `gold` · prateado `silver` · aço `steel` · ferro `iron` · bronze `bronze`.

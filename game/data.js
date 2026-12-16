// ===== Conteúdo do jogo: raças, classes, inimigos, aventuras =====
// Regras inspiradas no SRD 5e (licença aberta). Aventuras e textos são originais.
'use strict';

const ATTRS = ['for','des','con','int','sab','car'];
const ATTR_NOME = {for:'Força',des:'Destreza',con:'Constituição',int:'Inteligência',sab:'Sabedoria',car:'Carisma'};

const RACAS = {
  humano:   {nome:'Humano', bonus:{for:1,des:1,con:1,int:1,sab:1,car:1}, escala:1, pele:['#e0b48f','#c68a5e','#8d5a3b','#f1cfb0','#5c3a26'], traco:'Versátil: +1 em todos os atributos. Inspiração Heroica: vantagem no próximo d20, 1x por descanso longo.'},
  anao:     {nome:'Anão', bonus:{con:2,sab:1}, escala:.8, largura:1.25, pele:['#d9a47c','#b97b55','#e8bf9a'], traco:'Robustez anã (+3 PV), resistência a veneno e vantagem em salvaguardas de Constituição (regra da casa).', resist:['veneno'], pvExtra:3, barba:true},
  elfo:     {nome:'Elfo', bonus:{des:2,int:1}, escala:1.05, largura:.9, pele:['#f3dcc4','#e3c3a3','#c9a283'], traco:'Sentidos aguçados: +2 para investigar. Fogo das Fadas: marca até 2 inimigos, e ataques contra eles têm vantagem (1x por descanso longo).', orelhas:true},
  halfling: {nome:'Halfling', bonus:{des:2,car:1}, escala:.68, pele:['#e7bd98','#c99470'], traco:'Sortudo: rola de novo um 1 natural no d20.'},
  meio_orc: {nome:'Meio-Orc', bonus:{for:2,con:1}, escala:1.08, largura:1.12, pele:['#7d9a66','#8a8f5c','#6b8a6a'], traco:'Resistência implacável: cai para 1 PV em vez de 0, uma vez. Críticos causam um dado extra.', presas:true},
  tiefling: {nome:'Tiefling', bonus:{car:2,int:1}, escala:1, pele:['#b4433d','#8e3a5a','#c25a44'], traco:'Resistência a fogo e Repreensão Infernal (2d10 de fogo, 1x).', resist:['fogo'], chifres:true, cauda:true},
  draconato:{nome:'Draconato', bonus:{for:2,car:1}, escala:1.1, largura:1.1, pele:['#b8452f','#3f7f5f','#c9a13a','#4a6fa5','#cfd4da'], traco:'Sopro dracônico (2d6 de fogo em até 3 inimigos) e resistência a fogo.', resist:['fogo'], focinho:true, cauda:true},
  gnomo:    {nome:'Gnomo', bonus:{int:2,con:1}, escala:.66, pele:['#f0c9a8','#d8a885'], traco:'Esperteza gnômica: vantagem em testes de resistência de Int, Sab e Car.'},
  meio_ogro:{nome:'Meio-Ogro', bonus:{for:2,con:2,int:-1}, escala:1.35, largura:1.3, pele:['#8b9a7a','#9a8f78','#7c8a8f'], traco:'Pancada brutal: +1d4 de dano em ataques corpo a corpo. (Raça da casa.)', presas:true},
};

const CLASSES = {
  guerreiro:  {nome:'Guerreiro', dv:10, ordem:['for','con','des','sab','car','int'], salv:['for','con'],
    arma:{nome:'Espada longa',dado:'1d8',attr:'for',tipo:'cortante',corpo:true,modelo:'espada'}, escudo:true, crit:19,
    ca:c=>18, acoes:['atacar','surto','folego','desafiar','proteger'], rec:{surto:1,folego:1},
    cores:{corpo:'#8a95a3',detalhe:'#a8322d',pernas:'#4d5560'}, capacete:'elmo', traco:'Tanque do grupo: Desafia inimigos a atacá-lo e Protege aliados com o escudo. Crítico em 19–20.'},
  paladino:   {nome:'Paladino', dv:10, ordem:['for','car','con','sab','des','int'], salv:['sab','car'], conj:'car', slots:{1:3},
    arma:{nome:'Espada longa',dado:'1d8',attr:'for',tipo:'cortante',corpo:true,modelo:'espada'}, escudo:true,
    ca:c=>18, acoes:['atacar','golpe','maos'], rec:{maos:15},
    cores:{corpo:'#d9cfa8',detalhe:'#2f5fa8',pernas:'#9c9372'}, capacete:'elmo_dourado', capa:'#2f5fa8', traco:'Golpe Divino (+2d8 radiante) e Cura pelas Mãos.'},
  clerigo:    {nome:'Clérigo', dv:8, ordem:['sab','con','for','des','car','int'], salv:['sab','car'], conj:'sab', slots:{1:4,2:2},
    arma:{nome:'Maça',dado:'1d6',attr:'for',tipo:'contundente',corpo:true,modelo:'maca'}, escudo:true,
    ca:c=>14+Math.min(2,c.mod.des)+2, acoes:['atacar','chama','curar','palavra','bencao','arma_esp','golpe_esp','preservar'], rec:{canalizar:1},
    cores:{corpo:'#e9e3d3',detalhe:'#d1a43a',pernas:'#a59a80'}, capacete:'capuz_claro', traco:'Domínio da Vida: curas recuperam +3 PV. Arma Espiritual (2º círculo, ação bônus, dura o combate) e Preservar a Vida (Canalizar Divindade: 15 PV divididos entre os aliados, até a metade do PV de cada, 1 por descanso longo). Regra simplificada: pode lançar magia de ação bônus e de ação no mesmo turno.'},
  mago:       {nome:'Mago', dv:6, ordem:['int','des','con','sab','car','for'], salv:['int','sab'], conj:'int', slots:{1:4,2:2},
    arma:{nome:'Cajado',dado:'1d6',attr:'for',tipo:'contundente',corpo:true,modelo:'cajado'},
    ca:c=>13+c.mod.des, acoes:['raio_fogo','misseis','despedacar','atacar'],
    cores:{corpo:'#4b3a8c',detalhe:'#d8b84a',pernas:'#3a2d6e'}, capacete:'chapeu_mago', manto:true, traco:'Armadura Arcana ativa. Magias de área.'},
  ladino:     {nome:'Ladino', dv:8, ordem:['des','con','int','sab','car','for'], salv:['des','int'],
    arma:{nome:'Rapieira',dado:'1d8',attr:'des',tipo:'perfurante',corpo:true,modelo:'adaga'},
    ca:c=>11+c.mod.des, acoes:['atacar','esconder','corrida_ardilosa'],
    cores:{corpo:'#3a3530',detalhe:'#7a1f2b',pernas:'#25211e'}, capacete:'capuz_escuro', traco:'Ataque Furtivo (+2d6) com vantagem ou com um aliado de pé colado no alvo. Ação Ardilosa: depois de agir, pode se esconder (sem inimigo colado) ou correr.'},
  bardo:      {nome:'Bardo', dv:8, ordem:['car','des','con','sab','int','for'], salv:['des','car'], conj:'car', slots:{1:4,2:2},
    arma:{nome:'Rapieira',dado:'1d8',attr:'des',tipo:'perfurante',corpo:true,modelo:'alaude'},
    ca:c=>11+c.mod.des, acoes:['atacar','zombaria','onda','palavra','inspirar'],
    cores:{corpo:'#c2513a',detalhe:'#e8c35a',pernas:'#3b5d8a'}, capacete:'chapeu_pena', traco:'Inspiração Bárdica (+1d6) e magias de controle.'},
  patrulheiro:{nome:'Patrulheiro', dv:10, ordem:['des','sab','con','for','int','car'], salv:['for','des'], conj:'sab', slots:{1:3},
    arma:{nome:'Arco longo',dado:'1d8',attr:'des',tipo:'perfurante',corpo:false,modelo:'arco'},
    ca:c=>14+Math.min(2,c.mod.des), acoes:['atacar','marca','curar'],
    cores:{corpo:'#4f6b3a',detalhe:'#8a6a3a',pernas:'#3c3a2a'}, capacete:'capuz_verde', capa:'#3d5a2c', traco:'Matador de Colossos: +1d8 contra alvos feridos. Marca do Caçador.'},
  barbaro:    {nome:'Bárbaro', dv:12, ordem:['for','con','des','sab','car','int'], salv:['for','con'],
    arma:{nome:'Machado grande',dado:'1d12',attr:'for',tipo:'cortante',corpo:true,modelo:'machado'},
    ca:c=>10+c.mod.des+c.mod.con, acoes:['atacar','imprudente','furia'], rec:{furia:3},
    cores:{corpo:'#7a5236',detalhe:'#c9b79a',pernas:'#5a3d28'}, capacete:'nenhum', bracosNus:true, traco:'Fúria: +2 de dano e metade do dano físico.'},
};
const ARRAY_PADRAO = [15,14,13,12,10,8];

// ---------- Inimigos ----------
// ataques: bonus de acerto, dado de dano, tipo. hab: habilidades especiais.
const INIMIGOS = {
  esqueleto:{nome:'Esqueleto', ca:13, pv:13, des:2, ataques:[{nome:'Espada curta',bonus:4,dano:'1d6+2',tipo:'perfurante'}], vuln:['contundente'], imune:['veneno'], tags:['morto-vivo'], modelo:'esqueleto'},
  zumbi:{nome:'Zumbi', ca:8, pv:22, des:-2, vel:4, ataques:[{nome:'Pancada',bonus:3,dano:'1d6+1',tipo:'contundente'}], imune:['veneno'], tags:['morto-vivo'], tenaz:true, modelo:'zumbi'},
  carnical:{nome:'Carniçal', ca:12, pv:22, des:2, ataques:[{nome:'Garras',bonus:4,dano:'2d4+2',tipo:'cortante',paralisa:{cd:10}}], imune:['veneno'], tags:['morto-vivo'], modelo:'carnical'},
  cavaleiro:{nome:'Sir Aldric, o Cavaleiro Sepulcral', chefe:true, raio:.55, ca:15, pv:52, des:1, multi:2,
    ataques:[{nome:'Espada longa',bonus:5,dano:'1d8+3',tipo:'cortante'},{nome:'Toque drenante',bonus:5,dano:'1d6+3',tipo:'necrotico'}],
    hab:[{id:'grito',nome:'Grito da Sepultura',tipo:'area',save:'sab',cd:13,dano:'3d8',dtipo:'psiquico',alvos:4,recarga:5,aviso:'Sir Aldric ergue o elmo e enche o peito de um ar que não respira há séculos.'}],
    resist:['necrotico'], imune:['veneno'], tags:['morto-vivo'], modelo:'cavaleiro', furiaTxt:'Sir Aldric crava a espada no chão e ruge. A luz fria do elmo fica vermelha.', falas:{inicio:'Ninguém passa pelo juramento de Aldric.', furia:'O juramento... ainda me prende!', morte:'Enfim... posso... descansar.', ecos:[{se:f=>f.filacterio_destruido, inicio:'Sinto o frio da prata partida. Meu rei sangra, e vocês vão pagar cada gota.'},{se:f=>f.tobias==='leal', inicio:'O coveiro anda com vocês? Ele cavou a minha cova. Hoje eu cavo a dele.'},{se:f=>f.fonte==='bebeu', furia:'Beberam da fonte dos mortos... agora ela cobra de vocês por dentro!'}]}},
  lich:{nome:'O Rei Sem Nome', chefe:true, final:true, ca:15, pv:70, des:2, multi:1,
    ataques:[{nome:'Toque gélido',bonus:6,dano:'2d10',tipo:'necrotico',dist:true}],
    hab:[{id:'raio',nome:'Coroa de Sombras',tipo:'area',save:'con',cd:14,dano:'4d6',dtipo:'necrotico',alvos:5,recarga:5,aviso:'A coroa do Rei Sem Nome começa a girar e a escurecer, puxando a luz das tochas.'},
         {id:'invocar',nome:'Erguer os Mortos',tipo:'invocar',criatura:'esqueleto',n:2,quando:.5}],
    leg:1, resist:['frio','necrotico'], imune:['veneno'], tags:['morto-vivo'], modelo:'lich', furiaTxt:'O Rei Sem Nome solta uma risada seca, e a coroa pega fogo verde.', falas:{inicio:'Vieram me devolver meu nome?', furia:'Vocês vão implorar pelo esquecimento!', morte:'Meu nome... alguém... lembra...', ecos:[{se:f=>f.relicario_intacto, inicio:'Ninguém tocou no meu coração. Por educação, vou matá-los devagar.'},{se:f=>f.filacterio_levado, inicio:'Trouxeram meu coração até mim. Que serviçais atenciosos.', morte:'Na mochila... ele ainda bate... eu volto...'},{se:f=>f.filacterio_destruido, furia:'Sem o relicário eu ainda sou rei! AJOELHEM!'}]},
    fase2:{cond:f=>!f.filacterio_destruido, pv:.5, texto:'O Rei Sem Nome se desfaz em pó... [[tremor]]e o pó se ergue de novo. Em algum lugar, o relicário ainda pulsa. "Vocês não podem matar o que não lembram o nome."'}},

  kobold:{nome:'Kobold', ca:12, pv:7, des:2, ataques:[{nome:'Adaga envenenada',bonus:4,dano:'1d4+2',tipo:'veneno'}], matilha:true, modelo:'kobold'},
  kobold_alado:{nome:'Kobold Alado', ca:13, pv:9, des:2, vel:7, ataques:[{nome:'Pedra lançada',bonus:5,dano:'1d6+2',tipo:'contundente',dist:true}], matilha:true, modelo:'kobold_alado'},
  xama:{nome:'Kobold Xamã', ca:12, pv:24, des:2, ataques:[{nome:'Raio de brasa',bonus:5,dano:'2d6',tipo:'fogo',dist:true}],
    hab:[{id:'curar',nome:'Cântico de Escamas',tipo:'cura',dano:'2d8+2',recarga:4}], modelo:'xama'},
  krix:{nome:'Krix, o Guarda-Escamas', chefe:true, ca:16, pv:50, des:1, multi:2,
    ataques:[{nome:'Lança',bonus:5,dano:'1d8+3',tipo:'perfurante'},{nome:'Lança',bonus:5,dano:'1d8+3',tipo:'perfurante'}],
    hab:[{id:'sopro',nome:'Bafo de Brasa',tipo:'area',save:'des',cd:13,dano:'5d6',dtipo:'fogo',alvos:3,recarga:5,aviso:'A garganta de Krix brilha por baixo das escamas, e fumaça sai pelos dentes.'}],
    resist:['fogo'], modelo:'guarda', furiaTxt:'Krix arranca a placa de escama rachada e bate no peito. "KRIX NÃO CAI!"', falas:{inicio:'Krix guarda a Mãe de Fogo! Krix nunca cai!', furia:'KRIX! NÃO! CAI!', morte:'Krix... caiu...', ecos:[{se:f=>f.pip==='aliado', inicio:'PIP! Pip traidor anda com os altos! Krix assa Pip depois!'},{se:f=>f.mineiros==='livres', inicio:'Os carneiros fugiram! Krix vai buscar todos de volta, um por um!'},{se:f=>f.pip==='aliado', morte:'Pip... conta pra Mãe... que Krix não fugiu...'}]}},
  dragoa:{nome:'Brasaviva, a Jovem Dragoa', chefe:true, final:true, vel:8, raio:1.3, alc:2, ca:16, pv:115, des:0, multi:2,
    ataques:[{nome:'Mordida',bonus:6,dano:'1d10+3',tipo:'perfurante'},{nome:'Garra',bonus:6,dano:'1d6+3',tipo:'cortante'},{nome:'Garra',bonus:6,dano:'1d6+3',tipo:'cortante'}],
    hab:[{id:'sopro',nome:'Sopro de Fogo',tipo:'area',save:'des',cd:14,dano:'4d6',dtipo:'fogo',alvos:5,recarga:4,raio:3.5,aviso:'A garganta de Brasaviva incha e brilha em brasa. O chão começa a derreter sob as patas dela.'}],
    leg:1, imune:['fogo'], modelo:'dragao', furiaTxt:'Brasaviva abre as asas e o teto inteiro treme. As escamas dela ficam incandescentes.', falas:{inicio:'Ladrõezinhos. Vieram me trazer mais ferro?', furia:'Vou derreter vocês junto com as moedas!', morte:'Meu... ninho...', ecos:[{se:f=>f.ovo==='destruido', inicio:'Eu ouvi a casca partir lá de cima. Nenhum de vocês desce desta montanha.'},{se:f=>f.ovo==='refem', inicio:'Sinto o cheiro do meu ovo nas suas mãos. Devolvam inteiro e talvez eu só os queime pela metade.'},{se:f=>f.mineiros==='sabotagem', furia:'Minha forja! Quem mexeu na MINHA forja?!'},{se:f=>f.ovo==='deixado', morte:'O ninho... deixem o ninho em paz...'}]}},

  cultista:{nome:'Cultista', ca:12, pv:11, des:1, ataques:[{nome:'Cimitarra',bonus:3,dano:'1d6+1',tipo:'cortante'}], modelo:'cultista'},
  homem_peixe:{nome:'Homem-Peixe', ca:12, pv:22, des:0, multi:2, ataques:[{nome:'Mordida',bonus:3,dano:'1d4+1',tipo:'perfurante'},{nome:'Lança',bonus:3,dano:'1d6+1',tipo:'perfurante'}], frenesi:true, modelo:'homem_peixe'},
  fanatico:{nome:'Fanático da Maré', ca:13, pv:33, des:2, multi:2, ataques:[{nome:'Adaga ritual',bonus:4,dano:'1d4+2',tipo:'perfurante'},{nome:'Adaga envenenada',bonus:4,dano:'1d4+2',tipo:'veneno'}],
    hab:[{id:'ferir',nome:'Infligir Ferimentos',tipo:'toque',bonus:5,dano:'3d10',dtipo:'necrotico',recarga:6}], modelo:'fanatico'},
  madre:{nome:'Madre Salgada', chefe:true, ca:14, pv:52, des:2, multi:1,
    ataques:[{nome:'Lança de coral',bonus:5,dano:'2d6+2',tipo:'perfurante'}],
    hab:[{id:'afogar',nome:'Pulmões de Água',tipo:'area',save:'con',cd:13,dano:'4d8',dtipo:'frio',alvos:3,recarga:5,aviso:'Madre Salgada abre os braços, e a água do chão sobe pelas pernas de vocês como se tivesse vontade própria.'},
         {id:'curar',nome:'Bênção da Maré',tipo:'cura',dano:'2d8+3',recarga:5}], modelo:'sacerdotisa', furiaTxt:'Madre Salgada grita, e a água do salão sobe até os joelhos de todo mundo.', falas:{inicio:'A Maré tem fome, e vocês chegaram bem na hora da ceia.', furia:'Afoguem-se na minha fé!', morte:'A Maré... vai... voltar...', ecos:[{se:f=>f.marina==='aliada', inicio:'Você fugiu do altar, menina. A Maré não esquece um prato servido.'},{se:f=>f.livro==='queimado', inicio:'Queimaram as palavras do fundo? Eu sei todas de cor.'},{se:f=>f.livro==='lido', furia:'Vocês leram o livro... então sabem como isto termina!'}]}},
  coisa:{nome:'A Coisa Sob a Maré', chefe:true, final:true, vel:0, raio:1.6, alc:5, ca:15, pv:62, des:0, multi:2,
    ataques:[{nome:'Tentáculo',bonus:6,dano:'2d6+3',tipo:'contundente',agarra:true},{nome:'Tentáculo',bonus:6,dano:'2d6+3',tipo:'contundente',agarra:true}],
    hab:[{id:'grito',nome:'Canto Abissal',tipo:'area',save:'sab',cd:14,dano:'3d8+2',dtipo:'psiquico',alvos:5,recarga:5,aviso:'Todos os olhos da Coisa se fecham ao mesmo tempo, e o ar começa a vibrar num zumbido grave.'}],
    leg:1, resist:['frio'], modelo:'coisa', furiaTxt:'Todos os olhos da Coisa ficam vermelhos ao mesmo tempo, e os tentáculos batem no chão sem parar.', falas:{inicio:'...fome... ...FOME...', furia:'GRRRAAAAAAHHH!', morte:'...silêncio... no fundo...', ecos:[{se:f=>f.farol==='aceso', inicio:'...luz... ...LUZ... ...dói...'},{se:f=>f.marina==='levada', inicio:'...ela... canta... para mim... agora...'},{se:f=>f.marina==='aliada'||f.marina==='salva', morte:'...a menina... escapou... do fundo...'}]}},
  tentaculo:{nome:'Tentáculo', ca:13, pv:20, des:1, vel:0, raio:.4, alc:1.6, ataques:[{nome:'Chicote',bonus:5,dano:'1d8+3',tipo:'contundente'}], modelo:'tentaculo'},

  // objetos das arenas dos chefes finais (não agem; alimentam o chefe enquanto estão de pé)
  urna:{nome:'Urna de Alma', ca:12, pv:10, des:0, vel:0, ataques:[], objeto:true, imune:['veneno','psiquico'], modelo:'urna'},
  fole:{nome:'Fole da Fornalha', ca:12, pv:10, des:0, vel:0, ataques:[], objeto:true, imune:['fogo','veneno','psiquico'], modelo:'fole'},
  runa:{nome:'Runa do Poço', ca:12, pv:10, des:0, vel:0, ataques:[], objeto:true, imune:['veneno','psiquico'], modelo:'runa'},

  // O Casamento do Sangue Frio
  guarda_ferrau:{nome:'Guarda Ferrau', ca:13, pv:16, des:1, alc:2, ataques:[{nome:'Alabarda',bonus:4,dano:'1d10+2',tipo:'cortante'}], modelo:'guarda_ferrau'},
  guarda_valdrigo:{nome:'Guarda Valdrigo', ca:14, pv:13, des:1, ataques:[{nome:'Espada',bonus:4,dano:'1d8+2',tipo:'cortante'}], modelo:'guarda_valdrigo'},
  criado_gelado:{nome:'Criado Gelado', ca:12, pv:11, des:1, vel:5, ataques:[{nome:'Mãos frias',bonus:3,dano:'1d6+1',tipo:'frio'}], resist:['frio'], modelo:'criado_gelado'},
  sentinela_gelo:{nome:'Sentinela de Gelo', ca:15, pv:28, des:0, ataques:[{nome:'Machado',bonus:5,dano:'1d10+3',tipo:'cortante'}],
    hab:[{id:'geada',nome:'Rajada de Geada',tipo:'area',save:'con',cd:13,dano:'2d8',dtipo:'frio',alvos:3,recarga:5,aviso:'A viseira da armadura solta uma névoa branca que escorre pelo chão.'}],
    resist:['frio','veneno'], vuln:['contundente'], modelo:'sentinela_gelo'},
  ramiro:{nome:'Ramiro Ferrau, o Duelista', chefe:true, ca:16, pv:52, des:3, multi:2,
    ataques:[{nome:'Florete',bonus:6,dano:'1d8+3',tipo:'perfurante'},{nome:'Adaga',bonus:6,dano:'1d4+3',tipo:'perfurante'}],
    hab:[{id:'estocada',nome:'Estocada do Duelista',tipo:'area',alvo:'desafiado',save:'des',cd:14,dano:'4d8',dtipo:'perfurante',alvos:1,raio:.5,recarga:4,aviso:'Ramiro aponta o florete para o peito de {alvo} e recua um passo, medindo a distância.'}],
    modelo:'ramiro', furiaTxt:'Ramiro arranca o gibão e joga longe. O florete passa a ser um borrão.', falas:{inicio:'Ninguém enforca um Ferrau. Em guarda!', furia:'Primeiro sangue foi seu. O último vai ser meu!', morte:'Basta... eu me rendo. Mas eu não matei ninguém.', ecos:[{se:f=>f.cartas==='lidas', inicio:'Vocês leram as cartas da minha irmã para a casa inteira. Escolham onde querem a cicatriz.'},{se:f=>f.musico==='entregue', furia:'Entregaram o músico aos guardas como um saco de farinha. E eu é que sou o monstro?'}]}},
  severina:{nome:'Severina, a Avó de Gelo', chefe:true, final:true, ca:15, pv:72, des:2, multi:1,
    ataques:[{nome:'Leque de Gelo',bonus:6,dano:'2d6+3',tipo:'frio',dist:true}],
    hab:[{id:'sopro',nome:'Sopro do Inverno',tipo:'area',save:'con',cd:14,dano:'3d6+2',dtipo:'frio',alvos:5,recarga:5,raio:3.5,aviso:'Severina abre o leque de renda, e a geada sobe pelas paredes em direção a vocês.'},
         {id:'beijo',nome:'Beijo do Inverno',tipo:'toque',bonus:5,dano:'3d10',dtipo:'frio',recarga:6},
         {id:'criados',nome:'Criados da Casa',tipo:'invocar',criatura:'criado_gelado',n:2,quando:.5}],
    leg:1, resist:['frio'], modelo:'severina', furiaTxt:'O sino da mansão bate cinco horas. A geada cobre o teto inteiro, e os olhos de Severina ficam brancos.',
    falas:{inicio:'Vocês desceram até a minha coleção. Que gentileza ocuparem os lugares vagos.', furia:'O amanhecer não vai chegar para vocês. Eu paro o tempo aqui embaixo!', morte:'Está... quente... por que está tão quente...', ecos:[{se:f=>f.conselho==='criada', inicio:'Odete me contou cada passo de vocês. Criada boa é criada fria.'},{se:f=>f.acusacao&&f.acusacao!=='severina', inicio:'Acusaram a pessoa errada e mesmo assim chegaram aqui. Que teimosia.'},{se:f=>f.acusacao==='severina', morte:'As duas casas juntas contra mim... que casamento lindo.'}]},
    fase2:{cond:f=>f.acusacao!=='severina', pv:.5, texto:'Severina tira a pele velha como um xale de geada [[tremor]]e se ergue jovem, de vestido de noiva branco. "Vocês demoraram demais."'}},
  escultura:{nome:'Escultura de Gelo', ca:12, pv:10, des:0, vel:0, ataques:[], objeto:true, imune:['veneno','psiquico'], vuln:['fogo'], modelo:'escultura'},

  // NPCs aliados / traidores
  tobias:{nome:'Tobias, o Coveiro', ca:12, pv:24, des:1, ataques:[{nome:'Pá',bonus:4,dano:'1d8+2',tipo:'contundente'}], modelo:'npc', cor:'#6b5a44'},
  pip:{nome:'Pip, o Desertor', ca:13, pv:14, des:3, ataques:[{nome:'Bomba de fuligem',bonus:5,dano:'2d6',tipo:'fogo',dist:true}], modelo:'kobold'},
  marina:{nome:'Marina', ca:11, pv:18, des:2, ataques:[{nome:'Arpão',bonus:4,dano:'1d8+2',tipo:'perfurante'}], modelo:'npc', cor:'#2f6f7a'},
  guarda_aliado:{nome:'Guarda Ferrau', ca:13, pv:18, des:1, ataques:[{nome:'Espada',bonus:4,dano:'1d8+2',tipo:'cortante'}], modelo:'guarda_ferrau'},
  guarda_aliado_v:{nome:'Guarda Valdrigo', ca:13, pv:18, des:1, ataques:[{nome:'Espada',bonus:4,dano:'1d8+2',tipo:'cortante'}], modelo:'guarda_valdrigo'},
};

// ---------- Personagens declarados pelas aventuras (retrato 2D e modelo 3D; ver references/cenas.md) ----------
const PERSONAGENS={
  severina:{nome:'Severina', pele:'#dfe6ee', corpo:'#8ab8d8', capacete:'cabelo', cabelo:'#f2f2f2', olho:'#9ad8ff', fundo:'#141e2a', manto:true, saia:true, capa:'#c8e4f4', escala:1.05, olhosBrilham:'#cfeeff'},
  ramiro:{nome:'Ramiro', pele:'#c89a78', corpo:'#2f4a7a', detalhe:'#cfe0f0', capacete:'cabelo', cabelo:'#1a1a1a', barba:true, fundo:'#141a2a', arma:'espada'},
  isolda:{nome:'Isolda', pele:'#f0cfb4', corpo:'#e8dcc4', capacete:'cabelo', cabelo:'#c8542a', cabeloLongo:true, saia:true, fundo:'#2a1e1a'},
  brites:{nome:'Dona Brites', pele:'#c8a07a', corpo:'#6a1e2a', detalhe:'#c8c8d0', capacete:'cabelo', cabelo:'#9a9a9a', saia:true, fundo:'#2a141a'},
  lirio:{nome:'Lírio', pele:'#8a5a3a', corpo:'#e8e4da', pernas:'#3a2e28', capacete:'cabelo', cabelo:'#141010', arma:'alaude', fundo:'#1e1a26'},
  quiteria:{nome:'Quitéria', pele:'#5a3a26', corpo:'#e8e4da', capacete:'cabelo', cabelo:'#b8322a', largura:1.2, fundo:'#2a1e14'},
  odete:{nome:'Odete', pele:'#d8e4ea', corpo:'#6a6a72', capacete:'cabelo', cabelo:'#d8c890', olhosBrilham:'#e8f8ff', fundo:'#1a1e24'},
  bastiao:{nome:'Bastião', pele:'#b07a52', corpo:'#4a3a2a', capacete:'chapeu_pena', cabelo:'#5a3a1c', barba:true, fundo:'#1e1a14'},
  teodoro:{nome:'Teodoro', pele:'#c8d8e4', corpo:'#6a1e2a', detalhe:'#c8c8d0', capacete:'cabelo', cabelo:'#3a2a1a', fundo:'#141a22'},
  guarda_ferrau:{nome:'Guarda Ferrau', pele:'#d8b08a', corpo:'#2f4a7a', detalhe:'#cfe0f0', capacete:'elmo', arma:'lanca', tabardo:true, fundo:'#141a2a'},
  guarda_valdrigo:{nome:'Guarda Valdrigo', pele:'#b98a6a', corpo:'#6a1e2a', detalhe:'#c8c8d0', capacete:'elmo', arma:'espada', escudo:true, tabardo:true, fundo:'#2a141a'},
  criado_gelado:{nome:'Criado Gelado', pele:'#bcd4e4', corpo:'#5a5a64', capacete:'cabelo', cabelo:'#e8f0f4', olhosBrilham:'#ffffff', curvado:true, fundo:'#1a1e24'},
  sentinela_gelo:{nome:'Sentinela de Gelo', pele:'#bfe4ff', corpo:'#8aaac8', detalhe:'#e8f8ff', capacete:'elmo_escuro', olhosBrilham:'#e8f8ff', arma:'machado', escudo:true, escala:1.2, fundo:'#141e2a'},
  escultura:{nome:'Escultura de Gelo', pele:'#cfeeff', corpo:'#bfe4ff', pernas:'#bfe4ff', capacete:'cabelo', cabelo:'#e8f8ff', fundo:'#1a2430'},
};
PERSONAGENS.guarda_aliado=PERSONAGENS.guarda_ferrau; PERSONAGENS.guarda_aliado_v=PERSONAGENS.guarda_valdrigo;

// ---------- Investigação em grupo (nó 'investigacao' do motor) ----------
// Cada herói examina um ponto diferente (teste de atributo); depois o grupo vota a resposta da pergunta.
// pontos: {nome, attr, cd, prova, falha, flagOk?, flagFalha?, aponta? (ajuda as CPUs a votar certo)}
const INVESTIGACOES={
  quarto:{titulo:'O Quarto Trancado',
    txt:'Meia-noite e meia. A porta arrombada pende de uma dobradiça, e a tranca de ferro está caída no chão, dentro de uma poça. Teodoro está sentado na poltrona, com geada nos cílios. Uma mesinha com um bilhete, uma lareira apagada, uma janela com grade. Cada um examina uma coisa diferente: escolham onde olhar.',
    npc:{quem:'npc:brites',exp:'bravo',txt:'Olhem bem. E depois me digam quem fez isso com o meu filho.'},
    pontos:[
      {nome:'A tranca e a poça', attr:'int', cd:12, prova:'A tranca caiu sozinha. Alguém a deixou apoiada numa cunha de gelo.', falha:'só ferro molhado e uma poça que não devia estar ali.', aponta:true},
      {nome:'O corpo', attr:'sab', cd:13, prova:'Não há ferida nem veneno. O sangue dele congelou nas veias.', falha:'a pele está fria demais para dizer qualquer coisa.', aponta:true},
      {nome:'O tapete e a lareira', attr:'sab', cd:12, prova:'Serragem molhada no tapete. Gelo se guarda em serragem.', falha:'cinza velha e um tapete pisoteado por meia casa.'},
      {nome:'O bilhete na mesa', attr:'int', cd:14, prova:'Esta letra não é de Teodoro. O bilhete foi plantado.', falha:'o bilhete diz "Ramiro, ao amanhecer, no jardim". Parece uma prova contra Ramiro.', flagOk:'bilhete_falso', flagFalha:'pista_falsa'},
      {nome:'A janela', attr:'for', cd:12, prova:'A grade está intacta e coberta de geada só por dentro.', falha:'a grade não cede. Ninguém entrou por aqui, ou ninguém que dê para saber.'},
    ],
    pergunta:'Com as provas na mesa, o grupo precisa decidir: do que Teodoro morreu?',
    respostas:['Lâmina','Veneno','Frio'], certa:2, flagCerta:'causa_certa',
    okTxt:'Frio. Um frio que não vem da tempestade. Saber com o que estão lidando vai dar ao grupo vantagem no primeiro ataque contra quem fez isso.',
    erroTxt:'A conclusão não convence nem vocês mesmos. Lá fora, o trovão parece rir.',
    cena:{ npc:{quem:'teodoro',pose:'deitado',x:2.4,z:-3},
      objetos:[{tipo:'mesa',x:2.4,z:-3,principal:true,cor:'#5a3a2a'},{tipo:'alavanca',x:-.4,z:-2.6,cor:'#6a6a72'},{tipo:'livro',x:4.4,z:-2.4,cor:'#e8dcc4'},{tipo:'fogueira',x:4.6,z:-4,cor:'#3a3a3a'},{tipo:'portao',x:.6,z:-4.2,cor:'#cfeeff'}],
      reacoes:{'causa_certa':['brilha','luz'], '*':['apaga','tremor']} } },
};


// ---------- Falas (diálogos com retrato) ----------
const FALAS={
  classe:{
    guerreiro:{roleta:['Escudo no braço, espada na mão. Pode vir.','Alguém tem que ficar na frente. Que seja eu.'], crit:['Isso é treino, não sorte!','Mais um pro escudo!'], cai:['Não... ainda não...','Segurem... a linha...'], vitoria:['Ninguém passa por esta parede.','Todo mundo de pé? Então seguimos.'], chefe:['Fiquem atrás de mim!','Você vai ter que passar por mim primeiro.']},
    paladino:{roleta:['Que a luz me guie, e que ela tenha paciência.','Meu juramento vai até o fim dessa masmorra.'], crit:['Pela luz!','Sinta o peso do juramento!'], cai:['Minha fé... vacila...','Luz... não me deixe...'], vitoria:['A luz venceu de novo.','Descansem. A luz vigia.'], chefe:['Seu tempo acabou, criatura.','Volte para a escuridão de onde veio!']},
    clerigo:{roleta:['Alguém vai se machucar. Eu cuido disso.','Os deuses me mandaram. Não perguntei por quê.'], crit:['Os deuses estão de bom humor!','Bênção com pancada!'], cai:['Alguém... cura o curandeiro...','Vou rezar... deitado mesmo...'], vitoria:['Todos vivos? Ótimo. Quase todos.','Obrigado, deuses. Agora curativos.'], chefe:['Juntos! Eu cuido das feridas.','Que os deuses tenham piedade dele. Eu não vou ter.']},
    mago:{roleta:['Li sobre isso. Não termina bem.','Trouxe três livros e nenhuma arma. Tudo sob controle.'], crit:['Exatamente como nos livros!','Física arcana, meu caro.'], cai:['Isso... não estava... nos cálculos...','Anotem... o erro...'], vitoria:['Fascinante. Quero estudar os restos.','Teoria confirmada.'], chefe:['Interessante. Muito interessante. Corram.','Eu já li sobre isso. A parte do final não era boa.']},
    ladino:{roleta:['Eu não estava aqui. Nunca estive.','Se alguém perguntar, eu fui sempre honesto.'], crit:['Nem viu de onde veio.','Pelas costas é mais elegante.'], cai:['Má hora pra ser visto...','Devia... ter fugido...'], vitoria:['Alguém vai dividir o ouro? Não? Tudo bem.','Bom trabalho. Eu vou ali conferir os bolsos deles.'], chefe:['Eu pego as costas dele.','Distraiam ele. O resto é comigo.']},
    bardo:{roleta:['Prometo transformar isso numa canção. Se sobrevivermos.','Plateia difícil hoje, hein?'], crit:['Essa vai pro refrão!','Aplausos, por favor!'], cai:['Que fim... sem rima...','Cantem... por mim...'], vitoria:['Essa história vai render três tavernas!','E o público vai à loucura!'], chefe:['Que vilão maravilhoso! Vai dar uma ótima balada.','Hora do grande final!']},
    patrulheiro:{roleta:['Rastros frescos. Estamos sendo observados.','Silêncio. A floresta me ensinou a ouvir.'], crit:['Na mosca.','Nem precisou de segunda flecha.'], cai:['Perdi... a trilha...','Ainda... vejo vocês...'], vitoria:['Nenhum deles escapou.','A caçada acabou.'], chefe:['Marquei o alvo. Ninguém erra agora.','Presa grande. Melhor ainda.']},
    barbaro:{roleta:['Quando a gente vai bater em alguma coisa?','Eu não sei ler. Mas sei quebrar.'], crit:['MAIS!','DE NOVO!'], cai:['Só... um cochilo...','Me acordem... quando tiver... briga...'], vitoria:['Já acabou? Tem mais?','Isso foi o aquecimento.'], chefe:['Finalmente alguém do meu tamanho!','EU VOU TE PARTIR NO MEIO!']},
  },
  decisao:['Isso me cheira a armadilha.','Pensem bem. Aqui embaixo, toda escolha cobra.','Eu tenho um péssimo pressentimento.','Votem com a cabeça, não com o coração.','Já vi esse tipo de coisa acabar mal.'],
};

// ---------- Enigmas (charadas originais) ----------
const ENIGMAS = [
  {txt:'Quem me faz não me quer. Quem me compra não me usa. Quem me usa não me vê.', resp:['caixao','esquife','urna'], dicas:['Pensem no que um coveiro entrega todos os dias.','É feito de madeira e tem tampa.']},
  {txt:'De manhã caminho à sua frente, ao meio-dia me escondo sob seus pés, e à tarde sigo atrás de você sem fazer barulho.', resp:['sombra','a sombra'], dicas:['Só existo quando há luz.','A tocha em suas mãos me desenha na parede.']},
  {txt:'Devoro reis e coroas, tronos e nomes, pedra e ferro. Não tenho dentes, não tenho pressa, e ninguém me vence.', resp:['tempo','o tempo'], dicas:['Esta cripta inteira é prova do meu trabalho.','Ampulhetas me medem.']},
  {txt:'Nasço da chama e morro no vento. Subo sem pernas, me espalho sem asas, e quem me segue tosse.', resp:['fumaca','fumo'], dicas:['Sai da fogueira, mas não é fogo.','É cinzenta e sobe pela chaminé.']},
  {txt:'Tenho dentes e nunca mordo. Sou pequena, mas abro o que a força não abre.', resp:['chave','a chave'], dicas:['Fechaduras me esperam.','Carcereiros me levam no cinto.']},
  {txt:'Quanto mais você tira de mim, maior eu fico.', resp:['buraco','cova','o buraco','fosso'], dicas:['Pás trabalham para me fazer crescer.','Coveiros me cavam.']},
  {txt:'Corro e nunca ando, tenho leito e nunca durmo, tenho foz e nunca falo.', resp:['rio','o rio'], dicas:['Desço da montanha até o mar.','Peixes moram em mim.']},
  {txt:'Sou leve como uma pena, mas nem o homem mais forte me segura por muito tempo.', resp:['respiracao','folego','ar'], dicas:['Vocês fazem isso agora, sem pensar.','Debaixo d\'água você perde isso.']},
  {txt:'Quanto mais eu seco, mais molhada fico.', resp:['toalha','a toalha'], dicas:['Fico pendurada perto do banho.','É de pano.']},
  {txt:'Tenho cidades sem casas, florestas sem árvores e mares sem água.', resp:['mapa','o mapa'], dicas:['Aventureiros me abrem antes da viagem.','Sou feito de papel e tinta.']},
];

function epilogo(abertura, frases){ return [abertura].concat(frases.filter(Boolean)).join(' '); }

// ---------- Aventuras (pacotes de one-shot) ----------
// Cada pacote: tema visual, inimigos, salas, decisões com consequências e finais.
const AVENTURAS = {
  cripta: {
    nome:'A Cripta do Rei Sem Nome',
     som:{base:[55,82.4],tipo:'triangle',filtro:420,motivo:'sino',int:9},
     descanso:{curto:['Vocês se abrigam numa capela lateral, com velas de séculos atrás ainda presas no altar. A fumaça da fogueira sobe e some por uma fresta no teto.','Num nicho entre caixões vazios, o grupo trata as feridas em silêncio. De vez em quando, um osso estala sozinho no escuro.'],
       longo:['O acampamento fica numa capela sem teto. Lá em cima, abafados, os sinos de Pedra-Funda tocam mais uma vez.','Antes da câmara do rei, vocês dormem em turnos sobre lajes frias. O ar cheira a cera velha e a terra revirada.']},
     ecos:[{se:f=>f.tobias==='traidor', txt:'Tobias se oferece para vigiar sozinho. Quem acorda no meio da noite o vê conversando baixinho com a escuridão.'},
       {se:f=>f.tobias==='leal', txt:'Tobias passa a vigília cavando uma cova pequena para os ossos que vocês acharam no caminho.', fala:{quem:'npc:tobias',exp:'feliz',txt:'Todo morto merece um teto. Até os que tentaram me morder.'}},
       {se:f=>f.filacterio_levado, txt:'O relicário na mochila bate mais rápido quando o fogo baixa. Ninguém quer dormir encostado nela.'},
       {se:f=>f.tobias_abandonado, txt:'Lá longe, no corredor da gaiola, alguém bate numa grade. Três vezes. Depois, silêncio.'},
       {se:f=>f.fonte==='bebeu', txt:'A água da fonte ainda gela a garganta de quem bebeu. De olhos fechados, dá para ver nomes escritos em lápides.'}],
    tema:{chao:'#4a4752',chao2:'#3d3a44',parede:'#2b2830',tocha:'#7ff0c8',neblina:'#141218',acento:'#7ff0c8'},
    simbolos:['Coroa','Caveira','Vela','Corvo'],
    intro:'Os sinos de Pedra-Funda tocaram sozinhos à meia-noite. Desde então, os mortos do cemitério não ficam quietos. No pé da colina há uma cripta sem nome na lápide, e o selo da porta foi partido de dentro para fora. O prefeito oferece trezentas peças de ouro a quem fizer os sinos se calarem. Vocês acendem as tochas[[tochas]] e descem.',
    lacaios:['esqueleto','esqueleto','zumbi'], elite:'carnical', meio:'cavaleiro', final:'lich',
    salas:[
      'Um corredor de nichos funerários. Em cada nicho, um crânio virado para vocês. [[tochas]]Um deles pisca.',
      'A capela de oração desabou pela metade. Bancos tombados, [[tochas]]velas que acendem sozinhas quando vocês passam.',
      'Ossos empilhados até o teto formam colunas. [[surgem]]Algumas colunas começam a se desmontar e a ficar de pé.',
      'Um salão de sarcófagos abertos. [[tremor]]As tampas estão no chão, arrastadas por dentro.',
    ],
    meioTxt:'No salão de armas, uma armadura negra ajoelhada diante de um trono vazio [[surgem]]se levanta. Dos olhos do elmo escorre uma luz fria. "Ninguém passa pelo juramento de Aldric."',
    finalTxt:f=>'A câmara do rei. [[surgem]]Uma coroa flutua sobre um crânio sem mandíbula, e um vento sopra para dentro. Atrás dele, três urnas [[tochas]]brilham em verde, mais forte cada vez que ele fala. '+(f.relicario_intacto?'"Ninguém tocou no meu coração. Por educação, vou matá-los devagar."':'"Vieram me devolver meu nome?"')+' [[tremor]]O Rei Sem Nome se ergue.',
    arena:{obj:'urna', pos:[[5.8,-2.8],[6.6,0],[5.8,2.8]]},
    decisoes:['gaiola','relicario','fonte'], obrigatoria:'relicario',
    finais:{
      vitoria:f=>epilogo('Os sinos de Pedra-Funda se calam.',[
        {destruido:'O relicário virou cinza, e o Rei Sem Nome não volta mais.', levado:'Mas o relicário na mochila de vocês ainda pulsa como um coração, e às vezes sussurra um nome.', intacto:'Lá embaixo, o relicário que ninguém tocou continua batendo. O Rei tem tempo, e tem paciência.'}[f.filacterio_destruido?'destruido':f.filacterio_levado?'levado':f.relicario_intacto?'intacto':''],
        {leal:'Tobias volta para a vila com vocês e passa o resto da vida contando a história.', traidor:'De Tobias, só sobrou a pá, cravada na terra.', desmascarado:'Tobias fica amarrado na gaiola, esperando a guarda da vila, que não tem pressa nenhuma.', na_gaiola:'Na saída, a gaiola de Tobias está vazia, com a porta aberta por dentro.', abandonado:'Ninguém mais fala de Tobias. A gaiola continua lá embaixo.'}[f.tobias],
        {bebeu:'Quem bebeu da fonte passa semanas sonhando com nomes de gente que nunca conheceu.', frascos:'Os frascos de água prateada viram herança de família.', frascos_falhou:'As manchas negras da água da fonte demoram um mês para sair das mãos de vocês.', ignorou:'A fonte das lágrimas continua sussurrando nomes para ninguém.'}[f.fonte],
      ]),
      derrota:f=>'À meia-noite seguinte, os sinos de Pedra-Funda tocam mais alto. Na lápide sem nome aparecem riscos novos, um para cada um de vocês.',
    },
  },
  forja: {
    nome:'As Forjas de Brasaviva',
     som:{base:[41.2,61.7],tipo:'sawtooth',filtro:360,motivo:'bigorna',int:2.4},
     descanso:{curto:['Um túnel de ventilação traz ar da superfície. Vocês tiram as botas pela primeira vez em horas e logo se arrependem.','Numa galeria abandonada, o grupo esquenta as mãos num carrinho de mina virado e cheio de brasas.'],
       longo:['O grupo acampa numa câmara de ferramentas, ao lado de uma bigorna fria. O chão vibra devagar, no ritmo da respiração de algo enorme lá embaixo.','Vocês dormem encostados em sacos de carvão. O calor que sobe das profundezas é tanto que ninguém precisa de cobertor.']},
     ecos:[{se:f=>f.pip==='aliado', txt:'Pip remexe uma panela amassada sobre as brasas, cantarolando em dracônico.', fala:{quem:'npc:pip',exp:'feliz',txt:'Pip faz sopa! Sopa de... melhor não perguntar.'}},
       {se:f=>f.ovo==='refem', txt:'Embrulhado nos cobertores, o ovo esquenta mais que a fogueira e às vezes bate na casca, como quem pede para sair.'},
       {se:f=>f.mineiros==='livres', txt:'Um dos mineiros soltos deixou para trás um pão duro e um bilhete torto: "para os heróis, obrigado".'},
       {se:f=>f.mineiros==='alarme', txt:'Sinos de alarme kobold tocam em algum túnel distante. Ninguém dorme direito.'}],
    tema:{chao:'#5a3f36',chao2:'#4a332c',parede:'#33221d',tocha:'#ff8a3d',neblina:'#1a0f0c',acento:'#ff8a3d'},
    simbolos:['Martelo','Bigorna','Chama','Escama'],
    intro:'A mina de ferro de Vale-Cinza foi tomada por kobolds há duas semanas. Mineiros somem, carroças chegam queimadas, e um pastor jura ter visto asas vermelhas sobre a montanha. A guilda dos ferreiros quer a mina de volta e paga em ouro por escamas de dragão. [[tochas]]A entrada ainda está quente.',
    lacaios:['kobold','kobold','kobold_alado'], elite:'xama', meio:'krix', final:'dragoa',
    salas:[
      'Trilhos de vagonete cortam o túnel. Armadilhas de corda e sininhos por todo lado. [[surgem]]Os sininhos tocam.',
      'Uma galeria com fornalhas acesas e pilhas de ferro roubado. [[surgem]]Dezenas de olhinhos amarelos se viram para vocês.',
      'Uma ponte de tábuas sobre um poço de brasas. [[tochas]]Do outro lado, uma barricada de carrinhos de mão.',
      'O refeitório dos kobolds: ossos de cabra, panelas e um altar tosco com uma escama vermelha pendurada.',
    ],
    meioTxt:'Diante do portão da forja principal, [[surgem]]um kobold enorme, coberto de placas de escama, [[tremor]]bate a lança no chão. "Krix guarda a Mãe de Fogo! Krix nunca cai!"',
    finalTxt:'A forja principal é uma caverna de lava. Sobre um monte de moedas derretidas, [[surgem]]a dragoa vermelha abre um olho do tamanho de um escudo. Atrás dela, três foles de pedra [[tochas]]sopram a fornalha, e a cada sopro a garganta dela brilha mais. "Ladrõezinhos. Vieram me trazer mais ferro?"',
    arena:{obj:'fole', pos:[[6.2,-3],[6.8,0],[6.2,3]]},
    decisoes:['ovo','mineiros','pip'], obrigatoria:'ovo',
    preChefe:'negociar_ovo',
    finais:{
      vitoria:f=>epilogo('A mina de Vale-Cinza volta a soar com picaretas humanas.',[
        {destruido:'Do ninho, só sobrou casca. Alguns mineiros dizem que foi justo; outros não olham vocês nos olhos.', refem:'Brasaviva caiu olhando para o ovo. A guilda dos ferreiros jura que vai chocá-lo numa fornalha, e ninguém acha boa ideia.', deixado:'No ninho quente, a casca bate de leve. Daqui a alguns anos, Vale-Cinza vai ter outro problema.'}[f.ovo],
        {livres:'Os mineiros libertados pagam uma rodada para vocês por um mês inteiro.', sabotagem:'Os mineiros contam a sabotagem da forja em todas as tavernas, cada vez com uma explosão maior.', alarme:'O kobold do balde nunca foi encontrado, e os mineiros ainda olham para baldes com desconfiança.', depois:'Na volta, vocês passam pela veia de ferro, como prometeram. Só sobraram as correntes, abertas e frias.'}[f.mineiros],
        {solto:'Dizem que um kobold de chapéu de panela anda vendendo mapas da mina na estrada.', aliado:'Pip ganha um emprego de vigia na mina e um chapéu de verdade.', fugiu:'De vez em quando some uma panela da cozinha da mina. Ninguém sabe explicar.', expulso:'Vocês nunca descobrem qual era o segredo de Pip.'}[f.pip],
      ]),
      acordo:f=>'Brasaviva pega o ovo entre os dentes com um cuidado que ninguém esperava de uma dragoa. Ela sai voando pela chaminé da montanha e não volta. A mina está livre, sem tesouro e sem batalha. Às vezes, a melhor vitória é a que ninguém canta nas tavernas.',
      derrota:f=>'A entrada da mina esfria, e no dia seguinte as carroças de Vale-Cinza voltam a chegar queimadas. Sobre o monte de moedas da dragoa, agora brilham também as armas de vocês.',
    },
  },
  mare: {
    nome:'O Culto da Maré Afogada',
     som:{base:[49,73.4],tipo:'sine',filtro:500,motivo:'gota',int:4.5,ondas:true},
     descanso:{curto:['Numa gruta seca acima da linha da maré, o grupo torce as roupas e acende uma fogueira de madeira de naufrágio.','Atrás de uma rocha coberta de cracas, vocês tratam as feridas ouvindo as ondas baterem lá embaixo.'],
       longo:['Vocês dormem em turnos ouvindo a maré bater na escada. Quem vigia jura que uma das ondas bate fora do ritmo.','O acampamento fica num barco velho encalhado na caverna. As tábuas rangem como se o casco ainda lembrasse do mar.']},
     ecos:[{se:f=>f.marina==='levada', txt:'Na vigília, alguém escuta uma voz cantando debaixo da água. Parece a de Marina.'},
       {se:f=>f.marina==='aliada', txt:'Marina afia o arpão sem dizer nada, olhando para o poço.', fala:{quem:'npc:marina',exp:'bravo',txt:'Meu pai dizia que o mar devolve tudo. Eu não vou esperar.'}},
       {se:f=>f.livro==='lido', txt:'Quem leu o livro do culto murmura palavras estranhas dormindo. De manhã, não lembra de nada.'},
       {se:f=>f.farol==='aceso', txt:'Por uma fresta na rocha, a luz do farol varre o mar lá em cima, a cada poucos segundos.'}],
    tema:{chao:'#2f4a4f',chao2:'#27403f',parede:'#1b2a2e',tocha:'#57d3e0',neblina:'#0b1416',acento:'#57d3e0'},
    simbolos:['Concha','Âncora','Lua','Peixe'],
    intro:'Em Porto-Salgado, os pescadores voltam com as redes vazias e o olhar vazio. A cada lua nova, um morador caminha para o mar e não volta. Sob o farol abandonado há uma escada que desce abaixo do nível da água, e de lá sobem cânticos. [[escurece]]Esta noite é lua nova.',
    lacaios:['cultista','cultista','homem_peixe'], elite:'fanatico', meio:'madre', final:'coisa',
    salas:[
      'Um corredor alagado até os tornozelos. A água está morna [[tremor]]e algo roça nas botas de vocês.',
      'Uma sala de redes penduradas como cortinas. [[surgem]]Atrás delas, vultos de capuz cantam baixinho.',
      'Um santuário de conchas e ossos de baleia. [[escurece]]No centro, uma poça que reflete um céu que não existe.',
      'As adegas do farol viraram dormitório do culto. Velas de gordura de peixe e um cheiro que não sai da roupa.',
    ],
    meioTxt:'No salão da maré, [[surgem]]uma mulher de túnica encharcada ergue uma lança de coral. [[tremor]]A água ao redor dela sobe como se respirasse. "A Maré tem fome, e vocês chegaram bem na hora da ceia."',
    finalTxt:'O poço do ritual se abre para o mar. [[tremor]]A água ferve, e [[surgem]]algo maior que um navio empurra os tentáculos pela abertura. Olhos demais se abrem ao mesmo tempo. Em volta do poço, três runas [[tochas]]pulsam no ritmo da água, e a Coisa parece beber delas.',
    arena:{obj:'runa', pos:[[6,-3],[6.8,0],[6,3]]},
    decisoes:['livro','altar','farol'], obrigatoria:'altar',
    finais:{
      vitoria:f=>epilogo('O poço do ritual desaba e o mar engole a escadaria. Na manhã seguinte, as redes de Porto-Salgado voltam pesadas.',[
        {aliada:'Marina volta para casa nos braços do pai, ainda segurando o arpão.', salva:'Marina volta para casa nos braços do pai.', levada:'Mas Marina não estava entre os resgatados. Nas noites de lua nova, os pescadores juram ouvir alguém cantando lá do fundo.'}[f.marina],
        {lido:'Às vezes, quem leu o livro sonha com o fundo do mar e acorda com sal na boca.', queimado:'As cinzas do livro foram jogadas no mar, e a maré nunca mais subiu tão alto.', deixado:'Dizem que o livro encharcado já foi visto boiando na enseada, seco por dentro.'}[f.livro],
        {aceso:'O farol volta a acender todas as noites, e nenhum barco se perde na enseada.', falhou:'O farol continua apagado, e os pescadores voltam para casa guiados só pelas estrelas.', oleo:'O cheiro de óleo de baleia queimado fica nas roupas de vocês por semanas.', ignorado:'Ninguém subiu para acender o farol. Ele continua escuro, vigiando o nada.'}[f.farol],
      ]),
      derrota:f=>'A lua nova termina, e mais nomes entram na lista de quem caminhou para o mar. Dizem que agora, lá no fundo, os cânticos têm vozes novas.',
    },
  },
  casamento: {
    nome:'O Casamento do Sangue Frio',
     som:{base:[58.3,87.3],tipo:'triangle',filtro:450,motivo:'caixa',int:1.8},
     descanso:{curto:['Na despensa, entre presuntos e garrafas, o grupo recupera o fôlego. O relógio do corredor lembra que o amanhecer está perto.','Na lavanderia, entre lençóis pendurados, vocês tratam as feridas ouvindo a festa continuar abafada lá em cima.'],
       longo:['Na capela da casa, vocês descansam nos bancos dos convidados. As flores do casamento já começaram a murchar.','Vocês fecham a porta da adega e dormem um pouco entre os barris. O frio que sobe do porão fica mais forte a cada hora.']},
     ecos:[{se:f=>f.musico==='escondido', txt:'Lá do sótão desce, bem baixinho, o som de um alaúde.'},
       {se:f=>f.conselho==='criada', txt:'Pela fresta da porta do porão sobe um ar gelado e cheiro de serragem molhada.'},
       {se:f=>f.cartas==='lidas', txt:'No corredor, alguém chora atrás de uma porta trancada. As cartas lidas em voz alta ainda ecoam pela casa.'},
       {se:f=>f.musico==='entregue', txt:'Os guardas passam arrastando o músico pelo corredor. Ele não canta mais.'}],
    tema:{chao:'#3a2a26',chao2:'#2e221f',parede:'#3a1e26',tocha:'#ffcf8a',neblina:'#100b12',acento:'#9ad8ff'},
    simbolos:['Anel','Taça','Rosa','Floco'],
    intro:'A tempestade derrubou a ponte, e o Solar de Pedra-Alva ficou isolado com dois clãs que se odeiam e um banquete de noivado pela metade. À meia-noite, o noivo não desce para o brinde: a porta do quarto está trancada por dentro, e Teodoro Valdrigo está morto, [[escurece]]frio como pedra. Os Valdrigo e os Ferrau apontam as espadas para os únicos estranhos da casa: vocês. A guarda chega ao amanhecer, e alguém vai para a forca.',
    lacaios:['guarda_ferrau','guarda_valdrigo','criado_gelado'], elite:'sentinela_gelo', meio:'ramiro', final:'severina',
    salas:[
      'A galeria dos retratos, uma hora da manhã. Todos os quadros têm os olhos riscados pelo lado rival. Numa moldura, uma página molhada do diário de Teodoro. [[surgem]]Guardas das duas casas cruzam o corredor e param ao ver vocês.',
      'A escadaria das armas, duas horas. Uma das armaduras está cheia de gelo por dentro [[tremor]]e começa a descer os degraus.',
      'O corredor das janelas, três e meia. A chuva entra pelos vidros quebrados [[tochas]]e apaga metade das velas.',
      'O jardim de inverno, quatro horas. Plantas mortas de frio [[surgem]]e criados de pele azul cortando o caminho.',
    ],
    meioTxt:'No salão de baile, sob o lustre que balança, [[surgem]]Ramiro Ferrau desembainha o florete. "Um Valdrigo morto e um bilhete com o meu nome. Que conveniente. Ninguém enforca um Ferrau. Em guarda!"',
    finalTxt:f=>'A casa de gelo. [[escurece]]Blocos de gelo em serragem, ganchos no teto e uma galeria de gente congelada de olhos abertos. Dona Severina se vira devagar, com o leque de renda coberto de geada. '+(f.acusacao==='severina'?'"Então as duas famílias concordaram em alguma coisa. Que pena que vão morrer juntas."':'"Vocês desceram até a minha coleção. Que gentileza ocuparem os lugares vagos."'),
    arena:{obj:'escultura', pos:[[6,-3],[6.8,0],[6,3]]},
    extraFinal:G=>G.flags.conselho==='criada'?['criado_gelado']:[],
    decisoes:['cartas','musico','criados'], obrigatoria:'cartas',
    preChefe:'acusacao',
    investigacao:'quarto',
    puzzles:['codigo','memoria'],
    puzzleTxt:{
      codigo:{titulo:'O Cofre de Teodoro', pista:'Página do diário: ',
        intro:'No escritório de Teodoro, um cofre de ferro na parede tem três rodas de números, de 0 a 9, sem repetir dígitos. As páginas arrancadas do diário que vocês juntaram pela casa falam do código:',
        erro:(G,api)=>'O puxador esconde uma agulha. '+api.danoTodos('1d6','veneno',{save:'con',cd:12}),
        ok:(G)=>{ G.flags.diario=true; prova(G,'Diário de Teodoro: a avó Ferrau tem uma sala lá embaixo.'); return 'O cofre abre com um estalo. Dentro, duas poções de cura e o diário inteiro de Teodoro. A última página: "Fui buscar gelo para o brinde. A avó Ferrau tem uma sala lá embaixo que eu nunca devia ter visto. Amanhã conto a Isolda." Mais uma prova para o caderno.'; },
        falhou:(G,api)=>'A agulha acerta mais uma vez, e o cofre trava de vez. '+api.danoTodos('2d6','veneno',{save:'con',cd:12})+' O diário fica lá dentro.'},
      memoria:{titulo:'A Caixa de Música',
        intro:'Uma caixa de música do tamanho de uma mesa, com quatro bonequinhos: o Anel, a Taça, a Rosa e o Floco. Atrás dela, uma porta de serviço trancada desce ao porão. Quando alguém gira a manivela, os bonecos dançam uma sequência. Quem repetir a dança abre a porta.',
        erro:(G,api)=>{ const c=G.ents[G.puz.desafiante]; if(!c) return 'A caixa dá corda sozinha.'; const d=api.dano(c,'1d6','frio'); return 'A caixa dá corda sozinha e solta uma lâmina de gelo em '+c.nome+' ('+d+' de dano).'; },
        ok:()=>'A última nota soa, e a porta de serviço destranca sozinha. No fundo da caixa, num compartimento escondido, duas poções de cura.',
        falhou:(G,api)=>'A caixa range e emperra. Vocês arrombam a porta de serviço no ombro, e o barulho desce o porão inteiro. Uma rajada de frio sobe da escada. '+api.danoTodos('2d6','frio',{save:'con',cd:13})},
    },
    cenario:{chao:['pocas','cristais'], corPoca:'#4a6a8a', particulas:'#cfe8ff',
      props:[{tipo:'velas'},{tipo:'estandarte',cor:'#6a1e2a'},{tipo:'estandarte',cor:'#2f4a7a'},{tipo:'mesa',cor:'#4a2e22'},{tipo:'estatua',cor:'#8a8a94'},{tipo:'barris'},{tipo:'caixas',cor:'#6a4a32'}],
      arena:[{tipo:'caixas',x:4.6,z:-3.8,cor:'#8a6a44'},{tipo:'caixas',x:4.6,z:3.6,cor:'#8a6a44'},{tipo:'estatua',x:7.8,z:-1.6,cor:'#bfe4ff'},{tipo:'estatua',x:7.8,z:1.6,cor:'#bfe4ff'},{tipo:'cristal',x:8.2,z:0,cor:'#9ad8ff'}]},
    finais:{
      vitoria:f=>epilogo('O sol nasce sobre a ponte quebrada, e a guarda do vale encontra a casa de gelo derretendo.',[
        {severina:'As duas famílias assinaram juntas o depoimento contra a avó, a primeira coisa que fizeram juntas em cem anos.', duvida:'Ninguém nunca acreditou de todo na história, mas ninguém mais desceu ao porão.', ramiro:'Ramiro foi levado acorrentado e só foi solto no inverno seguinte, quando o gelo do porão revelou o resto da verdade.', brites:'Dona Brites perdeu o filho e o nome na mesma noite, e os Valdrigo nunca perdoaram ninguém.', isolda:'Isolda foi presa no dia do próprio casamento e ainda escreve cartas da torre da guarda.'}[f.acusacao],
        {queimadas:'Isolda nunca contou o que estava escrito nas cartas, e nunca precisou.', tomadas:'As cartas de Isolda viraram fofoca em três vilas.', lidas:'Lírio e Isolda nunca mais se falaram em público.'}[f.cartas],
        {escondido:'Dizem que um alaúde toca toda noite numa estalagem do outro lado do vale, e que a noiva da história dança ao lado dele.', interrogado:'Dizem que um alaúde toca toda noite numa estalagem do outro lado do vale, e que a noiva da história dança ao lado dele.', entregue:f.acusacao==='severina'?'Os Valdrigo soltaram Lírio ao meio-dia, sem pedir desculpas.':'O alaúde de Lírio ficou pendurado na galeria dos retratos.', fugiu:'Ninguém achou Lírio na tempestade. Às vezes, alguém jura ouvir música no vale.'}[f.musico],
        {criada:'Odete derreteu junto com a casa de gelo, e só sobrou o uniforme cinza.', cozinheira:'Quitéria virou a cozinheira das duas famílias, e é a única pessoa que as duas obedecem.', cocheiro:'Bastião conta a história do porão a quem pagar a bebida.'}[f.conselho],
      ]),
      derrota:f=>'Ao amanhecer, a guarda encontra o Solar de Pedra-Alva em silêncio e a casa de gelo cheia. Na galeria de Severina há agora mais estátuas, de olhos abertos, com as armas de vocês nas mãos.',
    },
  },
};

// ---------- Decisões ----------
// opcoes: {txt, teste:{attr,cd}?, efeito(ctx) => texto}. ctx: {G, ch, ok, api}
// soma uma prova ao caderno do grupo (O Casamento do Sangue Frio)
function prova(G,txt){ G.flags.provas=(G.flags.provas||0)+1; (G.flags.caderno=G.flags.caderno||[]).push(txt); }
const DECISOES = {
  // ---------- O Casamento do Sangue Frio ----------
  cartas:{titulo:'As Cartas da Noiva', npc:{quem:'npc:isolda',exp:'medo',txt:'Por favor, não leiam. Não tem nada a ver com Teodoro.'},
    txt:'Na biblioteca, a lareira está acesa. Isolda Ferrau, a noiva, está ajoelhada diante do fogo, jogando cartas amarradas com fita nas chamas, uma por uma. Quando vê vocês, aperta o maço contra o peito. Isolda vai lembrar do que vocês fizerem agora.',
    cena:{ npc:{quem:'isolda',pose:'ajoelhado',x:2,z:-2.4}, objetos:[{tipo:'fogueira',x:2,z:-3.4,principal:true},{tipo:'mesa',x:4.4,z:-3},{tipo:'velas',x:.4,z:-3.2}],
      reacoes:{'cartas=queimadas':['fogo','aceno','junta'], 'cartas=tomadas':['pega','triste'], 'cartas=queimadas_sem_conversa':['fogo','dano'], 'cartas=lidas':['bravo','foge']} },
    opcoes:[
      {txt:'Deixá-la queimar as cartas', efeito:({G})=>{ G.flags.cartas='queimadas'; prova(G,'Isolda viu a avó descer ao porão à meia-noite.'); return 'Vocês esperam em silêncio até a última carta virar cinza. Isolda enxuga o rosto e fala baixo: "A vovó desceu ao porão à meia-noite. Ela sempre desce quando alguém some." Mais uma prova para o caderno.'; }},
      {txt:'Tomar as cartas como prova (Destreza, CD 12)', teste:{attr:'des',cd:12}, efeito:({G,ok,ch,api})=>{ if(ok){ G.flags.cartas='tomadas'; return ch.nome+' puxa o maço do fogo antes que pegue. São cartas de amor, e não para Teodoro: para um tal de Lírio, o músico da festa. Isolda cobre o rosto e não diz mais nada.'; } G.flags.cartas='queimadas_sem_conversa'; const d=api.dano(ch,'1d4','fogo'); return ch.nome+' enfia a mão nas chamas e só tira fuligem ('+d+' de dano de fogo). As cartas queimam, e Isolda sai correndo da biblioteca.'; }},
      {txt:'Ler as cartas em voz alta para as duas famílias', efeito:({G})=>{ G.flags.cartas='lidas'; return 'Vocês leem. As cartas são para Lírio, o músico. Na sala ao lado, as duas famílias ouvem tudo. Os Valdrigo querem a cabeça do rapaz, e Ramiro Ferrau sai batendo a porta, vermelho de vergonha pela irmã. Ele vai lutar com mais raiva.'; }},
    ]},
  musico:{titulo:'O Músico no Sótão', npc:{quem:'npc:lirio',exp:'medo',txt:'Eu não matei ninguém! Eu vi uma senhora no corredor!'},
    txt:'No sótão, entre baús e móveis cobertos por lençóis, goteiras pingam em baldes. Atrás de um espelho velho, um rapaz magro com um alaúde nas costas levanta as mãos: Lírio, o músico. "Eu só toco alaúde! Eu nem sei segurar uma faca direito!"',
    cena:{ npc:{quem:'lirio',pose:'medo'}, objetos:[{tipo:'caixas',x:3.8,z:-3.4},{tipo:'barris',x:.4,z:-3.4},{tipo:'estatua',x:2,z:-3.6,cor:'#6a6a72'}],
      reacoes:{'musico=escondido':['aceno','some'], 'musico=entregue':['triste','vai_embora'], 'musico=interrogado':['aceno','triste'], 'musico=fugiu':['foge','tremor']} },
    opcoes:[
      {txt:'Escondê-lo até o amanhecer', efeito:({G})=>{ G.flags.musico='escondido'; prova(G,'Lírio viu uma senhora de branco com as mãos soltando fumaça de frio.'); return 'Vocês cobrem Lírio com um lençol e prometem voltar. Antes, ele conta: "Tinha uma senhora no corredor, de branco. As mãos dela soltavam fumaça de frio." Mais uma prova para o caderno.'; }},
      {txt:'Entregá-lo aos Valdrigo', efeito:({G,api})=>{ G.flags.musico='entregue'; api.pularProximoCombate(); return 'Os guardas Valdrigo levam Lírio pelos braços. A ala deles se acalma, satisfeita com um culpado, e deixa vocês passarem sem briga pelo próximo corredor.'; }},
      {txt:'Interrogá-lo com dureza (Sabedoria, CD 14)', teste:{attr:'sab',cd:14}, efeito:({G,ok})=>{ if(ok){ G.flags.musico='interrogado'; prova(G,'Lírio viu uma senhora de branco com as mãos soltando fumaça de frio.'); return 'Vocês apertam o rapaz até ele parar de tremer e contar tudo: uma senhora de branco no corredor, à meia-noite, com as mãos soltando fumaça de frio. Depois ele se esconde no sótão. Mais uma prova para o caderno.'; } G.flags.musico='fugiu'; return 'A pressão é demais. Lírio empurra o espelho, abre a janela do sótão e se joga na tempestade. Quando vocês olham, só há chuva.'; }},
    ]},
  criados:{titulo:'Os Três Criados', npc:{quem:'npc:quiteria',exp:'neutro',txt:'A patroa velha pediu gelo às onze. Gelo, numa noite dessas!'},
    txt:'Na ala dos criados, um sino de chamada para cada cômodo da casa. Três criados esperam para depor, e cada um conta uma história. Quitéria, a cozinheira: a patroa velha pediu gelo às onze. Odete, a criada: viu Dona Brites saindo do quarto com a chave na mão. Bastião, o cocheiro: a porta da casa de gelo range na terceira dobradiça, e quem passa pela esquerda não é visto. As mãos de Odete estão azuladas, e soltam um fiozinho de vapor frio. Em quem vocês acreditam?',
    cena:{ npc:{quem:'quiteria',pose:'em_pe',x:.8,z:-2.6}, extras:[{quem:'odete',x:2.4,z:-2.8},{quem:'bastiao',x:4,z:-2.6}], objetos:[{tipo:'mesa',x:2.4,z:-3.8},{tipo:'velas',x:4.8,z:-3.6}],
      reacoes:{'conselho=cozinheira':['comemora','extras_fogem'], 'conselho=criada':['triste','extras_fogem','apaga:1'], 'conselho=cocheiro':['extras_juntam']} },
    opcoes:[
      {txt:'Acreditar em Quitéria, a cozinheira', efeito:({G})=>{ G.flags.conselho='cozinheira'; prova(G,'Quitéria: a patroa velha pediu gelo às onze.'); return 'Quitéria cruza os braços, satisfeita. "Gelo, numa noite dessas. Quem pede gelo numa tempestade?" Odete some pelo corredor sem fazer barulho. Mais uma prova para o caderno.'; }},
      {txt:'Acreditar em Odete, a criada', efeito:({G})=>{ G.flags.conselho='criada'; return 'Odete agradece com um sorriso de lábios roxos e desce para o porão "para buscar a chave reserva". Ela não volta. A suspeita sobre Dona Brites fica no ar.'; }},
      {txt:'Acreditar em Bastião, o cocheiro', efeito:({G})=>{ G.flags.conselho='cocheiro'; G.flags.vant_chefe=true; return 'Bastião abaixa a voz: "Terceira dobradiça. Pela esquerda." Não é uma prova de nada, mas é um caminho. Vocês vão entrar no porão sem ser vistos e ganham vantagem no primeiro ataque contra quem estiver lá embaixo.'; }},
    ]},
  acusacao:{titulo:'A Acusação', caderno:true, npc:{quem:'npc:severina',exp:'neutro',txt:'Que tragédia. Alguém deveria ser enforcado por isso.'},
    txt:G=>{ const c=G.flags.caderno||[], n=G.flags.provas||0; return 'No Grande Salão, as duas famílias se reúnem diante da lareira, e o céu começa a clarear na janela. Os Valdrigo de um lado, os Ferrau do outro, e Dona Severina no meio, abanando o leque. Vocês precisam apontar um culpado. No caderno do grupo, '+n+' prova'+(n===1?'':'s')+(c.length?':\n'+c.map(x=>'• '+x).join('\n'):'.')+(G.flags.pista_falsa?'\nE um bilhete com o nome de Ramiro.':''); },
    cena:{ npc:{quem:'severina',pose:'em_pe',x:2.4,z:-3}, extras:[{quem:'brites',x:.4,z:-2.6},{quem:'isolda',x:4.4,z:-2.6},{quem:'guarda_valdrigo',x:-.6,z:-3.4},{quem:'guarda_ferrau',x:5.4,z:-3.4}],
      objetos:[{tipo:'fogueira',x:2.4,z:-4.2,principal:true},{tipo:'estandarte',x:.8,z:-4.2,cor:'#6a1e2a'},{tipo:'estandarte',x:4,z:-4.2,cor:'#2f4a7a'}],
      reacoes:{'acusacao=severina':['bravo','some','tremor'], 'acusacao=duvida':['aceno','some'], '*':['extras_juntam','some','tremor']} },
    opcoes:[
      {txt:'Acusar Dona Severina', efeito:({G,api})=>{ if((G.flags.provas||0)>=3){ G.flags.acusacao='severina'; api.aliado('guarda_aliado',false); api.aliado('guarda_aliado_v',false); return 'Vocês leem as provas uma por uma. Na terceira, Isolda começa a chorar; na quarta, Dona Brites encara a velha Ferrau. As duas famílias se viram para Severina ao mesmo tempo. Ela fecha o leque, sorri e desce para o porão. Um guarda de cada casa desce junto com vocês.'; } G.flags.acusacao='duvida'; return 'Vocês apontam para a avó Ferrau, mas as provas são poucas. Os Ferrau riem; os Valdrigo dão de ombros. Severina não ri: ela sabe que foi descoberta. Enquanto todos discutem, ela some pela porta do porão.'; }},
      {txt:'Acusar Ramiro Ferrau', efeito:({G})=>{ G.flags.acusacao='ramiro'; return 'Os Valdrigo agarram Ramiro e o arrastam para fora, gritando. No meio da confusão, ninguém vê Dona Severina sair. Então um grito sobe do porão: Isolda sumiu.'; }},
      {txt:'Acusar Dona Brites', efeito:({G})=>{ G.flags.acusacao='brites'; return 'Odete, a criada, "confirma" a história da chave. Os Ferrau prendem Dona Brites, que não diz uma palavra. Ninguém vê Dona Severina sair. Então um grito sobe do porão: Isolda sumiu.'; }},
      {txt:'Acusar Isolda, a noiva', efeito:({G})=>{ G.flags.acusacao='isolda'; return 'As cartas viram prova de que ela não queria o casamento. Os guardas a levam para a torre. Enquanto descem, ninguém vê Dona Severina sair. Então um frio sobe pela escada do porão.'; }},
    ]},
  gaiola:{titulo:'O Prisioneiro na Gaiola', npc:{quem:'npc:tobias',exp:'medo',txt:'Me tirem daqui! Eu conheço a cripta, juro!'},
    txt:'Uma gaiola de ferro pende do teto por uma corrente. Dentro dela, um homem magro com roupa de coveiro agarra as barras. "Me chamo Tobias! Eles me pegaram pro ritual! Me tirem daqui, eu conheço a cripta!" Os olhos dele não param quietos.',
    prep:G=>{G.flags.tobias_real = Math.random()<.5?'leal':'traidor';},
    opcoes:[
      {txt:'Libertar Tobias', efeito:({G,api})=>{G.flags.tobias=G.flags.tobias_real; api.aliado('tobias', G.flags.tobias==='traidor'); return 'Vocês arrebentam o cadeado. Tobias desce agradecendo, pega uma pá encostada na parede e se junta ao grupo. "Eu sei onde fica a câmara do rei", ele diz, sorrindo um pouco demais.';}},
      {txt:'Interrogar antes (Sabedoria, CD 14)', teste:{attr:'sab',cd:14}, efeito:({G,ok,api})=>{
        if(!ok){ G.flags.tobias='na_gaiola'; return 'Tobias chora, jura, implora. Vocês não conseguem ler nada no rosto dele. Na dúvida, deixam a gaiola fechada.'; }
        if(G.flags.tobias_real==='leal'){G.flags.tobias='leal'; api.aliado('tobias',false); return 'As mãos dele têm calos de pá, e as unhas, terra de cemitério. É mesmo um coveiro. Vocês o libertam, e ele conta um segredo: "O rei teme o próprio nome. Está escrito no relicário."';}
        G.flags.tobias='desmascarado'; G.flags.vant_chefe=true; return 'No pulso dele, uma tatuagem de coroa invertida: a marca do culto. Desmascarado, Tobias cospe o plano inteiro. Agora vocês sabem como o rei luta, e terão vantagem no primeiro ataque contra ele.';}},
      {txt:'Deixá-lo na gaiola', efeito:({G})=>{G.flags.tobias='abandonado'; G.flags.tobias_abandonado=true; return 'Vocês seguem em frente. Os gritos de Tobias ecoam pelo corredor por um bom tempo, e depois param de repente.';}},
    ]},
  relicario:{titulo:'O Relicário Negro',
    txt:'Sobre um altar coberto de cera, uma caixinha de prata escurecida [[pulso]]bate como um coração. O ar ao redor dela é gelado. Todos sabem, sem ninguém explicar: é ali que o Rei Sem Nome guardou a alma.',
    opcoes:[
      {txt:'Destruir o relicário', efeito:({G,api})=>{G.flags.filacterio_destruido=true; const r=api.danoTodos('2d6','necrotico',{save:'con',cd:13}); return 'A prata grita ao se partir. Uma onda de frio atravessa o grupo. '+r+' A cripta inteira estremece: algo lá no fundo acabou de perder a imortalidade.';}},
      {txt:'Guardar o relicário na mochila', efeito:({G})=>{G.flags.filacterio_levado=true; G.flags.chefe_pv=.85; return 'Vocês embrulham a caixinha num pano. Ela continua batendo contra as costas de quem a carrega. Talvez sirva de moeda de troca. Talvez seja um péssimo negócio.';}},
      {txt:'Não tocar em nada', efeito:({G})=>{ G.flags.relicario_intacto=true; return 'Vocês decidem que mexer em magia de lich é pedir para morrer. O relicário continua batendo enquanto vocês se afastam.'}},
    ]},
  fonte:{titulo:'A Fonte das Lágrimas',
    txt:'Uma fonte de mármore jorra uma água prateada. Quem chega perto ouve sussurros: nomes de pessoas que já morreram. Na borda, gravado: "Quem bebe lembra. Quem lembra, paga."',
    opcoes:[
      {txt:'Todos bebem da fonte', efeito:({G,api})=>{ G.flags.fonte='bebeu'; return api.porJogador(c=>{const r=api.d(20); if(r>=10){api.curar(c,999); return c.nome+' lembra de algo bom e se sente inteiro (PV cheios).';} const d=api.dano(c,'2d6','necrotico'); return c.nome+' lembra de algo terrível e perde '+d+' PV.';})}},
      {txt:'Encher frascos (Inteligência, CD 13)', teste:{attr:'int',cd:13}, efeito:({G,ok,api})=>{ G.flags.fonte=ok?'frascos':'frascos_falhou'; if(ok){G.pocoes+=2; return 'Com cuidado, vocês enchem dois frascos sem tocar na água com a pele. +2 poções de cura.';} const r=api.danoTodos('1d6','necrotico'); return 'A água escurece no frasco e salta nos rostos de vocês. '+r;}},
      {txt:'Seguir em frente', efeito:({G})=>{ G.flags.fonte='ignorou'; return 'Os sussurros ficam mais altos enquanto vocês se afastam, como se a fonte estivesse ofendida.'}},
    ]},
  ovo:{titulo:'O Ninho Quente',
    txt:'Numa alcova aquecida por canos de lava, protegido por pedras arrumadas com carinho, há um ovo vermelho do tamanho de um barril. Ele é quente ao toque. Lá dentro, [[pulso]]algo se mexe.',
    opcoes:[
      {txt:'Destruir o ovo', efeito:({G})=>{G.flags.ovo='destruido'; G.flags.chefe_furiosa=true; return 'A casca racha com um som que ecoa pela montanha inteira. Lá do fundo, um rugido responde. A dragoa sabe. Ela vai lutar com fúria, mas sem cuidado com a própria defesa.';}},
      {txt:'Levar o ovo como refém', efeito:({G})=>{G.flags.ovo='refem'; return 'Vocês envolvem o ovo em cobertores e cordas. Pesa como uma bigorna. Pode ser a única carta capaz de parar uma dragoa.';}},
      {txt:'Deixar o ovo onde está', efeito:({G})=>{G.flags.ovo='deixado'; return 'Vocês se afastam do ninho. Às costas de vocês, a casca bate de leve, como se agradecesse.';}},
    ]},
  mineiros:{titulo:'Os Mineiros Acorrentados', npc:{quem:'npc:mineiro',exp:'medo',txt:'Tirem a gente daqui... ou digam o que fazer.'},
    txt:'Seis mineiros de Vale-Cinza trabalham acorrentados numa veia de ferro, vigiados por um kobold dormindo em cima de um balde. Um deles reconhece vocês como forasteiros e sussurra: "Tirem a gente daqui... ou nos digam o que fazer."',
    opcoes:[
      {txt:'Libertá-los agora', efeito:({G,api})=>{G.flags.mineiros='livres'; api.pularProximoCombate(); return 'As correntes caem. Em agradecimento, o mais velho mostra um túnel de ventilação que contorna a próxima sala da guarda. Vocês evitam um combate inteiro.';}},
      {txt:'Pedir que sabotem a forja (Carisma, CD 12)', teste:{attr:'car',cd:12}, efeito:({G,ok,api})=>{ if(ok){G.flags.mineiros='sabotagem'; G.flags.chefe_pv=(G.flags.chefe_pv||1)-.15; return 'Os mineiros sorriem pela primeira vez em semanas. "Deixa com a gente." Quando a dragoa enfrentar vocês, a forja vai explodir na cara dela.';} G.flags.mineiros='alarme'; G.flags.emboscada=true; return 'O kobold do balde acorda no meio do discurso e sai correndo para dar o alarme. A próxima sala vai estar esperando por vocês.';}},
      {txt:'Voltar para buscá-los depois', efeito:({G})=>{G.flags.mineiros='depois'; return 'Vocês prometem voltar. Os mineiros assentem, sem muita esperança.';}},
    ]},
  pip:{titulo:'O Kobold Desertor', npc:{quem:'npc:pip',exp:'medo',txt:'Pip não quer lutar! Pip conta segredo!'},
    txt:'Um kobold pequenino, de chapéu feito de panela, sai de trás de um barril com as mãos para cima. "Pip não quer lutar! Pip conta segredo da Mãe de Fogo se vocês deixarem Pip viver!"',
    opcoes:[
      {txt:'Poupar e ouvir o segredo', efeito:({G})=>{G.flags.pip='solto'; G.flags.crit_chefe=true; return '"Mãe de Fogo tem escama solta no peito, aqui ó", diz Pip, batendo no próprio peito. Contra a dragoa, os ataques de vocês serão críticos com 19 ou 20.';}},
      {txt:'Recrutar Pip (Carisma, CD 13)', teste:{attr:'car',cd:13}, efeito:({G,ok,api})=>{ if(ok){G.flags.pip='aliado'; api.aliado('pip',false); return 'Pip arregala os olhos. "Pip... tem amigos agora?" Ele enche os bolsos de bombas de fuligem e marcha atrás do grupo, orgulhoso.';} G.flags.pip='fugiu'; return 'Pip fica nervoso com tanta atenção, joga uma bomba de fumaça no chão e some.';}},
      {txt:'Expulsá-lo', efeito:({G})=>{G.flags.pip='expulso'; return 'Pip foge chorando túnel adentro. Vocês nunca descobrem qual era o segredo.';}},
    ]},
  negociar_ovo:{titulo:'Uma Mãe Diante do Ovo',
    cond:G=>G.flags.ovo==='refem',
    txt:'Vocês erguem o ovo diante da dragoa. Brasaviva congela no meio do bote. A fumaça sai devagar das narinas. "Coloquem. Ele. No chão."',
    opcoes:[
      {txt:'Exigir que ela vá embora para sempre (Carisma, CD 15)', teste:{attr:'car',cd:15}, efeito:({G,ok})=>{ G.flags.negociacao=ok?'acordo':'blefe'; if(ok){G.flags.acordo=true; return 'Ela encara vocês por um longo tempo. Depois abaixa a cabeça. Trato feito.';} G.flags.chefe_furiosa=true; return 'A voz falha na hora errada. A dragoa percebe o blefe e ruge. Ela vai lutar, e vai lutar furiosa.';}},
      {txt:'Atacar enquanto ela hesita', efeito:({G})=>{G.flags.surpresa=true; G.flags.negociacao='atacou'; return 'Vocês largam o ovo num canto e partem para cima. A dragoa perde a primeira rodada olhando para o ovo.';}},
    ]},
  livro:{titulo:'O Livro Encharcado',
    txt:'Sobre uma estante de coral repousa um livro que pinga sem parar, embora não haja água por perto. As páginas mostram desenhos de algo enorme sob o mar e palavras numa língua que dói só de olhar.',
    opcoes:[
      {txt:'Ler em voz alta (Inteligência, CD 14)', teste:{attr:'int',cd:14}, efeito:({G,ok,ch,api})=>{ G.flags.livro='lido'; if(ok){G.flags.resist_psiquico=true; return ch.nome+' consegue pronunciar a palavra de proteção do próprio culto. Contra a Coisa, o grupo terá resistência a dano psíquico.';} const d=api.dano(ch,'3d6','psiquico'); return 'As palavras se torcem na boca de '+ch.nome+', que perde '+d+' PV e sangra pelo nariz.';}},
      {txt:'Queimar o livro', efeito:({G})=>{G.flags.livro='queimado'; G.flags.chefe_pv=(G.flags.chefe_pv||1)-.15; G.flags.emboscada=true; return 'O livro grita enquanto queima. O ritual enfraquece, e a Coisa será mais fraca. Mas todo o culto ouviu o grito.';}},
      {txt:'Deixar o livro', efeito:({G})=>{ G.flags.livro='deixado'; return 'Vocês fecham o livro e seguem. Durante alguns minutos, todo mundo ouve um pingar que não está ali.'}},
    ]},
  altar:{titulo:'A Vítima no Altar', npc:{quem:'npc:marina',exp:'medo',txt:'Por favor... antes que eles se virem!'},
    txt:'Numa plataforma acima da água, uma jovem pescadora está acorrentada a um altar de conchas. Dois cultistas preparam facas cerimoniais de costas para vocês. Ela vê vocês e morde o lábio para não gritar.',
    opcoes:[
      {txt:'Atacar agora e libertá-la', efeito:({G,api})=>{G.flags.marina='aliada'; api.aliado('marina',false); G.flags.emboscada=true; return 'Vocês avançam. Os cultistas fogem para dar o alarme, mas Marina está livre. Ela pega um arpão: "Meu pai é pescador. Eu sei usar isso."';}},
      {txt:'Esperar e emboscar o ritual', efeito:({G})=>{ if(Math.random()<.5){G.flags.marina='levada'; G.flags.surpresa_prox=true; return 'Vocês esperam o momento certo. A emboscada funciona, e o grupo terá a primeira rodada livre no próximo combate. Mas, quando olham para o altar, Marina já não está lá.';} G.flags.marina='salva'; G.flags.surpresa_prox=true; return 'Vocês esperam o momento certo e caem sobre os cultistas como uma onda. O grupo terá a primeira rodada livre no próximo combate, e Marina se esconde em segurança.';}},
      {txt:'Trocar de lugar com ela (Carisma, CD 13)', teste:{attr:'car',cd:13}, efeito:({G,ok,ch,api})=>{ if(ok){G.flags.marina='salva'; G.flags.vant_chefe=true; return ch.nome+' se oferece como sacrifício "mais digno". Os cultistas aceitam, e na hora da faca o grupo ataca. Marina está salva, e ela conta o ponto fraco da Coisa: o grupo terá vantagem no primeiro ataque contra ela.';} const d=api.dano(ch,'2d8','perfurante'); G.flags.marina='levada'; return 'Os cultistas riem e cortam '+ch.nome+' ('+d+' de dano) antes da luta começar. Na confusão, Marina é arrastada para a água.';}},
    ]},
  farol:{titulo:'O Farol Apagado',
    txt:'Uma escada em caracol sobe até a lente do farol, coberta de sal. Há um tonel de óleo de baleia e um mecanismo emperrado. Se a lente acender, a luz vai bater direto no poço do ritual.',
    opcoes:[
      {txt:'Forçar o mecanismo (Força, CD 14)', teste:{attr:'for',cd:14}, efeito:({G,ok,ch,api})=>{ G.flags.farol=ok?'aceso':'falhou'; if(ok){ return 'Com um rangido, a lente gira e uma coluna de luz atravessa o poço. Lá embaixo, algo enorme se encolhe. A Coisa terá desvantagem nos ataques das duas primeiras rodadas.';} const d=api.dano(ch,'2d6','contundente'); return 'A manivela escapa e acerta '+ch.nome+' em cheio ('+d+' de dano). O farol continua apagado.';}},
      {txt:'Encher frascos de óleo', efeito:({G})=>{G.oleo+=3; G.flags.farol='oleo'; return 'Vocês enchem três frascos com óleo de baleia. Com uma tocha, viram bombas incendiárias (2d6 de fogo).';}},
      {txt:'Descer sem perder tempo', efeito:({G})=>{ G.flags.farol='ignorado'; return 'Vocês deixam o farol para trás. Lá embaixo, os cânticos ficam mais altos.'}},
    ]},
};

// ---------- Descrições de puzzle por tipo ----------
const PUZZLE_TXT = {
  enigma:'Uma porta de pedra sem maçaneta. No centro, um rosto esculpido [[olhos]]abre os olhos e fala com voz de pedra arrastada:',
  ordem:'Quatro estátuas sobre pedestais giratórios encaram uma porta trancada. Nas bases estão os símbolos: {S}. Na porta, uma inscrição:',
  luzes:'O chão desta sala é um quadrado de nove runas. Algumas brilham, outras estão apagadas. Pisar numa runa inverte ela e as vizinhas em cruz. A porta só abre com as nove acesas.',
  portas:'Três portas, cada uma com uma inscrição. [[tremor]]Uma voz ecoa: "Só uma leva adiante. As outras levam ao fim."',
  codigo:'Um cadeado de três rodas, cada uma com os números de 0 a 9 e sem repetir dígitos, tranca a grade. Alguém riscou pistas na parede com a ponta de uma faca:',
};

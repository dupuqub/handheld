# POKETO · passagem de sessão
21 de dezembro de 2026 · o trabalho desta sessão termina no commit 3144401; este arquivo veio logo depois

[Console publicado](https://dupuqub.github.io/poketo/) · [Regras do projeto](AGENTS.md) · [Engine](engine/README.md) · [SDK](sdk/handheld.js)

Leia nesta ordem: este arquivo, depois AGENTS.md (regras e jeito de trabalhar do usuário), depois
engine/README.md (decisões, formatos e ordem do step da engine). Não é preciso recuperar conversas
antigas: o que foi decidido está escrito aqui e nesses dois arquivos.

## Onde estamos

O POKETO é um console portátil virtual no navegador do celular (site estático, sem build). A
direção atual, decidida pelo usuário: **o próprio Poketo é a engine**. Um cartucho novo é dado
(`games/<id>/project.json`) rodado por `engine/` a 30 steps por segundo, e o **Dev Mode** edita o
jogo enquanto se joga (SYSTEM → Dev Mode; sair é SYSTEM → Play Mode). Qualquer um edita qualquer
coisa, sem contas; o projeto e o save são verdades separadas, ligadas só por ids.

Cartuchos: `input-test` (página própria, teste de controles) e `adventure` (dados, rodado pela
engine; `"engine": 1` e `"wip": true` no info.json; é onde se testa a engine e o editor; não é o
"primeiro jogo", que ainda vai ser discutido).

## O que esta sessão entregou (20–21/12)

- Analógico com uma única modelagem para toque, teclado e gamepad (`shapeAnalog`, js/input.js).
- Biblioteca: L/R (ou o analógico para os lados) trocam de cartucho; cartucho `wip` com cadeado quando não é da engine.
- Engine (pré-fatia): loop de 30 steps, fases do step, formato de projeto e de save, testes.
- Grama, terra e água em pixel art escrita em código (engine/tiles.js), com variantes.
- **Borda preta da tela** (22/12, pedido do usuário): uma moldura preta em CSS (`.bezel`,
  js/device.js e css/console.css) por cima da carenagem, crescendo para fora da janela pela
  própria espessura (não invade a tela, pedido do usuário): o lado de dentro é a forma da
  tela, com as quinas arredondadas. Para não aparecer uma linha clara entre a tela e o
  preto (o plástico da arte, reduzido, vazava ~1 px na borda da janela), `drawShell` recorta
  a janela do corpo um pouco mais larga que a tela (0,6% do lado curto), sob a moldura. A arte do corpo não mudou (a camada `fixed` deitada está
  vazia). O usuário achou a tela deitada baixa: a janela subiu 12 px na arte (uns 4 px
  na tela), com `tools/move_window.py h -12`, que refaz a faixa de plástico e recorta a
  janela de novo com a mesma borda; o chanfro de cima que ela alcança fica sob a moldura.
  Em pé, a janela subiu 13 px (`tools/move_window.py v -13`): fica à mesma distância da
  borda de cima do corpo e das laterais.
- **Construções** (21/12, formato 3): kit tipo Lego em engine/pieces.js, peças de uma célula
  que se juntam sozinhas (parede, janela, porta, telhado vermelho e azul, cerca) e prontas
  (árvore, pinheiro, arbusto, poste, caixote). Mesmo contorno escuro e luz de cima à esquerda
  em todas (pedido do usuário: "cuidado nos contornos do traço pra ter um certo padrão").
  Colocar uma peça bloqueia ou libera a célula (porta não bloqueia); o bloqueio continua
  editável. Chão novo: pedra, e bordas entre chãos (grama sobre os outros, margem na água,
  cantos redondos). A cena Início do Adventure virou uma cidadezinha (praça, 3 casas, lago,
  horta cercada, floresta no topo). `revision` no project.json: cópia editada de revisão
  antiga dá lugar ao arquivo novo e fica guardada à parte.
- **Tipos de bloqueio** (24/12, modelo final do usuário): só dois. **Sólido** (não
  passa, nunca fica transparente: paredes, janelas, cerca, água, pedra) e **Véu**
  (**passa**: o herói anda por baixo e o sprite some em xadrez ao redor dele:
  fileira do topo da casa; copa de árvore/pinheiro, com a célula sólida). O véu não é
  fade suave: anéis de dither centrados no herói, ~8% dos pixels onde ele está,
  engrossando até ficar inteiro já na metade das células vizinhas (`engine/veil.js`,
  raio 16 px). Houve um terceiro tipo, Opaco (passa, nunca fica transparente: porta),
  morto em 24/12: era inútil, a célula da porta não precisa de bloqueio nenhum (o herói
  pisa e vai para outra cena). Um tipo "block", idêntico ao sólido, morreu no mesmo
  dia. Formato 6: arquivos antigos leem "opaque" livre, telhado/árvore que eram
  "block" como "veil" e o resto do "block" como "solid". **Só a fileira do topo de
  uma casa é véu** (24/12, depois): na coluna, a peça de casa mais alta (parede,
  janela, porta, telhados, em sequência) é véu e as de baixo são sólidas, exceto a
  porta, que não tem bloqueio. O editor recalcula a cada colocar/tirar peça de casa
  (`houseBlockades`): colocar acima rebaixa o antigo topo a sólido, tirar o topo
  promove o novo topo a véu. A regra automática manda nas peças de casa (bloqueio
  pintado à mão numa delas é sobrescrito na próxima edição de casa na coluna).
  Árvore/pinheiro: **sólido embaixo, véu em cima** (24/12, depois) — a célula é
  sólida (ninguém anda no tronco) e a copa é o véu, só no render (`canopy` em
  pieces.js), sumindo em xadrez com o herói atrás; na frente, inteira. O véu só age quando o
  sprite realmente cobre o herói (`veilObscures`: sobreposição + atrás da frente,
  ou sobre a célula véu): acima do telhado ou ao lado da árvore, nada some (24/12). Formato 7
  migra as colunas (fileiras baixas de telhado viram sólidas), formato 8 as árvores;
  ler qualquer projeto recalcula topos de casa e células de árvore, então cópia
  local salva não guarda telhado inteiro véu. Adventure revisão 5: 14 véu, 179
  sólido no início. `sw.js`: cache `poketo-shell-v3` (v1 nunca subiu; `veil.js`
  faltava na lista) e activate apaga caches velhos. Estruturas são gerais (não
  só casas): peças que se juntam, véu e copa numa coluna desenham como uma coisa só,
  pela frente (`standingRow`). A cidade está na revisão 5 por isso.
- **Arte nova no 2D** (21/12): a entrega da Astra (branch `entrega/adventure-vila-01`) entrou
  na engine 2D de hoje: só as folhas de cor e o `sheets.json`, em `engine/art/`, lidos por
  `engine/art.js`. O editor e o mapa não mudam (os nomes continuam: grama, parede, árvore).
  Água, lago, árvores, arbustos, tufo e chama do poste animados. Normal, glow e wind ficam
  na branch da entrega, para o 2.5D. Ainda sem as peças novas (pedra, toco, tronco caído).
  O usuário teve medo do salto para o 2.5D: o caminho é o 2D, com passos pequenos.
- **Revisão da Astra** (21/12): 8 bugs e 5 sugestões, todos conferidos. Corrigidos os três
  graves: o Adventure abre offline (o sw.js acha páginas sem o `?project=`), o herói não
  termina um passo dentro de uma célula que virou bloqueio ou perdeu o chão no Dev Mode, e
  apagar uma peça não apaga um bloqueio trocado à mão. Depois, os de desenho: a cerca tem
  sempre o tamanho de uma célula (não sai meio pixel do lugar), árvores na coluna logo fora
  da tela ainda aparecem, e o quadriculado do editor usa `& 1` (`-1 % 2` é -1). Falta: animações
  correndo na pausa.
  Sugestões para depois: cache de `bounds()` e das imagens por célula, folhas carregadas uma
  a uma, mensagens de erro traduzidas, vizinhança compartilhada entre pieces.js e art.js.
- **Exportar e importar** (21/12, pedido do usuário: o mapa editado ficava preso no aparelho):
  botão no cabeçalho do Dev Mode. Exportar compartilha (celular) ou baixa (computador)
  `adventure-project.json`; importar troca o projeto e guarda o anterior, que volta pelo
  mesmo botão ("Voltar ao projeto anterior"). Para o arquivo do usuário virar o do cartucho: copiar para
  `games/adventure/project.json` e **subir `revision`**, senão os aparelhos com cópia
  da mesma revisão continuam na cópia deles.
- **Passar atrás da casa** (22/12, pedido do usuário): a casa (telhados e paredes juntos) é
  desenhada pela fileira da frente, então, sem o bloqueio no topo do telhado, o herói anda
  atrás dela e some (a cabeça aparece acima da beirada, ele tem 2 blocos de altura).
- **Margens entre chãos** (22/12): a engine faz bordas por par de chãos, e quem é mais alto
  desenha a margem (`ABOVE` em `art.js`: grama > pedra > terra > água). Os pares com a grama
  já têm arte (17–22). Os pares água/terra, água/pedra e terra/pedra (23–28) foram pedidos
  à Astra (`art/adventure/PEDIDO-MARGENS.md`) e chegaram no mesmo dia, como "arte 04"
  (`art/adventure/vila-01-arte-04/`), que também trocou a paleta do chão e a animação da
  água. Só os PNGs de cor e o bloco `terrain` do `sheets.json` entraram. Ficaram de fora,
  para decidir com o usuário: a profundidade da água (mais funda longe da margem, com
  reflexos) e os tufos de grama nas bordas (`acabamento.mjs`, `agua.png`).
- **Itens e cultivo** (22/12): prévias em `art/adventure/previas/` (64 itens, 16 plantas em
  4 estágios), recortadas por `tools/cut_item_sheets.py` em `engine/art/items_color.png` e
  `crops_color.png` (folhas `items` e `crops` do `sheets.json`, com nomes). Ainda nada as
  usa. Peças novas no kit: **pedra** e **toco** (arte `nature/5` e `nature/6`). Plano
  combinado, um passo por vez, no README das prévias: abas de edição (vida, ferramenta,
  o que deixa; força dos itens), inventário embaixo tipo Minecraft com L/R, golpes
  segurando A (árvore 7 de vida vira toco, pedra 7 some, fica no save; machado e picareta
  1 de força), depois cultivo.
- **Entregas novas da Astra** (22/12, ainda fora do repo, na pasta de saídas dela; nada disso
  é usado pela engine ainda, só anotado para os próximos passos):
  - **Itens e cultivo originais** (`Itens-16.png`, `Cultivo-16.png`): já substituíram os
    recortes em `engine/art/`, mesma grade.
  - **Heróis** (`Nico-16`, `Lila-v2-16`): iguais ao menino e à menina que já estão no jogo;
    `Lila-16` é uma versão anterior da menina.
  - **Animais da fazenda** (`Animais.zip`, índice `animais.json`): vaca e cavalo ocupam 2
    blocos (16 × 32 de frente e de costas, 32 × 24 de lado, `Laterais-32x24.png`); gato,
    cachorro, porco, ovelha, galinha, pato, coelho e passarinho ocupam 1. 4 direções × 4
    quadros, 8 fps. Pendente na engine: ator que ocupa 2 células e confere as duas antes de
    andar ou virar.
  - **Moradores e monstros** (`Personagens.zip`): Bento, Davi, Rosa, Iara; Gota, Morcego,
    Broto, Fagulha, Fungo, Pedrisco. 16 × 16, 4 direções × 4 quadros, 8 fps.
  - **Interiores** (`Interiores.zip`): 12 pisos, 12 paredes, moldura por máscara (lados que
    tocam o exterior: N 1, L 2, S 4, O 8) e 4 quinas; fora é preto. Portas de saída nos 4
    lados (com seta, sem seta, fechada), sem bloqueio (o antigo bloqueio "opaque", andável, foi removido em 24/12: a célula da porta não precisa de bloqueio nenhum, o herói pisa e sai): casa com a
    porta-ator, que já leva o herói ao pisar (`Saida.png` mostra a saída pelo sul).
  - **Móveis** (`Moveis.zip`): 12 móveis em frente, lado e costas (direita = esquerda
    espelhada) e 12 complementos (mesa, cama, vaso, relógio, janela, tapete...).
  - **Terrenos 04** (`Terrenos-04.zip`): pacote independente, com índice próprio (grama,
    terra e água com bordas por soma de vizinhos); não substitui o `sheets.json`, que já
    tem a arte 04.
  - **Borda da grama** (`Bordas.png`): 5 opções de sombra e tufos na borda grama/terra,
    para o usuário escolher (junto com o acabamento da arte 04, ainda de fora).
- **Herói de 1 bloco** (22/12): chegaram dois heróis de 16 × 16 (menino de boné e menina),
  4 direções × 4 quadros, com a direita desenhada (sem espelhar). Estão em
  `engine/art/hero_color.png` (menino nas 4 fileiras de cima, menina nas de baixo). O jogo
  começa com o menino. **Quem joga é do projeto** (`start.look`, 'boy' ou 'girl'; sem ele,
  o menino): no Dev Mode, a parte Atores mostra a lista de heróis com figura (como a de
  chão), e o A põe o herói (o início do jogo, e o jogador junto) na célula do cursor; o C
  desfaz. Pedido do usuário: "um seletor de skin, como se tivesse selecionando um bloco".
- **Consertos da releitura** (22/12, o usuário: "Conserta primeiro"): um mapa novo no
  cartucho não faz mais ninguém recomeçar (o save fica; o mapa editado no aparelho é guardado
  e volta pelo botão do projeto: `engine/store.js`); a mão funciona com mouse, toque e
  analógico direito; porta para onde o herói ficaria preso não leva, e a chegada só aceita
  chão livre (cursor vermelho no resto); escolher na lista com a borracha ligada volta a
  pintar; importar e desfazer trocam o herói na hora; PAUSE e SYSTEM valem durante o
  carregamento; as cores do console abrem também no menu; se um arquivo falta ao ligar, a
  tela preta diz e um toque tenta de novo; a linha de teste só aparece com `/?debug`.
  Vistos e não mexidos: "Pausa" escrita no CSS fica em
  português com o console em inglês; `bounds()` pesa em mapa grande (13 ms em 200×200).
- **Consertos da revisão técnica** (25/12, o usuário: "fix all technical plz"):
  - **conexão muda** (o servidor não responde nem dá erro): depois de 4 s sem chegar nada, de
    arquivo nenhum, valem os arquivos guardados no aparelho, por 1 minuto ou até o console
    ligar de novo (`sw.js`, v5; antes ele ficava preto, esperando). O worker só apaga os
    caches do Poketo: os outros projetos do mesmo endereço usam o mesmo armazenamento. Só são
    pedidos os brilhos (`-gloss.png`) que existem (`GLOSSY`, js/device.js);
  - **Voltar do navegador**: trocar de jogo não entra mais no histórico (`show`,
    js/cartridge.js). O Voltar sai do console, e Desligar fecha a janela também depois de jogar;
  - **teclado**: depois de um clique no jogo ele volta para o console quando o jogo sai e ao
    desligar. Teclas remapeadas são reconhecidas pelo lugar (`places`, js/system.js): com o
    Shift (L / R) apertado, o navegador chama a tecla 1 de "!";
  - **Play**: sair da página do jogo antes de o cartucho entrar (B, lados, L/R, SYSTEM)
    cancela, e A duas vezes carrega uma vez só;
  - **analógico direito**: solta quando o menu do sistema abre;
  - **armazenamento cheio** (`engine/store.js`): os projetos guardados dão lugar, o mais antigo
    primeiro. Se nem assim o mapa cabe, o cabeçalho do Dev Mode avisa enquanto durar; importar
    pergunta antes, quando o projeto atual não tem como ser guardado;
  - **menu do projeto com o A**: a ação acontece ao soltar, porque o navegador só abre arquivos
    e o compartilhar logo depois de um toque que terminou;
  - **herói no Dev Mode**: só é posto onde pode ficar (cursor vermelho no resto).
- **Save das árvores e pedras** (22/12, o passo antes dos golpes): o save (formato 2) guarda,
  por célula, a peça que era e o que está lá agora: árvore cortada é toco, pedra quebrada é
  nada, e a célula dela fica livre para andar (`engine/cells.js`). O mapa do Dev Mode não
  muda (escolha do usuário): lá a árvore aparece inteira, e apagar e pôr de novo a deixa
  inteira no jogo também. Saves antigos entram sem perder nada. **Nada no jogo quebra uma
  peça ainda**: o golpe só precisa chamar `changePiece`. Decidir com o usuário, nos golpes:
  se a vida que falta (árvore com 4 de 7) também fica no save. Visto e não mexido: a água
  bloqueia com o mesmo tipo da pedra (`block`), então tirar uma pedra de dentro do lago
  deixa aquela água andável (já é assim ao apagar no Dev Mode).
- **2.5D em desenho** (protótipo local em `engine/lab/`, ainda não enviado nem na engine): o chão é um plano, o que fica
  de pé vira carta, luz por hora do dia, sombras, noite com postes, e ao passar por trás
  as coisas ficam transparentes em 3 anéis (30%, 50%, 80%) em volta do herói, menos onde
  o bloqueio é Sólido. (O Opaco, que também não ficava transparente, foi removido em 24/12.) Aguarda o usuário aprovar o desenho.
- UI da tela toda proporcional (sem mínimos nem máximos; regra em AGENTS.md).
- Logo: placa horizontal igual à vertical e ajuste óptico (tools/match_h_logo_plate.py, aprovado).
- Logo e placa 30% menores nos dois corpos (tools/shrink_logo_plate.py, 21/12/2026).
- **Dev Mode**, desenho aprovado pelo usuário como "absolutamente perfeito":
  - topo = **o que** se edita: cena | parte (fundo, terreno, bloqueio, construções, atores, lógica;
    só terreno e bloqueio funcionam, os outros aparecem apagados);
  - rodapé = **como**: o material (o chão, ou "bloqueado") | ferramentas em quadradinhos claros com
    a arte real do botão e um ícone: **A lápis · B borracha · C balde · D** (22/12: C e D trocados para a ordem A B C D; na parte Atores o C é a **mão**, pedido do usuário 22/12: no herói abre a escolha do herói; a ideia é a mão abrir a ficha de cada coisa. **Portas são atores** (22/12, formato 4): na lista de Atores, depois dos heróis, vem a Porta; o A põe uma porta na célula, o B tira, e a mão abre a ficha dela (a lista de cenas; escolhida a cena, o A marca a célula de chegada e volta, o B cancela). Pisar na porta leva o herói (pedido do usuário). A peça porta já teve bloqueio "opaque" (andável, nunca transparente), removido em 24/12 a pedido do usuário: era inútil, a célula da porta não precisa de bloqueio nenhum — o herói pisa e vai para outra cena, nunca fica atrás dela. Arquivos antigos com "opaque" leem essas células livres. A porta-ator é separada da peça porta, então serve para passagem sem desenho. Ainda nenhuma porta no project.json do Adventure. A mão não usa o D segurado porque no controle o analógico direito é o mouse);
  - zoom: abas saindo dos cantos do rodapé (L com lupa −, lupa + com R); deitado, saem do topo,
    porque lá o L e o R ficam em cima do aparelho. As abas entram na barra para sobrar **uma**
    margem entre a lupa e os controles da barra, não duas (o usuário insistiu nisso);
  - **Bloqueio**: camada própria; cada célula guarda o tipo (só `"solid"` e `"veil"`,
    ver Tipos de bloqueio acima);
  - **cena sem tamanho** (formato 2 do projeto): a cena é o que está pintado e cresce enquanto se
    pinta; só se anda em chão pintado e não bloqueado; a câmera do jogo para na borda do pintado;
    no Dev Mode o cursor vai no máximo 8 células além do pintado, para ninguém se perder no vazio;
  - **cursor de UI**: uma seta nossa substitui a do sistema no Dev Mode; o mouse e o **analógico
    direito do gamepad** a movem; **L2/L3 são o clique esquerdo e R2/R3 o direito** (pedido do
    usuário: lado esquerdo esquerdo, lado direito direito), e o **A também
    clica quando a seta está sobre um controle** (lista, opção, ferramenta, aba de zoom; pedido
    do usuário); na grade o A continua pintando;
  - **botão do meio do mouse** arrasta o cenário, com uma mãozinha no lugar da seta.
- O console desenha a arte real dos botões dentro dos cartuchos: `Handheld.hints()` (barra de
  dicas embaixo) e `Handheld.badges()` (botões soltos em posições dadas, por cima do jogo).
- Biblioteca de artes para os jogos (decisão do usuário, 21/12/2026): o console empresta as artes e
  o jogo desenha. `Handheld.art('l')` dá a imagem do botão como está agora (cor, perfil, tecla,
  modelo), e `Handheld.on('art')` avisa quando muda. O Dev Mode usa isso nas abas de zoom e nas
  ferramentas, então as listas passam por cima. Próximo passo, quando outro jogo precisar: os
  ícones de UI (lupa, lápis, borracha, balde, cadeado) e o tema no mesmo lugar.

## Decisões que o próximo agente precisa respeitar

- **Botões são escassos.** Só ligar o que o usuário pediu; qualquer outra ligação, propor antes.
  Já foram tentadas e removidas: L/R trocando de cena, C levando o foco ao topo.
  - Ligações atuais do Dev Mode: direções movem o cursor de célula; A pinta, B apaga, C balde
    (segurar A/B enquanto anda continua pintando); **D segurado: L desfaz, R refaz** (22/12,
    pedido do usuário; as abas de L e R mostram setas enquanto o D está apertado; o D
    sozinho não faz nada; tocar na face do D desfaz). Desfazer (21/12, pedido do usuário: uma
    ação por vez, um traço inteiro, um balde ou uma peça; também a face no rodapé e Ctrl+Z;
    refazer com Ctrl+Shift+Z ou Ctrl+Y); L/R zoom; **segurar L e R juntos (0,4 s)
    volta ao zoom normal e põe o cursor no personagem** (pedido do usuário); com uma lista aberta, cima/baixo
    escolhem, A confirma, B fecha; analógico direito move a seta, L2/L3 clique esquerdo,
    R2/R3 clique direito (apaga na grade, nada num controle); A clica quando a seta está sobre
    um controle.
  - Mouse: esquerdo usa a ferramenta escolhida, direito apaga, roda dá zoom, botão do meio
    arrasta o cenário (mãozinha).
  - O usuário achou o R3 sozinho esquisito e escolheu L2/L3 = esquerdo, R2/R3 = direito.
- Nada além do pedido. Se o usuário diz "faz um mock", faça o mock e espere a aprovação.
- Arte do aparelho nunca desenhada por código (só os scripts aprovados listados em AGENTS.md).
  Ícones de interface (lápis, borracha, balde, lupa, seta) são SVG simples no código e podem.
- Deploy é commit + push direto na main (Pages atualiza em 1–2 min). Testar antes.

## Perguntas em aberto (não decidir sozinho)

- Catálogo de behaviors dos atores; o jogador é só um ator único?
- Como o projeto vai para o GitHub como backup (botão de exportar, ou commit a pedido).
- Outros tipos de bloqueio; altura/2.5D (os dados já foram pensados para isso, nada feito).
- Qual é o primeiro jogo de verdade, e o plano de editor que o usuário diz ter.
- Criador de sprites (depois); arte só depois de combinado o conteúdo do jogo.
- Skin Cyberpunk: um agente avaliou um pacote de arte e concluiu que não serve como está
  (imagens achatadas, geometria horizontal antiga). Não existe sistema de skins no código.

## Coisas que não foram verificadas

- Consertos da revisão técnica (25/12): testados no Chrome (toque, teclado e gamepad simulados)
  e no WebKitGTK, que tem o motor do Safari. Faltam um celular de verdade (o Voltar do Android,
  importar e exportar com o A), um controle real, o Safari e o Firefox.
- L2/L3 e R2/R3 como cliques (21/12): testado só simulando as mensagens; falta o controle real.

- Eu (agente) não testei nada em celular ou controle físico. O usuário usou um controle real
  no fim e a seta do analógico direito andou; foi assim que apareceu o problema do A. O R3 e o
  A sobre controles foram testados por mim só simulando as mensagens direto na engine, porque
  o navegador automático não tem foco e o console ignora o gamepad sem foco
  (`document.hasFocus()` em `pollGamepad`). Peça ao usuário para confirmar no controle.
- Projetos salvos no aparelho do usuário estão no formato 1; a engine os converte ao abrir
  (células vazias do retângulo antigo viram grama). Testado em teste unitário e no navegador.

## Como testar (receita que funcionou)

```bash
node engine/tests/run.mjs          # testes da engine (todos passam)
python3 tools/i18n_check.py        # chaves de tradução
python3 -m http.server 8000        # na raiz; abrir http://localhost:8000/
```

- Tamanhos: em pé 412×915 e deitado 915×412 (ou 390×844 / 844×390).
- Caminho até o Dev Mode: Biblioteca → Adventure → Play → SYSTEM (Enter) → Dev Mode.
- Teclado padrão: WASD movem, K=A, L=B, I=C, J=D, Shift esquerdo/direito = L/R,
  Espaço = PAUSE, Enter = SYSTEM.
- Armadilhas que custaram tempo:
  - o service worker (sw.js) e o cache de módulos do navegador servem código velho: depois de
    mudar arquivos, desregistre o worker e limpe os caches, ou suba o servidor numa porta nova;
  - a engine grava o save no `pagehide` (e a cópia do projeto, se havia edição por gravar):
    apagar o localStorage e recarregar a mesma página pode regravar o antigo;
  - o painel do navegador só clica como mouse: toque de verdade, só com o Chrome sem janela e
    o protocolo do DevTools (`Input.dispatchTouchEvent`), que também bloqueia um arquivo para
    testar falha (`Network.setBlockedURLs`);
  - `setPointerCapture` falha com eventos de ponteiro sintéticos: teste arrastos de verdade;
  - com o painel do navegador escondido, a animação de abertura trava.
- Ao criar arquivo novo que o app precisa offline, inclua no `files` de sw.js.

## O usuário

Fala português, muitas vezes por voz, e pensa em voz alta: a mensagem pode mudar de ideia no meio
("não, mentira"). Vale a última versão. Respostas curtas, sem desculpas, sem resumo não pedido,
sem oferecer coisas extras. Gosta de ver mocks/capturas antes de aprovar mudança visual e repara
em detalhes de pixel (margens, contornos duplicados). Quando aprova, publique.

## Referência do console (de sessões anteriores, ainda válida)

Para um cartucho que é uma página própria (como input-test). Um cartucho de dados (como
adventure) não precisa de nada disso: é um `project.json` com `"engine": 1` no info.json.

### Android

O POKETO é instalável pelo navegador em /poketo/. Os ícones padrão e adaptável ficam em art/icons. O sw.js mantém o console e input-test disponíveis offline após a instalação do cache. Ao adicionar cartuchos, atualize a lista de arquivos do cache e teste a recarga sem rede.

Em SYSTEM → Configurações → QR Code, art/icons/qr.svg aponta para https://dupuqub.github.io/poketo/ e funciona offline. B volta à opção QR Code.

### Ajuste da carenagem

Em js/device.js, fitDevice mostra o canvas inteiro da arte em proporção fixa (20:9 deitado, 9:20 em pé), sem esticar; o resto da tela fica preto. O corpo horizontal foi remontado em 20/12/2026 por tools/rebuild_h_body.py: tela 4:3 maior, PAUSE/SYSTEM e logo nas laterais. No menu, js/input.js captura o ponteiro até soltar para a troca do Switch não acionar B sob o dedo. Durante o jogo continua possível deslizar entre botões.

### Retomada dos controles · 20/12/2026

SYSTEM → Desligar (último item da página Poketo) escurece tudo e fecha a janela onde o navegador deixa (app instalado no PC). Onde não deixa (aba, celular), fica preto e qualquer tecla, toque ou botão do controle liga de novo, com boot e chime.

PAUSE (Espaço ou botão 8 do gamepad) pausa e retoma sem abrir o menu. SYSTEM (Enter ou botão 9) preserva uma pausa manual ao fechar. Os IDs internos select e start preservam as preferências salvas. SYSTEM ou Enter pausa o cartucho e abre o menu do sistema. Em Configurações, Teclado permite remapear teclas e Gamepad muda a arte e, no Switch, a ligação de A/B antes de qualquer consumidor. O perfil padrão é POKETO. Xbox, PlayStation e Switch usam a prancha art/layers/gamepads.png. A escolha fica em poketo-controls-v1.

O rodapé fixo do menu usa a arte do perfil ativo. A seleciona e B volta (× e ○ no PlayStation). Os atalhos aceitam clique e toque. Ao remapear uma tecla, só Cancelar permanece. O ponto indica o perfil ativo. O amarelo indica o foco, que acompanha o ponteiro do mouse.

As luzes e as posições físicas são fixas em sentido anti-horário, começando embaixo à direita. Os índices padrão da Gamepad API chegam na ordem 1, 2, 4, 3. GAMEPAD_FACE em js/input.js converte esses índices uma única vez. A função wire em js/input.js troca os sinais A/B do Switch antes do menu e do cartucho.

| Posição | SDK padrão | POKETO | Xbox | PlayStation | Switch |
| --- | --- | --- | --- | --- | --- |
| 1 inferior direita | a | A verde | A | × | B |
| 2 superior direita | b | B vermelho | B | ○ | A |
| 3 superior esquerda | c | C amarelo | Y | △ | X |
| 4 inferior esquerda | d | D azul | X | □ | Y |

Handheld.positions[1..4] indica as posições físicas. Handheld.state e o primeiro argumento de press/release indicam a ação lógica. O segundo argumento identifica a posição. No Switch, 1 envia b (voltar) e 2 envia a (selecionar), inclusive para jogos. As luzes continuam na ordem física.

### Idiomas · 20/12/2026

SYSTEM → Configurações tem um item que alterna o idioma (Português ↔ English) e fica salvo. Textos do console ficam em i18n/<código>.json e são lidos por js/i18n.js. O cartucho recebe o idioma pelo SDK (Handheld.language e o evento language) e traduz os próprios textos com Handheld.texts ou Handheld.loadTexts (games/ID/i18n/<código>.json). tools/i18n_check.py confere as chaves.

### Estado do console
- Triângulos com toque recortado, encaixes horizontais espelhados, tela vertical ampliada e logo atualizado. Commits 13b2b42, ea155c3 e 62b6ce7.
- Os PNGs e o layout em art/layers são a referência atual. Reimportar o pacote antigo pode sobrescrever ajustes manuais.
- Não há licença declarada na raiz. A escolha de licença continua pendente.

### Ponto de partida
O site estático roda direto da raiz da main no GitHub Pages. Os cartuchos são input-test (página própria) e adventure (dados, rodado pela engine). O console abre no menu do sistema, sem jogo, e o jogador escolhe o jogo na Biblioteca. A carcaça já está pronta e o jogo ocupa o iframe da tela.

1. Leia AGENTS.md e confira a versão atual da main. Crie games/ID/index.html e use caminhos relativos para funcionar no subdiretório /poketo/.
2. Inclua `<script src="../../sdk/handheld.js"></script>` antes do código do jogo.
3. Adicione `{"id":"ID","path":"games/ID/"}` em games/list.json e crie games/ID/info.json para a Biblioteca (copie o de input-test: título, cor, ícone, gênero e sinopse por idioma, data e id da atualização). Preserve input-test na lista. Handheld.exit() volta para a Biblioteca, e Handheld.takeSystemButtons(true) entrega PAUSE e SYSTEM ao jogo. Segurar PAUSE e SYSTEM juntos por 1 s sempre sai do jogo.
4. Na raiz, rode `python3 -m http.server 8000` e abra http://localhost:8000/ pelo console. Use 390×844 e 844×390. A proporção da tela interna varia com o aparelho. Meça o iframe e adapte a cena no resize sem reiniciar a partida.

### Controles
Use os nomes lógicos do SDK. Handheld.state.x e y variam de -1 a 1, positivos para direita e baixo. Leia o estado para movimento contínuo e use eventos para ações únicas.

```js
Handheld.on('press', button => {
  if (button === 'a') handleAction()
})
Handheld.on('pause', pauseGame)
Handheld.on('resume', resumeGame)
```

As funções do exemplo são do jogo. Pause a simulação e o áudio enquanto a personalização estiver aberta. Ao voltar, reinicie a referência de tempo do quadro para evitar saltos. Há também release, analog, aim (analógico direito), theme, language e dev. O SDK encaminha as teclas ao console. Teclas padrão (remapeáveis em SYSTEM → Configurações → Teclado): WASD movem, K/L/I/J são A/B/C/D, Shift esquerdo/direito são L/R, Espaço aciona PAUSE e Enter aciona SYSTEM. Ambos são reservados ao console. O cartucho deve tratar pause e resume.

**Disposição dos controles** — no POKETO, C/B em cima e D/A embaixo, da esquerda para a direita. As letras ficam em art/layers/labels, sobre a cor e sob o brilho. Use --label-color no tema ou em cada controle. O usuário pode personalizar as cores em handheld-settings-v1 segurando a carenagem. O logo mantém as cores padrão com a mesma disposição e usa a tipografia de logo.png.

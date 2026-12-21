# POKETO · passagem para o primeiro jogo
20 de dezembro de 2026

[Console publicado](https://dupuqub.github.io/handheld/) · [SDK](sdk/handheld.js) · [Cartucho de referência](games/input-test/index.html)

## Retomada rápida

A base do console está publicada no GitHub Pages. A última alteração funcional desta etapa é 8876bf4. Leia AGENTS.md e confira a main atual antes de trabalhar. Não é preciso recuperar conversas para continuar. O próximo passo possível é definir o primeiro jogo. O gênero e as regras ainda não foram escolhidos.

## Android

O POKETO é instalável pelo navegador em /handheld/. Os ícones padrão e adaptável ficam em art/icons. O sw.js mantém o console e input-test disponíveis offline após a instalação do cache. Ao adicionar cartuchos, atualize a lista de arquivos do cache e teste a recarga sem rede.

Em SYSTEM → Configurações → QR Code, art/icons/qr.svg aponta para https://dupuqub.github.io/handheld/ e funciona offline. B volta à opção QR Code.

## Ajuste da carenagem

Em js/device.js, fitDevice mostra o canvas inteiro da arte em proporção fixa (20:9 deitado, 9:20 em pé), sem esticar; o resto da tela fica preto. O corpo horizontal foi remontado em 20/12/2026 por tools/rebuild_h_body.py: tela 4:3 maior, PAUSE/SYSTEM e logo nas laterais. No menu, js/input.js captura o ponteiro até soltar para a troca do Switch não acionar B sob o dedo. Durante o jogo continua possível deslizar entre botões.

## Retomada dos controles · 20/12/2026

PAUSE (Shift ou botão 8 do gamepad) pausa e retoma sem abrir o menu. SYSTEM (Enter ou botão 9) preserva uma pausa manual ao fechar. Os IDs internos select e start preservam as preferências salvas. SYSTEM ou Enter pausa o cartucho e abre o menu do sistema. Em Configurações, Teclado permite remapear teclas e Gamepad muda a arte e, no Switch, a ligação de A/B antes de qualquer consumidor. O perfil padrão é POKETO. Xbox, PlayStation e Switch usam a prancha art/layers/gamepads.png. A escolha fica em poketo-controls-v1.

O rodapé fixo do menu usa a arte do perfil ativo. A seleciona e B volta (× e ○ no PlayStation). Os atalhos aceitam clique e toque. Ao remapear uma tecla, só Cancelar permanece. O ponto indica o perfil ativo. O amarelo indica o foco, que acompanha o ponteiro do mouse.

As luzes e as posições físicas são fixas em sentido anti-horário, começando embaixo à direita. Os índices padrão da Gamepad API chegam na ordem 1, 2, 4, 3. GAMEPAD_FACE em js/input.js converte esses índices uma única vez. A função wire em js/input.js troca os sinais A/B do Switch antes do menu e do cartucho.

| Posição | SDK padrão | POKETO | Xbox | PlayStation | Switch |
| --- | --- | --- | --- | --- | --- |
| 1 inferior direita | a | A verde | A | × | B |
| 2 superior direita | b | B vermelho | B | ○ | A |
| 3 superior esquerda | c | C amarelo | Y | △ | X |
| 4 inferior esquerda | d | D azul | X | □ | Y |

Handheld.positions[1..4] indica as posições físicas. Handheld.state e o primeiro argumento de press/release indicam a ação lógica. O segundo argumento identifica a posição. No Switch, 1 envia b (voltar) e 2 envia a (selecionar), inclusive para jogos. As luzes continuam na ordem física.

## Idiomas · 20/12/2026

SYSTEM → Configurações tem um item que alterna o idioma (Português ↔ English) e fica salvo. Textos do console ficam em i18n/<código>.json e são lidos por js/i18n.js. O cartucho recebe o idioma pelo SDK (Handheld.language e o evento language) e traduz os próprios textos com Handheld.texts ou Handheld.loadTexts (games/ID/i18n/<código>.json). tools/i18n_check.py confere as chaves.

## Validação e pendências

- Chrome com emulação móvel confirmou a instalação disponível, a recarga offline e a leitura do QR Code. A carenagem e a troca de perfil foram verificadas em nove dimensões.
- As 96 combinações de quatro perfis, quatro posições, três entradas (toque, teclado, gamepad simulado) e duas orientações passaram no teste de luzes e ações. PAUSE e SYSTEM também foram testados, inclusive abrir e fechar o menu durante uma pausa manual.
- Falta validar em Android físico a instalação, o modo sem rede e as áreas de recorte da tela. Com controle físico, testar em ambas as orientações os quatro botões, PAUSE, SYSTEM e a troca de perfil sem retorno involuntário.

## Ponto de partida
O site estático roda direto da raiz da main no GitHub Pages. O único cartucho é input-test. O console abre no menu do sistema, sem jogo, e o jogador escolhe o jogo na Biblioteca. A carcaça já está pronta e o jogo ocupa o iframe da tela.

1. Leia AGENTS.md e confira a versão atual da main. Crie games/ID/index.html e use caminhos relativos para funcionar no subdiretório /handheld/.
2. Inclua `<script src="../../sdk/handheld.js"></script>` antes do código do jogo.
3. Adicione `{"id":"ID","path":"games/ID/"}` em games/list.json e crie games/ID/info.json para a Biblioteca (copie o de input-test: título, cor, ícone, gênero e sinopse por idioma, data e id da atualização). Preserve input-test na lista. Handheld.exit() volta para a Biblioteca, e Handheld.takeSystemButtons(true) entrega PAUSE e SYSTEM ao jogo. Segurar PAUSE e SYSTEM juntos por 1 s sempre sai do jogo.
4. Na raiz, rode `python3 -m http.server 8000` e abra http://localhost:8000/ pelo console. Use 390×844 e 844×390. A proporção da tela interna varia com o aparelho. Meça o iframe e adapte a cena no resize sem reiniciar a partida.

## Controles
Use os nomes lógicos do SDK. Handheld.state.x e y variam de -1 a 1, positivos para direita e baixo. Leia o estado para movimento contínuo e use eventos para ações únicas.

```js
Handheld.on('press', button => {
  if (button === 'a') handleAction()
})
Handheld.on('pause', pauseGame)
Handheld.on('resume', resumeGame)
```

As funções do exemplo são do jogo. Pause a simulação e o áudio enquanto a personalização estiver aberta. Ao voltar, reinicie a referência de tempo do quadro para evitar saltos. Há também release, analog e theme. O SDK encaminha as teclas ao console. Setas movem, A/B/C/D/L/R usam a própria tecla, Enter aciona SYSTEM e Shift aciona PAUSE. Ambos são reservados ao console. O cartucho deve tratar pause e resume.

**Disposição dos controles** — no POKETO, C/B em cima e D/A embaixo, da esquerda para a direita. As letras ficam em art/layers/labels, sobre a cor e sob o brilho. Use --label-color no tema ou em cada controle. O usuário pode personalizar as cores em handheld-settings-v1 segurando a carenagem. O logo mantém as cores padrão com a mesma disposição e usa a tipografia de logo.png.

## Estado do console
- Triângulos com toque recortado, encaixes horizontais espelhados, tela vertical ampliada e logo atualizado. Commits 13b2b42, ea155c3 e 62b6ce7.
- Os PNGs e o layout em art/layers são a referência atual. Reimportar o pacote antigo pode sobrescrever ajustes manuais.
- Não há licença declarada na raiz. A escolha de licença continua pendente.

Engine (20/12): os cartuchos novos são dados (games/<id>/project.json) rodados por engine/. Leia engine/README.md antes de mexer: decisões, ordem do step, formatos, regras e roadmap. Testes: node engine/tests/run.mjs.

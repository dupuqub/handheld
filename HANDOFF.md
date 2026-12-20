# POKETO · passagem para o primeiro jogo
20 de dezembro de 2026

[Console publicado](https://dupuqub.github.io/handheld/) · [SDK](sdk/handheld.js) · [Cartucho de referência](games/input-test/index.html)

## Ponto de partida
O site estático roda direto da raiz da main no GitHub Pages. O único cartucho é input-test. Ainda não há seletor de jogos. A carcaça já está pronta e o jogo ocupa o iframe da tela.

1. Leia AGENTS.md e confira a versão atual da main. Crie games/ID/index.html e use caminhos relativos para funcionar no subdiretório /handheld/.
2. Inclua `<script src="../../sdk/handheld.js"></script>` antes do código do jogo.
3. Adicione `{"id":"ID","path":"games/ID/"}` em games/list.json. A primeira entrada abre automaticamente em js/main.js. Colocar o jogo primeiro na main troca a experiência pública. Preserve input-test na lista.
4. Na raiz, rode `python3 -m http.server 8000` e abra http://localhost:8000/ pelo console. Use 390×844 e 844×390. A tela interna é aproximadamente 3:4 e 4:3. Meça o iframe e adapte a cena no resize sem reiniciar a partida.

## Controles
Use os nomes lógicos do SDK. Handheld.state.x e y variam de -1 a 1, positivos para direita e baixo. Leia o estado para movimento contínuo e use eventos para ações únicas.

```js
Handheld.on('press', button => {
  if (button === 'a') handleAction()
})
Handheld.on('pause', pauseGame)
Handheld.on('resume', resumeGame)
```

As funções do exemplo são do jogo. Pause a simulação e o áudio enquanto a personalização estiver aberta. Ao voltar, reinicie a referência de tempo do quadro para evitar saltos. Há também release, analog e theme. O SDK encaminha as teclas ao console. Setas movem, A/B/C/D/L/R usam a própria tecla, Enter aciona Start e Shift aciona Select.

**Atenção ao desenhar tutoriais.** Em 20/12 o layout publicado usa A/C em cima e B/D embaixo, da esquerda para a direita. A disposição visual desejada é C/D em cima e B/A embaixo, como os pontos verde, azul, amarelo e vermelho do logo. A troca de posição dos controles ainda está pendente. Confira art/layers/layout.json antes de associar uma ação a uma posição. Cores são personalizáveis.

## Estado do console
- Triângulos com toque recortado, encaixes horizontais espelhados, tela vertical ampliada e logo atualizado. Commits 13b2b42, ea155c3 e 62b6ce7.
- Os PNGs e o layout em art/layers são a referência atual. Reimportar o pacote antigo pode sobrescrever ajustes manuais.
- Não há licença declarada na raiz. A escolha de licença continua pendente.

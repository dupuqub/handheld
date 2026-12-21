# Poketo · Adventure | Kit de vila 01

Abra Vila.html offline. Use as setas ou WASD. No celular, mantenha um botão de direção pressionado. O mapa vem da primeira cena do project.json do handheld. O movimento é um teste visual com colisão simplificada, sem eventos ou salvamento. A prévia usa uma composição plana, quatro estados do cenário e uma simulação de luz com filtros e halos. Ela não executa a engine, os shaders 2.5D ou os tempos individuais do manifesto.

## Como manter

Os 14 PNG em arte/ seguem sheets.json. A unidade é 16 px. Com Python 3 e Pillow instalados, rode `python3 validar.py` na pasta extraída. O teste verifica tamanhos, caixas ocupadas sem sobreposição, alfa binário, igualdade das silhuetas, máscaras fora da arte e quatro quadros distintos por sequência. Não mede qualidade visual ou direção da luz.

O código fonte de pixel art está em build.py. Execute `python3 build.py` para substituir os PNG. Execute `python3 preview.py` para reconstruir também a prévia. Salve alterações manuais antes de executar qualquer um desses dois comandos. O gerador pressupõe a ordem das cinco folhas do manifesto fornecido. preview.py usa as dimensões e a posição inicial da vila atual. project.json é uma cópia de referência, sem vínculo com o save.

## Próxima entrega que eu faria

1. Integrar primeiro uma rua no laboratório. Usar o mesmo recorte em engine/render.js e engine/lab/stage.js. O editor continua plano. O ponto de apoio da árvore fica no centro inferior da célula. Ordenar pelo pé, com o tronco bloqueando a célula e a copa livre para sobrepor o viajante. Testar a passagem na frente e atrás de cada árvore.
2. Preservar os nomes do projeto. Associar os nomes lógicos em engine/pieces.js aos recortes, mantendo a arte atual como reserva. Não gravar coordenadas de atlas no mapa. Para casas, repetir a coluna central do telhado e montar as paredes por célula. A vila tem fachadas de 4 e 5 células e janelas internas. Ampliar a casa inteira deslocaria portas. Recortar a cerca por vizinhança e criar terminais próprios para portões. A próxima folha deveria incluir pontas e encontros em T.
3. Testar margens com uma faixa de água de uma célula, uma ilha, uma curva interna e uma diagonal. As caixas 17–22 de terrain servem como amostras. A prévia calcula as margens pela vizinhança. Para a engine, montar e armazenar em cache as combinações necessárias. Ao editar, invalidar a célula e as oito vizinhas.
4. No laboratório, tratar normal e wind como dados lineares, com amostragem pelo vizinho mais próximo e sem mipmaps entre caixas. A normal aponta para cima no canal verde e para a direita no vermelho. Foi estimada por diferença de altura a partir da cor e da silhueta. Testar com uma luz girando antes de ajustar manualmente as copas e telhas. Glow usa preto fora das fontes. Wind usa preto opaco fora dos objetos, conforme o pedido específico da máscara. Não somar a oscilação inteira do shader aos quadros de folhas. Usar uma técnica por vez.
5. Medir primeiro em 360 × 480 e 480 × 360. Conferir contornos e leitura da porta à noite, troca de orientação, retorno ao editor e câmera em movimento. Rodar `node engine/tests/run.mjs` após integrar, comparar capturas e versionar os recursos do cache de sw.js junto com o manifesto.

## Identidade da próxima leva

O gorro vermelho, a jaqueta verde-azulada e o fecho amarelo retomam os botões do console. Repetiria essas três cores em detalhes funcionais, como uma caixa de correio ou um toldo. A vila precisa de um ponto de orientação. Um relógio de madeira na praça e uma pequena passarela no lago dariam referências distintas para escolher o caminho. Antes de criar outro bioma, eu faria uma casa visitável e um percurso curto entre a praça e o lago para testar a escala e a leitura no celular.

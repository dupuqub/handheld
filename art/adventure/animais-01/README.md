# Adventure · Animais da fazenda

![Caminhada em quatro direções](Fazenda.gif)

[Baixar o pacote](Animais.zip) · [Índice dos recortes](animais.json) · [Quadros individuais](quadros/)

Cada animal tem uma folha PNG transparente. As linhas seguem a ordem frente (down), esquerda (left), costas (up) e direita (right). Cada linha contém quatro quadros de caminhada, da esquerda para a direita. O ciclo dura meio segundo a 8 quadros por segundo. Use o primeiro quadro para repouso. Coelho e passarinho se deslocam em saltos.

| Animais | Frente e costas | Laterais |
| --- | --- | --- |
| Vaca e cavalo | 16 × 32 | 32 × 24 |
| Gato, cachorro, porco, ovelha, galinha, pato, coelho e passarinho | 16 × 16 | 16 × 16 |

No índice, cada par em `frames` é a origem [x, y] em pixels a partir do canto superior esquerdo da folha. Os campos `w` e `h` são as dimensões de cada recorte. Para os animais grandes, a largura e a altura mudam por direção. O campo `cells` indica a ocupação planejada em blocos. Nas laterais, alinhe os pés à base dos dois blocos (2 × 1). Os 8 pixels extras ficam acima da área ocupada. A entrega contém apenas arte e metadados. A engine ainda precisa validar as duas células antes de mover ou virar um animal grande.

# Prévias de arte do Adventure

Apresentações ampliadas, para referência. Ainda não são as folhas que a engine lê.

| Arquivo | O que é |
| --- | --- |
| `inventario.png` | 64 itens de 16 × 16 em 8 grupos de 8: ferramentas, equipamento, horta, frutas e coleta, poções, alimentos, materiais, aventura. |
| `cultivo.png` | 16 plantas em 4 estágios (semente, muda, imatura, madura), 16 × 16 cada. |

As folhas que a engine lê já estão em `engine/art/`, recortadas destas prévias (16 × 16,
fundo transparente), com nomes no `sheets.json`:

- `items_color.png` (128 × 128): 8 grupos em linhas, na ordem acima; `items/1` picareta,
  `items/2` machado.
- `crops_color.png` (64 × 256): uma planta por linha, as 16 na ordem da prévia (esquerda,
  depois direita); colunas semente, muda, imatura, madura.

As folhas originais da Astra chegaram em 22/12 (`Itens-16.png`, `Cultivo-16.png`) e
substituíram os recortes: mesma grade e mesma ordem, com pequenos acertos de desenho em 4
itens e 2 pixels de uma planta. `tools/cut_item_sheets.py` fica só para uma prévia nova sem
folha original.

Plano (22/12, combinado com o usuário, um passo de cada vez):

1. Arte dos itens e as peças pedra e toco no kit (feito 22/12).
2. Mock das abas de edição: vida, ferramenta que quebra e o que deixa, para cada
   peça; força, para cada item.
3. As abas de verdade.
4. Inventário embaixo da tela, tipo Minecraft; L e R trocam o item.
5. Golpes: segurar A bate na célula da frente; árvore vira toco, pedra some; fica no save
   (o save já sabe guardar isso, feito 22/12: `engine/cells.js`).
6. Cultivo, com a folha `cultivo.png`.

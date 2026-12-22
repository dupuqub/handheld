# Prévias de arte do Adventure

Apresentações ampliadas, para referência. Ainda não são as folhas que a engine lê.

| Arquivo | O que é |
| --- | --- |
| `inventario.png` | 64 itens de 16 × 16 em 8 grupos de 8: ferramentas, equipamento, horta, frutas e coleta, poções, alimentos, materiais, aventura. |
| `cultivo.png` | 16 plantas em 4 estágios (semente, muda, imatura, madura), 16 × 16 cada. |

Falta: as folhas originais em 16 × 16 (sem ampliar, fundo transparente), que vão para
`engine/art/` com as suas entradas no `sheets.json`.

Plano (22/12, combinado com o usuário, um passo de cada vez):

1. Arte dos itens e as peças pedra e toco no kit.
2. Mock das abas de edição: vida, ferramenta que quebra e o que deixa, para cada
   peça; força, para cada item.
3. As abas de verdade.
4. Inventário embaixo da tela, tipo Minecraft; L e R trocam o item.
5. Golpes: segurar A bate na célula da frente; árvore vira toco, pedra some; fica no save.
6. Cultivo, com a folha `cultivo.png`.

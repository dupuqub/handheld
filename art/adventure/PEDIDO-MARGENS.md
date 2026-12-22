# Pedido à Astra: margens entre chãos (22/12)

Estado: entregue em 22/12 como "Vila 01, arte 04" (`art/adventure/vila-01-arte-04/`), já na
engine. A entrega também trocou a paleta do chão (1–22) e a animação da água, e trouxe dois
efeitos que ainda não estão na engine: profundidade da água e tufos de grama nas bordas
(`acabamento.mjs`, `agua.png`).

```text
Oi Astra! Preciso de arte nova de chão para o Adventure do POKETO (Vila 01, 16 px).

O PROBLEMA
Hoje só a grama tem borda com os outros chãos. Onde terra encosta em água, pedra em água
ou terra em pedra, fica um corte reto. Quero as margens de verdade entre esses chãos.

COMO A ENGINE LÊ AS BORDAS (o mesmo formato que você já entregou)
Cada encontro de dois chãos é um par de amostras de 3 × 3 células (48 × 48 px):
- "ilha": o chão de baixo no meio, cercado pelo de cima. Dá as 4 bordas e as 4 quinas
  de fora.
- "buraco": o chão de cima no meio, cercado pelo de baixo. Dá as 4 quinas de dentro.
A engine corta cada célula em 4 quartos de 8 × 8 e escolhe cada quarto olhando os 8
vizinhos. Por isso qualquer forma funciona: uma célula sozinha, um caminho de uma
célula de largura, um lago. Exemplos que já existem em terrain_color.png: 17/18 (terra
na grama), 19/20 (pedra na grama), 21/22 (água na grama).

QUEM FICA POR CIMA (quem desenha a margem)
grama > pedra > terra > água
A grama continua cobrindo todos. A margem é do chão mais alto: o barranco entre terra e
água é da terra; a guia entre pedra e terra é da pedra.

O QUE ENTREGAR: 6 amostras novas, cada uma de 48 × 48
23  Lago na terra             (água no meio, terra em volta)
24  Ilha de terra no lago     (terra no meio, água em volta)
25  Lago na pedra             (água no meio, pedra em volta)
26  Ilha de pedra no lago     (pedra no meio, água em volta)
27  Terra na pedra            (terra no meio, pedra em volta)
28  Pedra na terra            (pedra no meio, terra em volta)

ONDE NA FOLHA
Estender terrain_color.png de 256 × 112 para 256 × 160, sem mexer em nenhum pixel que já
existe:
23 em (48, 64) · 24 em (96, 64) · 25 em (144, 64) · 26 em (192, 64)
27 em (0, 112) · 28 em (48, 112)
O mesmo em terrain_normal.png, nas mesmas posições.

REGRAS DE ESTILO
- O mesmo estilo de 21 e 22: contorno, luz de cima à esquerda e a mesma paleta.
- Onde for água, a água igual às células 11–13, com a mesma espuma e o mesmo barranco
  de 21/22, só que o barranco agora é de terra ou de pedra.
- A célula do meio e as células sem borda têm que emendar sem costura com as células
  lisas de cada chão (terra 5–7, pedra 8–10, água 11–13).
- As bordas precisam encaixar com as bordas de grama que já existem, porque num mesmo
  ponto podem se encontrar grama, terra e água.
- Nada escrito na arte.

COMO ENTREGAR
- Os PNGs em tamanho real (1×, 16 px por célula, sem ampliar). A prévia ampliada é
  bem-vinda, mas só como apresentação.
- O sheets.json com as peças 23–28 (nome, x, y, w: 48, h: 48), a altura nova da folha
  (160) e o resto como está.
- Uma prévia com um lago que encosta em grama, terra e pedra, um caminho de terra
  chegando nele e uma praça de pedra encostando no caminho.
- Num branch entrega/… do repositório dupuqub/handheld, como na Vila 01.
```

# Poketo • Vila do Carvalho
[Baixar o pacote completo](./Poketo-Vila-02.zip)

Abra **Vila.html** no navegador, mesmo offline. Use as abas Vila, Construir e Caminhada. A tela Construir permite pintar, apagar, desfazer e exportar a imagem. A edição dura até recarregar a página. Em Caminhada, pause ou avance quadro a quadro.

![Vila](vila.png)
![Construção](kit.png)
![Caminhada](passo.png)

## Kit de montagem

A grade lógica continua em 16 px. Use atlas.json para recortes físicos em resolução 8×. sheets.json preserva o contrato lógico original e os nomes sem sufixo. A pasta arte contém os PNG com sufixo @8x. Há 14 arquivos base, mais cor e normal para sete materiais e cor, normal e emissão para os detalhes. As fontes geradas são matrizes de trabalho. A caminhada corrigida está em arte/hero_color@8x.png e não no rascunho de fontes.

Para o autotile, use autotile.json e auto.js. Cada material tem 47 peças de 128 × 128 numa grade de 8 colunas. A última posição fica livre. Os bits valem 1, 2, 4, 8, 16, 32, 64 e 128 no sentido horário a partir do norte. Uma diagonal só entra se os dois vizinhos laterais estiverem conectados. Use lookup[mascara] ou choose(x,y,lerMaterial). A origem de recorte é (índice % 8 × 128, piso(índice / 8) × 128). Atualize a vizinhança 3 × 3 ao pintar. As bordas de terreno incluem a grama. A demo conecta terra e pedra entre si e deixa entradas livres nas portas.

Os nomes roof-red, roof-blue, wall e wood correspondem às telhas vermelhas e azuis, reboco e madeira. Pinte as superfícies primeiro. Depois sobreponha details em 4 colunas de 192 × 192, na ordem de parts em autotile.json. Ancore cada detalhe pelo centro inferior. As mansardas, chaminés, janelas e portas são independentes da largura da fachada.

## Escopo

A vila usa o mapa de project.json, com câmera, escala de objetos e ponto inicial próprios para inspeção. A colisão é simplificada. As duas casas inteiras servem de ilustração na vila. A montagem modular aparece em Construir. A luz de entardecer e noite é simulada. A luz desenhada nos sprites é estilizada e as normais são estimativas de relevo. O laboratório 2.5D, a engine, os saves e o editor do cartucho não foram alterados.

## Reprodução

Com Node 24, execute npm install e npm run build nesta pasta. Isso regenera a arte e a prévia. Para os testes, use node test.cjs e python3 validar.py com Pillow instalado. A prévia não requer dependências.

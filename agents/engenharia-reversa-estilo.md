# Engenharia reversa do estilo de animação (referência: canal chainsfr)

Base de análise: os 3 vídeos mais vistos do canal ("Kids in 2026", "The First Day of School Be Like" e "Vaping Be Like"), cada um com cerca de 8 minutos, em 1280x720 a 29,97 fps. A análise foi feita só pela imagem: painéis com 1 quadro a cada 20 s, sequências a 10 e 30 fps e medição pixel a pixel da silhueta. O áudio não foi analisado.

> **Regra do canal:** copiamos a *construção* (proporção, traço, ritmo, linguagem de edição). Os rostos continuam sendo os do nosso Banco de Rostos. Não usamos personagens, logos, falas nem cenários dele.

## 1. Construção do personagem

A unidade é **D = diâmetro da cabeça**. Medidas tiradas de um personagem de corpo inteiro parado (D = 300 px no quadro de 720p):

| Parte | Medida | Observação |
|---|---|---|
| Altura total | ≈ 2,0 D | A cabeça é **metade do corpo** |
| Cabeça | círculo branco, contorno preto ≈ 0,02 D | Sem pescoço: a cabeça encosta direto no tronco |
| Tronco | ≈ 0,42 D de altura, ≈ 0,30 D de largura no topo | Silhueta **preta cheia, sem contorno** |
| Braços caídos | ≈ 0,38 D, grossura ≈ 0,13 D | Grudados no tronco. Formam o "alargamento" da silhueta até ≈ 0,41 D |
| Braço erguido | até ≈ 0,5 D | O braço **estica** quando gesticula (borracha) |
| Mãos | não existem | Ponta redonda. Mão só aparece como objeto (luva branca, controle, celular) |
| Pernas | ≈ 0,58 D, de ≈ 0,10 D no quadril a ≈ 0,18 D no pé | Engrossam pra baixo, encostadas uma na outra, com pé redondo e sem sapato |

- **Cor:** preto puro #000, sem sombra, sem gradiente e sem contorno no corpo. O único contorno é o da cabeça.
- **Rosto:** olhos grandes pretos (círculo, retângulo ou meia-lua) com linha de pálpebra; boca pequena (traço) ou aberta com contorno. A emoção está quase toda nos olhos. *No nosso canal, os rostos Trollface do banco substituem esse rosto.*
- **Variação entre personagens:** só acessórios por cima da cabeça (boné, gorro, óculos, cabelo, bigode), objetos na mão (foto real recortada) e às vezes sapato real no pé. O corpo é sempre o mesmo.

## 2. Animação e movimento

- **Pose a pose, não ciclos.** O personagem fica quase parado e muda de pose rápido, em cerca de 0,2 s com leve passada do ponto, e segura a pose. Gestos: estender o braço com objeto, apontar, braços abertos, ombros, mão no rosto.
- **Movimento contínuo vem da câmera e do rosto:** quase todo plano tem um **avanço lento constante** (push-in de cerca de 5 a 10% em 3 ou 4 s) ou uma panorâmica leve. A boca mexe na fala e os olhos trocam de forma nas reações.
- **Idle discreto:** balanço mínimo da cabeça e do tronco. Ninguém fica 100% congelado.
- **Quase não anda.** Entra e sai de quadro com deslize ou corte. O corpo raramente faz ciclo de caminhada completo.
- **Quadros únicos:** de 21 a 25 por segundo (a 30 fps), ou seja, é interpolação suave (rig vetorial), não animação "em dois".

## 3. Cenários

- **Fotos reais** de ambiente (sala de aula, banheiro, corredor, loja, quarto) ou **ilustração vetorial** de fundo (escola cartoon), com o boneco plano por cima, sem sombra.
- **Tela branca de "explicação":** o narrador fica em close à esquerda com uma vareta e um quadro branco à direita com texto manuscrito, imagens ou mini-personagens. Esse é o formato-âncora que se repete o vídeo inteiro.
- **Objetos e memes como recortes** (PNG): comida, celular, capturas de tela, fotos de rostos reais.

## 4. Câmera e enquadramento

- O personagem quase sempre ocupa **80 a 90% da altura** do quadro (pés perto da borda de baixo) ou aparece em **close de cabeça cortando a borda**.
- Em dupla, ficam um de cada lado, olhando um pro outro.
- **Avanço lento constante** nos planos. O corte troca o plano, não o zoom rápido.

## 5. Edição e ritmo

- Cerca de **1 corte a cada 6 ou 7 s** pela detecção automática (72 cortes em 8 min e 11 s; 84 em 8 min e 33 s). Cortes dentro da tela branca não entram nessa conta, então o ritmo real é mais rápido.
- Estrutura em **esquetes curtos** ("tipos de…", "nível 1, 2, 3…") separados pela tela de explicação.
- Texto na tela só como "cartaz" (manuscrito no quadro, títulos tipo LEVEL 5) e não como legenda corrida.

## 6. Como aplicamos no motor (Remotion)

- `estilo: "chains"` no ator usa `pipeline/src/biblioteca/StickChains.tsx`, que traz as proporções acima, os membros em cápsulas afuniladas, o braço de borracha e o braço erguido na frente da cabeça.
- Transição de pose de 0,2 s com *ease-out-back*.
- Poses novas: `acenando`, `abertos`, `ombros` e `falando`. O `parado` agora é de frente, com os braços ao lado do corpo.
- Cenário `branco` (branco liso, sem chão desenhado), personagem com pés perto da borda de baixo (`y = 0,94`).
- Exemplo: `episodios/TAKE-ANIMACAO/take-v4.json`.
- **Pendências:**
  - Avanço lento de câmera opcional (a referência usa; o joao pediu "sem zoom desnecessário", então está desligado até ele aprovar).
  - Boca mexendo na fala (trocar rosto por sílaba quando tiver voz).
  - Fundo com foto real e quadro branco com vareta.

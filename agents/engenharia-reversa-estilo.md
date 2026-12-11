# Engenharia reversa do estilo de animação (referência: canal chainsfr)

Base de análise: os 3 vídeos mais vistos do canal ("Kids in 2026", "The First Day of School Be Like" e "Vaping Be Like"), cada um com cerca de 8 minutos, em 1280x720 a 29,97 fps. A análise foi feita só pela imagem: painéis com 1 quadro a cada 20 s, sequências a 10 e 30 fps e medição pixel a pixel da silhueta. O áudio não foi analisado.

> **Regra do canal:** copiamos a *construção* (proporção, traço, ritmo, linguagem de edição). Os rostos continuam sendo os do nosso Banco de Rostos. Não usamos personagens, logos, falas nem cenários dele.

## 1. Construção do personagem (v2, medida em quadros 720p a 30 fps)

A unidade é **D = diâmetro da cabeça** (D = 257 px no quadro medido, abertura do "First Day of School").

| Parte | Medida | Observação |
|---|---|---|
| Altura total | ≈ 2,1 D | A cabeça é quase metade do corpo |
| Cabeça | círculo branco, contorno fino ≈ 0,012 D | Encosta direto no tronco, sem pescoço |
| Tronco | **barra reta e comprida**: ≈ 0,72 D de altura e largura constante de ≈ 0,2 D | Não é trapézio nem feijão. É um traço grosso de ponta redonda |
| Ombro | os braços saem **logo abaixo do queixo** | Todos saem do mesmo ponto, no topo do tronco |
| Braços | (v8: traço fino ≈ 0,065 D, igual ao GIF) barras de ≈ 0,14 D de grossura, ≈ 0,27 D + 0,25 D, com ponta redonda | Esticados em T medem ≈ 1,1 D de ponta a ponta. Cotovelo é dobra seca, sem mão |
| Pernas | **curtas** (≈ 0,4 D), juntas, de ≈ 0,1 D no quadril a ≈ 0,17 D no pé | Os dois pés redondos somam ≈ 0,35 D e só se separam no fim |

- **Cor:** preto chapado, sem contorno no corpo, sem sombra e sem gradiente.
- **Encaixe:** a silhueta é "cabeça grande + um pau grosso + duas perninhas". Braços caídos ficam colados ao tronco e formam um sino.

### Calibração por sobreposição (v3)
Renderizamos o boneco nas mesmas 5 poses da abertura da referência (`CALIBRA`), escalamos pela cabeça e sobrepusemos pixel a pixel: azul é só a referência, vermelho é só o nosso e preto é onde coincidem. Depois de 4 rodadas, os valores finais são:
- tronco 0,68 D × 0,2 D;
- pernas 0,25 D (de 0,12 D a 0,21 D no pé);
- braço 0,22 D + 0,2 D, com 0,15 D de grossura, saindo colado embaixo da cabeça;
- braços caídos abertos 17°.

Algumas poses esticam o segmento (`lb`/`la` em `POSES_CHAINS`), como o desenho original faz. O Trollface é desenhado do tamanho do círculo D, pra não afinar o corpo por comparação.

## 2. Animação (contada quadro a quadro)

- **As poses são TROCADAS, não animadas.** De um quadro pro outro o braço pula de "caído" pra "em T" pra "cruzado" pra "mão na cintura", sem nenhum quadro intermediário. Na abertura, as trocas acontecem nos quadros 5, 14, 24, 38, 39 e 56.
- **Cada pose fica segurada de 8 a 20 quadros** (0,3 a 0,7 s).
- **Durante a pose segurada há um deslize leve:** os braços em T giram uns 3 a 5° ao longo dos quadros. Por isso nunca parece congelado.
- **O rosto troca junto** (olhos ou boca) no mesmo quadro da pose.
- **Caminhada:** o corpo desliza na horizontal em velocidade constante enquanto as pernas alternam **2 desenhos** (juntas e abertas) a cada 3 quadros. Cabeça e braços quase não mexem.
- **A fluidez vem da câmera:** em quase todo plano há um avanço ou panorâmica contínua. Na abertura a cabeça cresce de 232 para 310 px em 2 s; nos diálogos o avanço é mais lento, de 5 a 15% em 3 ou 4 s.
- Na conta de quadros únicos, 21 a 25 de cada 30 mudam, mas por causa da câmera e não porque o boneco tenha intermediários.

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

- `estilo: "chains"` no ator usa `StickChains.tsx`: corpo com as medidas acima e a biblioteca de poses-desenho `POSES_CHAINS`, com troca seca de pose, deslize durante a pose, aceno e comemoração em 2 desenhos alternados e caminhada com 2 desenhos de perna a cada 3 quadros.
- Poses: `parado`, `abertos` (T), `cobrindo` (cruzado), `agachado` (mão na cintura), `encolhido`, `apontando`, `falando` (mão no queixo), `acenando`, `ombros`, `comemorando` e `susto`.
- Câmera: `zoom`, `y` e `linear: true` permitem o avanço lento e constante da referência.
- Cenário `branco` (branco liso, sem chão desenhado), personagem com pés perto da borda de baixo (`y = 0,94`).
- Exemplo: `episodios/TAKE-ANIMACAO/take-v5.json`.
- **Pendências:**
  - Boca mexendo na fala (trocar rosto por sílaba quando tiver voz).
  - Fundo com foto real e quadro branco com vareta.

## 7. Regras pra criar vídeos ORIGINAIS com essa aparência

Use isto ao roteirizar e animar qualquer cena nova. Nada de copiar sequência, personagem ou cenário da referência: só a linguagem.

1. **Corpo sempre igual:** `estilo: "chains"` (cabeça presa no tronco e na frente do pescoço e dos braços; só o braço que acena ou aponta passa na frente do rosto, sem pescoço, braços saindo colados embaixo da cabeça). Personagens se diferenciam só por rosto, acessório e objeto na mão.
2. **Cada frase da narração = 1 a 3 poses.** Troque a pose no início da frase ou da palavra-chave e segure de 0,3 a 1 s. A partir da v11 a troca é animada (transição de 0,32 s, ver seção 9).
3. **Rosto troca junto com a pose,** seguindo a escalada do Banco de Rostos.
4. **Ênfase = alternar 2 poses rápido** (0,3 s cada, por exemplo `abertos`/`encolhido`) em vez de um movimento grande.
5. **Entrar e sair de quadro andando:** o corpo desliza e as pernas alternam a cada 3 quadros. Não existe caminhada no lugar.
6. **Câmera:** o plano sempre tem avanço lento e linear (de 5 a 10% no plano). A ênfase vem por **corte seco** para um plano mais fechado, nunca por zoom rápido.
7. **Enquadramento:** o personagem fica centralizado e ocupa de 70 a 85% da altura. Em dupla, um de cada lado, olhando um pro outro.
8. **Exemplo original:** `episodios/TAKE-ANIMACAO/take-v7.json`. O personagem entra, apresenta, debocha, aponta, para em silêncio, há um corte pra perto enquanto ele pensa, depois um corte de volta, um aceno, a ênfase e a saída.

## 8. Ajuste v8 — traço fino (decisão do joao)
Corpo afinado pra estética do GIF de referência (troll-dancing):
- tronco, braços e pernas com ≈ 0,065–0,075 D de grossura;
- pernas longas (0,82 D);
- braços de 0,3 D + 0,27 D;
- pé como tracinho virado pra fora.
- pescoço curto: o queixo entra 0,1 D no tronco e o ombro fica 0,11 D abaixo do topo do tronco: o braço sempre nasce do corpo, abaixo do rosto, nunca de dentro da cabeça.

O resto do sistema continua igual: troca seca de pose, cabeça presa na frente do pescoço, braço na frente do rosto só ao acenar ou apontar, e câmera em avanço lento com corte seco.

## 9. Ajuste v11: movimento real (decisão do joao)

O joao pediu animação de movimento de verdade, e não troca de imagens. Por isso o motor deixou a troca seca e passou a funcionar assim:

- **Pernas com joelho:** coxa e canela de 0,42 D cada. De frente, o joelho dobra pra fora.
- **Transição de 0,32 s entre poses:**
  - o corpo anda em *ease-in-out*;
  - os braços entram 0,04 s depois, passando do ponto e voltando;
  - a cabeça entra 0,08 s depois;
  - os joelhos afundam no meio da troca (antecipação).
- **Parado vivo:** respiração, balanço dos braços e troca de peso a cada cerca de 2 s, com um joelho relaxando por vez.
- **Aceno e comemoração:** oscilação contínua entre duas chaves, e não troca de desenho.
- **Caminhada de perfil:**
  - a coxa balança e o joelho dobra quando a perna vem pra frente;
  - o quadril sobe e desce pela geometria;
  - os braços balançam ao contrário;
  - o passo segue a distância percorrida, então o pé não escorrega.

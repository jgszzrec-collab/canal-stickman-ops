# Guia de direção, enquadramento e retenção

Leitura obrigatória para os agentes 03 (Roteiro), 04 (Criador de cenário 3D), 06 (Animador 2D) e 07 (Som). Tudo aqui vira campos do motor v2 (`pipeline/src/biblioteca/Motor.tsx`).

Fato, hipótese e opinião estão marcados. Números de fontes externas são referências de mercado, não garantias: o Analista (10) valida com os dados do próprio canal.

## 1. Princípio central

O visual não ilustra a narração: ele acrescenta informação, cria tensão ou surpreende. Toda escolha de plano, movimento ou som precisa responder "o que isso faz o espectador sentir ou querer saber agora?". Efeito sem função narrativa sai.

## 2. Hook visual (primeiros 1 a 3 segundos)

- **Abrir no meio da ação (cold open).** O primeiro frame já mostra o pior momento ou a imagem mais estranha da história. Sem logo, sem "olá", sem cartela de título antes do gancho. *Fato de mercado:* o tempo de decisão de rolar o feed é de cerca de 1,4 a 2,3 s conforme a plataforma ([dev.to, 2026](https://dev.to/bulkdl/hook-engineering-the-science-of-the-first-3-seconds-in-short-form-video-2026-2jp9); números do autor, não auditados).
- **Primeiro frame legível sem som.** Muita gente começa sem áudio: o rosto do banco + legenda grande precisam contar o conflito sozinhos.
- **Movimento no frame 1.** O personagem já está correndo, caindo ou se virando. Plano parado no começo perde para plano em movimento (*hipótese a testar no canal*).
- **Contraste de rosto.** Abrir com Apavorado, Insano ou Chocado. Rostos neutros ficam para depois do gancho.
- **Pergunta aberta na legenda.** "Eu deveria ter seguido a regra 4." O espectador precisa querer saber o que é a regra 4.
- **Evitar:** choque visual sem ligação com a história (quebra a promessa e derruba a retenção logo depois).

Receita padrão do motor: `camera: [{ t: 0, plano: "close", alvo: "voce", holandes: -6, tremor: 0.6 }]` + `acoes: [{ t: 0, tipo: "correr" ... }]` + rosto `r03-apavorado`.

## 3. Planos e quando usar

| Plano (motor) | Mostra | Use para | Evite |
|---|---|---|---|
| `geral` | cenário inteiro | localizar o espectador, isolamento, "algo pequeno no fundo" | ficar mais de 3 s parado nele |
| `conjunto` | personagem de corpo inteiro + entorno | ações físicas (andar, fugir, esconder) | quando a emoção é o ponto |
| `medio` | da cintura para cima | conversa, perseguição acompanhada | |
| `close` | rosto | reação, troca de rosto, revelação | usar em toda cena (perde impacto) |
| `detalhe` | um elemento (olho, mão, objeto) | pista, ameaça que se aproxima | |

Ângulos (campo `altura` e `holandes`), segundo a linguagem clássica de terror ([No Film School](https://nofilmschool.com/horror-camera-angles)):

- `altura: "baixa"` deixa a ameaça maior e dominante.
- `altura: "alta"` deixa o protagonista pequeno e vulnerável.
- `holandes` de 5 a 12 graus traz desequilíbrio e perda de controle. Use no pico do medo, não o tempo todo.
- `tremor` de 0,3 a 0,7 é a câmera na mão: perseguição e pânico. Em cena calma fica em 0.
- O movimento suave (`corte: false`, `transicao` de 1 a 2 s) para o close funciona como "push in" lento: cria tensão crescente.
- O corte seco (`corte: true`) é para susto e revelação.

## 4. Construção de cena

1. **Estabelecer, aproximar, revelar.** O plano geral situa, o conjunto ou médio acompanha a ação, e o close entrega a reação. Na revelação, corte seco para um plano que mostra a ameaça.
2. **Espaço negativo.** Deixe área vazia escura no lado para onde o personagem não olha. O espectador passa a vigiar aquele canto (técnica clássica de suspense).
3. **Direção de tela consistente.** Quem foge corre sempre para o mesmo lado da tela na sequência. A ameaça vem do lado oposto. Mudar o lado desorienta sem querer.
4. **Uma ideia por plano.** Se o plano precisa mostrar duas coisas, são dois planos.
5. **Reação depois da causa.** Primeiro mostre o que o personagem viu (ou o som), depois o rosto dele. A troca de rosto (`tipo: "rosto"`) vem no mesmo instante do corte para o close.
6. **Antecipação, ação, finalização.** Antes de correr, uma fração de segundo de susto ou agachamento. Depois de parar, uma pose de respiração. O motor mistura as poses, mas a ordem das ações é do Animador.

## 5. Ritmo e retenção

Referências de mercado ([AIR Media-Tech](https://air.io/en/youtube-hacks/advanced-retention-editing-cutting-patterns-that-keep-viewers-past-minute-8)), adaptadas para animação:

- **Short (até 60 s):** troca visual (corte, mudança de plano, troca de rosto ou ação nova) a cada 1,5 a 3 s. Nenhum plano parado acima de 4 s.
- **Longo:** nos 3 primeiros minutos, mudança visual a cada 3 a 6 s. Depois, até 8 a 10 s em momentos de clima, com rajadas rápidas nos picos.
- **Interrupção de padrão** entre 25 e 35 s no longo: mudança brusca de plano, silêncio ou estouro de som.
- **Re-gancho a cada ~2 minutos** no longo: uma nova pergunta ("mas a regra 5 era pior").
- **Ciclo gancho-entrega:** cada resposta abre uma nova pergunta, e nenhum capítulo termina "resolvido".
- **Silêncio estratégico:** cerca de 1 s de quase silêncio antes de um susto. Os efeitos somem, só o ambiente fica (o canal não usa música).
- **Cortar na emoção, não no relógio.** O corte vem na revelação ou na reação, não em intervalo fixo.
- **Final:** sem despedida. Termine na imagem mais forte e numa pergunta aberta ou no gancho do próximo episódio.

## 6. Técnicas de roteiro para retenção

- **Promessa clara no gancho.** Ela é cumprida no payoff; se não for cumprida, o público não volta.
- **Curiosity gap.** Conte o efeito antes da causa ("ninguém sobrevive ao turno da noite") e segure a causa.
- **Micro-ganchos a cada 15 a 30 s no Short e a cada capítulo no longo:** "foi aí que eu ouvi", "a regra 4 dizia...".
- **Escalada:** cada fase ou capítulo é pior que o anterior, e a corrupção visual sobe junto (formato incidente).
- **Frases curtas, voz de quem conta um segredo.** Nada de texto de documentário.
- **Corte de gordura:** se uma frase sai e a história não perde nada, ela sai.
- **Escreva para ser visto:** cada frase do roteiro precisa de uma imagem ou ação no storyboard. Frase sem imagem é sinal de frase sobrando.

## 7. Som

- Passos automáticos pelo motor. O susto (`sfx/susto.mp3`) vem colado no corte. O whoosh vem antes de uma corrida ou de um movimento brusco de câmera.
- Sem música de fundo (regra do joao). Ambiente sob a voz entre -20 e -25 dB nas partes calmas, efeitos mais altos nos picos.
- Som antes da imagem: ouvir a ameaça antes de vê-la gera mais tensão do que mostrar direto (*opinião de direção, a testar*).

## 8. Checklist do Animador (agente 06) antes de entregar o storyboard

- [ ] O frame 1 tem movimento, um rosto forte e uma legenda que abre uma pergunta.
- [ ] Nenhum plano passa do limite de tempo da seção 5.
- [ ] Todo susto tem silêncio antes e corte seco com som.
- [ ] A direção de tela é consistente nas perseguições.
- [ ] Os rostos seguem a escalada do Banco de Rostos.
- [ ] Cada frase do roteiro tem uma ação ou plano correspondente.
- [ ] O final termina em pergunta ou gancho, sem despedida.

## 9. Referência rápida do motor v2

Exemplo atual (referência de fluidez: fundo claro, corpo preto, personagem centralizado, câmera parada): `episodios/TAKE-ANIMACAO/take-v5.json`. Cenário `branco`.

**Câmera no canal:** sem zoom desnecessário. Padrão = plano `geral` parado com o personagem centralizado (`x: 0.5`), corpo `estilo: "chains"` ocupando 80 a 90% da altura (ver engenharia-reversa-estilo.md). Mudança de plano só por corte seco e só na reação ou revelação.

**Animação:** o personagem nunca fica rígido. A dança usa poses-chave interpoladas (chute lateral, agachada com joelhos pra fora, braços dobrados com cotovelos abertos), cabeça inclinando bastante, e braços e cabeça atrasando um pouco em relação ao corpo. Membros são segmentos retos com articulação levemente arredondada, como no GIF de referência.

- **Ações:** `dancar` e `comemorar` (`dur`), `pular` (`altura`, `ate`, `dur`, com antecipação e pouso), `andar`, `correr` e `rastejar` (com `ate` = x de destino 0..1 e `dur` em s), `virar`, `olhar` (`lado` 1 ou -1), `pose` (parado, encolhido, agachado, susto, cobrindo, apontando), `rosto` (id do banco), `susto` (pulo para trás), `aparecer`/`sumir` (com piscada) e `corrupcao`.
- **Câmera:** `plano`, `alvo`, `corte`, `transicao`, `holandes`, `tremor` e `altura`.
- **Cena:** `legendas` (`t`, `ate`, `texto`), `sons` (`t`, `arquivo`), `efeitos` (vinheta, grao, flicker, scanlines, estatica-entrada) e `glitch` (0..1). Uma cena com `tipo: "cartela"` mostra só um texto.

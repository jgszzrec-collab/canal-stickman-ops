# EP001 — "Posto 24h", Regra 4 (Short)

21,4 s · 54 palavras · 17 planos (o maior tem 1,97 s) · em loop · voz provisória "Sombra grave"

## Narração (primeira pessoa)

> Regra quatro: nunca abasteça a bomba três.
> Três da manhã. Um carro parou nela, de motor ligado, sem ninguém no volante.
> O bico saiu do gancho sozinho. E começou a abastecer.
> Mas na câmera de segurança tinha alguém no volante. De uniforme. Com meu crachá.
> No balcão, um papel novo. Com a minha letra:
>
> *(emenda no começo: "Regra quatro: nunca abasteça a bomba três.")*

## Planos

| # | Tempo | Fala | Imagem | Som |
|---|---|---|---|---|
| 1 | 0,0 | "Regra quatro:" | Papel das regras no balcão, visto de cima. Texto na tela: REGRA 4: NUNCA ABASTEÇA A BOMBA 3 | Lâmpada fluorescente, vento, grilos |
| 2 | 1,5 | "nunca abasteça a bomba três." | Pela vitrine: as bombas, a 3 com placa vermelha, faróis chegando | Carro chegando pela direita |
| 3 | 3,0 | "Três da manhã." | Relógio digital vermelho: 03:00 | |
| 4 | 4,2 | "Um carro parou nela," | Rente ao chão: o carro para na bomba 3 | Freio |
| 5 | 5,5 | "de motor ligado," | Escape soltando fumaça | Motor em marcha lenta (até o fim) |
| 6 | 6,6 | "sem ninguém no volante." | Janela do motorista: banco vazio, volante | |
| 7 | 7,6 | — | Reação: frentista apavorado atrás do balcão | |
| 8 | 8,2 | "O bico saiu" | O bico da bomba 3 levanta do gancho | Clique do gatilho |
| 9 | 9,2 | "do gancho sozinho." | O bico, de baixo, pingando | Combustível correndo |
| 10 | 10,3 | "E começou a abastecer." | Visor da bomba 3 correndo em vermelho | Contador da bomba |
| 11 | 12,3 | "Mas na câmera de segurança" | CÂMERA DE SEGURANÇA (P&B, REC, CAM 03): o carro na bomba 3 | Estouro de estática; grave começa a subir |
| 12 | 13,9 | "tinha alguém no volante." | CCTV mais perto: tem alguém no banco | Grave sobe |
| 13 | 15,5 | "De uniforme. Com meu" | CCTV no peito: o crachá | Grave sobe |
| 14 | 17,0 | "crachá." | O frentista olha o próprio peito: sem crachá | Riser para antes da frase final |
| 15 | 17,9 | "No balcão, um papel novo." | Balcão: um segundo papel aparece por cima do primeiro | Respiração |
| 16 | 19,6 | "Com a minha letra:" | O papel novo de perto, mesmo enquadramento do plano 1 | Impacto em "letra" |

O último quadro é igual ao primeiro (papel no balcão), e o motor e a lâmpada continuam através do ponto de loop.

## Checklist de Shorts (eliminatórios)
- Planos: 17 em 21,4 s, maior com 1,97 s (`scripts/checar-planos.py`). ✓
- Gancho: imagem, texto na tela e som no 1º segundo. ✓
- Duração 21,4 s (meta 20 a 28); 54 palavras (meta 45 a 60). ✓
- Final emenda no começo, sem quadro preto nem congelado. ✓
- Sem música; voz com silêncio de no máximo 0,20 s (regra do narrador). ✓
- Legenda queimada a 60% da altura. ✓

## Produção
- Voz: `python scripts/voz-local/narrar.py episodios/EP001` (provisória; trocar pela ElevenLabs quando o joao enviar)
- Som: `python scripts/som/ep001_mix.py`
- Vídeo: composição `EP001-REGRA4` em `pipeline/src/episodios/Ep001Short.tsx`, cenário 3D `pipeline/src/biblioteca/cenarios3d/PostoNoite.tsx`

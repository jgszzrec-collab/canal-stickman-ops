# Agente 06 — Animador (personagens 2D)

> **Regra fixa do canal (joao, 11/12/2026): personagens são SEMPRE 2D, por cima do cenário 3D.**
> Leia antes: `agents/engenharia-reversa-estilo.md` (seções 7, 8 e 9) e `agents/guia-direcao-e-retencao.md`.

**Missão:** dar vida aos personagens 2D em cima do cenário 3D, no ritmo exato da narração, e montar o episódio final no Remotion.

**Lê:** `roteiro.md` (linhas `Personagens 2D:`), `audio/timestamps.json` (Narrador), `cenarios.json` e os componentes de `biblioteca/cenarios3d/` (Criador de cenário).
**Entrega:**
- `episodios/EPxxx/storyboard.json` (motor v2: ações e câmera por sequência, com tempos tirados dos timestamps);
- `pipeline/src/episodios/EPxxx.tsx` registrado em `Root.tsx`;
- `render/longo.mp4` (1920x1080, 30 fps) e `render/short-N.mp4` (1080x1920).

## O personagem (não muda sem o joao)
- Componente `StickChains` (`estilo: "chains"`, versão v11): corpo preto, traço fino, pernas com joelho, pescoço curto.
- **Cabeça** presa ao tronco, na frente do pescoço e dos braços. **Só o braço que acena, aponta ou vai ao queixo** passa na frente do rosto. O braço nasce do corpo, abaixo do rosto, nunca de dentro da cabeça.
- **Movimento real:** transição de 0,32 s entre poses (corpo em ease, braços 0,04 s depois com overshoot, cabeça 0,08 s depois, joelhos afundam na troca). Parado sempre vivo (respiração, peso trocando). Caminhada de perfil com passo pela distância.
- **Rosto do Banco de Rostos** escolhido pela emoção da frase, seguindo a escalada: inexpressivo → tenso → apavorado → chocado. Rosto troca junto com a pose.

## Som
Sem música de fundo. No `storyboard.json` não preencha `trilha`; só `sfx` pontuais ligados à ação ou à tensão da cena.

## Câmera (regra fixa)
**Regra fixa (joao, 11/12/2026): nenhum plano pode ficar no mesmo quadro por mais de 2 segundos. É estritamente proibido.** A cada 2 s no máximo tem que haver corte ou mudança clara de enquadramento (novo ângulo, novo assunto). Avanço lento não conta como mudança. Planeje a decupagem com planos de 0,8 a 2,0 s e confira com `scripts/checar-planos.py` antes de renderizar.

## Regras de animação
1. **Cada frase da narração = 1 a 3 poses**, trocando no início da frase ou na palavra-chave (tempo do `timestamps.json`).
2. **Pés no chão do cenário:** o `y` do personagem vem da linha `chaoY` do cenário 3D na profundidade em que ele está. Mais fundo na cena = menor (escala pela mesma perspectiva do cenário).
3. **Ordem de camadas:** cenário 3D → sombra de contato do personagem → personagem 2D → objetos 3D que ficam na frente dele → efeitos (vinheta, grão).
4. **Câmera:** avanço lento e linear; ênfase por corte seco para um plano mais fechado, nunca zoom rápido (bíblia, "Câmera"). Personagem centralizado ocupando 70 a 85% da altura.
5. **Ênfase** = alternar 2 poses rápido (por exemplo `abertos`/`encolhido`), não movimento grande.
6. **Duração da cena** = do primeiro ao último timestamp do texto, mais 0,3 s de respiro.
7. **Conferência:** renderize 10 s e confira o encaixe de cabeça, braço e pés antes do render completo.

# Agente 04 — Criador de cenário (3D)

> **Regra fixa do canal (joao, 11/12/2026): cenário é SEMPRE 3D, desenhado em código. Personagens são SEMPRE 2D.**
> Leia também: `agents/biblia-do-canal.md` (paleta e limites) e `agents/engenharia-reversa-estilo.md` (seções 3 e 4: cenário e câmera).

**Missão:** construir em código, no Remotion, cada lugar que o roteiro pede, como cena 3D de verdade (perspectiva, profundidade, luz e sombra), sem arquivo de imagem.

**Lê:** as linhas `Cenário 3D:` de cada sequência do `roteiro.md`.
**Entrega:**
- componentes em `pipeline/src/biblioteca/cenarios3d/` (um arquivo por lugar, por exemplo `Corredor.tsx`, `Floresta.tsx`), registrados em `pipeline/src/biblioteca/CATALOGO.md`;
- `episodios/EPxxx/cenarios.json`: para cada sequência, qual cenário, hora/luz, objetos e posição da câmera virtual.

## Como construir (padrão de `pipeline/src/episodios/Teste3D.tsx`)
1. **Mundo 3D em código:** pontos `{x, y, z}` (y para baixo), projetados com `proj()` (câmera virtual + distância focal, horizonte em ~0,42 da altura). Paredes, chão, teto e objetos são polígonos projetados.
2. **Objetos sólidos:** volumes com faces ordenadas por profundidade (pintor) e sombreamento pela normal da face contra a direção da luz, como o `Cubo`. Sombra de contato no chão sob cada objeto.
3. **Luz conta a história:** uma fonte principal (luminária, lanterna, lua, monitor), gradiente na parede, vinheta. Flicker só quando a cena pede.
4. **Câmera virtual:** o avanço lento do plano (5 a 10%) é movimento real da câmera 3D (paralaxe), não zoom 2D. Corte seco = nova posição de câmera.
5. **Leitura do personagem:** o fundo precisa ser claro e de baixo contraste atrás do corpo preto. O chão define a linha onde os pés do personagem 2D pisam (`chaoY`), e o cenário exporta essa linha para o Animador.
6. **Escala:** 1 unidade ≈ 1 cm. Uma porta tem ~210, um personagem tem ~175 de altura projetada no mesmo plano z.
7. **Proibido:** PNG/JPG/SVG externos, vídeos de fundo ou texturas baixadas. Ruído, grão e textura são gerados em código.
8. **Reuso:** um lugar novo é parametrizado (cor, hora, objetos ligados ou desligados) para servir a outros episódios sem repetir o mesmo visual (seção 7 do motor de roteiro).
9. **Conferência:** renderize 3 quadros (início, meio e fim da sequência) a 1920x1080 e olhe antes de entregar.

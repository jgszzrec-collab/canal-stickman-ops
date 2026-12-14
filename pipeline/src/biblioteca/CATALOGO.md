# Catálogo da biblioteca Remotion

Use só o que está aqui no `storyboard.json`. Peça o que faltar em `pedidos-biblioteca`.

- **Cenários:** `posto-noite`
- **Poses:** `parado`, `andando`, `correndo`, `encolhido`, `apontando`
- **Expressões:** `neutro`, `medo` (com tremor), `surpresa`, `alivio`
- **Câmera:** `zoom-lento` (de → para), `tremor`
- **Efeitos:** `vinheta`, `grao`, `flicker`
- **Personagem:** `cor` (padrão branco; `#d7263d` = ameaça), `escala`, `x` (0 a 1)

Próximos do sprint 0: cenários `estrada`, `quarto-escuro`, `floresta`, `corredor`, `onibus-noite`, `casa-avo`, `elevador`, `subsolo`, `cidade-zumbi`; pose `escondido`; efeito `chuva`.

## Formato incidente (`Incidente.tsx`, storyboard em `episodios/*/incidente.json`)
- **Campos por fase:** `fase`, `legenda`, `corrupcao` (0 a 1), `duracao` (s), `cenario` + `personagens` OU `closeUp` (`{ "cor": "#d7263d" }`)
- **Personagem:** aceita `corrupcao` própria (olhos vazios, sorriso, braços longos, engasgo)
- **Efeitos automáticos por corrupção:** `Glitch` (RGB + saltos + inversão em 1), `Scanlines`, `Estatica`, escurecimento
- **Trilha:** `trilha` aponta para `pipeline/public/trilhas/*.mp3`. **Não usar em episódios novos:** o canal não tem música de fundo (regra do joao, 11/12/2026); só efeitos sonoros.
- Exemplo completo: `episodios/TESTE-ESTILO/incidente.json`

## Banco de Rostos (nuvem)
- Página e banco: https://claude.ai/artifact/DVfJPLAwPvt3iXG7UiDHiJ (coleção `rostos`, um documento por rosto: nome, emocao, situacao, familia, corrupcao, escalada, arquivo, assetId, tags)
- Cópia local para render: `pipeline/src/biblioteca/rostos.json` + imagens em `pipeline/public/rostos/`
- Uso no storyboard: `"rosto": "r03-apavorado"` no personagem, ou `"closeUp": { "rosto": "r04-sombrio" }`
- Escalada padrão do incidente: feliz → debochado → inexpressivo → triste → abatido → malicioso → sinistro → chocado → tenso → apavorado → zoeiro → insano → sombrio
- Agentes 04 e 06: consultem o banco (db_query na coleção `rostos`) para escolher o rosto de cada cena pela emoção/situação

## Cenários 3D: sólidos e ordem espacial (v2 de qualidade, 14/12)
- `cenarios3d/solidos.tsx`: malhas geradas em código — `bloco` (caixa com cantos arredondados), `almofada`, `esfera`, `torno` (perfil girado: pés de cama, abajur, maçaneta), `prisma` (cortina pregueada), `girarY` (porta na dobradiça), `deformar` (dobras). Desenho com cel shading em 3 faixas, brilho por material (madeira, tecido, metal, plástico, cerâmica, papel), contorno só na silhueta, quinas vivas e sombra de contato (`apoio`). Use no `Mundo.solidos` em vez de `caixas` para objetos novos.
- `cenarios3d/ordem.ts`: ordenação pela ÁREA DE OCUPAÇÃO (caixa envolvente). Todo ator deve passar `vol` (`Ator3D.vol`); sem ele, entra só pela profundidade. Itens inteiramente atrás da câmera ou fora do quadro não entram.
- Interações: `Tubo` (membro contínuo ombro→cotovelo→punho), `MaoAgarra` (palma atrás + dedos na frente do que é agarrado), `pontoPorta(abre, u, y)` (ponto preso na folha da porta).
- Inspeção: `node pipeline/inspecionar.mjs <saida> <composição> <escala> t1 t2 ...` renderiza quadros soltos para revisão.

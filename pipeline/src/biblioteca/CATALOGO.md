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
- **Trilha:** `trilha` aponta para `pipeline/public/trilhas/*.mp3`
- Exemplo completo: `episodios/TESTE-ESTILO/incidente.json`

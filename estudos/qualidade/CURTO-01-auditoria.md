# Auditoria CURTO-01 "Três batidas" (v1)

Agente 11 (Diretor de qualidade), com o playbook do agente 12. Vídeo: `render` de 11/12/2026, 30 s, 1920x1080.

**Resultado: reprovado (média 4,9; mínimo para publicar: média 8 e nenhuma área abaixo de 7).**

| Área | Nota v1 | Principal problema |
|---|---|---|
| Roteiro | 6 | Gancho genérico ("às três da manhã"); a virada é contada, não plantada |
| Voz | 4 | ~200 palavras/min com a mesma intensidade do começo ao fim |
| Câmera | 5 | Primeiros 12,6 s num plano só, sempre na altura do olho |
| Cenário | 4 | Claro e limpo demais para terror; luz sem fonte; sala vazia sem história |
| Efeitos visuais | 3 | Só grão e vinheta; nenhum efeito ligado ao susto |
| Efeitos sonoros | 4 | Batidas sintéticas "de plástico"; sem grave de tensão; tudo no centro do estéreo |
| Animação | 6 | Poses legíveis, mas pouca atuação (sem respiração, hesitação, tremor) |
| Retenção | 7 | Curto e com virada; o primeiro segundo é uma sala parada |

## Correções em ordem de impacto

### 1. Voz (4 → meta 8)
- **Fato:** 83 palavras em 24,6 s de fala, cerca de 200 palavras/min. O motor de roteiro pede 130–150.
- Gerar em 3 estágios com ajustes diferentes no `narrar.py`: preparação (`exaggeration` 0,35, mais lento), descoberta (frase curta, volume −4 dB e mais grave), virada (quase plano e baixo, com uma camada de sussurro por baixo).
- Desacelerar a fala com esticamento de tempo sem mudar o tom (cerca de 0,85x) em vez de pausas, para respeitar a regra de 0,20 s.
- Cortar texto para caber: 30 s pedem cerca de 65 palavras, não 83.

### 2. Cenário e efeitos visuais (4 e 3 → meta 8)
- Escurecer a sala (base em 15–25% de brilho) e deixar só três poças de luz: o vão da porta (quente), o luar da janela (frio) e um ponto de standby (vermelho, a única cor de perigo da bíblia).
- Sombra do personagem projetada na parede pela luz do vão, crescendo quando ele chega perto da porta.
- Objetos que contam a história: foto do vizinho na geladeira, chave pendurada ao lado da porta, armário com uma fresta escura desde o primeiro plano (a pista).
- Poeira flutuando na luz do vão, leve névoa ao fundo, desfoque do fundo nos planos fechados.
- Só no choque: tremor, aberração cromática, queda de exposição de 2 quadros e um quadro congelado.

### 3. Efeitos sonoros (4 → meta 8)
- Batidas em camadas (transiente de nó do dedo, corpo de madeira, ressonância da porta, cauda do corredor). As do armário: mais abafadas, mais graves, à esquerda no estéreo.
- Grave de 40–80 Hz entrando na sequência 3 e subindo até "dentro"; tudo some meio segundo antes de "armário" (fica só o ambiente) e então o impacto em 5 camadas.
- Foley do personagem: respiração curta quando ele agacha, rangido do piso, roupa.
- Estéreo pela posição na tela em todos os efeitos.

### 4. Câmera (5 → meta 8)
- Abrir já no detalhe do vão com a sombra dos pés (gancho visual no primeiro quadro), depois revelar a sala.
- Plano baixo, rente ao chão, olhando o vão; plano pelo olho mágico (POV) com distorção de lente.
- Durante "Eu moro sozinho", plano aberto com o personagem pequeno no canto (espaço negativo) e o armário em destaque no fundo.
- Na virada: avanço lento no armário enquanto a voz fala "de dentro", em vez de corte para um plano geral.

### 5. Roteiro (6 → meta 8)
- Gancho concreto: começar no detalhe mais estranho, e não na hora.
- Plantar o armário (fresta aberta, um rangido no começo) para a virada ser paga, não só contada.
- Trocar "foi enterrado na semana passada" por um detalhe que se mostra na tela (a foto dele, a chave que ele devolveu).

### 6. Animação (6 → meta 8)
- Respiração visível e mais rápida a partir da sequência 3; olhar vira antes do corpo; hesitação antes de agachar; mão tremendo no vão.

### 7. Formato
- 30 s é formato de Short: fazer a versão 9:16 como principal, com legenda queimada (até 3 palavras por vez) e final que emende no começo (as batidas do fim viram as do começo).

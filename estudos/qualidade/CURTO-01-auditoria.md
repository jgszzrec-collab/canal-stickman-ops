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

---

# Auditoria CURTO-01 v2 (Short 9:16, 30,4 s)

**Resultado: melhorou de 4,9 para 6,9, mas ainda abaixo do mínimo de 8.** O que foi aplicado e o que falta:

| Área | v1 | v2 | O que mudou | O que ainda falta para 8 |
|---|---|---|---|---|
| Roteiro | 6 | 7,5 | Gancho concreto ("a terceira batida veio mais baixa"), armário entreaberto e rangido plantados, chave e foto do vizinho na tela, final emenda no começo | Um detalhe sensorial a mais no meio (cheiro, frio) |
| Voz | 4 | 6 | 167 palavras/min (era 202), 3 estágios, descoberta mais baixa e grave | Ainda acima de 150/min; o motor muda pouco a intenção entre estágios; testar sussurro em camada na frase final |
| Câmera | 5 | 7,5 | 8 planos: rente ao chão no vão, sala com espaço negativo, detalhe da chave, ponto de vista do olho mágico, ombro com giro, avanço na fresta | Movimento de câmera com mais variação (leve balanço de mão nos planos de medo) |
| Cenário | 4 | 7 | Sala escura com luz motivada (vão, luar, standby vermelho), tábuas com tons variados, reboco, sofá, TV, tapete, foto, chave, corredor com lâmpada falhando | Sombras de contato mais suaves e textura de madeira no armário e na porta |
| Efeitos visuais | 3 | 6 | Poeira no luar e no vão, sombra projetada do personagem, tremor nas batidas, aberração cromática, queda de exposição e congelamento no impacto | Desfoque de profundidade nos planos fechados; luz piscando no quarto quando o corredor falha |
| Efeitos sonoros | 4 | 7 | Mix estéreo em camadas: batidas com junta do dedo + corpo + painel, 3ª batida abafada, armário à esquerda, rangidos, passos, respiração, grave de 42→52 Hz, riser que para antes da queda, impacto em 5 camadas, −14 LUFS | Respiração e roupa mais presentes no primeiro plano; ambiente do corredor quando ele olha |
| Animação | 6 | 6 | Tremor de medo, hesitação antes de virar | O boneco ainda não "atua" com o corpo nos planos fechados (inclinar para o olho mágico, mão na maçaneta) |
| Retenção | 7 | 8 | Gancho visual no 1º quadro, novidade a cada 2 a 4 s, loop | Medir no YouTube depois de publicar |

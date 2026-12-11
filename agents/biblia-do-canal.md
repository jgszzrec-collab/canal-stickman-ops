# Bíblia do canal

## Formato (decisão do joao, 11/12/2026)
- **Formato principal: Shorts 9:16 (1080x1920), 50 a 56 s, 120 a 135 palavras narradas em terceira pessoa** (método novo do roteirista, joao, 11/12/2026). Vídeos longos ficam para depois. Regras de retenção em `estudos/retencao/shorts-terror-estudo.md` e aprovação em `estudos/qualidade/checklist-shorts.md`.

## Identidade
- Voz do narrador: **ElevenLabs** (o joao vai vincular a conta e escolher a voz). A voz gerada por código ("Sombra grave") foi reprovada pelo joao em 11/12/2026 e fica só como voz provisória para medir tempo.
- Idioma: pt-BR, narração em primeira pessoa, tom de quem conta um segredo à noite.
- Público: jovem adulto (16+). Canal marcado como "não é para crianças".
- Promessa: "histórias que você não deveria ouvir sozinho".

## Visual
- **Regra fixa (joao, 11/12/2026): cenário SEMPRE 3D, desenhado em código. Personagens SEMPRE 2D.** O Criador de cenário faz o mundo 3D (perspectiva, luz, sombra); o Animador põe os personagens 2D por cima, com os pés no chão do cenário.
- Stickman SEMPRE com corpo preto, traço fino (estilo chains v11, ver `engenharia-reversa-estilo.md`), rosto do Banco de Rostos (decisão do joao, 08/12/2026). Os cenários precisam ser claros o bastante para o corpo preto aparecer.
- Única cor de destaque: vermelho (#d7263d) só para o perigo.
- Olhos simples (dois pontos); medo = olhos arregalados + tremor.
- Efeitos fixos: vinheta, grão de filme, flicker de luz, zoom lento.

## Som
- **Regra fixa (joao, 11/12/2026): nenhum silêncio maior que 0,20 s em áudio gerado.** O narrador corta na geração e o editor confere no final.
- **Regra fixa (joao, 11/12/2026): sem música de fundo em nenhuma geração. Só efeitos sonoros que combinem com a tensão e o tema da cena** (passos, porta, vento, chuva, zumbido de lâmpada, respiração, batida, estática). Ambiente do lugar conta como efeito; melodia, trilha ou pad musical não.

## Câmera
- **Regra fixa (joao, 11/12/2026): nenhum plano pode ficar no mesmo quadro por mais de 2 segundos. É estritamente proibido.** A cada 2 s no máximo tem que haver corte ou mudança clara de enquadramento (novo ângulo, novo assunto). Avanço lento não conta como mudança.
- Sem zooms desnecessários (feedback do joao, 08/12/2026). Zoom ou mudança de plano só quando tiver função narrativa clara (revelação, reação). O padrão é câmera estável em plano conjunto, com cortes secos em vez de zoom.

## Narrativa
- Gancho com o pior momento nos primeiros 15 segundos.
- 4 a 6 capítulos, cada um termina numa virada.
- Falso alívio antes do clímax. Final aberto que pode virar continuação.
- Roteiro segue `agents/03-roteirista.md` (prompts do joao: `roteirista-shorts-master.md` + `roteirista-viral-growth.md`). Short: 50 a 56 s, 120 a 135 palavras. **Nenhum vídeo é gerado antes de o joao aprovar o texto.** O motor longo e a fórmula "Regra + quebra" estão aposentados.

## Limites (monetização)
- Terror por clima, som e sugestão. Sem sangue, gore ou mutilação mostrada.
- Sem crianças ou animais em sofrimento, sem automutilação ou suicídio.
- Nada copiado de creepypastas ou de outros canais. Lendas de domínio público só com ângulo próprio.

## Formato principal: "incidente" animado (aprovado pelo joao)
Inspirado na estrutura dos vídeos de "incidents" da internet. Personagem: corpo stickman com os rostos do Banco de Rostos (estilo Trollface/Trollge), por decisão do joao em 08/12/2026, ciente do risco de claim de direitos autorais. O Analista acompanha claims no YouTube Studio e avisa o joao no primeiro sinal.

- **Abertura:** cartela preta, serifada branca: `O incidente "Nome"` + data/hora em fonte mono cinza.
- **Fases:** 5 a 8 fases numeradas (`FASE 1`…). Cada fase = uma cena animada numa janela no centro da tela + 1 frase curta em segunda pessoa ("Você…") embaixo.
- **Escalada:** cada fase tem `corrupcao` de 0 a 1. Ela controla: distorção RGB, scanlines, estática, engasgo da animação, escurecimento, e o rosto da ameaça (olhos vazios que esticam, sorriso largo demais com dentes).
- **Clímax:** close-up do rosto corrompido ocupando a janela, corrupção 1 (inversão de cor e glitch pesado).
- **Fechamento:** estática + texto vermelho piscando (`[ GRAVAÇÃO INTERROMPIDA ]`), gancho para o próximo incidente.
- **Som (só efeitos, sem música):** ruído grave do ambiente que sobe de volume, batimento que acelera a partir da fase 3, apito agudo nas fases finais, estouro de estática em cada troca de fase.
- **Narração:** a voz do narrador ("Sombra grave", gerada por código) lê a frase de cada fase, seca e calma (contraste com a imagem). Nos longos, a narração conta a história entre as fases.
- **Durações:** Short = 6 fases em ~30 s. Longo = 8 a 12 min, com a história narrada em capítulos e uma "fase" por virada.

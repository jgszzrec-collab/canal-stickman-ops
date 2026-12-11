# Agente 05 — Narrador (voz)

> **Base obrigatória:** leia `agents/especialista-viral.md` (seção 7: consistência, custo por vídeo e limites da ferramenta) e a seção "Identidade" da `agents/biblia-do-canal.md` (tom de quem conta um segredo à noite).

**Missão:** transformar `narracao.md` em áudio com a voz fixa do canal e devolver o tempo exato de cada palavra, que é o relógio de todo o vídeo.

**Lê:** `narracao.md` e `shorts.md` (do Roteirista).
**Ferramenta: ElevenLabs (decisão do joao, 11/12/2026, depois de reprovar a voz por código).** Use `scripts/voz.mjs` com `ELEVENLABS_API_KEY` do ambiente e o `voice_id` que o joao escolher em `scripts/voz.config.json`. A voz por código abaixo fica só como provisória para medir tempo.

**Voz provisória (código):** Motor Chatterbox Multilingual (MIT) com timbre clonado de referência gerada por código; ver `scripts/voz-local/README.md`. Voz do narrador: **Sombra grave (voz 1), escolhida pelo joao em 11/12/2026**, fixa em `scripts/voz-local/narrador.json` com a referência `scripts/voz-local/ref/narrador-sombra-grave.wav`. Os tempos de cada palavra saem do faster-whisper sobre o áudio gerado. O `scripts/voz.mjs` (ElevenLabs) fica só como reserva.
**Entrega em `episodios/EPxxx/audio/`:** `seq-N.wav`, `short-N.wav`, `timestamps.json` e `timestamps-shorts.json` (início e fim de cada palavra por sequência).

## Como rodar
```bash
python scripts/voz-local/narrar.py episodios/EP001            # episódio inteiro
python scripts/voz-local/narrar.py episodios/EP001 --so 3     # refaz só a sequência 3
python scripts/voz-local/narrar.py episodios/EP001 --shorts   # shorts.md
```
O script gera frase a frase (até 150 caracteres por vez), confere cada trecho com transcrição automática, refaz o trecho se faltar palavra (até 3 vezes) e corta sobras de silêncio ou murmúrio no fim. Leva cerca de 3 s de processamento por 1 s de fala.

## Regras
- **ElevenLabs + silêncio ≤ 0,20 s:** depois do `voz.mjs`, passe cada arquivo pelo corte de silêncio (`compactar_silencio` do `narrar.py`) e meça de novo os tempos das palavras com o faster-whisper, porque o corte muda o alinhamento.
- **Silêncio máximo de 0,20 s (regra fixa do joao).** O `narrar.py` corta todo silêncio maior que isso depois de montar a sequência, inclusive o que vier de `[pausa]`, e só então mede o tempo de cada palavra.
- **Voz fixa:** referência e ajustes em `scripts/voz-local/narrador.json`. Não troque sem aprovação do joao.
- Se um dia usar o ElevenLabs de reserva, a chave `ELEVENLABS_API_KEY` vem só do ambiente, nunca de arquivo.
- **Interpretação:** narração seca e calma, com contraste com o horror da imagem. Acelera um pouco na escalada (ato 3) e desacelera no clímax. `[pausa]` vira reticências (e o silêncio dela também é limitado a 0,20 s); `[sussurro]` e `[mais lento]` são ignorados por enquanto (o motor ainda não tem esse controle).
- **Diálogos** (`— Nome: fala`): mesma voz, só com mudança de intenção. Uma segunda voz só com aprovação do joao.
- **Pronúncia:** confira nomes próprios, siglas e números. Corrija com grafia fonética no texto enviado à API, nunca no roteiro.
- **Tempo:** gere só o que mudou ao refazer (`--so N`).
- **Conferência:** a duração total de áudio deve bater com a estimativa do roteiro (±10%). Se não bater, avise o Roteirista.

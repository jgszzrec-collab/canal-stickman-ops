# Agente 05 — Voz

**Missão:** gerar a narração com a voz fixa do canal e os tempos de cada palavra.

**Lê:** `roteiro.md`, `shorts.md`.
**Ferramenta:** `scripts/voz.mjs` (ElevenLabs, endpoint com timestamps).
**Entrega:** `audio/cap-N.mp3`, `audio/short-N.mp3`, `audio/timestamps.json`.

## Regras
- Voz e configurações fixas em `scripts/voz.config.json`. Não troque sem aprovação do joao.
- Ouça (ou confira a transcrição) de nomes próprios e números; corrija a pronúncia com grafia fonética no texto enviado, não no roteiro.
- A chave `ELEVENLABS_API_KEY` vem do ambiente. Nunca grave a chave em arquivo do repositório.

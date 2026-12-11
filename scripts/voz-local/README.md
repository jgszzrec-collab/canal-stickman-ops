# Voz por código (sem ElevenLabs)

Decisão do joao (11/12/2026): as vozes são geradas por código, sem soar robótico.

- **Motor:** Chatterbox Multilingual (Resemble AI, licença MIT, aceita `language_id="pt"`), roda em CPU (~3 s de processamento por 1 s de fala).
- **Timbre:** cada voz é clonada de um clipe de referência de ~10 s gerado por código com Piper pt_BR (cadu, edresson, faber, jeff, helena) ou Kokoro (pf_dora, pm_alex, pm_santa), mais variantes com o tom abaixado no ffmpeg (`faber-grave`, `dora-grave`).
- **Amostras:** `amostras.py` gera as 10 vozes de teste (lista com referência, `exaggeration` e `cfg_weight` de cada uma).

## Instalação (Python 3.13)
```bash
python3 -m venv venv && . venv/bin/activate
pip install chatterbox-tts "setuptools<81" piper-tts kokoro-onnx faster-whisper
apt-get install -y espeak-ng
```
Rede: precisa de huggingface.co e dos servidores de arquivo dele (já liberados no ambiente).
Modelos Kokoro: release `model-files-v1.0` de github.com/thewh1teagle/kokoro-onnx. Vozes Piper: `rhasspy/piper-voices` (pt/pt_BR) e `brunodbarros/piper-tts-pt_BR-helena-medium` no Hugging Face.

## Referências
```bash
echo "TEXTO NEUTRO DE ~10 s" | python -m piper -m models/pt_BR-faber-medium.onnx -f ref/faber-medium.wav
ffmpeg -i ref/faber-medium.wav -af "asetrate=22050*0.84,aresample=22050,atempo=1.19" ref/faber-grave.wav
```

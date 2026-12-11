// Gera a narração de um episódio com ElevenLabs e salva os tempos de cada caractere.
// Uso: ELEVENLABS_API_KEY=... node scripts/voz.mjs episodios/EP001
// Lê narracao.md (blocos "## Sequência"); nos episódios antigos, roteiro.md ("## Capítulo").
// Grava audio/seq-N.mp3 (ou cap-N.mp3) + audio/timestamps.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const pasta = process.argv[2];
const chave = process.env.ELEVENLABS_API_KEY;
if (!pasta || !chave) {
  console.error('Uso: ELEVENLABS_API_KEY=... node scripts/voz.mjs episodios/EPxxx');
  process.exit(1);
}
const cfg = JSON.parse(await readFile(new URL('./voz.config.json', import.meta.url), 'utf8'));
const novo = await readFile(path.join(pasta, 'narracao.md'), 'utf8').catch(() => null);
const roteiro = novo ?? (await readFile(path.join(pasta, 'roteiro.md'), 'utf8'));
const prefixo = novo ? 'seq' : 'cap';

// Separa capítulos e limpa marcações que não devem ser lidas
const capitulos = roteiro
  .split(/^## /m)
  .slice(1)
  .map((b) => b.split('\n').slice(1).join('\n'))
  .map((t) => t.replace(/^\s*—\s*[^:\n]{1,30}:\s*/gm, '— ').replace(/\[pausa\]/g, '...').replace(/\[[^\]]+\]/g, '').replace(/\s+/g, ' ').trim())
  .filter(Boolean);

await mkdir(path.join(pasta, 'audio'), { recursive: true });
const tempos = [];
for (const [i, texto] of capitulos.entries()) {
  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${cfg.voice_id}/with-timestamps?output_format=${cfg.output_format}`,
    {
      method: 'POST',
      headers: { 'xi-api-key': chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: texto, model_id: cfg.model_id, voice_settings: cfg.voice_settings }),
    },
  );
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${await r.text()}`);
  const j = await r.json();
  const arquivo = `${prefixo}-${i + 1}.mp3`;
  await writeFile(path.join(pasta, 'audio', arquivo), Buffer.from(j.audio_base64, 'base64'));
  tempos.push({ arquivo, texto, alinhamento: j.alignment });
  console.log(`ok ${arquivo} (${texto.length} caracteres)`);
}
await writeFile(path.join(pasta, 'audio', 'timestamps.json'), JSON.stringify(tempos, null, 2));
console.log('Total de caracteres:', capitulos.reduce((t, c) => t + c.length, 0));

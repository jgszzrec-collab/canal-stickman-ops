"""Narrador do canal: gera a voz fixa (Sombra grave) por código, sem ElevenLabs.

Uso:  python scripts/voz-local/narrar.py episodios/EP001 [--so 3]
Lê:   narracao.md (blocos "## Sequência N — nome"), ou shorts.md com --shorts
Grava: audio/seq-N.wav e audio/timestamps.json (início e fim de cada palavra, em segundos)
Regra fixa (joao): todo silêncio maior que 0,20 s é cortado para 0,20 s, inclusive o que vier de [pausa].
"""
import argparse, json, os, re, sys
import numpy as np, torch, torchaudio as ta

AQUI = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(AQUI, "narrador.json"), encoding="utf-8"))

def blocos(md):
    partes = re.split(r"^## ", md, flags=re.M)[1:]
    out = []
    for p in partes:
        titulo, _, corpo = p.partition("\n")
        m_est = re.search(r"\{(\w+)\}", titulo)
        estagio = m_est.group(1) if m_est else "padrao"
        titulo = re.sub(r"\s*\{\w+\}", "", titulo)
        t = re.sub(r"^\s*—\s*[^:\n]{1,30}:\s*", "— ", corpo, flags=re.M)  # diálogo: tira o nome
        t = t.replace("[pausa]", "...")
        t = re.sub(r"\[[^\]]+\]", "", t)
        t = re.sub(r"\s+", " ", t).strip()
        if t: out.append((titulo.strip(), t, estagio))
    return out

def compactar_silencio(audio, sr, max_s, limiar_db=-40.0, janela_s=0.01):
    """Corta todo silêncio maior que max_s, deixando exatamente max_s (regra fixa do joao)."""
    x = audio[0].numpy()
    j = max(1, int(sr * janela_s))
    n = len(x) // j
    rms = np.sqrt(np.mean(x[: n * j].reshape(n, j) ** 2, axis=1) + 1e-12)
    silencio = 20 * np.log10(rms) < limiar_db
    manter = np.ones(n, dtype=bool)
    k = int(round(max_s / janela_s))
    i = 0
    while i < n:
        if silencio[i]:
            f = i
            while f < n and silencio[f]: f += 1
            if f - i > k:
                corte_ini = i + k // 2          # deixa metade do respiro antes e metade depois
                manter[corte_ini: corte_ini + (f - i - k)] = False
            i = f
        else:
            i += 1
    mascara = np.repeat(manter, j)
    resto = x[n * j:]
    y = np.concatenate([x[: n * j][mascara], resto])
    return torch.from_numpy(y).unsqueeze(0)

def frases(texto, maxc):
    fr = re.findall(r"[^.!?…]+(?:\.\.\.|[.!?…])*\s*", texto)
    out, cur = [], ""
    for f in (x.strip() for x in fr if x.strip()):
        if cur and len(cur) + len(f) + 1 > maxc:
            out.append(cur); cur = f
        else:
            cur = (cur + " " + f).strip()
    if cur: out.append(cur)
    return out

def estagiar(audio, sr, E):
    """Aplica o estágio de direção: andamento (sem mudar o tom), tom e ganho, com rubberband do ffmpeg."""
    import subprocess, tempfile
    tempo, tom, ganho = E.get("tempo", 1), E.get("tom_semitons", 0), E.get("ganho_db", 0)
    if tempo == 1 and tom == 0 and ganho == 0:
        return audio
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, "a.wav"), os.path.join(d, "b.wav")
        ta.save(a, audio, sr)
        filtro = f"rubberband=tempo={tempo}:pitch={2 ** (tom / 12):.5f}:formant=preserved,volume={ganho}dB"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a, "-af", filtro, "-ar", str(sr), b], check=True)
        y, _ = ta.load(b)
    return y[:1]

def transcrever(asr, w, sr):
    a16 = ta.functional.resample(w, sr, 16000)[0].numpy().astype(np.float32)
    segs, _ = asr.transcribe(a16, language="pt", word_timestamps=True)
    return [x for sg in segs for x in sg.words]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pasta"); ap.add_argument("--shorts", action="store_true"); ap.add_argument("--so", type=int); ap.add_argument("--seed", type=int, help="troca a semente para refazer um trecho que saiu errado")
    a = ap.parse_args()
    arq = "shorts.md" if a.shorts else "narracao.md"
    seqs = blocos(open(os.path.join(a.pasta, arq), encoding="utf-8").read())
    if not seqs: sys.exit(f"Nenhum bloco '## ' em {arq}")
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from faster_whisper import WhisperModel
    torch.manual_seed(a.seed if a.seed is not None else CFG["seed"])
    m = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
    ref = os.path.join(AQUI, CFG["referencia"])
    asr = WhisperModel("small", device="cpu", compute_type="int8")
    os.makedirs(os.path.join(a.pasta, "audio"), exist_ok=True)
    pref = "short" if a.shorts else "seq"
    tpath = os.path.join(a.pasta, "audio", "timestamps.json" if not a.shorts else "timestamps-shorts.json")
    tempos = json.load(open(tpath)) if os.path.exists(tpath) else {}
    for n, (titulo, texto, estagio) in enumerate(seqs, 1):
        E = CFG.get("estagios", {}).get(estagio, {"exaggeration": CFG["exaggeration"], "cfg_weight": CFG["cfg_weight"], "tempo": 1, "ganho_db": 0, "tom_semitons": 0})
        if a.so and n != a.so: continue
        pedacos = []
        pausa = torch.zeros(1, int(m.sr * CFG["pausa_entre_frases_s"]))
        for f in frases(texto, CFG["max_caracteres_por_bloco"]):
            alvo = len(re.findall(r"\w+", f))
            for tentativa in range(3):
                w = m.generate(f, language_id=CFG["language_id"], audio_prompt_path=ref,
                               exaggeration=E["exaggeration"], cfg_weight=E["cfg_weight"], temperature=CFG["temperature"])
                ws = transcrever(asr, w, m.sr)
                if ws and len(ws) >= 0.8 * alvo:
                    break
                print(f"  refazendo trecho (ouvi {len(ws)} de {alvo} palavras)", flush=True)
            # corta sobras: o modelo às vezes deixa silêncio longo ou murmúrio depois da última palavra
            ini = max(0.0, ws[0].start - 0.05) if ws else 0.0
            fim = min(w.shape[1] / m.sr, ws[-1].end + 0.15) if ws else w.shape[1] / m.sr
            pedacos += [w[:, int(ini * m.sr):int(fim * m.sr)], pausa]
        audio = torch.cat(pedacos[:-1], dim=1)
        audio = estagiar(audio, m.sr, E)
        audio = compactar_silencio(audio, m.sr, CFG["silencio_maximo_s"])
        palavras = [{"palavra": x.word.strip(), "inicio": round(x.start, 3), "fim": round(x.end, 3)} for x in transcrever(asr, audio, m.sr)]
        nome = f"{pref}-{n}.wav"
        ta.save(os.path.join(a.pasta, "audio", nome), audio, m.sr)
        tempos[str(n)] = {"titulo": titulo, "arquivo": nome, "duracao": round(audio.shape[1] / m.sr, 3), "texto": texto, "palavras": palavras}
        print(f"{nome}: {tempos[str(n)]['duracao']} s, {len(palavras)} palavras", flush=True)
        json.dump(tempos, open(tpath, "w"), ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main()

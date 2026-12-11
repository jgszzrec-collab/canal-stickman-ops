"""Confere a regra fixa do joao: nenhum plano parado por mais de 2 s.
Uso: python scripts/checar-planos.py video.mp4 [--max 2.0]
Detecta cortes pela diferença entre quadros (ffmpeg scene) e lista os planos longos."""
import re, subprocess, sys
video = sys.argv[1]; mx = float(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 2.0
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], capture_output=True, text=True).stdout)
log = subprocess.run(["ffmpeg", "-hide_banner", "-i", video, "-vf", "select='gt(scene,0.18)',showinfo", "-f", "null", "-"], capture_output=True, text=True).stderr
cortes = [0.0] + [float(x) for x in re.findall(r"pts_time:([\d.]+)", log)] + [dur]
planos = [(a, b) for a, b in zip(cortes, cortes[1:]) if b - a > 0.05]
longos = [(a, b) for a, b in planos if b - a > mx + 0.04]
print(f"{len(planos)} planos em {dur:.1f} s; maior: {max(b - a for a, b in planos):.2f} s")
for a, b in longos: print(f"  ACIMA DE {mx} s: {a:.2f} -> {b:.2f} ({b - a:.2f} s)")
sys.exit(1 if longos else 0)

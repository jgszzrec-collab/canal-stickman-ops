"""Inteligência de conversão em seguidores.

Separa sempre três níveis:
A. Métricas verificadas de conversão: só existem para os NOSSOS vídeos
   (seguidores ganhos, vindos do Studio/TikTok/Instagram). Para referências
   externas, A fica explicitamente indisponível.
B. Sinais indiretos observáveis: série/partes, personagem recorrente,
   formato de título repetido, pedido de seguir na fala, relação inscritos x
   views do criador. Contados a partir de títulos e transcrições.
C. Hipóteses estratégicas: escritas pelo analista, sempre como hipótese.

Nunca diz que um vídeo público gerou seguidores.
"""
from __future__ import annotations

import collections
import re

from .biblioteca import Biblioteca
from .campos import agora, valor
from .descoberta import chave_criador
from .transcricao import ler, normalizar

SERIE = re.compile(r"\b(part|parte|pt|ep|episode|episodio|chapter|capitulo|cap)\.?\s*#?\d+|\(\s*\d+\s*/\s*\d+\s*\)|\bfull (movie|story)\b|\ball \d+ parts\b", re.I)
CTA = re.compile(r"\b(follow|subscribe|segue|siga|seguir|inscreva|inscrever|part 2|parte 2|next part|proxima parte|to be continued|continua)\b", re.I)
PARADA = set("the a an of in on to and or is are was my your i you he she it this that for with at by from de da do das dos e o a os as um uma em no na para com por que se".split())

MIN_TITULOS = 5


def sinais_B(ref: dict, criador: dict | None) -> tuple[list[dict], list[str]]:
    sinais, faltas = [], []
    titulo = valor(ref.get("titulo")) or ""
    if SERIE.search(titulo):
        sinais.append({"sinal": "serie", "onde": "título", "evidencia": titulo,
                       "leitura": "o vídeo se apresenta como parte de uma sequência (motivo para voltar)"})
    tr = ref.get("transcricao", {})
    if tr.get("status") == "disponivel":
        cues = [c for c in ler(tr) if not c["marcador"]]
        fim = cues[-max(len(cues) // 5, 1):]
        for c in fim:
            m = CTA.search(normalizar(c["texto"]))
            if m:
                sinais.append({"sinal": "chamada-para-continuar", "onde": "transcrição (fim)",
                               "evidencia": c["texto"][:120], "leitura": "pede para seguir ou anuncia continuação"})
                break
    else:
        faltas.append("transcrição indisponível: sem leitura de chamadas na fala")
    titulos = []
    for a in (criador or {}).get("amostras", []):
        titulos.extend(v.get("titulo") or "" for v in a["videos"])
    titulos = [t for t in dict.fromkeys(titulos) if t]
    if len(titulos) >= MIN_TITULOS:
        n = len(titulos)
        em_serie = sum(bool(SERIE.search(t)) for t in titulos)
        if em_serie / n >= 0.2:
            sinais.append({"sinal": "criador-serializado", "onde": "títulos do criador",
                           "evidencia": f"{em_serie} de {n} títulos têm marca de parte/episódio",
                           "leitura": "o catálogo é organizado em continuidade"})
        prefixos = collections.Counter(t.split(":")[0].strip().lower() for t in titulos if ":" in t[:40])
        for p, k in prefixos.most_common(2):
            if k / n >= 0.3:
                sinais.append({"sinal": "formato-assinatura", "onde": "títulos do criador",
                               "evidencia": f"\"{p}:\" em {k} de {n} títulos",
                               "leitura": "assinatura de formato reconhecível (o público sabe o que esperar)"})
        nomes = collections.Counter()
        for t in titulos:
            for w in set(re.findall(r"\b[A-Z][a-zA-Z]{2,}\b", t)):
                if w.lower() not in PARADA:
                    nomes[w] += 1
        for w, k in nomes.most_common(3):
            if k / n >= 0.3 and k >= 3:
                sinais.append({"sinal": "elemento-recorrente", "onde": "títulos do criador",
                               "evidencia": f"\"{w}\" em {k} de {n} títulos",
                               "leitura": "personagem, universo ou marca que se repete entre vídeos"})
    else:
        faltas.append(f"menos de {MIN_TITULOS} títulos do criador: sem leitura de série, assinatura ou personagem recorrente")
    seg = valor((criador or {}).get("seguidores"))
    tv = valor((criador or {}).get("total_views"))
    if seg and tv:
        sinais.append({"sinal": "seguidores-por-mil-views-do-canal", "onde": "totais do canal",
                       "evidencia": f"{seg / tv * 1000:.2f} seguidores por mil views (acumulado do canal)",
                       "leitura": "indicador de quanto o catálogo inteiro converte; não diz nada sobre ESTE vídeo"})
    else:
        faltas.append("seguidores ou views totais do criador indisponíveis")
    return sinais, faltas


def avaliar(bib: Biblioteca, ref_id: str, proprio: bool = False) -> dict:
    ref = bib.ler("referencias", ref_id)
    if not ref:
        raise KeyError(ref_id)
    ch = chave_criador(ref)
    crit = bib.ler("criadores", ch) if ch else None
    B, faltas = sinais_B(ref, crit)
    an = bib.ler("analises", ref_id) or {}
    C = an.get("conversao_hipoteses", [])
    for h in C:
        h.setdefault("status", "hipotese")
    if proprio:
        d = bib.ler("desempenho", ref_id)
        A = {"status": "verificado" if d else "indisponivel", "fonte": "analytics próprios",
             "seguidores_por_mil": (d or {}).get("ultimo", {}).get("seguidores_por_mil")}
    else:
        A = {"status": "indisponivel", "motivo": "referência externa: plataformas não publicam seguidores ganhos por vídeo"}
    # conclusão: só existe se houver dado A; com B+C vira "sinais + hipóteses"; sem nada, "evidência insuficiente"
    if A["status"] == "verificado":
        conclusao = "conversão medida (dado próprio)"
    elif len(B) >= 2 and C:
        conclusao = "sinais indiretos + hipóteses (não prova conversão)"
    else:
        conclusao = "evidência insuficiente para qualquer conclusão sobre conversão em seguidores"
    out = {"ref_id": ref_id, "calculado_em": agora(), "A_verificado": A, "B_sinais": B, "C_hipoteses": C,
           "dados_faltando": faltas, "conclusao": conclusao}
    bib.gravar("conversao", ref_id, out)
    bib.registrar("conversao", ref=ref_id, conclusao=conclusao, sinais=len(B), hipoteses=len(C))
    return out

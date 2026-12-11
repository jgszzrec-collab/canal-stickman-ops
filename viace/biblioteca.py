"""Biblioteca de inteligência persistente.

Arquivos JSON legíveis e versionados no git (um por entidade), mais um índice
de busca em SQLite FTS5 montado na hora a partir deles. O índice nunca é a
fonte da verdade: os JSON são.

inteligencia/
  referencias/<plataforma>-<id>.json   metadados, métricas com procedência, transcrição, outlier
  criadores/<plataforma>-<slug>.json    amostra de vídeos do criador (base de comparação)
  analises/<ref>.json                    engenharia reversa validada
  conversao/<ref>.json                   inteligência de conversão em seguidores (A/B/C)
  desempenho/<plataforma>-<id>.json      métricas próprias publicadas (snapshots)
  aprendizados/<data>.json               achados periódicos do canal
  historico.jsonl                        log de tudo que foi feito (buscas, falhas, mudanças)
"""
from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Iterator

from .campos import agora

RAIZ_PADRAO = Path(__file__).resolve().parent.parent / "inteligencia"
PASTAS = ("referencias", "criadores", "analises", "conversao", "desempenho", "aprendizados", "pedidos")


class Biblioteca:
    def __init__(self, raiz: str | os.PathLike | None = None):
        self.raiz = Path(raiz or os.environ.get("VIACE_RAIZ") or RAIZ_PADRAO)
        for p in PASTAS:
            (self.raiz / p).mkdir(parents=True, exist_ok=True)

    # ---------- arquivos ----------
    def _caminho(self, tipo: str, chave: str) -> Path:
        if tipo not in PASTAS:
            raise ValueError(tipo)
        return self.raiz / tipo / f"{chave}.json"

    def ler(self, tipo: str, chave: str) -> dict | None:
        p = self._caminho(tipo, chave)
        if not p.exists():
            return None
        return json.loads(p.read_text(encoding="utf-8"))

    def gravar(self, tipo: str, chave: str, dados: dict) -> Path:
        p = self._caminho(tipo, chave)
        tmp = p.with_suffix(".tmp")
        tmp.write_text(json.dumps(dados, ensure_ascii=False, indent=2, sort_keys=False) + "\n", encoding="utf-8")
        tmp.replace(p)
        return p

    def existe(self, tipo: str, chave: str) -> bool:
        return self._caminho(tipo, chave).exists()

    def listar(self, tipo: str) -> Iterator[dict]:
        for p in sorted((self.raiz / tipo).glob("*.json")):
            yield json.loads(p.read_text(encoding="utf-8"))

    # ---------- histórico ----------
    def registrar(self, evento: str, **dados) -> dict:
        linha = {"em": agora(), "evento": evento, **dados}
        with open(self.raiz / "historico.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps(linha, ensure_ascii=False) + "\n")
        return linha

    def historico(self, evento: str | None = None) -> list[dict]:
        p = self.raiz / "historico.jsonl"
        if not p.exists():
            return []
        linhas = [json.loads(x) for x in p.read_text(encoding="utf-8").splitlines() if x.strip()]
        return [l for l in linhas if evento is None or l["evento"] == evento]

    # ---------- referências com histórico de mudanças ----------
    def salvar_referencia(self, ref: dict) -> tuple[dict, str]:
        """Grava uma referência. Se já existe, mescla e guarda o que mudou.

        Devolve (referencia_final, 'nova' | 'atualizada' | 'duplicata').
        Um valor verificado nunca é trocado por um indisponível.
        """
        antiga = self.ler("referencias", ref["id"])
        if antiga is None:
            ref.setdefault("historico", [])
            self.gravar("referencias", ref["id"], ref)
            return ref, "nova"
        mudancas = []
        final = dict(antiga)
        for chave in ("titulo", "criador", "publicado_em", "duracao_s"):
            if chave in ref:
                novo, velho = ref[chave], antiga.get(chave)
                if _melhor(novo, velho):
                    mudancas.append({"campo": chave, "antes": velho, "depois": novo})
                    final[chave] = novo
        metricas = dict(antiga.get("metricas", {}))
        for k, novo in ref.get("metricas", {}).items():
            velho = metricas.get(k)
            if _melhor(novo, velho):
                mudancas.append({"campo": f"metricas.{k}", "antes": velho, "depois": novo})
                metricas[k] = novo
        final["metricas"] = metricas
        if ref.get("transcricao", {}).get("status") == "disponivel" and antiga.get("transcricao", {}).get("status") != "disponivel":
            final["transcricao"] = ref["transcricao"]
            mudancas.append({"campo": "transcricao", "antes": "indisponivel", "depois": "disponivel"})
        if ref.get("acesso", {}).get("status") == "ok" and antiga.get("acesso", {}).get("status") != "ok":
            final["acesso"] = ref["acesso"]
        origens = final.setdefault("origens", [antiga.get("origem")])
        if ref.get("origem") and ref["origem"] not in origens:
            origens.append(ref["origem"])
        for sub in ref.get("subcategorias", []):
            if sub not in final.setdefault("subcategorias", []):
                final["subcategorias"].append(sub)
        if not mudancas:
            self.gravar("referencias", ref["id"], final)
            return final, "duplicata"
        final["atualizado_em"] = agora()
        final.setdefault("historico", []).extend({"em": agora(), **m} for m in mudancas)
        self.gravar("referencias", ref["id"], final)
        return final, "atualizada"

    # ---------- busca ----------
    def indice(self) -> sqlite3.Connection:
        """Índice FTS5 em memória com cada insight (mecanismo) das análises,
        cada sinal de conversão e cada aprendizado do canal."""
        con = sqlite3.connect(":memory:")
        con.execute("CREATE VIRTUAL TABLE insights USING fts5(id UNINDEXED, tipo UNINDEXED, ref UNINDEXED, dimensao, nome, texto, tags, json UNINDEXED, tokenize='unicode61 remove_diacritics 2')")
        for item in self.insights():
            con.execute("INSERT INTO insights VALUES (?,?,?,?,?,?,?,?)", (
                item["id"], item["tipo"], item.get("ref", ""), item.get("dimensao", ""), item.get("nome", ""),
                item.get("texto", ""), " ".join(item.get("tags", [])), json.dumps(item, ensure_ascii=False)))
        return con

    def insights(self) -> Iterator[dict]:
        refs = {r["id"]: r for r in self.listar("referencias")}
        for an in self.listar("analises"):
            ref = refs.get(an["ref_id"], {})
            for dim, mecs in an.get("dimensoes", {}).items():
                for m in mecs:
                    yield {
                        "id": f"{an['ref_id']}#{m['id']}", "tipo": "mecanismo", "ref": an["ref_id"],
                        "categoria": ref.get("categoria"), "outlier": (ref.get("outlier") or {}).get("classe"),
                        "url": ref.get("url_canonica"), "titulo": (ref.get("titulo") or {}).get("valor"),
                        "dimensao": dim, "nome": m["nome"],
                        "texto": " ".join([m.get("descricao", ""), m.get("por_que_funciona", ""), m.get("principio_transferivel", "")]),
                        "tags": m.get("tags", []), "status": m["status"], "confianca": m["confianca"],
                        "mecanismo": m,
                    }
        for cv in self.listar("conversao"):
            for i, h in enumerate(cv.get("C_hipoteses", [])):
                yield {"id": f"{cv['ref_id']}#conv{i}", "tipo": "conversao", "ref": cv["ref_id"], "dimensao": "conversao",
                       "nome": h.get("nome", "hipótese de conversão"), "texto": h.get("hipotese", ""),
                       "tags": h.get("tags", []), "status": "hipotese", "confianca": h.get("confianca", "baixa"),
                       "url": refs.get(cv["ref_id"], {}).get("url_canonica"), "sinais_B": cv.get("B_sinais", [])}
        for ap in self.listar("aprendizados"):
            for i, a in enumerate(ap.get("achados", [])):
                yield {"id": f"{ap['id']}#{i}", "tipo": "aprendizado", "ref": "", "dimensao": a.get("dimensao", "canal"),
                       "nome": a["nome"], "texto": a["texto"], "tags": a.get("tags", []), "status": a["status"],
                       "confianca": a.get("confianca", "baixa"), "evidencia": a.get("evidencia")}

    def buscar(self, consulta: str, limite: int = 20, dimensao: str | None = None) -> list[dict]:
        con = self.indice()
        termos = [t for t in _tokens(consulta) if len(t) > 2]
        if not termos:
            linhas = con.execute("SELECT json FROM insights" + (" WHERE dimensao=?" if dimensao else ""),
                                 ((dimensao,) if dimensao else ())).fetchall()
            return [json.loads(l[0]) for l in linhas][:limite]
        q = " OR ".join(f'"{t}"' for t in termos)
        sql = "SELECT json, bm25(insights) FROM insights WHERE insights MATCH ?"
        args: list = [q]
        if dimensao:
            sql += " AND dimensao = ?"
            args.append(dimensao)
        sql += " ORDER BY bm25(insights) LIMIT ?"
        args.append(limite)
        out = []
        for j, score in con.execute(sql, args).fetchall():
            d = json.loads(j)
            d["relevancia"] = round(-score, 3)
            out.append(d)
        return out


def _tokens(s: str) -> list[str]:
    import re
    return re.findall(r"\w+", (s or "").lower())


def _melhor(novo: dict | None, velho: dict | None) -> bool:
    """O campo novo deve substituir o velho? Só se trouxer informação melhor ou mais nova."""
    if not isinstance(novo, dict):
        return False
    if not isinstance(velho, dict):
        return novo.get("status") != "indisponivel"
    if novo.get("status") == "indisponivel":
        return False
    ordem = {"verificado": 3, "estimado": 2, "inferido": 1, "indisponivel": 0}
    if ordem[novo["status"]] < ordem.get(velho.get("status"), 0):
        return False
    return novo.get("valor") != velho.get("valor")

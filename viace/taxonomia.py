"""Categorias de pesquisa e geração de consultas.

As sementes são pontos de partida de busca, não regras criativas. Elas giram
para não repetir a mesma consulta dentro da janela de descanso.
"""
from __future__ import annotations

import datetime as _dt
import itertools

# categoria -> subcategorias -> termos de busca (inglês e português)
CATEGORIAS: dict[str, dict[str, list[str]]] = {
    "terror": {
        "terror-narrado": ["horror story", "scary story narrated", "história de terror", "relato de terror"],
        "terror-animado": ["animated horror story", "horror animation short", "terror animado"],
        "terror-psicologico": ["psychological horror short", "terror psicológico curta"],
        "sobrenatural": ["supernatural story short", "ghost story short", "história sobrenatural"],
        "sobrevivencia": ["survival story animation", "survival horror short", "história de sobrevivência"],
        "misterio": ["mystery story short", "unsolved mystery story", "mistério história curta"],
        "regras": ["rules horror story", "if you see this rule horror", "regras de terror"],
    },
    "nao-terror": {
        "cinematografico": ["cinematic short story", "short film storytelling"],
        "emocional": ["emotional story short", "heartbreaking story animation", "história emocionante"],
        "reviravolta": ["plot twist story short", "twist ending short story", "final inesperado história"],
        "serie-curta": ["story part 1 shorts", "short series part 2", "parte 1 história"],
        "narrativa-transferivel": ["storytime animation", "what would you do pov animation", "history story short", "true story short"],
    },
}

MODIFICADORES = ["", "shorts", "pov"]


def subcategorias(categoria: str | None = None) -> list[tuple[str, str]]:
    cats = [categoria] if categoria else list(CATEGORIAS)
    listas = [[(c, s) for s in CATEGORIAS[c]] for c in cats]
    # intercala as categorias para a pesquisa não ficar só em terror
    return [x for grupo in itertools.zip_longest(*listas) for x in grupo if x]


def gerar_consultas(categoria: str | None, historico: list[dict], maximo: int = 6,
                    descanso_dias: int = 14, hoje: _dt.date | None = None) -> list[dict]:
    """Gera consultas variadas, pulando as que foram usadas nos últimos `descanso_dias`.

    Faz rodízio entre subcategorias para não concentrar a pesquisa num tema só.
    """
    hoje = hoje or _dt.date.today()
    recentes = set()
    for h in historico:
        try:
            quando = _dt.date.fromisoformat(h["em"][:10])
        except (KeyError, ValueError):
            continue
        if (hoje - quando).days < descanso_dias:
            recentes.add(h.get("consulta"))
    por_sub = []
    for cat, sub in subcategorias(categoria):
        cands = [
            {"categoria": cat, "subcategoria": sub, "consulta": f"{termo} {mod}".strip()}
            for termo in CATEGORIAS[cat][sub] for mod in MODIFICADORES
        ]
        por_sub.append([c for c in cands if c["consulta"] not in recentes])
    saida = []
    for grupo in itertools.zip_longest(*por_sub):
        for c in grupo:
            if c and len(saida) < maximo:
                saida.append(c)
    return saida

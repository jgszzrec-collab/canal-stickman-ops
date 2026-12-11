"""Motor de descoberta: gera consultas, coleta candidatos, tira duplicatas,
guarda metadados e registra tudo (inclusive falhas) no histórico.

Não analisa nada: só coleta. Análise fica em outliers.py e engenharia.py.
"""
from __future__ import annotations

from .adaptadores.base import Adaptador, FonteIndisponivel, Inacessivel, nova_referencia
from .biblioteca import Biblioteca
from .campos import valor
from .taxonomia import gerar_consultas
from .urls import identificar, ref_id, slug


def guardar(bib: Biblioteca, ref: dict) -> str:
    final, situacao = bib.salvar_referencia(ref)
    bib.registrar("referencia", ref=final["id"], situacao=situacao, origem=ref.get("origem", {}).get("tipo"),
                  acesso=final.get("acesso", {}).get("status"))
    return situacao


def registrar_inacessivel(bib: Biblioteca, url: str, erro: str, origem: dict, categoria="indefinida") -> str | None:
    if not identificar(url):
        bib.registrar("falha", url=url, erro=erro)
        return None
    ref = nova_referencia(url, origem, categoria, acesso={"status": "inacessivel", "erro": erro})
    guardar(bib, ref)
    return ref["id"]


def guardar_linha_de_base(bib: Biblioteca, plataforma: str, criador: dict, videos: list[dict], fonte: str,
                          extras: dict | None = None) -> str:
    """Guarda a amostra de vídeos de um criador (para comparar cada vídeo com o normal dele)."""
    chave = f"{plataforma}-{slug(criador.get('id') or criador.get('nome'))}"
    atual = bib.ler("criadores", chave) or {"id": chave, "plataforma": plataforma, "criador": criador, "amostras": []}
    amostra = {"fonte": fonte, "videos": []}
    for v in videos:
        amostra["videos"].append({
            "ref": v["id"], "titulo": valor(v.get("titulo")), "views": valor(v["metricas"].get("views")),
            "likes": valor(v["metricas"].get("likes")), "comentarios": valor(v["metricas"].get("comentarios")),
            "duracao_s": valor(v.get("duracao_s")), "publicado_em": valor(v.get("publicado_em")),
        })
    from .campos import agora
    amostra["obtido_em"] = agora()
    atual["amostras"].append(amostra)
    atual.update(extras or {})
    bib.gravar("criadores", chave, atual)
    bib.registrar("linha-de-base", criador=chave, n=len(videos), fonte=fonte)
    return chave


def chave_criador(ref: dict) -> str | None:
    c = valor(ref.get("criador"))
    if not c:
        return None
    return f"{ref['plataforma']}-{slug(c.get('id') or c.get('nome'))}"


def descobrir(bib: Biblioteca, adaptador: Adaptador, categoria: str | None = None, consultas: int = 3,
              por_consulta: int = 10, linha_de_base: bool = True) -> dict:
    """Roda uma rodada de descoberta automática. Devolve um resumo."""
    plano = gerar_consultas(categoria, bib.historico("consulta"), maximo=consultas)
    resumo = {"consultas": [], "novas": 0, "duplicatas": 0, "atualizadas": 0, "inacessiveis": 0, "erros": []}
    for c in plano:
        try:
            cands = adaptador.buscar(c["consulta"], por_consulta)
        except FonteIndisponivel as e:
            bib.registrar("consulta", consulta=c["consulta"], adaptador=adaptador.nome, status="falhou", erro=str(e))
            resumo["erros"].append(f"{c['consulta']}: {e}")
            break  # fonte fora: não adianta insistir nas próximas consultas
        bib.registrar("consulta", consulta=c["consulta"], adaptador=adaptador.nome, status="ok", candidatos=len(cands),
                      categoria=c["categoria"], subcategoria=c["subcategoria"])
        resumo["consultas"].append({**c, "candidatos": len(cands)})
        for cand in cands:
            ident = identificar(cand["url"])
            if ident and bib.existe("referencias", ref_id(*ident)) and not cand.get("forcar"):
                resumo["duplicatas"] += 1
                bib.registrar("referencia", ref=ref_id(*ident), situacao="duplicata", origem="automatica")
                continue
            origem = {"tipo": "automatica", "adaptador": adaptador.nome, "consulta": c["consulta"]}
            try:
                ref = adaptador.detalhes(cand["url"], origem, c["categoria"], [c["subcategoria"]])
            except Inacessivel as e:
                registrar_inacessivel(bib, cand["url"], str(e), origem, c["categoria"])
                resumo["inacessiveis"] += 1
                continue
            except FonteIndisponivel as e:
                resumo["erros"].append(str(e))
                return resumo
            sit = guardar(bib, ref)
            resumo["novas" if sit == "nova" else "atualizadas" if sit == "atualizada" else "duplicatas"] += 1
            if linha_de_base and hasattr(adaptador, "videos_do_criador"):
                cc = valor(ref.get("criador")) or {}
                chave = chave_criador(ref)
                if cc.get("id") and chave and not bib.existe("criadores", chave):
                    try:
                        vids = adaptador.videos_do_criador(cc["id"], 50)
                        extras = {}
                        if hasattr(adaptador, "criador"):
                            info = adaptador.criador(cc["id"])
                            extras = {k: info[k] for k in ("seguidores", "total_views", "total_videos") if k in info}
                        guardar_linha_de_base(bib, ref["plataforma"], cc, vids, adaptador.nome, extras)
                    except (Inacessivel, FonteIndisponivel) as e:
                        bib.registrar("linha-de-base", criador=chave, status="falhou", erro=str(e))
    return resumo

"""Adaptadores de fonte. Cada um só coleta; nenhum analisa.

Interface comum (ver base.Adaptador):
  buscar(consulta, limite) -> lista de candidatos {url, titulo?}
  detalhes(url)             -> referência normalizada (ou Inacessivel)
  videos_do_criador(criador_id, limite) -> amostra para a linha de base
"""

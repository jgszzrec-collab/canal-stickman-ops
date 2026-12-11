# VIACE — Viral Intelligence & Audience Conversion Engine

Extensão do sistema do canal, não substituição. Nenhum prompt do joao foi alterado; o roteirista ganhou só o passo 0 (ler o brief) e uma linha no `roteiro.md`.

Python 3.10+, só biblioteca padrão (sqlite3 com FTS5 para busca). Testes: `python -m unittest discover -s viace/testes -t .`

## 1. Auditoria do sistema existente (11/12/2026)

| Área | O que existia | Funcional ou só texto? |
|---|---|---|
| Roteiro | `agents/03-roteirista.md` + os dois prompts do joao; uma sessão do Claude lê e escreve `roteiro.md`/`narracao.md` | Funcional (agente = sessão + prompt) |
| Pesquisa | `agents/01-tendencias.md` manda usar busca na web e tokscript; `episodios/EP001/pauta.md` (PR 1) tem outliers feitos à mão | Só procedimento em prompt; nenhum código, nenhuma persistência |
| Outliers | Regra "priorize outliers em relação à média do canal" em `especialista-viral.md` | Só texto |
| Engenharia reversa | `agents/engenharia-reversa-estilo.md` (visual) e seções da pauta EP001 | Só texto, sem validação nem evidência rastreável |
| Retenção | `estudos/retencao/*.md`, agente 12 | Documentos com fontes; sem dados do canal |
| Métricas próprias | `agents/10-analista.md` (formato de relatório) | Só texto; nenhum importador, nenhum relatório gerado |
| Transcrição | Conector tokscript (MCP do Claude) | Funcional, mas fora do código: plano gratuito 5 transcrições/dia; listar vídeos de perfil exige Pro |
| Armazenamento | Arquivos `.md` por episódio | Sem biblioteca de referências |
| Pipeline de vídeo | `pipeline/` (Remotion), `scripts/voz.mjs`, `scripts/checar-planos.py` | Funcional; não tocado |

Conclusões: não havia módulo para reaproveitar (tudo de pesquisa era prompt), então não há duplicação. O tokscript é reaproveitado como fonte via importação. O que faltava: coleta automática, linha de base por criador, persistência, validação de análises, brief, importação de analytics.

## 2. Arquitetura

```
FONTES (só coletam)                       ANÁLISE (não coleta)                 CRIAÇÃO (não muda)
adaptadores/youtube_api.py  ─┐            outliers.py   (vs. normal do criador)
adaptadores/tokscript.py    ─┼─ descoberta.py ─► biblioteca.py ◄─ engenharia.py (pedido + validador)
adaptadores/manual.py       ─┘  (consultas,      (inteligencia/   conversao.py  (A / B / C)
taxonomia.py (rodízio)           dedup, falhas,    JSON + FTS5)    saturacao.py
                                 histórico)            │
                                                       ▼
                                                   brief.py ──► episodios/CURTO-xx/brief.md ──► 03-roteirista (passo 0)
                                                       ▲                                                │
                     desempenho.py (CSV Studio/TikTok/IG) ◄── roteiro.md "Mecanismos do brief usados" ◄─┘
                     └─► aprendizados (correlação, amostra mínima) ─► volta para a biblioteca
```

Toda métrica é um **campo com procedência**: `{valor, status: verificado|estimado|inferido|indisponivel, fonte, obtido_em}`. Indisponível nunca vira zero; verificado sem fonte é recusado.

## 3. Módulos

| Arquivo | Faz |
|---|---|
| `campos.py` | Campos com procedência; conversão numérica que separa vazio de zero |
| `urls.py` | Identifica YouTube/TikTok/Instagram em qualquer formato de URL (base da deduplicação) |
| `taxonomia.py` | 12 subcategorias (7 de terror, 5 de outros nichos), consultas em pt/en, rodízio de 14 dias |
| `adaptadores/youtube_api.py` | Busca, metadados, canal e uploads (linha de base) pela YouTube Data API v3, com retry e controle de cota |
| `adaptadores/tokscript.py` | Importa JSON salvo das ferramentas do tokscript (vídeo, biblioteca, listas de perfil) |
| `adaptadores/manual.py` | Referência enviada à mão; números só com `--fonte` ou `--estimado` |
| `descoberta.py` | Rodada de descoberta: consultas → candidatos → dedup → metadados → linha de base; falhas e inacessíveis registrados |
| `outliers.py` | Razão vs. mediana do criador (mesmo formato), z robusto em log, percentil, idade, engajamento relativo; base agregada com confiança baixa; raciocínio guardado |
| `transcricao.py` | WEBVTT → palavras/min, pausas, linhas isoladas (revelações), contadores, eco abertura/final, pessoa da narração |
| `engenharia.py` | Pedido de análise (7 dimensões, 16 elementos) + validador (evidência existe na transcrição, anti-cópia de 7 palavras, citação ≤ 25 palavras, visual só se viu o vídeo, status × confiança) |
| `conversao.py` | A verificado (só nossos vídeos), B sinais (série, assinatura, personagem recorrente, chamada para continuar, seguidores/mil views do canal), C hipóteses |
| `biblioteca.py` | JSON por entidade + histórico de mudanças + `historico.jsonl` + busca FTS5 |
| `saturacao.py` | Tropos já usados nas narrações do canal, mecanismos repetidos nos briefs, tags comuns no nicho |
| `brief.py` | Brief de 10 seções com pontuação por evidência, diversidade de referências, anti-padrões e penalidade para o que é saturado |
| `desempenho.py` | Importa CSV (colunas em pt/en), seguidores por mil views por plataforma, liga vídeo → episódio → brief/roteiro, comparações com amostra mínima |

## 4. Comandos

```bash
python -m viace status
python -m viace consultas --categoria terror            # próximas buscas (rodízio)
YOUTUBE_API_KEY=... python -m viace descobrir --consultas 3 --por-consulta 10
python -m viace importar-tokscript inteligencia/brutos/x.json --categoria nao-terror --sub reviravolta
python -m viace importar-tokscript lista-do-criador.json --como-linha-de-base
python -m viace enviar https://youtu.be/ID --nota "vi no feed" --categoria terror --views 120000 --fonte "print do joao"
python -m viace criador youtube "Nome do canal" --total-views N --total-videos N --fonte "vidIQ, data"
python -m viace outliers
python -m viace preparar-analise youtube-ID       # escreve inteligencia/pedidos/youtube-ID.md
python -m viace registrar-analise analise.json    # recusa se a evidência não bater
python -m viace conversao youtube-ID [--proprio]
python -m viace buscar "inversão ameaça"
python -m viace brief CURTO-04 --pedido "ideia" --subgenero psicologico
python -m viace desempenho-importar export.csv --plataforma youtube [--episodio CURTO-04]
python -m viace desempenho-relatorio --saida relatorios/2026-12-15.md
python -m viace saturacao
```

Parâmetros de outlier (em `outliers.py`, relativos ao criador): mínimo 5 vídeos comparáveis; outlier = 2,5x a mediana e z ≥ 1,5; forte = 5x e z ≥ 2. Não há corte absoluto de views.

## 5. Limitações das fontes
- **YouTube Data API:** precisa de chave (não configurada ainda). Busca custa 100 de 10.000 unidades/dia (≈ 90 buscas). Não expõe compartilhamentos nem retenção de vídeos de terceiros.
- **tokscript:** conector do Claude, não API chamável do código; a sessão salva o JSON e importa. Plano gratuito: 5 transcrições/dia; listar vídeos de um perfil exige Pro, então a linha de base de TikTok/Instagram depende de upgrade ou de totais do canal. `publish_date` da biblioteca é data de coleta. Instagram nunca traz compartilhamentos.
- **TikTok e Instagram:** sem busca automática (não há API pública de busca acessível daqui); entram por tokscript ou envio manual.
- **Seguidores por vídeo:** nenhuma plataforma publica para vídeos de terceiros. Conversão verificada só existe nos nossos exports.
- **Rede deste ambiente:** downloads de export do tokscript (r2.dev) são bloqueados; use `get_stored_video` ou peça para liberar o host.

## 6. Limitações técnicas restantes
- A engenharia reversa precisa de uma sessão do Claude para escrever a análise; o código prepara, valida e guarda, mas não interpreta sozinho.
- Sem análise de imagem: a dimensão visual só é preenchida quando o analista assistir ao vídeo.
- Linha de base com totais do canal é estimativa (média puxada por picos, formatos misturados).
- Correlações do desempenho exigem ao menos 3 vídeos por grupo, por plataforma; com poucos vídeos o relatório só descreve.

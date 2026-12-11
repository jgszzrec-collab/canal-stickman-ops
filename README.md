# canal-stickman-ops

Operação multiagente do canal dark de histórias narradas (suspense, terror, sobrevivência) com animação stickman, em pt-BR.

Blueprint: https://claude.ai/artifact/XckfuMxTcSBoruDhcjTPNT

## Como funciona

- `agents/especialista-viral.md` é a persona-base de todos os agentes (texto do joao). Cada prompt de agente diz qual competência dela usa.
- `agents/biblia-do-canal.md` define tom, visual, formato incidente e limites.
- `agents/guia-direcao-e-retencao.md` define enquadramentos, construção de cena, hooks visuais e ritmo, e documenta o motor de animação v2.

- Cada agente tem um prompt em `agents/`. Uma sessão do Claude (thread do projeto) assume um agente, lê o prompt e trabalha num episódio.
- Cada episódio tem uma pasta `episodios/EPxxx/`. Cada agente entrega UM arquivo nessa pasta por pull request.
- O joao aprova dando merge. O merge libera o próximo agente (ver `agents/00-gestor.md`).

## Fluxo de um episódio

> **Regra fixa:** cenário sempre 3D (desenhado em código), personagens sempre 2D.
> Núcleo de produção: **roteirista → narrador-voz → criador de cenário → animador → editor**, com o **estrategista de retenção** planejando antes e o **diretor de qualidade** aprovando cada etapa (nenhum vídeo sai com média abaixo de 8). O cenário 3D pode ser feito em paralelo com a voz, porque só depende do roteiro.

| Etapa | Agente | Entrega em `episodios/EPxxx/` |
|---|---|---|
| 1 | 01-tendencias | `pauta.md` |
| 2 | 02-historia | `argumento.md` |
| 3 | 03-roteirista (prompts: `roteirista-shorts-master.md` + `roteirista-viral-growth.md`) | `roteiro.md` (identidade, roteiro, validação, notas virais), `narracao.md`; vídeo só depois da aprovação do joao |
| 4 | 04-criador-de-cenario (3D em código) | `cenarios.json`, `biblioteca/cenarios3d/*.tsx` |
| 5 | 05-narrador-voz (voz por código, "Sombra grave") | `audio/seq-N.wav`, `audio/timestamps.json` |
| 6 | 06-animador (personagens 2D) | `storyboard.json`, `pipeline/src/episodios/EPxxx.tsx`, `render/longo.mp4` |
| 7 | 07-editor | `render/final.mp4`, `render/short-1..3.mp4`, `render/legendas.srt` |
| 8 | 08-seo-thumbnail | `publicacao.md`, `thumbs/*.png` |
| 9 | 09-publicacao | link do vídeo em `publicacao.md` |
| 10 | 10-analista | `relatorios/AAAA-MM-DD.md` |
| contínuo | 11-diretor-de-qualidade (portão entre etapas) | `estudos/qualidade/EPxxx-auditoria.md` |
| contínuo | 13-inteligencia-viral (VIACE: descoberta, outliers, engenharia reversa, conversão, brief, desempenho) | `inteligencia/`, `episodios/EPxxx/brief.md` |
| contínuo | 12-estrategista-de-retencao (antes do roteiro e depois da publicação) | `estudos/retencao/playbook.md`, `mapa-EPxxx.md`, `experimentos.md` |

Aprovações do joao: depois de `pauta.md`, de `roteiro.md` e de `publicacao.md`.

## Inteligência viral (VIACE)

Pesquisa de referências e aprendizado com os próprios números, separados da criação. Código em `viace/`, dados em `inteligencia/`, manual em `viace/README.md`. Antes de cada roteiro: `python -m viace brief CURTO-xx --pedido "<ideia>"`. Testes: `python -m unittest discover -s viace/testes -t .`

## Pipeline

```bash
cd pipeline && npm install
npm run studio          # pré-visualização no navegador
npm run render -- EP001 Longo   # ou Short; em máquina sem internet para baixar o Chrome, use REMOTION_BROWSER=/caminho/do/chrome-headless-shell
```

Voz: `ELEVENLABS_API_KEY=... node scripts/voz.mjs episodios/EP001` (a chave nunca vai para o repositório).

## Regras do canal

Ver `agents/biblia-do-canal.md`. Todo agente segue.

## Banco de Rostos

https://claude.ai/artifact/DVfJPLAwPvt3iXG7UiDHiJ (detalhes em `pipeline/src/biblioteca/CATALOGO.md`).

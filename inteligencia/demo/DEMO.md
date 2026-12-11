# Demonstração: da pesquisa ao roteiro (11/12/2026)

> **Demonstração, não é episódio.** Nada aqui vai para produção sem o joao aprovar um roteiro de verdade em `episodios/`.

Todos os números abaixo são reais (tokscript e vidIQ, com fonte em cada arquivo). Nada foi preenchido à mão sem fonte.

## 1. Coleta (tokscript, sem gastar cota)
```
get_stored_video(url=https://www.youtube.com/watch?v=2NAnqJRDrAQ)  -> inteligencia/brutos/tokscript-stored-2NAnqJRDrAQ.json
get_stored_video(url=https://www.youtube.com/watch?v=Yex7iHPv9rY)  -> inteligencia/brutos/tokscript-stored-Yex7iHPv9rY.json
python -m viace importar-tokscript inteligencia/brutos/tokscript-stored-2NAnqJRDrAQ.json --categoria terror   # nova
python -m viace importar-tokscript inteligencia/brutos/tokscript-stored-Yex7iHPv9rY.json --categoria terror   # nova
python -m viace importar-tokscript inteligencia/brutos/tokscript-stored-2NAnqJRDrAQ.json --categoria terror   # duplicata
```
A data de publicação ficou **indisponível** nos dois: o `publish_date` da biblioteca do tokscript é a data em que o vídeo foi salvo lá, não a de publicação.

## 2. Outliers
```
python -m viace criador youtube "King Trollge" --total-views 17276251 --total-videos 118 --fonte "vidIQ, 07/12/2026"
python -m viace outliers
youtube-2NAnqJRDrAQ: indeterminado   (sem linha de base do Kaylart: 3,18 mi de views sozinhos não provam nada)
youtube-Yex7iHPv9rY: provavel-outlier (confiança baixa; 7,9x a média estimada pelos totais do canal)
```

## 3. Engenharia reversa (Kaylart)
`python -m viace preparar-analise youtube-2NAnqJRDrAQ` mediu: 161 palavras/min, narração em 1ª pessoa, uma única linha curta isolada ("guy in your car") em 60% do vídeo, seguida da maior pausa (10,5 s). A análise (`brutos/analise-youtube-2NAnqJRDrAQ.json`) foi aceita pelo validador com 8 mecanismos; a dimensão visual ficou registrada como não observável (só transcrição).

## 4. Conversão
Os dois: "evidência insuficiente para qualquer conclusão sobre conversão em seguidores". Nível A indisponível (referência externa), sem títulos suficientes do criador para ler série ou assinatura.

## 5. Brief
`python -m viace brief DEMO --pedido "terror doméstico, alguém usa a casa enquanto o protagonista está fora, posto ou rotina noturna" --subgenero psicologico --destino inteligencia/demo` → `brief.md` com 8 mecanismos, 2 fraquezas a evitar (abertura com contexto, final explicado) e os tropos já usados no canal (`tres-da-manha` saturado em CURTO-01 e CURTO-03).

## 6. Roteirista (demonstração da narração, 126 palavras, ~55 s, 3ª pessoa)
Mecanismos do brief usados: youtube-2NAnqJRDrAQ#inversao-da-ameaca, youtube-2NAnqJRDrAQ#regra-de-cuidado-plantada, youtube-2NAnqJRDrAQ#irritacao-vira-medo, youtube-2NAnqJRDrAQ#revelacao-isolada-por-silencio

> Fazia uma semana que o vizinho da frente passava bilhetes por baixo da porta da Lúcia. Sempre o mesmo pedido: não durma de janela aberta. Ela achava que era cantada. Rasgava sem ler duas vezes. Na sexta, o bilhete veio com uma foto: a janela dela, vista de fora, de madrugada. Lúcia atravessou o corredor decidida a acabar com aquilo. O vizinho abriu a porta pálido, com o celular na mão, e não deixou ela falar. Mostrou outra foto, tirada da janela dele naquela mesma noite. A janela da Lúcia, aberta. E, sentado na beirada da cama dela, alguém de costas, esperando. Ela olhou para o próprio apartamento, do outro lado do corredor. A porta estava encostada. Ela tinha trancado. Ela tinha certeza que tinha trancado.

O que veio do brief é só o **princípio** (a suspeita cai sobre quem tenta avisar; o perigo está no lugar seguro; irritação antes do medo; final curto sem explicação). Lugar, personagens, objeto (bilhetes, foto) e desfecho são novos. Evitou "três da manhã", batida na porta e câmera gravando, que o brief marcou como já usados.

## 7. Desempenho
Ainda não há vídeo publicado com brief. O ciclo completo (CSV do Studio → seguidores por mil views → ligação com os mecanismos declarados no roteiro → aprendizado só com amostra mínima) está coberto pelo teste `TestPipelineCompleto` em `viace/testes/test_viace.py`.

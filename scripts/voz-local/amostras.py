import time, torch, torchaudio as ta, os
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
torch.manual_seed(7)
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu")
V=[
 ("01-sombra-grave","faber-grave",0.45,0.35,"Ninguém sabe quem construiu aquela casa. Mas todo mundo que passou uma noite lá voltou dizendo a mesma coisa... que alguém chamou o nome deles do porão."),
 ("02-narrador-calmo","faber-medium",0.4,0.4,"Eu tinha dezessete anos quando encontrei a fita. Estava escrito só uma data, à caneta. A data do dia seguinte."),
 ("03-jovem-tenso","cadu-medium",0.7,0.5,"Eu desliguei a lanterna e prendi a respiração. Os passos pararam do outro lado da porta. E então, bem devagar, a maçaneta começou a girar."),
 ("04-homem-comum","jeff-medium",0.5,0.45,"O vigia da noite me avisou no primeiro dia: se o elevador parar no subsolo três, não sai. Eu ri. O prédio só tem dois subsolos."),
 ("05-investigador","edresson-low",0.45,0.4,"O relatório da polícia dizia que a família tinha ido embora com pressa. Mas a mesa ainda estava posta. E o café, ainda quente."),
 ("06-confidente","pm_alex",0.5,0.4,"Eu nunca contei isso pra ninguém. Na estrada para a serra, tem uma placa que não aparece em nenhum mapa. E eu já passei por ela duas vezes."),
 ("07-velho-da-serra","pm_santa",0.55,0.35,"Meu avô dizia que, quando a mata fica em silêncio, é porque alguma coisa está escutando. Naquela noite, até o vento parou."),
 ("08-mulher-serena","helena-medium",0.45,0.4,"A babá eletrônica chiou às três da manhã. Do outro lado, uma voz baixinha cantava a música de ninar. Mas o quarto do bebê estava vazio."),
 ("09-sussurro","pf_dora",0.6,0.4,"Eu escutei alguém chorando no apartamento ao lado. Bati na parede pra perguntar se estava tudo bem. E alguém bateu de volta... do meu lado da parede."),
 ("10-mulher-misteriosa","dora-grave",0.4,0.35,"Existe uma regra no hospital que ninguém escreve. Se o telefone do quarto quarenta e dois tocar, você não atende. Aquele quarto está fechado há vinte anos."),
]
os.makedirs("amostras",exist_ok=True)
for nome,ref,ex,cfg,txt in V:
    t=time.time()
    w=m.generate(txt,language_id="pt",audio_prompt_path=f"ref/{ref}.wav",exaggeration=ex,cfg_weight=cfg,temperature=0.7)
    ta.save(f"amostras/{nome}.wav",w,m.sr); print(nome, round(w.shape[-1]/m.sr,1),"s", round(time.time()-t),"s gen",flush=True)

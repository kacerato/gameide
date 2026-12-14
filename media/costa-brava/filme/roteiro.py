from nucleo import *
from locutor import roteiro,tempo,titulo,file,voice
from functools import lru_cache
import textwrap
FPS=30
G=dict(zip('AMF',GAMES))
CARTAZ={'sol':'Cartazes/Asfalto-Quente.png','agua':'Cartazes/Mare-Oculta.png','noite':'Cartazes/Frequencia-Pirata.png','capa':'Costa-Brava.png'}
VIDEO={t:L/i/'gameplay.mp4' for t,i in G.items()}
VIDEO['drone']=L/'drone.mp4'
OUT={'costa':'Costa-Brava-GameIDE','chamada':'Costa-Brava-Teaser'}
def destino(script,ext):return E/(OUT[script]+'.'+ext)
@lru_cache(None)
def tomada(k):return json.loads((L/'tomadas'/k/'take.json').read_text())
def trecho(k):
    is_parts=k.split(':')
    name=is_parts[0]
    if name in CARTAZ or name=='triplo':return name,0,1
    if len(is_parts)==3:return name,float(is_parts[1]),float(is_parts[2])
    if name=='drone':return name,.19,9.82
    r=tomada(name)
    return name,.025,r['length']-.04
def eventos(script):
    sequencia=[]
    voz=[]
    capitulos=[]
    frame=0
    especial=script=='chamada'
    for key,code,text,cap,chapter in roteiro(script):
        if chapter:capitulos.append([frame,chapter])
        secs=tempo(text)
        skip=text.startswith('~')
        partes=[trecho(k) for k in code.split()]
        pre=.19 if especial else .27
        rest=.24 if especial else .38
        if not frame:pre=.47
        if key in ['a14','m9','f7','a9','m4','m13','a19']:rest+=.42
        if key in ['a22','m18','f17','m16','x2']:rest+=1.20
        if key in ['x3','fim']:rest+=2.25
        if key=='m6':rest=1.55
        if key=='a7':pre=1.12;rest=1.06
        duration=round((secs+(0 if skip else pre+rest))*FPS)
        if not especial:
            pisos={'a6':4,'a7':6.6,'a9':5.8,'a14':6.65,'m3':6.6,'m5':6.57,'m7':5.1,'m9':8.6,'f4':6.35,'f5':7.9,'f7':5.1,'h6':2.96,'x1':4.7}
            length=sum((end-ini) for nm,ini,end in partes if nm in 'AMF')
            duration=max(duration,round(max(length/1.28,pisos.get(key,0))*FPS))
        if not skip:
            voz.append((frame+round(pre*FPS),round(secs*FPS),text,key))
        pesos={'a14':[.45,.55],'m9':[.31,.33,.36],'f5':[.36,.64],'f7':[.43,.57],'m3':[.4,.6]}.get(key,[1/len(partes)]*len(partes))
        assert len(pesos)==len(partes)
        for j,take in enumerate(partes):
            lo=round(duration*sum(pesos[:j]));hi=round(duration*sum(pesos[:j+1]))
            sequencia.append((frame+lo,hi-lo,take,key,cap))
        frame+=duration
    return sequencia,voz,capitulos,frame
def srtTime(f):
    n=round(1000*f/FPS)
    return f'{n//3600000:02}:{n//60000%60:02}:{n//1000%60:02},{n%1000:03}'
def fmt(t):return f'{int(t//60):02}:{int(t%60):02}'
def fator(nome):
    if nome in VIDEO or nome=='rua_certa' or nome.endswith(('_previa','_anim','_logica','_rodar','_rua','_som')):return 1
    return 1.15
PAUSA_SONAR=33
def frases(s):
    def nota(i):
        left=s[:i]
        palavra=left.rsplit(' ',1)[-1].lower()
        weak=palavra in 'o a os as ao no na pra e se mas do pelo um uma de pro com por'.split()
        fim=left[-1] in '.?!'
        return abs(i-len(s)/2)+weak*8-fim*13-(left.endswith(','))*6
    if len(s)<=31:return [s]
    pontos=[m.start() for m in re.finditer(' ',s)]
    curtos=[i for i in pontos if max(i,len(s)-i-1)<=31]
    if curtos:
        i=min(curtos,key=nota)
        return [s[:i]+'\n'+s[i+1:]]
    i=min([i for i in pontos if min(i,len(s)-1-i)>=20],key=nota)
    return frases(s[:i])+frases(s[i+1:])
def material(script):
    seq,v,cap,n=eventos(script)
    out=[]
    for pos,dur,t,k in v:
        partes=frases(titulo(t))
        if k=="m6":dur+=PAUSA_SONAR
        total=sum(map(len,partes));u=0
        for s in partes:
            start=round(pos+dur*u/total)
            u+=len(s)
            end=round(pos+dur*u/total)
            out.append(f'{len(out)+1}\n{srtTime(start)} --> {srtTime(end-0.1)}\n{s}\n')
    destino(script,'pt-BR.srt').write_text('\n'.join(out),encoding='utf8')
    title='Criei três jogos de mundo aberto em 2D com a mesma dupla | Costa Brava na GameIDE' if script=='costa' else 'Pra salvar esse cinema, você iria de carro, de lancha ou pelo telhado? #Shorts'
    desc='Iara e Davi têm um problema. A Vértice quer demolir o Cine Coral. A gente vai montar três versões dessa história na GameIDE e explorar Porto Coral pelas ruas, pelos canais e por cima dos prédios.' if script=='costa' else 'Três caminhos pra salvar o Cine Coral. Em Costa Brava, Iara e Davi dirigem pela orla, mergulham atrás de um filme e levam a denúncia até a torre de rádio.'
    if script=='costa':
        missao={'a15':'Pela avenida até a marina','m10':'O naufrágio e a volta ao Cine Coral','f8':'Nos telhados de Porto Coral'}
        trechos=cap+[[pos,missao[k]] for pos,dur,take,k,c in seq if k in missao]
        desc+='\n\n'+'\n'.join(fmt(pos/30)+' '+s for pos,s in sorted(trechos))
        desc+='\n\nA oficina inclui os três jogos, os arquivos de arte e som e os testes de carro, sonar e drone. Para jogar, use Importar na tela inicial da GameIDE e escolha um dos ZIPs da pasta Projetos.'
    desc+='\n\nJogos originais em LÖVE, Solar2D e MonoGame. Gravação da interface da GameIDE e de partidas reais. Narração sintética em português brasileiro. Ilustrações de capa geradas por IA.\n\n#GameIDE #CostaBrava #GameDev #PixelArt\n'
    destino(script,'txt').write_text(title+'\n\n'+desc,encoding='utf8')
    save(dict(cenas=seq,duracao=n/FPS,capitulos=cap,legendas=len(out)),L/(script+'.json'))
    print(script,len(seq),n,len(out),n/FPS)
if __name__=='__main__':
    for sc in sys.argv[1:]:material(sc)

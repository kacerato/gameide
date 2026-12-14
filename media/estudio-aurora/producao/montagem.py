from arte import *
from bisect import bisect_right
import time
def ease(x):x=max(0,min(1,x));return x*x*(3-2*x)
def lerp(a,b,p):return a*(1-p)+b*p
def crop(img,x,y,w,h,tw=1920,th=1080,near=False):
    ih,iw=img.shape[:2]
    w=min(w,iw);h=min(h,ih)
    x=round(max(0,min(iw-w,x)));y=round(max(0,min(ih-h,y)))
    return cv2.resize(img[y:y+round(h),x:x+round(w)],(tw,th),interpolation=cv2.INTER_NEAREST if near else cv2.INTER_LINEAR)
def zoom(img,ratio,x=.5,y=.5):
    if ratio<=1.001:return img
    h,w=img.shape[:2]
    return crop(img,(x-.5/ratio)*w,(y-.5/ratio)*h,w/ratio,h/ratio,w,h)
def focus(name,info,t):
    es=info['events']
    if not es:return .5,.5,None
    i=bisect_right([e[0] for e in es],t)
    old=es[max(0,i-1)]
    new=es[min(i,len(es)-1)]
    p=ease(1-(new[0]-t)/max(.001,min(.45,new[0]-old[0])))
    if new[3]=='drag':p=min(1,max(0,1-(new[0]-t)/max(.001,new[0]-old[0])))
    x,y=lerp(old[1],new[1],p),lerp(old[2],new[2],p)
    return x/info['width'],y/info['height'],old
def pointer(img,name,info,t):
    if name=='partida':return img
    x,y,ev=focus(name,info,t)
    if ev is None or not (0<=x<=1 and 0<=y<=1):return img
    dt=t-ev[0]
    active=ev[3] in ('down','drag')
    if dt>1.2 and not active:return img
    img=img.copy()
    h,w=img.shape[:2];x=round(x*w);y=round(y*h)
    color=(199,249,100) if name not in ['arrastar','desenhar'] else (90,204,255)
    alpha=ease(.5+dt*4) if dt<0 else (1 if active else ease((1.2-dt)/.56))
    if alpha<.01:return img
    u,v=max(x-52,0),max(y-52,0)
    box=img[v:y+53,u:x+53]
    part=box.copy()
    if 0<=dt<.48 and not active:
        cv2.circle(part,(x-u,y-v),round(11+34*ease(dt/.48)),color,max(1,round(5-8*dt)),cv2.LINE_AA)
    cv2.circle(part,(x-u,y-v),16,(31,21,13),-1,cv2.LINE_AA)
    cv2.circle(part,(x-u,y-v),13,(245,248,255),-1,cv2.LINE_AA)
    cv2.circle(part,(x-u,y-v),9,color if dt<.24 or active else (73,51,34),-1,cv2.LINE_AA)
    cv2.addWeighted(part,alpha,box,1-alpha,0,box)
    return img
class Footage:
    def __init__(self,n):
        self.name=n;self.frame=None;self.prev=-1;self.movie=n in ['t','m','o']
        if self.movie:self.v=cv2.VideoCapture(str(video(n)),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,2])
        else:self.info=meta(n)
    def read(self,t,dot=True):
        if self.movie:
            pos=min(int(t*30),int(self.v.get(cv2.CAP_PROP_FRAME_COUNT))-1)
            if self.prev<0 or pos<self.prev:
                self.v.set(cv2.CAP_PROP_POS_FRAMES,pos);self.prev=pos-1
            while self.prev<pos:
                assert self.v.grab()
                self.prev+=1
                if self.prev==pos:
                    ok,self.frame=self.v.retrieve()
                    assert ok
            return self.frame
        j=max(0,bisect_right(self.info['frames'],t)-1)
        if j!=self.prev:
            source=L/'tomadas'/self.name
            # During surface changes Chromium may supply a transient CSS-sized frame.
            # Keep the closest full-resolution capture instead.
            for idx in (j,j-1,j+1,j-2,j+2):
                if idx<0 or idx>=len(self.info['frames']):continue
                frame=cv2.imread(str(source/f'{idx:05}.jpg'))
                if frame is not None and frame.shape[:2]==(1080,1920):break
            assert frame.shape[:2]==(1080,1920), (self.name,j)
            self.frame=frame;self.prev=j
        return pointer(self.frame,self.name,self.info,t) if dot else self.frame
    def finish(self):
        if self.movie:self.v.release()
@cache
def tag(s,color):
    fs=46 if len(s)<=23 else 42
    width=min(int(face(fs).getlength(s))+100,1020)
    im=Image.new('RGB',(width,90),INK)
    d=ImageDraw.Draw(im)
    d.rectangle((0,0,10,89),color)
    txt(im,40,42,s,fs,SNOW,False,'lm',width-65)
    return bgr(im)
def label(img,s,t,dur,color,top=False,right=False):
    mix=ease(t/.28)*ease((min(dur,3.5)-t)/.29)
    if mix<=0 or not s:return img
    stamp=tag(s,color)
    h,w=stamp.shape[:2]
    y=round(92 if top else 918)
    x=1920-w-78 if right else 78
    ww=round(w*mix)
    if ww<1:return img
    out=img.copy()
    if right:out[y:y+h,x+w-ww:x+w]=stamp[:,:ww]
    else:out[y:y+h,x:x+ww]=stamp[:,w-ww:]
    return out
target={
'criar':(1.20,.5,.48),'configurar':(1.32,.5,.52),'importar':(1.02,.46,.52),'galeria':(1.12,.45,.4),
'pixels':(1.26,.5,.46),'animar':(1.42,.49,.40),'cadencia':(1.17,.5,.5),'atlas':(1.3,.48,.5),
'cardume':(1.31,.49,.41),'abelha':(1.38,.49,.4),'desenhar':(1.35,.5,.55),'tipo':(1.0,.45,.44),
'mapa':(1.05,.55,.53),'pintar':(1.05,.45,.51),'objetos':(1.05,.53,.5),
'montar':(1.36,.49,.52),'colisor':(1.13,.49,.52),'cenas':(1.15,.5,.5),'aparelho':(1.17,.48,.47),
'git':(1.14,.4,.44),'linha':(1.23,.4,.4),'perfil':(1.15,.48,.44),'depurar':(1.25,.4,.4),
'docs':(1.19,.41,.449),'buscar':(1.16,.496,.44),'exemplo':(1.16,.51,.5),'assistente':(1.17,.5,.54),
'pacote':(1.33,.5,.437),'arrastar':(1.20,.54,.52),'espuma':(1.035,.485,.5),'remoto':(1.14,.5,.54),
'build':(1.16,.49,.51),'controles':(1.18,.5,.504),'executar':(1.18,.5,.53),'comunidade':(1.17,.45,.41),
'seguir':(1.22,.409,.49),'onda':(1.06,.5,.48),'debug':(1.2,.417,.39),'tipografia':(1.16,.42,.43)
}
def ui(img,name,r,mode):
    if name in ('cliente','abrirt','abrirm','abriro','commit','git','pintar','mapa','importar','reabrir','tipo','perfil','onda','comunidade','extensoes','ajustes','assistente','shader','aparelho','buscar','remoto','objetos','controles','problemas','gamepad'):return img
    if mode=='full':
        return crop(img,269,189,1381,777)
    if name.startswith('etapa'):z,x,y=1.37,.385,.38
    elif name.startswith('rodar') or name=='partida':z,x,y=1.14,.5,.53
    else:z,x,y=target.get(name,(1.066,.49,.50))
    if name in ['desenhar','pintar','mapa','objetos','cardume','espuma','montar','aparelho','animar','galeria','executar','abelha','pixels','tipo','cadencia','arrastar','atlas','exemplo','cenas'] or name.startswith('rodar'):
        scale=ease((r-.22)/.43)
    else:scale=ease(r/.69)
    if name in ['desenhar','pintar','objetos','cadencia','cardume','mapa','animar','atlas']:scale*=ease((1.04-r)/.25)
    return zoom(img,1+(z-1)*scale,x,y)
snippets={
'load':(0,8,'Carregar as imagens','love.load'),'rua':(0,8,'Ordem de desenho','rua()'),'chao':(0,7,'Uma telha de cada vez','rua()'),
'draw':(0,5,'Escala da janela','love.draw'),'poses':(0,6,'Recorte da corrida','prepararGato()'),'correr':(0,5,'Troca de poses','desenharGato()'),
'pulo':(0,2,'Contato com o chão','saltar()'),'fisica':(0,4,'O arco do salto','gravidade(dt)'),'teclas':(0,5,'Três formas de saltar','saltar()'),
'dt':(0,3,'Tempo entre quadros','love.update'),'sons':(0,4,'Som de coleta','prepararNotas()'),'regras':(0,10,'Condição de acerto','atualizarNotas(dt)'),
'contador':(0,3,'Intervalo entre notas','atualizarNotas(dt)'),'placar':(4,11,'Feedback de cada nota','desenharNotas()'),
'efeito':(0,6,'Faíscas','desenharNotas()'),'repetir':(0,6,'Reiniciar a partida','saltar()')}
def explanation(name,info,label,cap):
    key=name[3:]
    a,b,title,func=snippets[key]
    im=grid(1920,1080)
    d=ImageDraw.Draw(im)
    brand(im,68,54,.87)
    txt(im,1815,108,'PRIMEIRO COMPASSO   /   '+str(cap).zfill(2),34,AMBER,True,'rm')
    txt(im,80,202,title,78)
    txt(im,82,336,'main.lua    /    '+func,32,MINT,True)
    card(d,70,420,1200,533,'#191E30',9)
    x,y,ww,hh=1266,429,575,324
    card(d,x-5,y-5,ww+10,hh+10,AMBER,4)
    txt(im,x,817,label,49,AMBER,False,'lt',ww)
    extra={'poses':'8 recortes de 32 × 32','chao':'16 px por telha','rua':'Céu • Morros • Vila','correr':'tempo × 13  →  0…7','fisica':'y = 145 no chão','load':'960 × 540 px','draw':'3 × 3 px por ponto','pulo':'y == 145','regras':'| x − 57 | < 17','contador':'distância ÷ velocidade','teclas':'saltar()','sons':'nota.wav','repetir':'pontos = 0','dt':'tempo = tempo + dt','placar':'6 acertos para vencer','efeito':'0,36 segundo'}[key]
    txt(im,x,899,extra,32,'#C9D1E7',True,'lt',ww)
    out=bgr(im)
    # Magnify the actual editor pixels. Keep a system of marks outside the code.
    top=354 if key=='draw' else 159 if key=='chao' else 153
    lo=max(a,0);hi=b
    rh=21.6;srcx=18
    sy=top+lo*rh-4
    actual_h=(hi-lo+1)*rh+8
    width={'poses':546,'rua':487,'placar':572,'correr':544,'efeito':664,'sons':538,'regras':537,'draw':481,'load':446,'chao':540,'pulo':523}.get(key,480)
    sw=round(width*5/3);sh=min(round(actual_h*5/3),round((496-sy)*5/3));xx=int(srcx*5/3);yy=round(sy*5/3)
    cut=info[yy:yy+sh,xx:xx+sw]
    scale=min(1092/cut.shape[1],470/cut.shape[0])
    cut=cv2.resize(cut,None,fx=scale,fy=scale,interpolation=cv2.INTER_CUBIC)
    h,w=cut.shape[:2]
    k=round(687-h/2)
    out[k:k+h,123:123+w]=cut
    out[k:k+h,101:109]=(102,190,255)
    return out,(x,y,ww,hh)
@cache
def poster(id,typ,sect,cap):return bgr(mkcard(id,typ,sect,cap))
def animated(base,p,seconds):
    z=1+.042*(1-ease(seconds/.58))+.019*ease(p)
    img=zoom(base,z)
    for k,(x,y) in enumerate([(928,166),(764,969),(1287,94),(1798,936)]):
        s=1+round(5*(.5+.5*math.sin(seconds*4+k*7)))
        for dx,dy in [(s,s*3),(s*3,s)]:
            cv2.rectangle(img,(x-dx,y-dy),(x+dx,y+dy),(155,244,252),-1)
    return img
@cache
def vert_bg(n,subject,idx):
    im=grid(1080,1920,60)
    d=ImageDraw.Draw(im);brand(im,60,130,1.35)
    text={'t':'Ritmo','m':'Caminhos','o':'Órbitas'}
    color={'t':AMBER,'o':LILAC,'m':MINT}[subject]
    title=n or text[subject]
    txt(im,66,353,title,100,color,False,'lt',916)
    d.rectangle((0,517,1079,529),color);d.rectangle((0,1323,1079,1335),color)
    for x,y,k in [(914,175,7),(151,1570,7),(861,1507,11),(790,1774,5)]:plus(d,x,y,k,color)
    mob(im,subject,475,1540,360 if subject=='t' else 524,idx)
    return bgr(im)
def shortshot(img,label,name,i,p,t):
    sub='t' if i in (0,3,4,5,6,11,12) else 'm' if i in (1,7,8) else 'o'
    if name in ['capa','fim']:
        im=grid(1080,1920,73);brand(im,78,160,1.8)
        card(ImageDraw.Draw(im),42,430,990,790,MINT,14)
        im.paste(scene('t').resize((1360,766),0).crop((197,0,1163,766)),(54,442))
        if name=='capa':
            mob(im,'o',730,656,513,int(t*8)%8);mob(im,'t',342,912,554);mob(im,'m',744,1005,420,int(t*8)%8)
        else:mob(im,'t',527,861,590)
        txt(im,70,1324,'Três jogos.' if name=='capa' else 'Primeiro',138,SNOW)
        txt(im,70,1463,'Uma IDE.' if name=='capa' else 'Compasso',142,MINT)
        return bgr(im)
    out=vert_bg(label,sub,int(t*7)%8).copy()
    if name in ('t','m','o'):
        out[530:1323]=(42,32,24)
        out[621:1229]=cv2.resize(img,(1080,608),interpolation=cv2.INTER_AREA)
        return out
    elif name.startswith('rodar'):
        cx=.445
    else:cx=.5
    h,w=img.shape[:2]
    cw=round(h*1080/793)
    out[530:1323]=crop(img,cx*w-cw/2,0,cw,h,1080,793)
    return out
def generate(id,shot,sample=False):
    start,count,(name,a,b,mode),lab,cap,i=shot
    base=voiceid(id)
    special=name in ['capa','fim','vinheta']
    code=name.startswith('lua')
    src=None
    if special:sheet=poster(base,name,lab if name=='vinheta' else '',cap)
    elif code:
        still=Footage(name).read(0)
        page,(x,y,w,h)=explanation(name,still,lab,cap)
        src=Footage('rodar0' if cap==3 else 'rodar1' if cap==4 else 'rodar2' if cap==5 else 'partida')
    else:src=Footage(name)
    for j in (range(count) if not sample else [int(.72*count)]):
        p=j/max(count-1,1)
        sec=j/F
        if special:im=animated(sheet,p,sec)
        elif code:
            im=page.copy()
            if cap<6:z=1.09+(sec*(1 if cap==5 else .88)%(meta(src.name)['length']-1.14))
            else:z=1.15+((i*2.2+sec)%12.4)
            clip=src.read(z,False)
            im[y:y+h,x:x+w]=crop(clip,269,189,1381,777,w,h)
        else:
            if name in ('colisor','exemplo','linha','docs','placar','tipo','comunidade','montar','problemas','cardume','arrastar','cadencia','exportar','historico','build','espuma','desenhar','aparelho','pacote','configurar','assistente','animar'):
                q=min(1,p*1.27)
            else:q=p
            z=lerp(a,b-.008,q)
            pic=src.read(z)
            if src.movie:
                im=pic if pic.shape[:2]==(1080,1920) else cv2.resize(pic,(1920,1080),interpolation=cv2.INTER_NEAREST)
            else:im=ui(pic,name,p,mode)
            if id!='short':
                im=label(im,lab,sec,count/F,palette(base,cap),name in ['partida','pintar','mapa','arrastar','galeria','git','onda'],name.startswith('etapa') or name in ['partida','arrastar','galeria','icone'])
        if id=='short':im=shortshot(im,lab,name,i,p,sec)
        yield im
    if src:src.finish()
def sample(id):
    items=faixas(id)[0]
    for idx,shot in enumerate(items):
        frame=next(generate(id,shot,True))
        cv2.imwrite(str(L/f'{id}_{idx}.jpg'),cv2.resize(frame,(640,360) if id!='short' else (288,512),interpolation=cv2.INTER_AREA))
    print(id,len(items))
def render(id):
    w,h=(1080,1920) if id=='short' else (1920,1080)
    seq,lines,chap,num=faixas(id)
    tmp=L/(id+'-pronto.mp4')
    cmd=['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r','30','-i','-','-i',str(L/(id+'.m4a')),'-map','0:v','-map','1:a','-c:v','h264_nvenc','-preset','p4','-rc','vbr','-cq','16','-b:v','0','-maxrate','22M','-bufsize','44M','-g','60','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709:flags=accurate_rnd','-c:a','copy','-movflags','+faststart','-metadata','title='+nome(id,'txt').read_text(encoding='utf8').splitlines()[0],str(tmp)]
    process=subprocess.Popen(cmd,stdin=subprocess.PIPE,bufsize=8*1024*1024)
    begin=time.time()
    old=None
    try:
        for k,sh in enumerate(seq):
            n=sh[2][0]
            for j,pic in enumerate(generate(id,sh)):
                index=j+sh[0]
                if old is not None and (n in ('capa','fim','vinheta') or seq[k-1][2][0]=='vinheta') and j<12:
                    x=round(w*ease((j+1)/12))
                    pic=pic.copy()
                    pic[:,x:]=old[:,x:]
                    pic[:,max(0,x-20):x]=(194,248,92)
                    pic[:,x:min(w,x+30)]=(35,19,16)
                elif old is not None and j<4 and id not in ('short','curto'):
                    pic=cv2.addWeighted(pic,(j+1)/4,old,1-(j+1)/4,0)
                if index<7 or index>num-21:pic=cv2.convertScaleAbs(pic,alpha=min(1,(index+1)/7,(num-index-1)/20))
                process.stdin.write(memoryview(np.ascontiguousarray(pic)).cast('B'))
            old=pic
            print(f'{id} {k+1}/{len(seq)} {n} {(index+1)/(time.time()-begin):.1f} fps',flush=True)
    finally:
        process.stdin.close()
        result=process.wait()
    if result:raise RuntimeError(result)
    os.replace(tmp,nome(id,'mp4'))
if __name__=='__main__':
    for id in sys.argv[2:]:(render if sys.argv[1]=='render' else sample)(id)
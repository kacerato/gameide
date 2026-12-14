from roteiro import *
import cv2,av,numpy as np
from bisect import bisect_right
cv2.setNumThreads(3)
PRETO=(42,21,17)
CREME=(199,240,255)
CORAL=(78,81,255)
MENTA=(197,231,89)
SOL=(64,184,255)
TAM=(1080,1920)
def ease(f):
    f=max(0,min(1,f))
    return f*f*(3-2*f)
def pointer(im,t,meta):
    events=meta['events']
    if not events:return im
    i=bisect_right([e[0] for e in events],t)
    begin=events[max(i-1,0)];end=events[min(i,len(events)-1)]
    dt=t-begin[0]
    tt=end[0]-t
    if dt>1.12 and tt>.38 or dt<-.33:return im
    prog=ease(1-tt/max(.002,min(end[0]-begin[0],.28))) if i<len(events) else 0
    x,y=[round(((1-prog)*begin[j]+prog*end[j])*2.5) for j in (1,2)]
    if x<1 or y<1 or x>=1080 or y>=1920:return im
    u,v=max(x-89,0),max(y-89,0)
    result=im.copy()
    roi=result[v:y+90,u:x+90]
    overlay=roi.copy();pt=x-u,y-v
    f=max(ease(1.28-dt) if dt>0 else ease(1+dt*3.4),ease(1-tt*2.9) if tt>0 else 0)
    if begin[3]=='click' and 0<=dt<.48:
        q=dt/.48
        radius=22+round(54*ease(q))
        cv2.circle(overlay,pt,radius,PRETO,round((1-q)*11)+1,16)
        cv2.circle(overlay,pt,radius,CREME,round((1-q)*7)+1,16)
    for r,col in [(22,PRETO),(18,CREME),(13,CORAL if 0<=dt<.24 else SOL)]:
        cv2.circle(overlay,pt,r,col,-1,16)
    cv2.addWeighted(overlay,.96*f,roi,1-.96*f,0,roi)
    return result
class Filme:
    def __init__(self,n):
        self.name=n
        self.last=None
        if n in VIDEO:
            self.v=cv2.VideoCapture(str(VIDEO[n]),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,2])
            assert self.v.isOpened(),VIDEO[n]
            self.n=int(self.v.get(cv2.CAP_PROP_FRAME_COUNT))
            self.rate=self.v.get(cv2.CAP_PROP_FPS)
            self.prev=-1
        else:self.info=tomada(n)
    def frame(self,t):
        if self.name not in VIDEO:
            idx=max(0,bisect_right(self.info['frames'],t)-1)
            if idx!=self.last:
                self.im=cv2.imread(str(L/'tomadas'/self.name/f'{idx:05}.jpg'))
                self.last=idx
                assert self.im.shape[:2]==(1920,1080), (self.name,idx,self.im.shape)
            return pointer(self.im,t,self.info)
        j=max(0,min(self.n-1,int(t*self.rate)))
        if self.prev==j:return self.im
        if j<self.prev or j-self.prev>14:
            self.v.set(cv2.CAP_PROP_POS_FRAMES,j)
            self.prev=j-1
        while self.prev<j:
            assert self.v.grab(),(self.name,j)
            self.prev+=1
        ok,frame=self.v.retrieve()
        assert ok and abs(frame.shape[1]/frame.shape[0]-9/16)<.005,(self.name,frame.shape)
        self.im=cv2.resize(frame,TAM,interpolation=cv2.INTER_NEAREST)
        return self.im
    def close(self):
        if hasattr(self,'v'):self.v.release()
class Triplo:
    def __init__(self,encerramento):
        self.partes=[Filme(a) for a in G]
        self.inicios=[54.3,47.5,29.4] if encerramento else [8.9,24.1,3.14]
    def frame(self,t):
        output=np.empty((1920,1080,3),dtype='uint8')
        for j,clip in enumerate(self.partes):
            src=clip.frame(self.inicios[j]+t)
            top=j*640
            y=(630,653,588)[j]
            output[top:top+640]=src[y:y+640]
            output[top:top+14]=PRETO
            tag=claquete(j)
            h,w=tag.shape[:2]
            output[top+14:top+14+h,0:w]=tag
            output[top+640-8:top+640]=PRETO
        return output
    def close(self):
        for item in self.partes:item.close()
@lru_cache(None)
def claquete(j):
    s=GAMES[list(GAMES)[j]][1]
    font=ImageFont.truetype(str(A/'atkinson-hyperlegible.ttf'),53)
    w=round(font.getlength(s))+95
    f=Image.new('RGB',(w,90),'#11152a')
    d=ImageDraw.Draw(f)
    d.rectangle((0,0,13,90),['#ff6346','#60edc2','#ffcf46'][j])
    d.text((46,42),s,anchor='lm',font=font,fill='#fff1c8')
    return cv2.cvtColor(np.asarray(f),cv2.COLOR_RGB2BGR)
@lru_cache(4)
def cartaz(n):
    a=cv2.imread(str(E/CARTAZ[n]))
    assert abs(a.shape[1]/a.shape[0]-9/16)<.014
    return cv2.resize(a,TAM,interpolation=cv2.INTER_LANCZOS4)
def rodar(scene,sample=False):
    st,count,(name,a,b),key,ch=scene
    if name in CARTAZ:art=cartaz(name);source=None
    elif name=='triplo':source=Triplo(key=='x2')
    else:source=Filme(name)
    try:
        for j in ([count*2//3] if sample else range(count)):
            z=j/max(1,count-1)
            if name in CARTAZ:im=art
            elif name=='triplo':im=source.frame(j/FPS)
            else:
                z=min(1,z*fator(name))
                t=a+(b-a-.018)*z
                im=source.frame(t)
            yield im
    finally:
        if source:source.close()
def pelicula(im,old,frame,count=11):
    # A quick mechanical pull between printed chapter cards and real footage.
    step=(frame+1)/count
    if step>=1:return im
    y=round(1920*ease(step))
    out=np.empty_like(im)
    out[:y]=im[1920-y:]
    out[y:]=old[:1920-y]
    out[max(y-28,0):min(y+29,1920)]=PRETO
    for j in range(15):
        x=14+72*j
        cv2.rectangle(out,(x,y-11),(x+37,y+11),CREME,-1)
    return out
def render(sc):
    seq,v,chap,n=eventos(sc)
    temp=L/(sc+'-video.mp4')
    out=av.open(str(temp),'w')
    stream=out.add_stream('h264_nvenc',rate=30)
    stream.width,stream.height=TAM
    stream.pix_fmt='yuv420p';stream.gop_size=60
    stream.options={'preset':'p4','rc':'vbr','cq':'15','b':'0','maxrate':'22M','bufsize':'44M'}
    stream.codec_context.color_primaries=1
    stream.codec_context.color_trc=1
    stream.codec_context.colorspace=1
    conv=av.video.reformatter.VideoReformatter()
    start=time.time();old=None;before=''
    for k,scene in enumerate(seq):
        st,count,(name,a,b),key,ch=scene
        for j,pic in enumerate(rodar(scene)):
            idx=st+j
            if old is not None and j<11 and ((name in CARTAZ and before not in CARTAZ) or (before in CARTAZ and name!='triplo')):
                pic=pelicula(pic,old,j,9 if sc=='chamada' else 11)
            if idx<5 or idx>=n-20:pic=cv2.convertScaleAbs(pic,alpha=min(1,(idx+2)/5,(n-idx-1)/20))
            v=av.VideoFrame.from_numpy_buffer(np.ascontiguousarray(pic),format='bgr24')
            v=conv.reformat(v,format='yuv420p',dst_colorspace='ITU709')
            v.pts=idx
            for pkt in stream.encode(v):out.mux(pkt)
        old=pic
        before=name
        print(f'{sc} {k+1}/{len(seq)} {key} {name} {(idx+1)/(time.time()-start):.1f} fps',flush=True)
    for pkt in stream.encode():out.mux(pkt)
    out.close()
    publicar(sc)
def publicar(sc):
    title=destino(sc,'txt').read_text(encoding='utf8').splitlines()[0]
    run(['ffmpeg','-v','error','-y','-i',str(L/(sc+'-video.mp4')),'-i',str(L/(sc+'.m4a')),'-map','0:v','-map','1:a','-c','copy','-movflags','+faststart','-metadata','title='+title,str(destino(sc,'mp4'))])
def prova(sc):
    seq,_,_,n=eventos(sc)
    w,h,m=150,267,7
    out=np.zeros((math.ceil(len(seq)/m)*(h+20),w*m,3),np.uint8)
    for k,sh in enumerate(seq):
        im=next(rodar(sh,True))
        y,x=k//m*(h+20),k%m*w
        out[y:y+h,x:x+w]=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
        cv2.putText(out,sh[3]+' '+fmt(sh[0]/FPS),(x+1,y+h+15),cv2.FONT_HERSHEY_SIMPLEX,.42,(225,255,255),1,16)
    cv2.imwrite(str(L/('prova-'+sc+'.jpg')),out)
if __name__=='__main__':
    for sc in sys.argv[2:]:globals()[sys.argv[1]](sc)

from faixas import *
import sys
sys.path.insert(0,str(L/'libs'))
import cv2
cv2.setNumThreads(3)
from fontTools.ttLib import TTFont
from PIL import Image,ImageDraw,ImageFont
from functools import lru_cache
def cache(fn):return lru_cache(32)(fn)
for family in ['atkinson-hyperlegible','jetbrains-mono']:
    path=L/(family+'.ttf')
    if path.exists():continue
    ft=TTFont(ROOT/'node_modules/@fontsource'/family/'files'/(family+'-latin-700-normal.woff'))
    ft.flavor=None
    ft.save(path)
@cache
def face(size,mono=False):
    return ImageFont.truetype(str(L/('jetbrains-mono.ttf' if mono else 'atkinson-hyperlegible.ttf')),int(size))
def txt(im,x,y,s,size,col='#F4F7FF',mono=False,anchor='lt',maxw=None,stroke=0):
    d=ImageDraw.Draw(im)
    f=face(size,mono)
    if maxw and d.textlength(s,font=f)>maxw:f=face(int(size*maxw/d.textlength(s,font=f)),mono)
    d.text((x,y),s,font=f,fill=col,anchor=anchor,stroke_width=stroke,stroke_fill=INK)
INK='#101320';MINT='#5EF2BE';AMBER='#FFBE66';LILAC='#C2A7FF';PINK='#FF719A';SNOW='#F4F7FF'
def card(d,x,y,w,h,col,r=9):
    d.polygon([(x+r,y),(x+w-r,y),(x+w-r,y+r),(x+w,y+r),(x+w,y+h-r),(x+w-r,y+h-r),(x+w-r,y+h),(x+r,y+h),(x+r,y+h-r),(x,y+h-r),(x,y+r),(x+r,y+r)],fill=col)
def bgr(im):return cv2.cvtColor(np.asarray(im.convert('RGB')),cv2.COLOR_RGB2BGR)
def stamp(bg,img,x,y,w=None):
    if w is not None:img=img.resize((int(w),round(img.height*w/img.width)),0)
    bg.paste(img,(int(x),int(y)),img)
@cache
def picture(path):return Image.open(path).convert('RGBA')
def plus(d,x,y,s,col):
    d.rectangle((x-s*3,y-s,x+s*3,y+s),col)
    d.rectangle((x-s,y-s*3,x+s,y+s*3),col)
def brand(im,x,y,k=1):
    logo=picture(ROOT/'public/brand/512x512.png').crop((62,60,450,450))
    stamp(im,logo,x,y,round(104*k))
    txt(im,x+110*k,y+25*k,'GameIDE',int(63*k))
def sunset():
    bg=picture(T/'ceu1.png').copy()
    for file,y in [('morros1',-14),('vila1',-9),('bandeiras',-6)]:
        stamp(bg,picture(T/(file+'.png')),0,y)
    return bg
def character(name,n=0):
    if name=='t':return picture(T/'capa.png')
    if name=='o':return picture(O/'abelha.png').crop((n*64,0,(n+1)*64,64))
    if name=='m':return picture(M/'lia.png').crop((n*80,0,(n+1)*80,64))
    if name=='p':return picture(M/'cardume.png').crop((0,32*n,32,32*(n+1)))
def mob(im,kind,x,y,w,n=0,tilt=0):
    icon=character(kind,n)
    if tilt:icon=icon.rotate(tilt,expand=True,resample=0)
    h=round(icon.height*w/icon.width)
    stamp(im,icon,x-w/2,y-h/2,w)
def grid(w,h,step=72):
    im=Image.new('RGB',(w,h),INK);d=ImageDraw.Draw(im)
    for x in range(0,w,step):
        for y in range(0,h,step):d.rectangle((x,y,x+3,y+3),'#2C334B')
    return im
def scene(kind):
    if kind=='t':return sunset()
    elif kind=='o':
        im=picture(O/'aurora.png').copy()
        for f in ['estrelas','folhas']:stamp(im,picture(O/(f+'.png')),0,0)
        return im
    else:return picture(M/'recife.png')
def portal(im,kind,x,y,w,h,col):
    d=ImageDraw.Draw(im)
    card(d,x+16,y+16,w,h,'#050718',24)
    card(d,x,y,w,h,col,24)
    art=scene(kind)
    fw=max(w,round(h*art.width/art.height));fh=max(h,round(w*art.height/art.width))
    art=art.resize((fw,fh),0).crop(((fw-w)//2,(fh-h)//2,(fw+w)//2,(fh+h)//2))
    mask=Image.new('L',(w,h),0);card(ImageDraw.Draw(mask),10,10,w-20,h-20,255,20)
    im.paste(art,(x,y),mask)
def group(im,y=0,kind='all',n=0):
    if kind=='all':
        portal(im,'o',1372,64+y,424,402,LILAC)
        portal(im,'m',1402,510+y,450,456,MINT)
        portal(im,'t',986,175+y,348,679,AMBER)
        mob(im,'o',1534,262+y,524,n)
        mob(im,'m',1525,749+y,485,n)
        mob(im,'p',1766,513+y,151,1)
        mob(im,'t',1149,607+y,523)
    else:
        portal(im,kind,1045,135+y,760,799,{'m':MINT,'o':LILAC,'t':AMBER}[kind])
        if kind=='t':
            mob(im,'t',1428,588+y,680)
            stamp(im,picture(T/'festa.png').crop((0,32,32,64)),900,70+y,233)
        if kind=='m':
            mob(im,'m',1390,557+y,775,n)
            mob(im,'p',1060,827+y,300,1)
            mob(im,'p',1718,270+y,266,5)
        if kind=='o':
            mob(im,'o',1441,488+y,842,n)
            stamp(im,picture(O/'flores.png').crop((0,0,100,100)),907,601+y,434)
def mkcard(id,typ='capa',section='',cap=0,thumb=False):
    im=grid(1920,1080);d=ImageDraw.Draw(im)
    aula=id=='aula'
    color=AMBER if aula else MINT
    context='t' if aula else 'all'
    if typ=='vinheta':
        context='t' if aula or cap in [3,4] else 'm' if cap==5 else 'o' if cap==6 else 'all'
        color={'t':AMBER,'o':LILAC,'m':MINT,'all':MINT}[context]
    if typ=='fim':context='t' if id!='aula' else 'all'
    group(im,kind=context)
    for x,y,s,c in [(951,80,6,MINT),(895,924,9,LILAC),(1803,477,8,AMBER),(1012,854,4,MINT),(1337,1010,6,PINK)]:plus(d,x,y,s,c)
    brand(im,80,86,1.44 if thumb else 1.08)
    if typ=='vinheta':
        ribbon=f'CAPÍTULO   {cap:02d}'
        lines=textwrap.wrap(section,16,break_long_words=False)
        sub='PRIMEIRO COMPASSO' if aula else 'GAMEIDE   /   TOUR'
    elif typ=='fim':
        ribbon='JOGUE  •  EDITE  •  EXPERIMENTE' if aula else 'AULA PRÁTICA'
        lines=['Agora é','com você.'] if aula else ['Primeiro','Compasso']
        sub='ARTE E CÓDIGO NA DESCRIÇÃO' if aula else 'CRIE UM JOGO DE RITMO'
    elif aula:
        ribbon='LUA   +   LÖVE'
        lines=['CRIE SEU','JOGO'] if thumb else ['Primeiro','Compasso']
        sub='DO ZERO' if thumb else 'UM JOGO DE RITMO EM LUA'
    elif id=='tour':
        ribbon='TOUR COMPLETO'
        lines=['POR','DENTRO'] if thumb else ['Por dentro','da IDE']
        sub='3 JOGOS REAIS' if thumb else 'LÖVE   /   SOLAR2D   /   MONOGAME'
    else:
        ribbon='APRESENTAÇÃO'
        lines=['3 JOGOS','1 IDE'] if thumb else ['Três jogos.','Uma IDE.']
        sub='LÖVE   /   SOLAR2D   /   MONOGAME'
    if not thumb:
        f=face(34,True);w=round(f.getlength(ribbon))+54
        card(d,104,276,w,66,color,8)
        txt(im,131,307,ribbon,34,INK,True,'lm')
    maxw=765 if context=='all' else 895
    font=211 if thumb else 149 if typ!='vinheta' else 139
    gap=193 if thumb else 152 if len(lines)<3 else 131
    if len(lines)>3:gap=111
    for j,line in enumerate(lines):
        txt(im,92,(304 if thumb else 395)+gap*j,line,font,SNOW if j==0 else color,False,'lt',maxw,2)
    if thumb:
        if id!='curto':
            card(d,98,762,750,119,color,12)
            txt(im,124,814,sub,90,INK,False,'lm',695)
    else:
        d.rectangle((105,864,169,872),color)
        txt(im,191,867,sub,34,'#CDD6EA',True,'lm',maxw-84)
    return im
def palette(id,cap=0):
    if id=='aula':return AMBER
    return LILAC if cap==6 else AMBER if cap==4 else MINT
def thumbnails():
    for id in ('curto','tour','aula'):
        mkcard(id,thumb=True).resize((1280,720),Image.Resampling.LANCZOS).save(nome(id,'jpg'),quality=96,subsampling=0)
        mkcard(id).resize((640,360)).save(L/('key'+id+'.png'))
if __name__=='__main__':thumbnails()
"""Pixel art de Porto Coral. Somente primitivas inteiras e paleta própria."""
from pathlib import Path
from PIL import Image,ImageDraw
import math,random,json
assets=Path(__file__).resolve().parents[1]/'assets'
assets.mkdir(exist_ok=True)
rng=random.Random(230114)
pick=rng.choice
rr=rng.randint
ink='#192041'
dark='#2f2552'
wine='#663358'
sal='#fff8d6'
coral='#fb555a'
tom='#ca3957'
peach='#ff9866'
gold='#ffd261'
mint='#6ff1cd'
sea='#15a9a0'
leaf='#208568'
jade='#4ac777'
deep='#113356'
def layer(w,h,c=None):return Image.new('RGBA',(w,h),c)
def box(d,x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),fill=c)
def dot(d,x,y,c,r=1):box(d,x,y,r,r,c)
def ov(d,x,y,w,h,c):d.ellipse((x,y,x+w-1,y+h-1),fill=c)
def poly(d,c,*p):d.polygon(p,fill=c)
def line(d,c,*p,w=1):d.line(p,fill=c,width=w)
def star(d,x,y,c=sal,r=3):
    line(d,c,x-r,y,x+r,y); line(d,c,x,y-r,x,y+r)
    if r>=4:box(d,x-1,y-1,3,3,c)
def stamp(im,s,x,y,scale=1):
    if scale!=1:s=s.resize(tuple(int(a*scale) for a in s.size),0)
    im.paste(s,(x,y),s)
def write(im,f):
    im.save(assets/(f+'.png'),optimize=True)
def sheet(img,name,w,h,clips,fps=7):
    write(img,name)
    anim=[]; atlas=[]
    for i,(n,k) in enumerate(clips):
        frames=[]
        for j in range(k):
            u=f'{n}_{j}'
            frames.append(u);atlas.append(dict(name=u,x=j*w,y=i*h,w=w,h=h,pivotX=.5,pivotY=.5))
        anim.append(dict(name=n,frames=frames,fps=fps,mode='loop'))
    at=dict(format='gameide-atlas',version=1,image='assets/'+name+'.png',mode='slice',grid=dict(cellW=w,cellH=h,margin=0,spacing=0),sources=[],padding=0,pot=False,frames=atlas)
    an=dict(format='gameide-anim',version=1,atlas='assets/'+name+'.atlas.json',clips=anim)
    for ext,data in [('atlas',at),('anim',an)]:
        (assets/(name+'.'+ext+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
GLYPH={
'A':[14,17,17,31,17,17,17],'B':[30,17,17,30,17,17,30],'C':[15,16,16,16,16,16,15],
'D':[30,17,17,17,17,17,30],'E':[31,16,16,30,16,16,31],'F':[31,16,16,30,16,16,16],
'G':[15,16,16,23,17,17,15],'H':[17,17,17,31,17,17,17],'I':[31,4,4,4,4,4,31],
'J':[31,2,2,2,2,18,12],'K':[17,18,20,24,20,18,17],'L':[16,16,16,16,16,16,31],
'M':[17,27,21,21,17,17,17],'N':[17,25,25,21,19,19,17],'O':[14,17,17,17,17,17,14],
'P':[30,17,17,30,16,16,16],'Q':[14,17,17,17,21,18,13],'R':[30,17,17,30,20,18,17],
'S':[15,16,16,14,1,1,30],'T':[31,4,4,4,4,4,4],'U':[17,17,17,17,17,17,14],
'V':[17,17,17,17,17,10,4],'W':[17,17,17,21,21,21,10],'X':[17,17,10,4,10,17,17],
'Y':[17,17,17,10,4,4,4],'Z':[31,1,2,4,8,16,31],'0':[14,17,19,21,25,17,14],
'1':[4,12,4,4,4,4,14],'2':[30,1,1,14,16,16,31],'3':[30,1,1,14,1,1,30],
'4':[2,6,10,18,31,2,2],'5':[31,16,16,30,1,1,30],'6':[14,16,16,30,17,17,14],
'7':[31,1,2,4,8,8,8],'8':[14,17,17,14,17,17,14],'9':[14,17,17,15,1,1,14],
' ':[],'.':[0,0,0,0,0,0,4],'/':[1,1,2,4,8,16,16]}
def text(d,x,y,s,c,k=1):
    for i,letter in enumerate(s):
        for j,row in enumerate(GLYPH[letter]):
            for px in range(5):
                if row&(16>>px):box(d,x+i*6*k+px*k,y+j*k,k,k,c)
def palm(h=39,night=False):
    im=layer(h*2,h+10);d=ImageDraw.Draw(im);x=h;y=h//3
    cols=(ink,dark,'#493258','#754161') if night else ('#12425a','#186057',leaf,jade)
    for j in range(h-y):
        q=int(h/8*math.sin(j*4/(h-y)))
        box(d,x+q-2,y+j,4,1,cols[0])
        dot(d,x+q-1,y+j,wine if night else ('#e49b5e' if j%4 else '#a4614c'))
    for a,b,curve in ((-1,0,-.3),(.92,.12,-.4),(-.5,-.21,-.3),(.52,-.27,-.3),(-.7,.53,-.45),(.68,.42,-.48),(.22,.55,-.2),(-.12,.26,-.25)):
        length=h*.62
        for j in range(1,int(length)):
            u=j/length;xx=int(x+a*length*u);yy=int(y+length*(b*u+curve*math.sin(u*math.pi)))
            dy=max(1,int(length*.24*(1-u**2)))+(0 if j%4 else -2)
            if dy<1:continue
            line(d,cols[0],xx,yy,xx-1,yy+dy)
            line(d,cols[1 if a<0 else 2],xx,yy,xx-1,yy+dy*.68)
            dot(d,xx,yy,(cols[2] if a<0 else cols[3]))
    return im
def highrise(im,x,y,w,h,pal=0):
    d=ImageDraw.Draw(im)
    c1,c2,c3=[('#903864','#66385e','#f39169'),('#64345a','#482b51','#db6579'),('#2b2952','#20234b','#724376')][pal]
    box(d,x,y,w,h,c1);box(d,x+w*2//3,y,w//3,h,c2)
    box(d,x+3,y-4,w//2,4,c1);box(d,x+4,y-7,1,5,c2);dot(d,x+4,y-7,coral)
    box(d,x,y,w,1,c3)
    for j in range(y+3,y+h-2,4):
        for i in range(x+2,x+w-1,4):
            box(d,i,j,2,2,pick([gold,c2,c2,c3,mint if pal==2 else c2]))
def skyline():
    im=layer(270,480,'#ff906a');d=ImageDraw.Draw(im)
    # Planos planos de pôr do sol, sem degradê.
    ov(d,91,35,147,147,'#ffe77f')
    for i in range(30):
        x,y=rr(-20,260),rr(5,170)
        w=rr(10,54)
        line(d,pick(['#ffbb74','#ffcb79',sal]),x,y,x+w,y)
        if w>30:
            box(d,x+10,y-2,w//2,2,'#ffbe78');box(d,x+17,y-4,8,4,'#ffbe78')
    for i in range(45):
        x,y=rr(-5,265),rr(92,155)
        highrise(im,x,y,rr(9,19),178-y,0)
    for i in range(20):
        x=rr(-10,260);y=rr(65,137) if x<90 or x>175 else rr(122,151)
        highrise(im,x,y,rr(11,25),178-y,1)
    for x,w,y in [(0,25,105),(21,15,88),(48,26,123),(72,21,147),(210,20,124),(228,29,84),(256,17,95)]:
        highrise(im,x,y,w,182-y,2)
    box(d,0,181,270,299,'#25678b')
    for i in range(950):
        x,y=rr(-12,270),rr(182,479)
        c=pick(['#67d2cd','#1689a6','#32acb6','#514673','#b66377',gold if 96<x<175 else '#f07267'])
        box(d,x,y,rr(2,16),pick([1,1,2]),c)
    for x in (82,180):
        for i in range(2):box(d,x+i*5,135,3,61,ink)
        for j in range(8):
            line(d,dark,x+4,136+3*j,x+4+(8-j)*6,164)
            line(d,dark,x+3,136+3*j,x+3-(8-j)*6,164)
        dot(d,x+2,134,sal,2)
    box(d,0,165,270,5,ink)
    for x in range(3,270,10):dot(d,x,165,pick([gold,coral,sal]),2)
    for i in range(9):
        x,y=rr(12,260),rr(26,95)
        line(d,wine,x-4,y,x-2,y,x,y+2,x+2,y,x+4,y)
    stamp(im,palm(140,True),-130,4);stamp(im,palm(128,True),126,-2)
    return im
def logo():
    # Letreiro inclinado com corpo em dois tons e extrusão sólida
    img=layer(235,106);d=ImageDraw.Draw(img)
    for z in range(8,-1,-1):
        for i,(s,y) in enumerate([('COSTA',1),('BRAVA',44)]):
            for j,char in enumerate(s):
                for r,val in enumerate(GLYPH[char]):
                    for k in range(5):
                        if not val&(16>>k):continue
                        x=8+42*j+7*k+int((83-y-r*6)*.23);t=y+6*r
                        if z:box(d,x-2,t+z-1,14,11,ink)
                        else:box(d,x,t,10,7,(sal if r<5 else '#ffdb8b') if not i else (mint if r<4 else '#30bfac'))
    return img
if __name__=='__main__':
    write(skyline(),'poente')
    write(logo(),'marca')


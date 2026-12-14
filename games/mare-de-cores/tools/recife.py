"""Composição original CC0 para Maré de Cores."""
import math
import random
from PIL import Image, ImageDraw
from arte import OUT, dot, star, INK, MILK, GOLD, ORANGE, AQUA, TEAL, PINK, outline

rr=random.Random(1002)
R=rr.randint


def folhagem(d,x,y,h,a,b):
    # Folhas da vegetação de primeiro plano.
    for _ in range(7):
        siz=R(h//2,h)
        lean=R(-6,6)*siz//10
        w=R(3,7)
        bend=R(-12,12)
        pts=[]
        for j in range(siz+1):
            k=j/siz
            x1=x+lean*k+math.sin(math.pi*k)*bend
            w1=max(0,w*math.sin(math.pi*k))
            d.line((x1-w1,y-j,x1+w1,y-j),a)
            d.line((x1,y-j,x1+w1,y-j),b)
            pts.append((x1,y-j))
        d.line(pts,'#0c5267')


def coral(d,x,y,alto,pal):
    # O contorno externo vem primeiro para unir as bifurcações.
    galhos=[]
    def ramo(x,y,h,w,lean):
        xx=x+lean
        yy=y-h
        rot=h//3
        pontos=[(x,y),(x,y-rot),(xx,y-2*rot),(xx,yy)]
        galhos.append((pontos,w))
        if h<10:return
        for sign in [-1,1]:
            if lean and sign*lean<0 and R(0,2)==1:continue
            ramo(xx,yy+R(3,6),h*R(60,85)//100,max(2,w-1),R(h//4,h//2+1)*sign)
    ramo(x,y,max(7,alto//3),5,R(-3,3))
    for c,dw in zip(pal,(3,1,-1)):
        for pts,w in galhos:
            sw=max(1,w+dw)
            d.line(pts,c,sw,joint='curve')
            dot(d,*pts[-1],sw//2,c)
    for pts,w in galhos:
        x,y=pts[-1]
        dot(d,x-1,y-1,1,'#ffe3a7')


def montanha(d,pontos,pal):
    d.polygon([*pontos,(pontos[-1][0],284),(pontos[0][0],284)],pal[0])
    for (x0,y0),(x1,y1) in zip(pontos,pontos[1:]):
        if x1-x0>8:
            h=R(3,14)
            d.polygon([(x0,y0),(x1,y1),(x1-3,y1+h),(x0+7,y0+h-2)],pal[1])
            d.line((x0,y0,x1,y1),pal[2],2)
            for _ in range(2):
                x=R(x0,x1-2)
                y=y0+int((y1-y0)*(x-x0)/(x1-x0))+R(h+2,h+25)
                d.ellipse((x-3,y-1,x+1,y+1),pal[1])


def mar():
    bg=Image.new('RGB',(480,270),'#167897')
    d=ImageDraw.Draw(bg)
    # Lagos de luz e ondas da superfície em tintas chapadas.
    d.polygon([(0,0),(0,68),(25,54),(58,62),(87,50),(125,59),(142,52),(230,67),(246,62),(319,78),(360,60),(420,66),(480,58),(480,0)],'#208eab')
    for v0,v1,shift in [(40,67,60),(85,94,35),(130,193,72),(197,211,78),(243,258,52),(312,367,61),(387,399,45),(432,484,32),(495,507,42)]:
        top=v0-shift
        w=v1-v0
        d.polygon([(v0,0),(v1,0),(top+w,100),(top-22,142),(top-60,137)],'#238aa6')
        d.polygon([(v0,0),(v1,0),(v1-shift//2,60),(v0-shift//2-7,58)],'#279bb1')
    for i,c in enumerate(['#36b8bb','#52d2c4','#9ce6cc']):
        x=0
        while x<480:
            y=R(0,6)+(2-i)*10
            w=R(15,62)
            d.ellipse((x-w,y-10,x+w,y+3),c)
            d.rectangle((x-w,0,x+w,max(0,y-2)),c)
            x+=w
    for _ in range(75):
        x,y=R(0,479),R(0,47)
        c=rr.choice(('#a8f6db','#5bdcd2','#29a9b9'))
        d.line((x,y,x+R(2,19),y),c,R(1,2))
    for x,y,w in [(68,64,21),(226,50,18),(24,110,13),(406,73,28),(310,108,11),(372,148,16)]:
        for _ in range(7):
            i,j=x+R(-24,24),y+R(-9,9)
            n=R(5,w)
            d.ellipse((i,j,i+n,j+n//3),'#167690')
            d.polygon([(i+1,j+n//6),(i-n//3,j-1),(i-n//3,j+n//3+1)],'#167690')
    for x in range(-14,491,12):
        h=R(8,28)
        base=176+int(33*math.sin(x/76))
        d.ellipse((x-15,base-h,x+16,base+h),'#136489')
        d.rectangle((x-15,base,x+16,270),'#136489')
    for x,y in [(20,147),(83,221),(134,217),(300,158),(433,160),(462,130)]:
        for j in range(9):
            dx=R(-24,24)
            d.line((x,y,x+dx,y-R(23,64)),'#125b84',R(2,5))
    montanha(d,[(0,76),(28,80),(35,104),(50,106),(60,122),(66,177),(87,180),(100,224),(146,216),(170,232),(271,220),(300,199),(345,207),(365,184),(393,176),(407,143),(436,129),(451,84),(480,74)],('#104e7b','#12668a','#197692'))
    for _ in range(146):
        x,y=R(0,479),R(35,230)
        if ((x-235)/177)**2+((y-110)/67)**2 < 0.9:continue
        d.point((x,y),rr.choice(['#78dde5','#61bfd3','#43b0c8']))
    # Areia e falésias de ambos os lados.
    d.polygon([(0,270),(0,232),(106,224),(209,227),(250,218),(343,221),(480,197),(480,270)],'#ddaf79')
    d.polygon([(11,233),(84,225),(244,221),(309,224),(392,214),(406,227),(367,251),(264,255),(115,246)],'#ffd98f')
    for _ in range(49):
        x,y=R(24,463),R(229,269)
        d.line((x,y,x+R(1,6),y),rr.choice([MILK,'#ecbb80','#bf8277']),1)
    pal=('#173864','#175679','#328e97')
    montanha(d,[(0,142),(32,143),(37,166),(51,163),(66,174),(77,201),(126,198),(133,226),(158,237),(206,246),(222,264),(273,270),(300,250),(353,246),(363,211),(393,201),(401,166),(438,151),(457,121),(480,129)],pal)
    for x,y,h in [(2,131,81),(31,176,67),(49,193,40),(74,211,46),(98,227,33),(129,248,26),(380,241,49),(472,144,79),(465,185,82),(417,191,48),(448,222,96)]:
        folhagem(d,x,y,h,'#106d76','#20a591')
    red=('#722f61','#f35169','#ff916c')
    pink=('#58295e','#a44189','#f276b3')
    orange=('#ab474d','#f5894e','#ffcf5e')
    for x,y,h,p in [(61,208,77,red),(15,167,80,pink),(137,242,42,orange),(468,153,85,orange),(444,195,91,red),(390,236,68,pink),(335,266,30,red)]:
        coral(d,x,y,h,p)
    for x,y in [(5,185),(90,231),(375,230),(469,211),(156,265)]:
        for _ in range(10):
            dx=x+R(-20,20)
            v=y-R(6,33)
            w=R(3,6)
            d.rectangle((dx-w,v,dx+w,y),'#654d9c')
            d.rectangle((dx-w+1,v,dx,v+R(10,27)),'#a76eb7')
            d.ellipse((dx-w-1,v-3,dx+w+1,v+3),'#df8dcc')
            d.ellipse((dx-w+1,v-1,dx+w-1,v+1),'#503571')
    for x,y,h in [(26,222,80),(70,268,55),(425,268,72),(471,220,68),(401,269,45)]:
        folhagem(d,x,y,h,'#107269','#29c582')
    for x,y,w in [(0,202,36),(20,223,39),(84,255,51),(140,268,44),(401,256,36),(446,246,47),(469,212,37)]:
        d.ellipse((x-w,y-w//2,x+w,y+w),INK)
        d.ellipse((x-w+2,y-w//2+2,x+w-3,y+w//2),'#243966')
        d.ellipse((x-w//2,y-w//2+3,x+w//3,y-w//4),'#32628a')
        for _ in range(9):
            q=x+R(-w,w)
            a=y+R(-4,13)
            dot(d,q,a,R(1,3),rr.choice(['#161d48','#393e72','#365280']))
    for x,y,color in [(46,236,'#ffba62'),(162,246,'#ff806c'),(416,239,'#ffac5e'),(356,266,PINK)]:
        pts=[]
        for i in range(10):
            a=i*math.pi/5-math.pi/2
            r=11 if i%2==0 else 5
            pts.append((x+math.cos(a)*r,y+math.sin(a)*r))
        d.polygon(pts,color,'#b94759')
        for i in range(3):
            dot(d,x-4+i*3,y+R(-2,1),1,MILK)
    bg.save(OUT/'recife.png')


# Letras desenhadas à mão. Cada célula é ampliada como pixel inteiro.
LETRAS={
'M':["1100011","1110111","1111111","1101011","1100011","1100011","1100011"],
'A':["011110","111111","110011","111111","111111","110011","110011"],
'R':["111110","111111","110011","111110","111100","110110","110011"],
'E':["111111","111111","110000","111110","110000","111111","111111"],
'C':["011111","111111","110000","110000","110000","111111","011111"],
'O':["011110","111111","110011","110011","110011","111111","011110"],
'S':["011111","111111","110000","011110","000011","111111","111110"],
'D':["11110","11111","11011","11011","11011","11111","11110"],
}


def logo():
    tinta=Image.new('RGBA',(270,124))
    d=ImageDraw.Draw(tinta)
    def letra(c,x,y,s,color):
        for j,linha in enumerate(LETRAS[c]):
            for i,v in enumerate(linha):
                if v!='1':continue
                a,b=x+i*s+(6-j)//3,y+j*s
                d.rectangle((a,b,a+s-1,b+s-1),color)
                if j==0 or LETRAS[c][j-1][i]=='0':
                    d.line((a,b,a+s-1,b),'#fffdeb')
        return x+(len(LETRAS[c][0])+1)*s
    x=59
    for i,c in enumerate('MARE'):
        y=[18,15,13,14][i]
        if i==3:
            d.polygon([(x+10,11),(x+17,4),(x+30,4),(x+21,11)],MILK)
        x=letra(c,x,y,6,MILK)
    x=12
    for i,c in enumerate('DE'):
        x=letra(c,x,72,3,AQUA)
    x=58
    for i,c in enumerate('CORES'):
        x=letra(c,x,[70,65,64,65,68][i],6,['#ff7d59','#ffda5f','#63f6b8','#70dafe','#ff84ac'][i])
    # Volume, contorno e incrustações de concha.
    base=Image.new('RGBA',tinta.size)
    for n,color in [(8,INK),(6,'#0a486a'),(5,'#3794a0'),(2,'#59cdd4')]:
        sombra=Image.new('RGBA',tinta.size,color)
        sombra.putalpha(tinta.getchannel('A'))
        base.alpha_composite(sombra,(0,n))
    base.alpha_composite(tinta)
    base=outline(base,INK,3)
    base=outline(base,'#43bbc0',1)
    d=ImageDraw.Draw(base)
    for x,y,w in [(35,39,6),(48,25,3),(249,35,5),(257,47,2),(44,107,3)]:
        star(d,x,y,w,GOLD if w>3 else MILK)
    base.save(OUT/'titulo.png')


def simbolos():
    im=Image.new('RGBA',(16*10,16))
    d=ImageDraw.Draw(im)
    for i in range(10):
        x,y=i*16+8,8
        if i==0:
            for dx in (-4,1):
                d.rectangle((x+dx,y-5,x+dx+2,y+4),MILK)
        if i==1:
            d.polygon([(x-4,y-6),(x+5,y),(x-4,y+5)],INK)
        if i==2:
            d.arc((x-6,y-6,x+5,y+5),215,534,MILK,2)
            d.polygon([(x-7,y-6),(x-7,y-1),(x-2,y-1)],MILK)
        if i==3:
            d.line((x-4,y-4,x+4,y+4),MILK,3)
            d.line((x-4,y+4,x+4,y-4),MILK,3)
        if i==4:
            d.arc((x-5,2,x+4,9),187,446,MILK,2)
            d.line((x,9,x,10),MILK,2)
            d.rectangle((x,12,x+1,13),MILK)
        if i==5:
            d.line((x+3,y-5,x-3,y,x+3,y+5),MILK,3)
        if i in (6,7):
            d.polygon([(x-7,6),(x-4,6),(x-1,3),(x-1,13),(x-4,10),(x-7,10)],MILK)
            if i==6:
                d.arc((x-3,3,x+5,13),290,70,MILK,2)
                d.arc((x-7,1,x+7,15),290,70,MILK)
            else:
                d.line((x+1,6,x+5,10),MILK,2)
                d.line((x+1,10,x+5,6),MILK,2)
        if i==8:
            d.ellipse((x-5,2,x+4,10),GOLD)
            d.rectangle((x-3,9,x+2,11),GOLD)
            d.line((x-2,13,x+1,13),MILK)
            d.line((x-3,5,x-1,4),'white',2)
        if i==9:
            d.polygon([(x-7,y-3),(x-2,y-7),(x-2,y+1)],MILK)
            d.line((x-3,y-4,x+2,y-4),MILK,3)
            d.arc((x-2,y-4,x+6,y+4),270,90,MILK,2)
            d.line((x-4,y+4,x+2,y+4),MILK,2)
    im.save(OUT/'simbolos.png')
    foam=Image.new('RGBA',(15,15))
    star(ImageDraw.Draw(foam),7,7,6,'white')
    foam.save(OUT/'brilho.png')


if __name__=='__main__':
    mar()
    logo()
    simbolos()

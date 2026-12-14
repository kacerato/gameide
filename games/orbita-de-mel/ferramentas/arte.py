"""Gera os pixels originais de Órbita de Mel (CC0). Requer Pillow."""
import json
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / 'Content'
OUT.mkdir(exist_ok=True)
INK = '#241437'
FOG = '#3e2154'
CREAM = '#fff7d5'
GOLD = '#ffca40'
AQUA = '#7ffff1'


def layer(w, h=None):
    return Image.new('RGBA', (w, h or w))


def stroke(im, color=INK, weight=1):
    mask = im.getchannel('A').filter(ImageFilter.MaxFilter(2*weight+1))
    shaded = layer(*im.size)
    shaded.paste(color, (0, 0, *im.size), mask)
    shaded.alpha_composite(im)
    return shaded


def pair(cx, cy, r, a):
    return round(cx+r*cos(a)), round(cy+r*sin(a))


def orb(d, x, y, rx, ry, color, border=None):
    d.ellipse((x-rx, y-ry, x+rx, y+ry), fill=color, outline=border)


def spark(d, x, y, r, c):
    d.line((x-r, y, x+r, y), fill=c)
    d.line((x, y-r-1, x, y+r+1), fill=c)
    if r >= 3:
        d.rectangle((x-1,y-1,x+1,y+1), fill=c)


def atlas(name, w, h, loops, frames, fn):
    sheet = layer(w*frames, h*len(loops))
    data = dict(format='gameide-atlas', version=1, image=f'Content/{name}.png', mode='slice',
                grid=dict(cellW=w, cellH=h, margin=0, spacing=0), sources=[], padding=0, pot=False, frames=[])
    anim = dict(format='gameide-anim', version=1, atlas=f'Content/{name}.atlas.json', clips=[])
    for r, (clip, fps) in enumerate(loops):
        sequence = []
        for i in range(frames):
            frame = fn(r,i)
            x, y = w*i, h*r
            sheet.alpha_composite(frame,(x,y))
            key = f'{clip}_{i}'
            data['frames'].append(dict(name=key, x=x, y=y, w=w, h=h))
            sequence.append(key)
        anim['clips'].append(dict(name=clip, frames=sequence, fps=fps, mode='loop'))
    sheet.save(OUT/(name+'.png'))
    for ext, obj in (('atlas', data), ('anim', anim)):
        (OUT/f'{name}.{ext}.json').write_text(json.dumps(obj, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


def bee(row, i):
    """Lua. Visor de duas camadas, cachecol ao vento e asas de madrepérola."""
    im=layer(64)
    d=ImageDraw.Draw(im)
    wag=(0,1,2,1,0,-1,-2,-1)[i]
    flick=(0,2,6,9,5,0,3,8)[i]
    racing=row==1
    # As antenas saem do capacete.
    for x, side in [(36,-1),(47,1)]:
        end=x+side*4+wag
        d.line((x,17,x+side,11,end,8), fill=INK, width=3)
        orb(d,end,7,3,3,GOLD,INK)
        d.point((end-1,6),fill=CREAM)
    # Par de asas.
    for wx,wy in [(21,11),(9,17)]:
        wy+=flick
        d.polygon([(28,32),(wx+5,wy),(wx-2,wy),(wx-4,wy+5),(wx+2,wy+11),(23,34)],fill='#6590dd',outline=INK)
        orb(d,wx+1,wy+4,5,5,'#94ddff',INK)
        d.polygon([(wx-3,wy+3),(wx+2,wy),(24,23+flick//2),(27,31),(wx+1,wy+8)],fill='#b7f6ff')
        d.line((wx-2,wy+3,wx+2,wy+1,wx+4,wy+2),fill='#fffdf9',width=2)
        d.line((wx+3,wy+7,23,30),fill='#7fb5f4',width=1)
    # Faixa e propulsor.
    tail=28 if racing else 32
    d.polygon([(35,37),(16,tail-3),(5,tail-4+wag),(8,tail+wag),(3,tail+4+wag),(16,tail+5),(32,43)],fill='#b72853',outline=INK)
    d.line((6,tail-3+wag,17,tail-1,29,36),fill='#ff766b',width=2)
    d.polygon([(13,40),(3,44),(14,45)],fill='#c5824e',outline=INK)
    orb(d,23,40,14,10,'#b64933',INK)
    orb(d,23,38,13,9,'#fb9226',INK)
    orb(d,23,37,12,7,GOLD)
    d.polygon([(10,39),(14,33),(18,32),(15,39),(17,45),(19,48),(14,46)],fill='#4d2641')
    d.polygon([(20,31),(26,30),(23,36),(23,43),(27,49),(22,49),(18,43),(18,37)],fill=INK)
    d.rectangle((12,36,14,37),fill='#fff599')
    for x,y in [(22,50+wag//2),(34,52-wag//2)]:
        orb(d,x,y,4,3,'#72304b',INK)
        d.line((x-2,y-1,x,y-2),fill='#e88854',width=1)
    orb(d,33,44,7,6,'#fcdf79',INK)
    orb(d,36,42,9,4,'#e13858',INK)
    d.line((33,41,40,42),fill='#ff9b64',width=2)
    # Casco e rosto.
    orb(d,41,27,18,18,'#644a96',INK)
    orb(d,41,26,17,17,'#68d2ef')
    orb(d,43,25,15,15,'#d9ffff')
    orb(d,42,29,15,13,'#7264b4',INK)
    orb(d,43,29,14,12,'#d67128',INK)
    orb(d,44,28,13,11,GOLD)
    orb(d,44,30,12,9,'#ffdf80')
    for ex in (39,51):
        if (row==0 and i==6) or row==2:
            d.line((ex-2,29,ex,27,ex+2,29),fill=INK,width=2)
        else:
            orb(d,ex,28,2,4,INK)
            d.rectangle((ex-1,25,ex,26),fill='#ffffff')
        orb(d,ex+(-2 if ex==39 else 2),33,2,1,'#ff7762')
    d.line((43,32,44,33,46,33,47,32),fill=INK)
    if row==2:
        d.rectangle((44,34,46,35),fill='#d63a59')
    d.line((29,22,31,16,36,13,44,12),fill='#ffffff',width=2)
    d.line((32,19,34,17,38,15),fill='#ffffff')
    orb(d,26,29,5,6,'#6377bc',INK)
    orb(d,26,28,3,4,'#e4fdf7')
    orb(d,26,28,2,2,'#5775bd')
    d.line((27,34,30,38,36,39),fill=INK,width=2)
    d.rectangle((35,37,38,39),fill=INK)
    orb(d,44+(2 if racing else 0),46+wag//2,4,3,'#a56453',INK)
    d.line((43,45+wag//2,45,44+wag//2),fill='#ffe782')
    spark(d,54,16,2,'#fffdf6')
    return stroke(im)


def flower(row, i):
    im=layer(100)
    d=ImageDraw.Draw(im)
    hue=[('#86244c','#ed4867','#ff8873','#ffd2a1'),('#683789','#b568ed','#f199fe','#ffcfdb'),
         ('#0b6c88','#21b99c','#71e59c','#fff9a7'),('#b84632','#f67a25','#ffc242','#fff38b'),
         ('#573673','#8264a4','#a58fc6','#d9bde3')][row]
    dry=row==4
    # Folhagem de um miniplaneta.
    shift=(0,1,1,1,0,-1,-1,-1)[i]
    for j in range(7):
        a=tau*j/7 + .24
        x,y=pair(50,51,33,a)
        tip=pair(50,51,44+shift,a+.22)
        d.polygon([pair(50,51,12,a),pair(x,y,9,a-1.57),tip,pair(x,y,10,a+1.57)], fill='#137262', outline=INK)
        d.polygon([pair(50,51,21,a),tip,pair(x,y,8,a+1.57)],fill='#5cc452')
        d.line((pair(50,51,23,a),tip),fill='#bbeb67',width=2)
    # Camadas de pétalas.
    petals=[8,7,9,8,8][row]
    for j in range(petals):
        a=tau*j/petals - pi/2 + (.16 if row==1 else 0)
        r=25+shift if not dry else 22+shift
        x,y=pair(50,50,r,a)
        size=(12 if dry else 14)+(j%2)
        orb(d,x,y+2,size+1,size+1,hue[0],INK)
        orb(d,x,y-1,size,size,hue[1])
        x,y=pair(50,48,r+4,a)
        orb(d,x,y,size-4,size-4,hue[2])
        orb(d,x-2,y-4,4,2,hue[3])
        d.line((pair(50,50,15,a),pair(50,50,26,a)),fill=hue[0],width=2)
        d.line((pair(50,50,18,a+.08),pair(50,50,23,a+.08)),fill=hue[3])
    # Centro com anel de pólen e expressão.
    orb(d,50,51,22,22,'#77315a',INK)
    orb(d,50,49,21,21,'#bf5426' if not dry else '#57396c')
    orb(d,50,48,19,19,'#ffab2f' if not dry else '#80629d')
    orb(d,50,47,17,16,'#ffda4e' if not dry else '#a596cc')
    for j in range(18):
        x,y=pair(50,48,18,tau*j/18+i*.014)
        orb(d,x,y,1,1,CREAM if not dry else '#635480')
    orb(d,45,35,5,1,'#fff489' if not dry else '#cfbbe9')
    for x in (43,57):
        if dry or i==4:
            d.line([(x-3,47),(x-1,49),(x+1,49),(x+3,47)],fill=INK,width=2)
        else:
            orb(d,x,47,2,4,INK)
            d.point((x-1,45),fill=CREAM)
        orb(d,x+(-2 if x==43 else 2),53,3,1,'#f76c45' if not dry else '#745896')
    if dry:
        orb(d,50,52,1,1,INK)
    else:
        d.line([(47,52),(49,54),(51,54),(53,52)],fill=INK,width=2)
        orb(d,50,55,1,1,'#ff6550')
        x,y=pair(50,49,34,i*tau/8)
        spark(d,x,y,3,CREAM)
    return stroke(im)


def sky(n):
    rand = Random(71+n)
    im=Image.new('RGBA',(640,360),['#1e1647','#14304c','#28184e'][n])
    d=ImageDraw.Draw(im)
    colors=[['#35205a','#522369','#692e7b','#352466','#262258'],
            ['#133e60','#164e63','#175972','#193563','#1b2354'],
            ['#442059','#652260','#7d285b','#352261','#271944']][n]
    # Nuvens planas em camadas com formas irregulares, pontilhismo, estrelas.
    for k in range(3):
        points=[(0,0),(640,0)]
        for x in range(640, -1,-10):
            y=170-k*34-0.28*x+24*sin(x/54)+12*sin(.062*x)+rand.randint(-4,4)
            points.append((x,int(y)))
        d.polygon(points,fill=colors[k])
        for x,y in points[2:]:
            orb(d,x,y,rand.randrange(8,22),rand.randrange(8,20),colors[k])
            for _ in range(3):
                p=x+rand.randint(-6,6)
                q=y+rand.randint(20,38)
                orb(d,p,q,rand.choice((0,1,2)),1,colors[k])
    for k in range(2):
        for x in range(-50,710,18):
            y=int(350-105*cos(x/114+.2)-65*sin(x/136+.6)+k*26)
            orb(d,x,y,rand.randint(25,57),rand.randint(16,42),colors[3+k])
            if y<360: d.rectangle((x,y,x+18,360),fill=colors[3+k])
    for _ in range(285):
        x,y=rand.randrange(640),rand.randrange(360)
        color=rand.choice(('#574c92','#8a5aab','#8572af','#8278ba','#a490cf','#f3d4ac','#7e79b2'))
        if rand.random()<.19:
            d.rectangle((x,y,x+1,y+1),fill=color)
        else:d.point((x,y),fill=color)
    # Duas luas distantes.
    for x,y,r in ((556,58,23),(63,252,13),(291,194,7)):
        orb(d,x,y,r,r,'#512d70')
        orb(d,x-2,y-3,r-2,r-2,'#805187')
        orb(d,x-5,y-5,r-5,r-5,'#a36187')
        orb(d,x-4,y-7,3,2,'#8e517b')
        if r>16:
            d.arc((x-r-11,y-10,x+r+12,y+9),-20,188,fill='#c38e99',width=2)
            d.arc((x-r-11,y-12,x+r+12,y+7),19,145,fill='#775279',width=1)
    for x,y in ((36,164),(176,56),(454,318),(580,233),(379,25),(318,310),(355,150),(58,61),(243,127),(163,309)):
        spark(d,x,y,2,rand.choice(('#a091d2','#93c3d4','#f5a889')))
    im.save(OUT/['estrelas.png','oceano.png','aurora.png'][n])


def folhagem():
    im=layer(640,360)
    d=ImageDraw.Draw(im)
    rand=Random(53)
    for x in range(-5,650,6):
        high=20+35*(abs(x-320)/320)**4
        for k, c in [(1,'#534188'),(2,'#332363'),(3,'#211843')]:
            h=rand.randint(0,int(high))//k
            a=rand.uniform(-2.6,-.8)
            tip=pair(x,360,h,a)
            d.polygon([(x-6,360),(x-4,360-h*.32),tip,(x+8,360-h*.38),(x+13,360)],fill=c)
    for edge,sign in ((0,1),(639,-1)):
        for j in range(16):
            x=edge+sign*rand.randint(0,62)
            y=360-rand.randint(20,77)+abs(x-edge)//2
            a=rand.uniform(.1,.65)
            d.line((x-14*sign,360,x,y),fill='#341955',width=4)
            d.line((x-14*sign,360,x,y),fill='#23828a',width=2)
            for v in (-1,1):
                d.polygon([(x,y+15),(x+9*v,y-1),(x+21*v,y-6),(x+14*v,y+11)],fill='#207080',outline=INK)
                d.line((x,y+14,x+20*v,y-5),fill='#36c19c',width=2)
            if j%2:
                for k in range(5):
                    xx,yy=pair(x,y,6,k*tau/5)
                    orb(d,xx,yy,4,4,'#df5386',INK)
                orb(d,x,y,4,4,GOLD,INK)
    im.save(OUT/'folhas.png')


# Fonte de corpo próprio com ascendentes reservadas para os acentos.
GLYPHS={
 'A':'0e11111f111111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
 'E':'1f10101e10101f','F':'1f10101e101010','G':'0f10101311110f','H':'1111111f111111',
 'I':'0e04040404040e','J':'0702020202120c','K':'11121418141211','L':'1010101010101f',
 'M':'111b1515111111','N':'11191515131111','O':'0e11111111110e','P':'1e11111e101010',
 'Q':'0e11111115120d','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404',
 'U':'1111111111110e','V':'11111111110a04','W':'1111111515150a','X':'11110a040a1111',
 'Y':'1111110a040404','Z':'1f01020408101f','0':'0e11131519110e','1':'040c040404040e',
 '2':'1e01010e10101f','3':'1e01010e01011e','4':'02060a121f0202','5':'1f10101e01011e',
 '6':'0f10101e11110e','7':'1f010102040808','8':'0e11110e11110e','9':'0e11110f01011e',
 '!':'04040404040004','?':'0e110102040004','+':'0004041f040400','-':'0000001f000000',
 '.':'00000000000c0c',',':'00000000000c08',':':'00040400040400','/':'01010204081010',
 '<':'01020408040201','>':'10080402040810',' ':'00000000000000'
}
ACCENTS={'Á':'A','É':'E','Í':'I','Ó':'O','Ú':'U','Ê':'E','Â':'A','Ã':'A','Õ':'O','Ç':'C','À':'A'}
CHARS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?+-.,:/<> ÁÉÍÓÚÊÂÃÕÇÀ'


def glyph(letter):
    im=layer(5,12)
    d=ImageDraw.Draw(im)
    rows=bytes.fromhex(GLYPHS[ACCENTS.get(letter,letter)])
    for y,value in enumerate(rows):
        for x in range(5):
            if value&(1<<(4-x)):d.point((x,y+3), fill='white')
    if letter in 'ÁÉÍÓÚ':d.line([(3,0),(2,1)],fill='white')
    if letter in 'À':d.line([(1,0),(2,1)],fill='white')
    if letter in 'ÊÂ':d.line([(1,1),(2,0),(3,1)],fill='white')
    if letter in 'ÃÕ':d.line([(0,1),(1,0),(3,1),(4,0)],fill='white')
    if letter=='Ç':d.line([(2,10),(1,11)],fill='white')
    return im


def lettering():
    font=layer(6*len(CHARS),12)
    for i,c in enumerate(CHARS):font.alpha_composite(glyph(c),(i*6,0))
    font.save(OUT/'fonte.png')
    emblema=layer(390,220)
    for txt,x,y,s,main,edge,bottom in [('ÓRBITA',20,11,10,'#fff4af','#fffdf5','#efa34c'),
            ('DE',64,125,5,'#ffeafe','#fffdff','#d377a4'),('MEL',144,91,11,'#ffc329','#fff995','#e65a2d')]:
        for i,c in enumerate(txt):
            xx=x+6*i*s
            yy=y
            shape=glyph(c).resize((s*5,s*12),Image.Resampling.NEAREST)
            shape=shape.filter(ImageFilter.MaxFilter(5))
            mask=shape.getchannel('A')
            cut=Image.new('RGBA',shape.size,main)
            cut.putalpha(mask)
            d=ImageDraw.Draw(cut)
            for px in range(shape.width):
                for py in range(4,shape.height-4):
                    if not mask.getpixel((px,py)):continue
                    if not mask.getpixel((px,py-2)): d.point((px,py),fill=edge)
                    if not mask.getpixel((px,py+3)): d.point((px,py),fill=bottom)
            shadow=Image.new('RGBA',shape.size,'#a33540')
            shadow.putalpha(mask)
            for offset in (6,3,0):
                emblema.alpha_composite(shadow,(xx,yy+offset))
            emblema.alpha_composite(cut,(xx,yy))
    emblema=stroke(stroke(stroke(emblema,INK,4),'#f97a52',2),INK,2)
    d=ImageDraw.Draw(emblema)
    for x,y in ((25,14),(118,48),(181,90),(331,122),(210,157),(57,95)):
        spark(d,x,y+20,5,'#ffffff')
    emblema.save(OUT/'logo.png')


def icons():
    im=layer(192,24)
    d=ImageDraw.Draw(im)
    # Coração, estrela, áudio, silêncio, pausa, seta, gota de mel e coroa.
    d.polygon([(4,11),(19,11),(12,20)],fill='#f75f63')
    for x in (8,15):orb(d,x,10,4,4,'#f75f63')
    d.line((6,9,8,7),fill=CREAM,width=2)
    p=[pair(36,12,9 if i%2==0 else 4, i*pi/5 - pi/2) for i in range(10)]
    d.polygon(p,fill=GOLD)
    spark(d,36,12,2,CREAM)
    for k in (48,72):
        d.polygon([(k+3,9),(k+6,9),(k+11,5),(k+11,19),(k+6,15),(k+3,15)],fill=CREAM)
    for r in (5,9):
        d.arc((58-r,12-r,58+r,12+r),-55,55,fill=CREAM,width=2)
    d.line((86,9,91,15),fill='#ff8c79',width=2)
    d.line((86,15,91,9),fill='#ff8c79',width=2)
    d.rectangle((102,5,105,18),fill=CREAM)
    d.rectangle((110,5,113,18),fill=CREAM)
    d.polygon([(128,5),(137,12),(128,19)],fill=CREAM)
    d.polygon([(156,3),(150,12),(162,12)],fill=GOLD)
    orb(d,156,14,6,6,GOLD)
    d.line((153,12,152,15,154,17),fill=CREAM,width=2)
    d.polygon([(171,7),(176,11),(180,4),(184,11),(189,7),(187,17),(173,17)],fill=GOLD)
    d.line((173,19,187,19),fill='#ff873a',width=2)
    orb(d,180,13,1,2,'#f55672')
    stroke(im).save(OUT/'icones.png')


if __name__=='__main__':
    atlas('abelha',64,64,[('orbitar',12),('voar',18),('festejar',12)],8,bee)
    atlas('flores',100,100,[('hibisco',5),('iris',5),('lima',5),('sol',5),('dormindo',4)],8,flower)
    for n in range(3):sky(n)
    folhagem()
    lettering()
    icons()

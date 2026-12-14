"""Arte original CC0 de Maré de Cores. Execute com Python 3.10+ e Pillow."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / 'assets'
OUT.mkdir(exist_ok=True)
INK, DEEP = '#101b41', '#092749'
MILK, GOLD, ORANGE = '#fff9da', '#ffda5f', '#f78540'
AQUA, TEAL, PINK = '#81f1d0', '#1bbfb7', '#fd6791'
DARK = '#183358'
SPECIES = ['palhaco','baiacu','anjo','beta','cirurgiao','mandarin']


def write_json(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


def outline(image, color=INK, radius=1):
    mask=image.getchannel("A").filter(ImageFilter.MaxFilter(2*radius + 1))
    edge=Image.new("RGBA",image.size,color)
    edge.putalpha(mask)
    return Image.alpha_composite(edge,image)


def dot(d,x,y,r,c):
    d.ellipse((x-r,y-r,x+r,y+r),c)


def star(d,x,y,s,color=MILK):
    d.line([(x,y-s),(x,y+s)],color)
    d.line([(x-s,y),(x+s,y)],color)
    if s>2:
        d.rectangle((x-1,y-1,x+1,y+1),color)


def peixe(kind,k):
    im = Image.new('RGBA',(32,32))
    d = ImageDraw.Draw(im)
    e,p,r,l = d.ellipse, d.polygon, d.rectangle, d.line
    tail = (1, 3, 1, 0)[k]
    v = (0, -1, 0, 1)[k]
    if kind == 'palhaco':
        p([(10,16),(2+tail,10),(1+tail,16),(2+tail,22),(9,20)], '#ff6c37')
        l([(2+tail,12),(2+tail,20)], '#bc3151')
        p([(11,12),(14,6),(18,6),(22,12)], '#f94139')
        e((6,9,29,24), '#ff6c37')
        e((13,16,26,24), '#ffb43e')
        l([(18,10),(23,10),(26,12)], '#ffe581',2)
        for x,h in [(9,4),(18,6)]:
            poly=[(x+1,16-h),(x-1,16),(x+1,17+h)]
            l(poly,INK,5)
            l(poly,MILK,3)
        p([(17,17),(11,18+v),(13,21+v),(16,21)],'#eb3a39')
        l([(13,18+v),(15,18)],'#ffb33c')
    elif kind == 'baiacu':
        p([(9,16),(2+tail,12),(2+tail,20)], ORANGE)
        for x,y in [(10,9),(16,6),(22,7),(26,11),(26,23),(12,25),(17,25),(8,22),(7,16)]:
            p([(x-2,y+1 if y<16 else y-1),(x+2,y+1 if y<16 else y-1),(round(x+(x-17)*0.28),round(y+(y-16)*0.35))],GOLD)
        e((7,6,28,26), '#ffa435')
        e((8,6,27,23), GOLD)
        e((11,16,28,25), MILK)
        for x,y in [(11,12),(14,9),(18,10),(16,14),(13,14)]:
            dot(d,x,y,1,'#df7e2d')
        p([(16,17),(10,16+v),(10,20+v),(14,21)],ORANGE)
        r((26,17,29,19), '#f68742')
    elif kind == 'anjo':
        p([(4+tail,10),(11,15),(11,18),(3+tail,22),(5+tail,16)],'#16bdaf')
        p([(8,16),(10,10),(17,4),(17,2),(22,4),(24,11),(29,16),(24,20),(19,28),(15,29),(16,26),(10,21)],'#39dfac')
        p([(11,14),(18,4),(20,6),(15,17)],'#b7ffd7')
        p([(14,22),(20,26),(16,29)],TEAL)
        for x in (11,17):
            p([(x+1,12),(x+6,8),(x+2,14),(x+3,21),(x+1,19)],'#167f91')
        p([(18,18),(13,17+v),(14,21+v)], GOLD)
        l([(23,19),(24,19),(27,17)], MILK,2)
    elif kind=='beta':
        p([(14,14),(9,8),(4+tail,7),(1+tail,10),(2+tail,15),(1+tail,19),(3+tail,24),(9,23),(13,19)],'#c03a89')
        l([(5+tail,7),(3+tail,11),(4+tail,16),(3+tail,20),(5+tail,23)],'#ff8fb2',3)
        p([(13,12),(8,7),(12,5),(19,4),(24,10)], '#f565a1')
        p([(12,17),(8,25),(3+tail,26),(10,27),(19,24),(23,18)],'#e44181')
        e((9,10,29,21),'#fc569b')
        e((13,9,27,18),'#ff90b7')
        l([(14,11),(18,10),(24,10)],'#ffd1da')
        p([(19,17),(14,19+v),(13,23+v),(17,21)],'#bd326b')
        l([(24,21),(21,24),(19,24)],'#ff90b7')
    elif kind=='cirurgiao':
        p([(13,14),(3+tail,9),(5+tail,16),(3+tail,23),(12,18)],GOLD)
        e((8,8,29,23),'#349dff')
        p([(7,15),(14,8),(19,7),(25,9),(17,11),(12,14),(20,14),(17,19),(11,17),(8,19)],'#164397')
        p([(12,20),(21,23),(27,21),(25,24),(18,25)],'#2881d5')
        e((14,11,18,13),'#8decfe')
        p([(18,19),(15,21+v),(19,20+v),(20,17)],GOLD)
        l([(21,19),(26,20)], '#c4fcff',2)
    else:
        p([(11,16),(3+tail,11),(1+tail,15),(3+tail,21),(11,18)],'#b67eff')
        p([(10,12),(11,4),(18,9),(19,4),(26,13)], '#8853e7')
        e((7,10,28,23), '#b180fa')
        e((18,16,28,22),'#ecbaff')
        for x in range(8,19,5):
            l([(x+1,11),(x,14),(x+3,17),(x+1,19)],'#6842b4',2)
            l([(x+2,12),(x+1,14)],AQUA)
        p([(18,18),(13,21+v),(13,24+v),(18,22)],'#8a53db')
        l([(16,24+v),(10,26),(7,25)],AQUA)
    eyeX,eyeY = (23,15) if kind!='baiacu' else (22,14)
    e((eyeX-3,eyeY-3,eyeX+3,eyeY+3), MILK)
    e((eyeX-1,eyeY-2,eyeX+3,eyeY+2), INK)
    r((eyeX,eyeY-2,eyeX+1,eyeY-1),'white')
    l([(eyeX-4,eyeY+4),(eyeX-2,eyeY+4)],'#ec4a6d')
    if kind!='baiacu':
        l([(26,18),(27,19),(28,18)],INK)
    return outline(im)


def lia(_,k):
    """Lia com touca de mergulho, cilindro e pés de pato articulados."""
    im=Image.new('RGBA',(80,64))
    d=ImageDraw.Draw(im)
    p,e,l,r = d.polygon,d.ellipse,d.line,d.rounded_rectangle
    t=(0,1,2,1,0,-1,-2,-1)[k]
    blue='#274571'
    hair='#542445'
    skin='#c56548'
    light='#fc9d61'
    for s in (-1,1):
        x=17-(s+1)*2
        y=43+s*(5+2*t)
        tip=y+2*s*t
        l([(31,38),(x+5,y-1),(x,y)],INK,8)
        l([(31,38),(x+5,y-1),(x,y)],blue if s>0 else '#392d59',5)
        p([(x,y-3),(x,y+3),(x-10,tip+4),(x-12,tip-1),(x-11,tip-4)],'#ff953c' if s>0 else '#ed5948')
        l([(x-9,tip-3),(x-2,y-2)],GOLD,2)
        l([(x-8,tip+2),(x-3,y+1)],'#ca4144')
    e((19,21,39,39),INK)
    r((18,22,38,32),5,'#388bb2',INK,1)
    r((18,22,36,27),3,'#76e4df')
    l([(25,22),(25,31)],DARK,3)
    p([(21,36),(34,30),(48,30),(49,40),(35,44),(26,45)],'#253865')
    p([(29,34),(44,29),(49,33),(47,39),(31,40)],'#ed7e3a')
    l([(28,36),(32,44)],GOLD,3)
    # Cachecol de laço solto
    p([(42,32),(35,20+t),(22,20+t),(15,14+t),(11,15+t),(19,22+t),(33,25+t),(38,34)],'#e4365b')
    l([(13,15+t),(20,19+t),(25,20+t)],'#ff7f78',2)
    # Cachos
    for a,b,c in [(36,16,10),(40,11,9),(49,13,10),(54,18,11),(35,25,10),(30,21,6),(27,16,6)]:
        dot(d,a,b,c,hair)
        e((a-c+2,b-c+2,a+1,b-1),'#84384e')
        e((a-c+3,b-c+2,a,b-c+4),'#e96357')
    e((35,7,68,40),INK)
    e((36,8,67,38),skin)
    e((43,12,67,37),light)
    # Touca com listra, presilha de estrela
    p([(34,16),(36,10),(42,6),(49,4),(58,5),(63,8),(67,13),(65,17),(54,12),(45,13),(39,21)], '#f19931')
    p([(36,14),(40,9),(49,5),(58,6),(63,10),(51,9),(43,12),(39,16)], GOLD)
    l([(42,10),(50,7),(57,8)],MILK,2)
    p([(43,12),(51,11),(58,12),(64,16),(56,19),(47,16),(44,20),(40,21)],hair)
    r((33,18,47,24),2,DARK)
    r((35,19,44,20),1,TEAL)
    dot(d,37,25,4,skin)
    dot(d,37,25,2,'#9f4140')
    star(d,38,14,4,'#f95764')
    dot(d,38,14,2,ORANGE)
    dot(d,38,14,1,MILK)
    # Óculos com reflexos e olhos visíveis
    r((40,15,71,31),6,INK)
    r((41,16,70,30),6,TEAL)
    r((42,17,69,29),5,AQUA)
    r((43,18,68,28),4,'#77bbc5')
    r((44,20,67,28),3,'#baffe2')
    for x in (52,64):
        if k==6:
            l([(x-2,24),(x,23),(x+2,24)],INK,2)
        else:
            e((x-2,20,x+2,26),INK)
            dot(d,x+1,21,1,'white')
            d.point((x+1,25),'#546ab9')
    l([(44,22),(48,18)],'white',2)
    l([(56,26),(61,21)],'white',1)
    l([(46,29),(51,29)],'#f45754',2)
    l([(62,29),(65,29)],'#f45754',2)
    p([(55,28),(57,25),(59,28)],'#d46c49')
    l([(54,32),(56,34),(59,34),(61,32)],INK,2)
    l([(56,32),(59,32)],MILK)
    l([(42,36),(42,43),(50,46),(57,45)],INK,7)
    l([(42,36),(42,43),(50,46),(57,45)],blue,4)
    r((51,42,55,48),1,GOLD)
    e((55,41,63,48),light)
    l([(60,42),(64,39)],light,3)
    l([(58,48),(61,47)],skin)
    # Extremo do regulador
    l([(38,28),(32,32),(32,37),(37,39)],INK,3)
    return outline(im)


def atlas(name, cells, n, size, draw, fps):
    w,h=size
    sheet=Image.new('RGBA',(w*n,h*len(cells)))
    frames,clips=[],[]
    for i,cell in enumerate(cells):
        names=[]
        for j in range(n):
            x,y=j*w,i*h
            nm=f'{cell}_{j}'
            names.append(nm)
            frames.append(dict(name=nm,x=x,y=y,w=w,h=h))
            sheet.paste(draw(cell,j),(x,y))
        clips.append(dict(name=cell,frames=names,fps=fps,mode='loop'))
    sheet.save(OUT/f'{name}.png')
    write_json(f'{name}.atlas.json',dict(format='gameide-atlas',version=1,image=f'assets/{name}.png',
        mode='slice',grid=dict(cellW=w,cellH=h,margin=0,spacing=0),sources=[],padding=0,pot=False,frames=frames))
    write_json(f'{name}.anim.json',dict(format='gameide-anim',version=1,atlas=f'assets/{name}.atlas.json',clips=clips))


if __name__=='__main__':
    atlas('cardume',SPECIES,4,(32,32),peixe,7)
    atlas('lia',['mergulho'],8,(80,64),lia,5)

"""Sprites originais e retrato do Batuque. CC0."""
from oficina import *

def cat(action,i):
    a=Art(32,32)
    # Patas seguem dois passos assíncronos e a cauda faz o contrapeso.
    running=action=="correr"
    dancing=action=="festa"
    air=action in ("cair","salto")
    lift=(1,2,1,0,1,2,1,0)[i] if running else (i%3 if dancing else int(i in (2,3)))
    top=7-lift
    dx=1 if running else 0
    tailY=14+(i//2)%2 if not running else 18+(i%3)
    if air: tailY=23 if action=="salto" else 11
    tail=[(13,23-lift),(9,24-lift),(5,23-lift),(3,tailY+3),(4,tailY),(6,tailY-1)]
    a.line(wine,*tail,k=4)
    a.line(orange,*[(x,y-1) for x,y in tail],k=2)
    a.box(3,tailY+1,3,2,coral)
    a.box(4,tailY-2,4,3,white)
    for j in [0,1]:
        leg=(i+j*4)%8
        x=11+6*j
        fx=x+([-4,-2,0,4,5,4,0,-3][leg] if running else [-3,3][j] if air else (j*2-1)*(2 if dancing else 0))
        fy=29-([2,0,0,1,2,3,3,3][leg] if running else [3,1][j] if air else (i+j)%2*2 if dancing else 0)
        a.line(wine,(x,23-lift),(fx,fy-1),k=4)
        a.box(fx-1,fy-2,5,3,cream if j==0 else white)
    a.disk(15,22-lift,5,4,orange)
    a.box(14,22-lift,5,4,cream)
    a.line(teal,(12,19-lift),(6,17-lift),(3,17-lift+(i%3)-1),k=3)
    a.box(3,16-lift+(i%3)-1,3,1,aqua)
    a.box(10,18-lift,12,3,ocean)
    a.box(10,18-lift,12,2,aqua)
    # Cabeça, orelhas, bigodes e franja.
    a.poly(coral,(8+dx,top-3),(15,top),(20,top),(24+dx,top-3),(24+dx,top+4),(26+dx,top+9),(22,top+11),(12,top+11),(8+dx,top+8))
    a.poly(orange,(9+dx,top-2),(15,top+1),(20,top+1),(23+dx,top-2),(24+dx,top+5),(24,top+8),(10+dx,top+8))
    a.box(10+dx,top,2,3,wine)
    a.box(21+dx,top,2,2,wine)
    a.box(14+dx,top+2,10,7,orange)
    a.poly(white,(13+dx,top+9),(16+dx,top+7),(21+dx,top+6),(25+dx,top+8),(24+dx,top+10),(15+dx,top+10))
    a.box(17+dx,top+2,2,3,coral)
    a.box(9+dx,top+5,3,1,wine)
    a.box(9+dx,top+7,2,1,wine)
    for x in [15+dx,22+dx]:
        blink=(i==5 and action=="parado") or dancing
        a.box(x,top+(6 if blink else 4),2,1 if blink else 3,ink)
        if not blink: a.dot(x,top+4,white)
    a.box(19+dx,top+7,2,1,ink)
    a.dot(19+dx,top+8,wine)
    a.box(13+dx,top+7,2,1,red)
    # Mini chapéu de palha com fita e pena.
    a.box(11+dx,top-1,11,2,cream)
    a.box(13+dx,top-4,7,3,gold)
    a.box(13+dx,top-2,7,1,red)
    a.box(13+dx,top-4,4,1,white)
    a.box(10+dx,top-4,2,2,aqua)
    # Tamborim e baqueta.
    a.box(18,21-lift,7,5,wine)
    a.box(18,21-lift,7,3,red)
    a.box(18,20-lift,7,2,cream)
    a.box(18,25-lift,7,1,gold)
    a.box(21,22-lift,1,3,gold)
    a.box(14,21-lift,4,3,white)
    ty=18-lift-((i%3)*2 if dancing or air else i%2)
    a.line(gold,(25,22-lift),(28,ty))
    a.box(27,ty-1,3,3,cream)
    a.outline()
    return a

def tambor(i):
    a=Art(32,32)
    y=[12,17,11,12][i]
    a.disk(16,28,12,2,ink)
    a.box(4,y,24,27-y,wine)
    a.box(7,y,17,28-y,red)
    a.box(8,y,7,28-y,coral)
    for x in range(5,27,7):
        a.line(cream,(x,y+3),(x+3,26),(x+6,y+3))
        a.box(x+2,25,3,2,orange)
    a.box(4,27,24,2,orange)
    a.box(3,y,26,4,teal)
    a.box(3,y,26,1,aqua)
    a.box(5,y-1,22,2,cream)
    a.box(7,y-2,18,2,white)
    a.box(10,y+1,11,1,white)
    a.outline()
    return a

def note(i):
    a=Art(32,32)
    d=(0,1,2,1)[i]
    a.box(16,10+d,3,11,gold)
    a.box(18,10+d,4,4,gold)
    a.box(21,12+d,2,3,orange)
    a.box(16,10+d,2,7,cream)
    a.disk(14,20+d,4,3,orange)
    a.disk(14,19+d,4,2,gold)
    a.box(11,18+d,4,1,white)
    a.outline(ink,1)
    for x,y in [(9,11+d),(23,21-d)]:
        a.box(x-1,y,3,1,white)
        a.box(x,y-1,1,3,white)
    return a

def host(i,j):
    a=Art(32,32)
    skin,sun,shirt=[("#ae564c","#e69160",aqua),("#673650","#ad6051",gold),("#ac5749","#ec9362",pink)][i]
    k=(0,1,2,0)[j]
    a.box(11,24,4,6,blue)
    a.box(18,24,4,6,ocean)
    a.box(9,28,6,2,cream)
    a.box(18,28,6,2,cream)
    a.box(10,16-k,13,10,shirt)
    a.box(12,22-k,9,2,ocean)
    for l,x in enumerate([8,24]):
        y=16-k+((-4 if j%2==l else 4) if i!=2 else 4)
        a.line(skin,(13+l*6,17-k),(x,y),k=4)
        a.disk(x,y,2,2,sun)
        if i!=2:
            a.box(x-1,y-6,2,5,gold)
            a.disk(x,y-7,2,3,red)
            a.box(x-2,y-8,5,2,cream)
    a.disk(16,11-k,7,7,ink)
    a.disk(16,11-k,6,6,skin)
    a.box(11,10-k,10,4,sun)
    if i==0:
        a.box(10,6-k,13,4,wine)
        a.box(9,8-k,15,2,red)
        a.box(13,4-k,3,2,red)
        a.box(13,2-k,3,2,orange)
    elif i==1:
        for x,y in [(10,6),(16,5),(22,6)]:a.disk(x,y-k,3,3,plum)
        a.box(9,8-k,15,2,aqua)
        a.disk(22,9-k,2,2,gold)
    else:
        a.box(9,7-k,15,2,cream)
        a.box(11,4-k,11,3,gold)
        a.box(11,6-k,11,1,teal)
        a.box(6,18-k,21,6,red)
        for x in range(11,23,2):a.box(x,18-k,1,6,cream)
    a.box(13,11-k,2,2,ink);a.box(18,11-k,2,2,ink)
    a.box(15,14-k,3,1,white)
    a.outline()
    return a

def cover():
    a=Art(110,132)
    # Cauda em arco junto ao surdo.
    for c,w in [(ink,14),(coral,10),(orange,7)]:
        a.line(c,(49,85),(24,84),(15,75),(15,61),(20,54),(25,55),k=w)
    a.box(11,65,9,4,red)
    a.box(19,51,9,8,white)
    a.disk(27,54,4,4,cream)
    # Patas e fantasia.
    a.poly(coral,(40,58),(72,57),(81,85),(58,99),(29,88))
    a.disk(57,72,14,18,white)
    a.poly(ocean,(28,62),(6,70),(8,77),(2,82),(17,81),(36,68))
    a.poly(aqua,(35,62),(16,66),(6,63),(5,70),(13,73),(27,71))
    for x in [32,70]:
        a.disk(x,89,10,6,ink)
        a.disk(x,88,8,5,cream)
        a.box(x-3,86,1,4,orange)
    a.disk(54,62,27,8,ink)
    a.disk(54,61,26,7,teal)
    a.disk(55,61,21,5,aqua)
    # Cabeça de gato.
    a.poly(ink,(22,13),(44,28),(62,28),(87,13),(85,45),(90,56),(76,62),(54,65),(31,61),(21,54),(25,44))
    a.poly(coral,(24,16),(43,29),(62,29),(85,16),(83,45),(87,55),(74,60),(54,63),(32,59),(24,53),(28,44))
    for x,side in [(27,1),(82,-1)]:
        a.poly(wine,(x,21),(x+side*11,33),(x+side*2,39))
        a.poly(pink,(x+side*2,26),(x+side*8,33),(x+side*3,36))
    a.disk(56,44,26,16,orange)
    a.poly(white,(28,54),(43,50),(58,47),(66,47),(86,54),(72,61),(54,62),(39,59))
    for x in [41,69]:
        a.disk(x+1,44,5,7,ink)
        a.disk(x+3,42,2,2,white)
        a.box(x-6,51,7,3,red)
    a.poly(ink,(53,47),(61,47),(58,51),(56,51))
    a.poly(ink,(51,53),(64,53),(60,59),(55,59))
    a.box(55,56,5,2,red)
    for x,s in [(28,1),(83,-1)]:
        for dy in [0,4]:a.line(ink,(x+6*s,52+dy),(x-8*s,50+dy*2))
    for x in [48,54,60]:a.box(x,33,3,6 if x==54 else 4,red)
    # Chapéu de palha e penas.
    a.poly(ink,(35,16),(68,11),(75,25),(82,25),(85,30),(32,36),(28,31),(33,29))
    a.poly(gold,(37,18),(67,13),(73,26),(36,32))
    a.line(cream,(39,18),(66,14),k=2)
    a.line(red,(36,26),(72,21),k=5)
    a.line(cream,(31,32),(82,27),k=4)
    a.line(orange,(34,34),(80,29),k=2)
    a.poly(teal,(38,26),(26,15),(24,4),(33,7),(39,17))
    a.poly(aqua,(37,23),(28,14),(26,6),(34,14))
    a.line(ink,(37,24),(30,12))
    a.poly(red,(39,24),(34,11),(37,6),(42,10),(43,19))
    a.disk(39,25,4,4,gold)
    a.disk(56,68,5,5,ink)
    a.disk(56,68,4,4,gold)
    a.box(55,69,3,2,orange)
    # Baquetas.
    for x,y,ex,ey in [(38,74,13,47),(78,71,98,36)]:
        a.line(ink,(x,y),(ex,ey),k=5)
        a.line(gold,(x,y),(ex,ey),k=3)
        a.disk(ex,ey,5,5,ink)
        a.disk(ex,ey,4,4,cream)
        a.box(ex-2,ey-2,3,2,white)
        a.disk(x,y,7,6,ink)
        a.disk(x,y-1,6,5,white)
        a.box(x-3,y-1,1,3,orange)
    # Surdo do bloco.
    a.box(24,90,63,34,ink)
    a.box(26,91,59,31,red)
    a.box(29,92,17,29,coral)
    for x in range(27,81,14):
        a.line(ink,(x,95),(x+7,120),(x+14,95),k=4)
        a.line(cream,(x,95),(x+7,120),(x+14,95),k=2)
    a.box(23,120,65,4,gold)
    a.disk(55,92,33,6,ink)
    a.box(23,91,65,6,teal)
    a.disk(55,90,32,6,aqua)
    a.disk(55,90,29,5,white)
    a.disk(55,90,22,3,cream)
    a.outline(ink,1)
    a.save("capa")

def make():
    cover()
    atlas("batuque",[(n,f,[cat(n,i) for i in range(t)]) for n,f,t in [
        ("parado",5,8),("correr",13,8),("salto",8,4),("cair",7,4),("festa",10,8)]],8)
    atlas("festa",[("tambor",12,[tambor(i) for i in range(4)]),("nota",6,[note(i) for i in range(4)])]+
          [(nome,7,[host(j,i) for i in range(4)]) for j,nome in enumerate(["bia","dora","tito"])],4)
if __name__=="__main__": make()

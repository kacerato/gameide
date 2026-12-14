"""Primitivas e alfabeto em pixels do letreiro do Cine Coral."""
from PIL import Image,ImageDraw
from pathlib import Path
import math,random,json
DEST=Path(__file__).resolve().parents[1]/"assets"
DEST.mkdir(exist_ok=True)
INK="211834";CREAM="fff0cd";ORANGE="ff743e";OCHRE="ffc348";TURQ="3ce6cc";RUST="c13a4d"
def col(c):return '#'+c if type(c)==str and not c.startswith('#') else c
def mix(c,t):return ''.join('%02x'%max(0,min(255,round(int(c[i:i+2],16)*t))) for i in range(0,6,2))
class Art:
 def __init__(s,w,h,bg=(0,0,0,0)):
    s.im=Image.new('RGBA',(w,h),col(bg));s.d=ImageDraw.Draw(s.im)
 def box(s,x,y,w,h,c):
    if w>0 and h>0:s.d.rectangle((int(x),int(y),int(x+w-1),int(y+h-1)),fill=col(c))
 def dot(s,x,y,c):s.d.point((int(x),int(y)),fill=col(c))
 def line(s,c,*xy,w=1):s.d.line(xy,fill=col(c),width=w)
 def poly(s,c,*xy):s.d.polygon(xy,fill=col(c))
 def oval(s,x,y,w,h,c):s.d.ellipse((int(x),int(y),int(x+w-1),int(y+h-1)),fill=col(c))
 def add(s,art,x,y):
    im=art.im if isinstance(art,Art) else art
    s.im.alpha_composite(im,(int(x),int(y)))
 def save(s,name):s.im.save(DEST/(name+'.png'),compress_level=8)
 def text(s,x,y,word,c=CREAM,b=1,center=False,k=1):
    if center:x-=int((len(word)*(5+k)-k)*b/2)
    for ch in word:
     for j,v in enumerate(FONT[ch]):
      for i in range(5):
       if v&(16>>i):s.box(x+i*b,y+(j-2)*b,b,b,c)
     x+=b*(5+k)
def atlas(name,w,h,clips,num,fps=9):
    frames=[];anims=[]
    for r,action in enumerate(clips):
        names=[]
        for i in range(num):
            key=f'{action}_{i}';names.append(key)
            frames.append(dict(name=key,x=i*w,y=r*h,w=w,h=h))
        anims.append(dict(name=action,fps=fps,frames=names,mode='loop'))
    for suf,doc in [('.atlas',dict(format="gameide-atlas",version=1,image="assets/"+name+".png",mode="slice",grid=dict(cellW=w,cellH=h,margin=0,spacing=0),sources=[],padding=0,pot=False,frames=frames)),('.anim',dict(format="gameide-anim",version=1,atlas="assets/"+name+".atlas.json",clips=anims))]:
        (DEST/(name+suf+'.json')).write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
FONT={}
for ln in """A 0e11111f111111
B 1e11111e11111e
C 0f10101010100f
D 1e11111111111e
E 1f10101e10101f
F 1f10101e101010
G 0f10101311110f
H 1111111f111111
I 0e04040404040e
J 0702020212120c
K 11121418141211
L 1010101010101f
M 111b1515111111
N 11191915131311
O 0e11111111110e
P 1e11111e101010
Q 0e11111115120d
R 1e11111e141211
S 0f10100e01011e
T 1f040404040404
U 1111111111110e
V 11111111110a04
W 1111111515150a
X 11110a040a1111
Y 11110a04040404
Z 1f01020408101f
0 0e11131519110e
1 040c040404040e
2 1e01010e10101f
3 1e01010e01011e
4 1111111f010101
5 1f10101e01011e
6 0e10101e11110e
7 1f010102040808
8 0e11110e11110e
9 0e11110f01010e
- 0000001f000000
. 00000000000606
, 00000000000604
: 00060600060600
! 04040404040004
? 0e110102040004
/ 01010204081010
+ 0004041f040400
% 19190204081313
> 00100804081000
< 00010204040200
' 04040000000000
= 00001f001f0000
$ 040f140e051e04
( 02040808080402
) 08040202020408
* 0004150e150400
# 0a0a1f0a1f0a0a""".splitlines():
    c,n=ln.split();FONT[c]=[0,0]+list(bytes.fromhex(n))
FONT[' ']=[0]*9
for chars,bits in [('ÁÉÍÓÚ',[2,4]),('ÂÊÔ',[4,10]),('ÃÕ',[10,20]),('À',[8,4])]:
 for ch in chars:
    import unicodedata
    FONT[ch]=bits+FONT[unicodedata.normalize("NFD",ch)[0]][2:]
FONT['Ç']=[0,15,16,16,16,15,4,2,4]
def fonte():
    page=Art(6*16,10*math.ceil(len(FONT)/16))
    for j,c in enumerate(FONT):page.text(j%16*6,j//16*10+2,c,"ffffff")
    page.save("letras")
    (DEST/'letras.json').write_text(json.dumps(dict(glifos=''.join(FONT),largura=6,altura=10,colunas=16),ensure_ascii=False),encoding='utf8')
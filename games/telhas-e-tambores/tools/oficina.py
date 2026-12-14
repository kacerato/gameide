"""Ferramentas para desenhar os pixels de Telhas e Tambores. CC0."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from random import Random
import json, math

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)
ink = "#301f3f"
plum = "#593154"
wine = "#92364c"
red = "#dc4551"
coral = "#ff7150"
orange = "#ff9c43"
gold = "#ffd252"
cream = "#fff2ad"
white = "#fff3d6"
aqua = "#60ead1"
teal = "#21bab5"
ocean = "#1d778d"
blue = "#30517a"
green = "#61bd67"
mint = "#bef177"
pink = "#ff95a6"
flames = [red, gold, teal, cream, pink, orange, aqua]

class Art:
    def __init__(self,w,h,c=None):
        self.img = Image.new("RGBA",(w,h),c)
        self.pen = ImageDraw.Draw(self.img)
    def dot(self,x,y,c):
        self.pen.point((x,y),c)
    def box(self,x,y,w,h,c):
        if w*h>0: self.pen.rectangle((x,y,x+w-1,y+h-1),fill=c)
    def disk(self,x,y,rx,ry,c):
        self.pen.ellipse((x-rx,y-ry,x+rx,y+ry),fill=c)
    def poly(self,c,*pairs):
        self.pen.polygon(list(pairs),fill=c)
    def line(self,c,*pairs,k=1):
        self.pen.line(list(pairs),fill=c,width=k)
    def stamp(self,img,x,y):
        if isinstance(img,Art): img=img.img
        self.img.alpha_composite(img,(int(x),int(y)))
    def outline(self,col=ink,n=1):
        a=self.img.getchannel("A").filter(ImageFilter.MaxFilter(2*n+1))
        base=Image.new("RGBA",self.img.size,col)
        base.putalpha(a)
        base.alpha_composite(self.img)
        self.img=base
        self.pen=ImageDraw.Draw(base)
    def save(self,name):
        self.img.save(OUT/(name+".png"),compress_level=9)

def dump(path,doc):
    path.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+"\n",encoding="utf8")

def atlas(name,groups,columns):
    frames=[]; clips=[]; images=[]
    w,h=groups[0][2][0].img.size
    for clip,speed,group in groups:
        labels=[]
        for j,img in enumerate(group):
            label=clip+"_"+str(j)
            i=len(frames)
            frames.append(dict(name=label,x=i%columns*w,y=i//columns*h,w=w,h=h))
            labels.append(label)
            images.append(img)
        clips.append(dict(name=clip,frames=labels,fps=speed,mode="loop"))
    a=Art(columns*w,math.ceil(len(frames)/columns)*h)
    for f,img in zip(frames,images): a.stamp(img,f["x"],f["y"])
    a.save(name)
    dump(OUT/(name+".atlas.json"),dict(format="gameide-atlas",version=1,image="assets/"+name+".png",mode="slice",grid=dict(cellW=w,cellH=h,margin=0,spacing=0),sources=[],padding=0,pot=False,frames=frames))
    dump(OUT/(name+".anim.json"),dict(format="gameide-anim",version=1,atlas="assets/"+name+".atlas.json",clips=clips))

# Letreiro da rua, desenhado em matriz 5x7, com duas linhas extras para acentos.
LETTERS={
"A":"0e11111f111111","B":"1e11111e11111e","C":"0f10101010100f","D":"1e11111111111e","E":"1f10101e10101f","F":"1f10101e101010","G":"0f10101311110f","H":"1111111f111111","I":"0e04040404040e","J":"0702020212120c","K":"11121418141211","L":"1010101010101f","M":"111b1515111111","N":"11191915131311","O":"0e11111111110e","P":"1e11111e101010","Q":"0e11111115120d","R":"1e11111e141211","S":"0f10100e01011e","T":"1f040404040404","U":"1111111111110e","V":"11111111110a04","W":"1111111515150a","X":"11110a040a1111","Y":"11110a04040404","Z":"1f01020408101f",
"0":"0e11131519110e","1":"040c040404040e","2":"1e01010e10101f","3":"1e01010e01011e","4":"02060a121f0202","5":"1f10101e01011e","6":"0e10101e11110e","7":"1f010102040404","8":"0e11110e11110e","9":"0e11110f01010e",
" ":"00000000000000","!":"04040404040004","?":"0e110102040004",".":"00000000000004","-":"0000000e000000","/":"01020204080810",":":"00040000000400","+":"0004041f040400","'":"04040000000000","<":"02040810080402",">":"08040201020408",",":"00000000000404",
}
ACCENTS={"Ê":"E^","Â":"A^","Ô":"O^","Ã":"A~","Õ":"O~","Á":"A/","É":"E/","Í":"I/","Ó":"O/","Ú":"U/","À":"A\\","Ç":"C,"}
def letter(a,c,x,y,col,scale=1,bold=False):
    base,mark=ACCENTS.get(c,(c,None))
    for iy,bits in enumerate(bytes.fromhex(LETTERS[base])):
        for ix in range(5):
            if bits & 1<<(4-ix):a.box(x+ix*scale,y+iy*scale,scale+int(bold),scale,col)
    if mark:
        marks={"^":[(1,-1),(2,-2),(3,-1)],"~":[(0,-1),(1,-2),(2,-2),(3,-1),(4,-2)],"/":[(2,-1),(3,-2)],"\\":[(1,-2),(2,-1)],",":[(2,7),(1,8)]}
        for dx,dy in marks[mark]:a.box(x+dx*scale,y+dy*scale,scale,scale,col)

def font():
    glyphs=list(LETTERS)+list(ACCENTS)
    a=Art(16*6,math.ceil(len(glyphs)/16)*11)
    for i,ch in enumerate(glyphs):letter(a,ch,i%16*6,i//16*11+2,"white")
    a.save("letreiro")
    dump(OUT/"letreiro.json",glyphs)

def logo():
    logo=Art(198,83)
    for y,word,s,c in [(7,"TELHAS",4,white),(46,"TAMBORES",4,gold)]:
        title=Art(198,83)
        start=(198-(len(word)*6-1)*s)//2
        for i,ch in enumerate(word):
            yy=y+(2 if i in (0,len(word)-1) else 0)
            x=start+i*6*s
            letter(title,ch,x,yy+4,wine,s,True)
            letter(title,ch,x,yy+2,coral,s,True)
            letter(title,ch,x,yy,c,s,True)
            if ch in "TBE":title.box(x+1,yy,5*s-2,1,white)
        title.outline(ink,3)
        logo.stamp(title,0,0)
    logo.disk(99,40,10,10,ink)
    logo.disk(99,40,8,8,teal)
    logo.disk(99,39,7,7,aqua)
    letter(logo,"E",97,36,ink,1,True)
    for x,y in [(13,23),(183,18)]:
        for rad,col in [(7,ink),(5,gold)]:
            logo.poly(col,(x,y-rad),(x+2,y-2),(x+rad,y),(x+2,y+2),(x,y+rad),(x-2,y+2),(x-rad,y),(x-2,y-2))
    logo.save("marca")

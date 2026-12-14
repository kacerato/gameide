"""Paisagens e mapas editáveis do cortejo. Execute gerar.py. CC0."""
from oficina import *
from elenco import note

def paisagem(idx):
    # O céu e as montanhas são massas de cor plana com recortes de nuvens.
    cores=[
      ("#ff9267","#ffd283","#fff4b7","#e86f68","#be5874","#884876","#623e70","#e79179","#613b67","#a75169"),
      ("#f06c86","#ffa381","#ffe08a","#cf4f7a","#a9497d","#654282","#4c3875","#c07685","#46396c","#874974"),
      ("#293369","#73508b","#ffe492","#4c407e","#413874","#362c61","#24274e","#8663a2","#30255a","#57366b"),
    ]
    sky,luz,sol,sw,m1,m2,m3,hi,lo,violet=cores[idx]
    r=Random(184+idx)
    a=Art(320,180,sky)
    a.box(0,72,320,108,luz)
    sx,sy=[(232,54),(218,65),(232,48)][idx]
    a.disk(sx,sy,29,29,sol)
    if idx==2:a.disk(sx-9,sy-8,26,26,sky)
    for x,y,n in [(25,55,28),(86,31,11),(140,72,37),(186,46,16),(280,62,31),(314,23,17),(8,18,14)]:
        a.disk(x,y,n,n//3,luz)
        for k in range(4):
            dx=r.randint(-n,n)
            sz=r.randint(5,n*2//3)
            a.disk(x+dx,y-2,sz,sz*2//3,luz)
        a.box(x-n-9,y,n*2+18,3,luz)
        a.box(x-n+1,y+4,n+5,2,luz)
        if idx!=2:a.box(x-n+4,y+1,n,1,sol)
    for x,y,w in [(184,60,39),(229,69,59),(94,54,52),(276,42,20),(14,35,31),(108,27,16)]:
        a.box(x,y,w,1,luz if idx<2 else sw)
        a.box(x+10,y+2,w//3,1,luz if idx<2 else sw)
    if idx==2:
        for i in range(46):
            x,y=r.randrange(320),r.randrange(84)
            if i%5==1: a.box(x-1,y,3,1,cream);a.box(x,y-1,1,3,cream)
            else:a.dot(x,y,cream)
    a.save("ceu"+str(idx+1))

    b=Art(480,180)
    for j,c in enumerate([m1,m2]):
        for x in range(480):
            y=int(87+15*j-11*math.sin(x*.027+idx+j+1)-10*math.sin(x*.057+idx+j)-3*math.sin(x*.165+j))
            b.box(x,y,1,180-y,c)
            if x%4==0:b.box(x,y-r.randrange(6),r.randrange(3,8),8,c)
            if x%8==1 and r.random()<.6:b.box(x,y+3,2,1,hi)
    for x,y in [(57,76),(300,79),(430,65)]:
        b.box(x-9,y,28,40,m2)
        b.poly(m2,(x-5,y),(x+6,y-9),(x+16,y))
        b.box(x+2,y,6,9,hi)
        b.box(x+4,y+2,3,7,m2)
        for dx in [-12,14]:
            b.box(x+dx,y-16,9,26,m2)
            b.box(x+dx-1,y-16,11,2,hi)
            b.poly(m2,(x+dx-1,y-16),(x+dx+4,y-24),(x+dx+9,y-16))
            b.box(x+dx+4,y-28,1,6,m2);b.box(x+dx+2,y-26,5,1,m2)
            b.box(x+dx+3,y-12,3,5,luz)
    b.save("morros"+str(idx+1))

    c=Art(640,180)
    for j in range(2):
        x=-5
        while x<640:
            y=r.randint(88,117)+j*30
            w=r.randint(20,42)
            main=r.choice([m2,violet,m1] if j==0 else [lo,m3,violet])
            sombra=m3 if j==0 else lo
            c.box(x,y,w,180-y,main)
            c.box(x+w-7,y,7,180-y,sombra)
            c.poly(sombra,(x-3,y),(x+4,y-r.randint(4,9)),(x+w-7,y-6),(x+w+2,y))
            c.box(x-1,y,w+1,2,sombra)
            c.box(x,y-2,w-8,1,hi)
            c.box(x+3,y-4,w//2,1,hi)
            if r.random()<.35:
                c.box(x+w//2,y-20,1,15,sombra)
                c.box(x+w//2-4,y-18,9,1,sombra)
                c.box(x+w//2-2,y-16,5,1,sombra)
            for yy in range(y+6,180,14):
                for xx in range(x+4,x+w-8,9):
                    c.box(xx,yy,4,7,sombra)
                    c.box(xx-1,yy+7,6,1,hi)
                    if r.random()<(.72 if idx==2 else .33):
                        c.box(xx+1,yy+1,2,4,sol if idx==2 else luz)
            x+=w
    for x,y in [(19,87),(169,94),(264,88),(383,81),(488,98),(608,74)]:
        c.line(lo,(x,y+40),(x-5,y+19),(x,y),k=3)
        for dx,dy in [(-21,7),(-19,-5),(-7,-11),(6,-13),(19,-7),(22,6),(12,14)]:
            c.poly(lo,(x,y),(x+dx//2,y+dy//2-5),(x+dx,y+dy),(x+dx//2,y+dy//2))
            c.line(lo,(x+dx*2//3,y+dy*2//3),(x+dx//2,y+dy//2+4))
    c.save("vila"+str(idx+1))

def enfeites():
    a=Art(320,42)
    for x0 in range(0,320,160):
        for x in range(160):
            y=round(3+23*math.sin(x*math.pi/160))
            a.dot(x+x0,y,plum)
            if (x+4)%14==0:
                col=flames[((x+x0)//14)%7]
                xx=x0+x
                a.poly(col,(xx-4,y),(xx+4,y),(xx+4,y+9),(xx,y+6),(xx-4,y+9))
                a.box(xx-4,y,9,1,ink)
                a.box(xx-4,y+1,9,1,white)
                a.dot(xx-2,y+3,cream)
            if x%14==3:a.disk(x+x0,y+1,1,1,white)
    a.save("bandeiras")
    b=Art(90,88)
    for j,x in enumerate([15,27,43,67,78,86]):
        for zz,c in [(5,blue),(0,ocean)]:
            x1=x+zz-6
            b.poly(c,(1,84),(x1//2,48),(x1,35+(j*17)%28),(x1-8,60),(x1+1,55),(x1,67),(0,87))
        b.line(ink,(3,84),(x-10,51+(j%3)*5))
    for x,y in [(18,65),(29,74),(10,78),(8,51),(35,56)]:
        b.disk(x,y,5,4,red)
        b.disk(x+2,y-2,4,4,pink)
        b.disk(x,y,2,2,gold)
    b.save("folhas")

def tiles():
    a=Art(128,80)
    for j,(c,s,edge) in enumerate([(coral,red,wine),("#6ce3c1",teal,ocean),(pink,red,wine)]):
        for k in range(3):
            # Beiral, sombreado e telhas de barro em duas fiadas.
            t=Art(16,16,ink)
            for v in (1,7):
                for x in range(0,16,8):
                    t.box(x,v,8,6,edge)
                    t.box(x+1,v,6,5,s)
                    t.box(x+1,v,5,3,c)
                    t.box(x+2,v,3,1,cream)
                    t.box(x+3,v+4,3,1,edge)
                    t.box(x+4,v+1,2,2,s)
            t.box(0,13,16,1,edge)
            if k==0:t.box(0,1,1,14,ink)
            if k==2:t.box(15,1,1,14,ink)
            for x in [3,10]:t.box(x,14,3,1,s)
            a.stamp(t,k*16,j*16)
    for j,(wall,shadow,lint) in enumerate([("#ffb454","#de6649",wine),("#e57478","#ab4861",plum),("#58cdc1","#269b9d",blue),("#aa85bd","#805688",plum),("#fadb88","#e79759",wine)]):
        for k in range(5):
            t=Art(16,16,wall)
            t.box(1,11,5,2,shadow)
            t.box(11,5,3,1,shadow)
            if k==0:t.box(0,0,2,16,ink);t.box(2,0,2,16,cream)
            if k==2:t.box(12,0,3,16,shadow);t.box(15,0,1,16,ink)
            if k in (3,4):
                t.box(2,1,12,15,lint)
                t.box(3,2,10,12,ink)
                t.box(4,3,8,10,gold if k==4 else blue)
                t.box(5,3,2,8,cream if k==4 else teal)
                t.box(7,2,2,12,lint)
                t.box(4,6,8,1,ink)
                t.box(1,14,14,2,lint)
                t.box(2,14,11,1,cream)
            a.stamp(t,(3+k)*16,j*16)
    for x in range(3):
        t=Art(16,16)
        t.box(4,11,8,5,wine)
        t.box(3,11,10,2,coral)
        for j in range(6):
            dx,dy=3+j*2,11-(j*7+x*3)%6
            t.line(ocean,(8,12),(dx,dy))
            t.disk(dx,dy,2,2,green)
            t.dot(dx,dy-1,mint)
            if j%3==x:t.disk(dx,dy-3,2,2,[red,pink,gold][x]);t.dot(dx,dy-3,cream)
        t.outline()
        a.stamp(t,16*x,48)
    for x in range(3):
        t=Art(16,16)
        for y in [0,4,9,13]:t.box(1,y,14,3,[plum,blue,red][x]);t.box(1,y,14,1,cream)
        t.box(2,0,2,16,ink);t.box(12,0,2,16,ink)
        a.stamp(t,16*x,64)
    a.save("casario")

# Cada terraço tem início, fim (exclusivo), linha do piso e posição do surdo se houver.
ROTAS=[
    ("ladeira","LADEIRA DO SOL","bia",[(0,9,8,7),(12,20,7),(22,29,7,27),(32,39,8),(41,50,7)]),
    ("janelas","RUA DAS JANELAS","dora",[(0,8,8),(10,16,7,14),(19,25,6),(27,34,7),(36,42,8,40),(45,52,7,50),(55,63,8)]),
    ("bloco","LARGO DO BLOCO","tito",[(0,8,8,6),(11,16,7),(18,24,7,22),(27,32,7),(34,40,8,38),(43,48,7),(50,56,7,54),(59,65,6),(67,77,7)])
]

def mapa(idx):
    key,nome,host,roofs=ROTAS[idx]
    W,H=roofs[-1][1],12
    layers=[]
    def camada(name):
        data=[0]*(W*H)
        layers.append(dict(id=len(layers)+1,type="tile",name=name,collision=False,visible=True,opacity=1,data=data))
        def put(x,y,v):data[y*W+x]=v+1
        return put
    chao=camada("Telhados")
    paredes=camada("Fachadas")
    ornamentos=camada("Vasos")
    objs=[]
    def obj(label,kind,x,y,sprite,w=16,h=16,**props):
        objs.append(dict(id=len(objs)+1,name=label,type=kind,x=x-w//2,y=y-h,width=w,height=h,properties=dict(sprite=sprite,**props)))
    obj("Batuque","inicio",45,128,"parado_0",20,28)
    notas=0
    def nota(x,y):
        nonlocal notas
        notas+=1
        obj("Nota "+str(notas),"nota",x,y+12,"nota_0",16,16)
    for j,roof in enumerate(roofs):
        x0,x1,linha=roof[:3]
        y=linha*16
        v=(j+idx)%5
        for x in range(x0,x1):
            borda=0 if x==x0 else 2 if x==x1-1 else 1
            chao(x,linha,8*idx+borda)
            for row in range(linha+1,H):
                tipo=borda
                if tipo==1 and (x-x0)%2==1 and (row-linha)%2==1:
                    tipo=3+int((x+idx+j)%3==0 or idx==2)
                paredes(x,row,v*8+3+tipo)
        if j==0:ornamentos(x0+1,linha-1,24+idx)
        elif j%2==0 and x1-x0>=6:ornamentos(x1-3,linha-1,24+(idx+j)%3)
        if j!=len(roofs)-1:
            if j==0:nota(77,y-18)
            elif len(roof)==3:nota((x0+2)*16+8,y-18)
            if len(roof)==4:
                x=roof[3]*16+8
                obj("Surdo "+str(j+1),"tambor",x,y,"tambor_0",26,22)
                nota(x+38,y-80)
            else:nota(x1*16+10,y-46)
        else:
            nota(x0*16+44,y-17)
            obj("Encontro","palco",(x1-3)*16+8,y,host+"_0",24,30,artista=host)
    layers.append(dict(id=4,type="object",name="Cortejo",visible=True,opacity=1,color=teal,objects=objs))
    tileset=dict(name="Casario",image="assets/casario.png",imageWidth=128,imageHeight=80,tileWidth=16,tileHeight=16,margin=0,spacing=0,columns=8,tileCount=40,firstGid=1,tileProperties={str(8*j+i):{"platform":True} for j in range(3) for i in range(3)})
    m=dict(format="gameide-tilemap",version=1,width=W,height=H,tileWidth=16,tileHeight=16,background=["#ff946b","#d95a84","#363260"][idx],tilesets=[tileset],layers=layers,nextLayerId=5,nextObjectId=len(objs)+1,properties=dict(nome=nome,meta=notas-2,ceu=idx+1))
    data=json.dumps(m,ensure_ascii=False,indent=2)
    for layer in layers[:3]:
        values=layer["data"]
        long=json.dumps(values,indent=2).replace("\n","\n      ")
        rows="["+ ",\n        ".join(", ".join(map(str,values[j:j+W])) for j in range(0,len(values),W)) +"]"
        data=data.replace(long,rows)
    (ROOT/"maps"/(key+".tilemap.json")).write_text(data+"\n",encoding="utf8")

def make():
    for idx in range(3):
        paisagem(idx)
        mapa(idx)
    tiles()
    enfeites()
if __name__=="__main__":make()

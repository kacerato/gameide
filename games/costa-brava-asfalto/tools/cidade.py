"""Composição determinista de Porto Coral e mapa de colisão que acompanha a arte."""
from tinta import *
W,H=1260,1590
XS=[144,424,704,984];YS=[148,404,660,916,1172,1428]
def costa():
 g=random.Random(1979);a=Art(W,H,'d6b07e');r=a.box;dot=a.dot;o=a.oval;p=a.poly;l=a.line
 fun=Art(W//4+1,H//4+1,'082e4f')
 colisoes=[]
 def muro(x,y,w,h):colisoes.append([x,y,w,h])
 def water(x,y,w,h,sea=False):
    r(x,y,w,h,'188ca0')
    if sea:
      for i in range(y,y+h):
        u=round(math.cos(.013*i)*7+math.sin(.1*i)*2)
        for dx,c in [(0,'f8df9c'),(4,'fef4be'),(10,'80ead4'),(31,'27c1bf'),(58,'13a3b3')]:
            r(x+u+dx-10,i,17 if dx<10 else 30,1,c)
    for _ in range(w*h//180):
        u=g.randrange(x+8,x+w-8);v=g.randrange(y,y+h);q=g.randrange(3,12)
        l(g.choice(['15899c','46c7c0','72dac6','31b4bd']),u,v,u+q,v,u+q+2,v-1)
        if g.random()<.2:r(u+q-4,v+2,3,1,'a7e9cd')
 def lawn(x,y,w,h):
    r(x,y,w,h,'437e5e')
    for i in range(int(w*h/19)):
        u=x+g.randrange(w);v=y+g.randrange(h)
        l(g.choice(['5a9b61','38705b','719d5b']),u,v,u+g.randrange(3),v)
 def pavement(x,y,w,h):
    r(x,y,w,h,'c88c79')
    for u in range(x,x+w,12):
        for v in range(y,y+h,12):
            r(u,v,min(11,x+w-u),min(11,y+h-v),g.choice(['eeb68c','f0bb95','eaae88']))
            if g.random()<.2:dot(u+3,v+5,'ffd797')
 def pool(x,y,w,h):
    r(x-3,y-2,w+6,h+9,'99586c');r(x-2,y-3,w+4,h+6,CREAM);r(x,y,w,h,'1588a3');r(x+2,y+3,w-3,h-4,'4cded1')
    for _ in range(w*h//38):
      u=x+g.randrange(w-5);v=y+g.randrange(h);r(u,v,g.randrange(2,6),1,g.choice(['89fad9',TURQ,'66e9dc']))
    for j in range(2):r(x+6+8*j,y-4,2,13,'2e6380');r(x+6+8*j,y-4,1,11,CREAM)
    o(x+w-27,y+8,18,15,RUST);o(x+w-27,y+6,17,15,ORANGE);o(x+w-23,y+10,9,7,'57d0bc')
    muro(x,y,w,h)
 def bush(x,y):
    o(x-9,y-4,19,12,'254e56')
    for i in range(8):
        u=x+g.randrange(-8,7);v=y+g.randrange(-7,3)
        o(u,v,5,4,g.choice(['6ba840','468c4c','96bb4e']))
        if i%3==0:r(u+1,v,2,2,'ff7770')
 def palm(x,y,q=1):
    p('9d6864',x-4,y+3,x+3,y+3,x+22,y-13,x+24,y-18,x+15,y-15)
    o(x-5,y-1,11,5,'5a3847')
    X=x-5;Y=y-int(29*q)
    for v in range(Y,y+1):
      u=round(x-6*math.sin(1.5*(y-v)/(29*q)))
      r(u-2,v,6,1,'593249');r(u-1,v,3,1,'a85d3e' if v%5 else '723b37');dot(u-1,v,'f5ac52')
    for j in range(8):
      t=j*.785+.25;length=g.randint(18,27)*q
      last=(X,Y)
      for k in range(0,16):
        f=k/15;u=X+round(math.sin(t)*length*f);v=Y+round(math.cos(t)*length*f+f*f*13-f*14)
        dx=round(math.cos(t)*(1-f)*6);dy=round(-math.sin(t)*(1-f)*5)
        c=['154c52','246649','338b56','409954'][j%4]
        if k%3!=1:l(c,u-dx,v-dy+7,u,v,u+dx,v+dy+4,w=2)
        l('246c47',*last,u,v,w=4);l('87b848' if j%2 else '4c9e4d',last[0],last[1]-2,u,v-2)
        last=u,v
    for dx,dy in [(0,2),(-3,0),(2,-1)]:o(X+dx,Y+dy,5,5,'65383b');o(X+dx+1,Y+dy,2,2,'cc7849')
 def stand(x,y,c):
    o(x-14,y-3,33,16,'b27a67');o(x-14,y-11,26,22,RUST);o(x-14,y-13,26,22,CREAM)
    for u in range(6):a.d.pieslice((x-14,y-13,x+11,y+8),u*60,u*60+30,col(c))
    o(x-3,y-4,5,5,OCHRE)
 def court(x,y):
    r(x,y,149,113,'254662');r(x+2,y+2,145,109,'d85d48')
    r(x+7,y+9,135,94,'40a9a0');r(x+73,y+9,2,94,CREAM)
    for i in range(2):
        u=x+7+i*105
        r(u,y+37,30,37,'d15d4d');r(u+i*29,y+39,2,34,CREAM)
        o(u+25-i*35,y+45,18,18,CREAM);o(u+27-i*35,y+47,14,14,'40a9a0')
        r(x+12+i*123,y+43,2,25,CREAM)
    o(x+57,y+39,33,33,CREAM);o(x+59,y+41,29,29,'3aa59d')
    for dy in [6,102]:r(x+5,y+dy,139,2,CREAM)
    o(x+33,y+42,7,7,'a63943');o(x+33,y+40,7,7,OCHRE)
 def house(x,y,w,h,style,label=None,lux=False):
    # tons diferentes para cobertura, vidro, alvenaria e marquise
    c,cc,roof,accent=[
        ('f5a74e','9b4754','ffcf6f','2ea8aa'),('f0868b','994362','ffbd93','e63961'),
        ('28a8ad','24617c','53d2bc','fd7046'),('767dbc','4c4979','969adb','ff9a58'),
        ('ed7959','a6424b','ef9a64','ffde6e'),('efc880','b37169','ffe295','f15558')
    ][style%6]
    # footprint
    muro(x,y,w,h);r(x+6,y+9,w,h,'945c60');r(x+2,y+6,w+1,h,INK);r(x,y,w,h,cc)
    r(x+4,y,w-7,h,c);r(x+w-6,y,3,h,mix(c,.8))
    face=min(74,h*2//3) if lux else min(56,h*2//3)
    Y=y+h-face
    for level in range(Y+3,y+h-15,19):
        r(x+2,level-1,w-5,2,cc)
        for j in range(x+6,x+w-14,15):
            r(j-1,level,12,15,cc);r(j,level+1,10,12,'383664')
            r(j+1,level+1,8,4,'26557c')
            l('458ca4',j+1,level+8,j+8,level+2)
            if g.randrange(5)==0:r(j+1,level+4,8,8,'ef8c46');r(j+1,level+5,7,5,'ffd976')
            r(j+5,level,1,13,cc);r(j-1,level+13,12,2,CREAM)
    for j in range(x+4,x+w-21,19):
        r(j,y+h-17,17,17,cc);r(j+1,y+h-15,15,15,'213759');r(j+1,y+h-13,14,6,'36537e');r(j+7,y+h-14,1,14,'1994a3')
    if label:
        r(x-1,y+h-22,w+3,3,INK)
        for i in range(x-1,x+w-5,6):
            r(i,y+h-29,6,9,accent if (i-x)//6%2 else CREAM);r(i,y+h-23,6,3,cc if (i-x)//6%2 else 'edaf74')
    # terraço com caixas de ar e telhas
    r(x-2,y-2,w+4,Y-y+5,cc);r(x-2,y-4,w+4,Y-y+5,'fff0be')
    r(x+1,y-2,w-2,Y-y-1,cc);r(x+3,y+1,w-4,Y-y-3,roof)
    for i in range(x+5,x+w-9,12):
      for j in range(y+3,Y-7,10):r(i,j,8,1,mix(roof,.91))
    r(x+w-19,y,2,Y-y-2,cc)
    for j in range(2):
        xx=x+5+j*19;yy=y+4
        r(xx+3,yy+4,15,12,cc);r(xx,yy,15,13,'bd8576');r(xx,yy,15,10,'ffe3af');o(xx+3,yy+1,9,8,'73516a')
        r(xx+7,yy+1,1,8,'c28771')
    if lux:
        r(x+w-29,y-6,22,20,cc);o(x+w-29,y-10,22,12,'f2ac5d')
        for j in range(1,16,4):l(mix(c,.8),x+w-28,y+j,x+w-19,y+j+2,x+w-8,y+j)
        r(x+w-19,y-26,1,20,INK);r(x+w-19,y-26,3,3,RUST)
    if label:
        sc=2 if len(label)*12<=w-10 else 1
        width=len(label)*6*sc+8;xx=x+(w-width)//2;yy=Y+3
        if y+h-yy<45:yy-=11
        r(xx-1,yy-2,width+3,sc*7+11,INK);r(xx-1,yy-3,width+2,sc*7+10,accent);r(xx+1,yy-1,width-2,sc*7+6,INK)
        a.text(x+w//2,yy+2,label,'fffda5' if lux else CREAM,sc,True)
        for u in range(xx+2,xx+width-2,5):dot(u,yy-3,CREAM)
    if label=='CINE CORAL':
        for j in (x+2,x+w-10):
            r(j,Y-25,7,92,cc);r(j+1,Y-26,4,90,CREAM);r(j+2,Y-27,2,90,ORANGE)
            for v in range(Y-26,Y+60,5):r(j+2,v,2,2,'fff373')
        for dx in range(0,w-14,14):r(x+8+dx,y+h-30,12,3,ORANGE)
        r(x+w//2-15,y+h-15,29,15,INK)
        for dx in [-12,2]:
            r(x+w//2+dx,y+h-13,11,12,'eb8d4c');r(x+w//2+dx+1,y+h-12,9,8,'ffe79c')
 def road(x,y,w,h,v):
    r(x,y,w,h,'3d4056');r(x+3,y+3,w-6,h-6,'555067')
    for f in (18,29,57,68):
        if v:r(x+f,y,4,h,'514e64')
        else:r(x,y+f,w,4,'514e64')
    for d in [4,81]:
        if v:r(x+d,y,1,h,'cd9976')
        else:r(x,y+d,w,1,'cd9976')
    for d in [41,44]:
        if v:r(x+d,y,1,h,'ecad59')
        else:r(x,y+d,w,1,'ecad59')
    for offset in range(0,h if v else w,20):
        if v:r(x+9,y+offset,2,9,'dfb591');r(x+75,y+offset,2,9,'dfb591')
        else:r(x+offset,y+9,9,2,'dfb591');r(x+offset,y+75,9,2,'dfb591')
        if offset%100==60:
          for dd in [1,80]:
            if v:r(x+dd,y+offset,5,10,'39334e')
            else:r(x+offset,y+dd,10,5,'39334e')
 def intersection(x,y):
    r(x-42,y-42,85,85,'555067')
    for d in (43,-50):
        for j in range(-36,37,7):
            r(x+j,y+d,4,8,'f7c995');r(x+d,y+j,8,4,'f7c995')
    r(x-52,y+3,2,28,CREAM);r(x+51,y-32,2,28,CREAM)
    r(x-32,y+51,28,2,CREAM);r(x+3,y-52,28,2,CREAM)
    for j,k in [(-47,-46),(47,46)]:
        r(x+j,y+k-13,3,15,INK);r(x+j-1,y+k-17,5,10,INK)
        for d,c in enumerate([ORANGE,OCHRE,TURQ]):r(x+j,y+k-16+d*3,3,2,c if d!=1 else '865d54')
 lawn(0,0,W,H)
 pavement(65,70,995,1441)
 # canal da marina e pontes de concreto
 water(0,448,W,168)
 for y in [448,606]:
    r(0,y,W,10,'63334a');r(0,y,W,5,'ce9470');r(0,y+1,W,2,'ffd78b')
 for x in XS:
    r(x-56,448,112,168,'443650');r(x-54,448,108,168,'ffb076')
    for y in range(448,612,17):
        for dx in [-55,42]:r(x+dx,y,13,4,CREAM)
 # passeio e mar
 for y in range(0,H,17):
    for x in [1037,1056,1075]:
        p('f7dcaa',x-8,y,x+1,y+8,x+9,y,x,y-8)
        r(x,y-1,2,2,'cb7e6c')
 r(1087,0,110,H,'f5c682')
 for u in range(4500):r(g.randrange(1088,1196),g.randrange(H),2,1,g.choice(['ecb678','ffdc8a']))
 water(1162,0,98,H,True)
 # porto com píer e arquivo
 for y in (51,183,289,337):
    r(1060,y,154,21,'784553')
    for i in range(1060,1214,5):r(i,y,4,18,'d9824b')
    for i in range(1060,1214,21):
        for yy in [y-3,y+16]:o(i,yy,6,6,'845749');o(i,yy-2,6,6,'e7b882')
 house(1038,66,123,64,2,'ARQUIVO',True)
 for y in range(380,H-50,93):
    x=1091+g.randrange(28)
    stand(x,y,g.choice([ORANGE,TURQ,'fe5771']))
    r(x+18,y-1,10,24,'ef6868');r(x+19,y+2,8,2,'fff0d8');r(x+19,y+18,8,2,'fff0d8')
    if y%2:palm(x+38,y+45)
 for x in XS:road(x-43,78,86,1420,True)
 for y in YS:road(74,y-43,981,86,False)
 for x in XS:
    for y in YS:intersection(x,y)
 for i in range(19000):
    x=g.randrange(80,1030);y=g.randrange(84,1480)
    if a.im.getpixel((x,y))[:3]==(85,80,103):r(x,y,2,1,g.choice(['5d596d','4d495c']))
 # bairros periféricos
 for j in range(11):
    x=34+j*92
    for y in [8,1509]:house(x,y,77,67,g.randrange(6))
 for y in [153,275,645,771,905,1021,1160,1274,1391]:house(4,y,69,95,g.randrange(6))
 for x in range(100,1021,87):palm(x,83);palm(x,1523)
 for y in range(200,1437,82):
    if 443<y<621:continue
    palm(69,y);palm(1056,y)
 for row,y in enumerate(YS[:-1]):
    if row==1:continue
    for j,x in enumerate(XS[:-1]):
        u=x+64;v=y+73
        if (j,row)==(1,4):
          house(u,v,152,119,1,'CINE CORAL',True)
          for i in range(3):
            for dx in [8,120]:bush(u+dx+i*11,v+126)
        elif (j,row)==(0,0):
          house(u,v,148,63,2,'PESCADO')
          for k in range(4):stand(u+17+k*38,v+99,ORANGE if k%2 else TURQ)
        elif (j,row)==(1,0):
          house(u,v,154,117,3,'RÁDIO 94',True)
        elif (j,row)==(2,0):
          house(u,v,146,76,4,'ESTALEIRO',True)
          for k in range(3):
            for dx,c in [(0,'bd534f'),(55,'29b6b0'),(102,'df824b')]:
                i=u+dx;z=v+84+k*12;r(i,z,43,12,INK);r(i,z,41,10,c);r(i+2,z,38,2,mix(c,1.25))
        elif (j,row)==(2,2):
          house(u,v,148,64,1,'HOTEL SOL')
          pool(u+28,v+75,87,43);stand(u+5,v+96,'fe5266');stand(u+134,v+96,TURQ)
        elif (j,row)==(1,2):court(u,v)
        elif (j,row)==(2,3):
          lawn(u,v,152,117);pool(u+41,v+33,64,46)
          for i in range(4):bush(u+15+i*38,v+4);bush(u+28+i*38,v+114)
          for cx in [u+8,u+150]:
              for cy in [v+20,v+88]:palm(cx,cy)
        elif (j,row)==(0,3):
          house(u,v,147,101,0,'MERCADO')
          for k in range(4):bush(u+k*12,v+115);bush(u+145-k*12,v+115)
        elif (j,row)==(1,3):
          house(u,v,154,121,3,'VÉRTICE',True)
          r(u+59,v+8,34,24,INK);p(TURQ,u+64,v+11,u+79,v+28,u+90,v+11)
        elif (j,row)==(2,4):
          house(u,v,139,72,5,'POSTO LUA')
          for k in range(3):
            a0=u+22+k*48;z=v+99;r(a0-1,z-4,14,22,INK);r(a0,z-4,12,19,ORANGE);r(a0+2,z,8,5,CREAM);muro(a0-1,z-4,14,22)
        else:
          house(u,v,72,117,1 if row==2 else 0,'BAR');house(u+78,v+17,73,98,2,'CAFÉ')
        for dx in [-6,155]:
           for dy in [5,129]:palm(u+dx,v+dy,.90)
 # textura dos quarteirões e contorno do radar
 for x in XS:fun.box(x//4-9,21,19,352,'655f80')
 for y in YS:fun.box(20,y//4-9,252,19,'655f80')
 fun.box(268,0,21,H//4,'ca906d')
 for x in XS:fun.box(x//4-1,21,2,352,'af9eab')
 for y in YS:fun.box(20,y//4-1,252,2,'af9eab')
 for i,(x,y,w,h) in enumerate(colisoes):
    fun.box(x//4,y//4,w//4,h//4,'372d52')
 fun.save('radar')
 a.im.convert('RGB').save(DEST/'porto.png',compress_level=8)
 (DEST.parent/'muros.lua').write_text('-- Geometria gerada junto com porto.png\nreturn {\n'+''.join('  {%d,%d,%d,%d},\n'%tuple(c) for c in colisoes)+'}\n',encoding='utf8')
from tinta import *
FROTA=[("ff6739","aa2346","ffcb65"),("28d5be","246b78","e5ffe3"),("f94b75","95235f","ffe7a6"),("f8b944","a14745","fff198"),("8a7cca","494687","d9b0ff"),("29304c","111831","665479"),("fff1cf","a57866","fffaf2"),("2f80bb","28447f","6ad8ea")]
def frota():
    folha=Art(32*len(FROTA),52)
    for j,(c,d,h) in enumerate(FROTA):
        a=Art(32,52);r=a.box;p=a.poly;l=a.line
        van=j in (1,5);classic=j in (2,6)
        for y in [9,34]:
            r(3,y,3,10,INK);r(26,y,3,10,INK)
        p(INK,4,4,9,2,22,2,27,4,28,9,28,44,25,49,7,49,4,44)
        r(6,4,20,44,d);r(5,6,22,37,d);r(6,5,19,40,c);r(8,4,16,41,c)
        for x in [5,20]:
            r(x,5,6,3,h);r(x+1,5,4,2,CREAM)
            r(x,44,6,3,INK);r(x+1,45,4,2,'ff3051')
        r(11,4,10,2,INK);r(11,46,10,2,INK);r(13,46,6,1,CREAM)
        l(h,5,39,5,11,7,8,11,8);l(h,19,8,23,8,25,15)
        l(d,26,40,26,25,25,17)
        top=10 if van else 14
        p(INK,6,top+1,13,top-1,23,top,25,top+3,25,38,7,38)
        l('2d6482',7,top+1,21,top,23,top+1,w=2)
        p('5186a0',9,top+3,18,top+2,14,top+5,9,top+5)
        l('8dd2cb',10,top+1,17,top)
        r(6,19,2,17,'253659');r(23,19,2,17,'253659')
        for x in (2,25):r(x,20,5,3,INK);r(x,20,5,1,h)
        r(7,37,17,1,'2c6b87')
        if van:
            r(7,top+7,17,24,c);r(7,20,1,19,h);r(8,17,15,1,h);r(25,22,2,16,h)
            for i in range(10,24,3):r(i,25,1,13,d)
            if j==5:
                r(8,17,16,3,INK);r(9,17,6,2,'fc3560');r(17,17,6,2,'26c8ef')
                p(INK,9,25,16,37,23,25);p('ec665e',11,25,16,33,21,25);p(c,14,25,16,30,19,25)
        elif classic or j==0:
            for x in (9,17):
                r(x,23,6,8,d);r(x+1,23,4,7,c)
                r(x,30,6,2,h);r(x+1,29,4,3,'fedc90')
            r(6,20,18,2,h);r(9,34,14,2,d)
            if j==0:
                for x in [13,17]:r(x,7,2,6,CREAM);r(x,39,2,5,CREAM)
        else:
            r(8,20,15,14,c);r(9,20,13,1,h);r(8,22,1,8,h);r(22,22,1,9,d)
            if j==3:r(10,24,12,6,'764342');r(10,23,12,5,CREAM);r(12,25,8,2,INK)
        folha.add(a,j*32,0)
    folha.save("frota")
    atlas("frota",32,52,['modelos'],8,2)
def personagem(n,di,i):
    a=Art(20,28);r=a.box;l=a.line;p=a.poly;o=a.oval
    skin,c,h,hair=[('a74836','fb4147','ff8760','2b1b39'),('cf784e','21bfa6','59e5ba','281d37'),('f3aa64','ffcc51','fff19a','7e4453'),('a95a37','7a60c1','b982fe','50243f'),('d7895b','f97661','ffc569','63334a'),('fbb468','efe6ca','fffde1','b32e45')][n]
    side=di in (1,3)
    z=[0,-1,0,-1][i];y=10+z
    step=[0,3,0,-3][i]
    # sapatos
    for k in (1,-1):
      dx=9+k*(2+abs(step)*.8) if side else 8+k*2
      dy=y+12+(0 if side else step*k*.7)
      l(INK,9+k*2,y+6,dx+1,dy,w=4);r(dx-1,dy,5,3,INK);r(dx,dy,4,2,CREAM)
    # jaqueta
    for k in (-1,1):
        u=8+k*(5 if not side else step);v=y+4+k*step
        r(u-1,v-2,5,6,INK);r(u,v-1,3,4,skin);r(u-1,v-3,4,4,c)
    r(4,y-1,12,11,INK);r(5,y,10,8,c);r(5,y,10,2,h);r(5,y+7,9,1,mix(c,.7));r(5,y+2,1,5,h)
    if di==0:r(9,y,3,8,CREAM if n!=1 else INK)
    if n==1:
      for k,m in [(6,1),(6,5),(12,3),(9,6)]:r(k,y+m,2,2,OCHRE)
    if side:r(8,y+1,4,7,INK);r(9,y+1,3,6,h)
    # cabeça
    o(3,y-9,14,13,INK);r(5,y-6,10,8,skin);r(6,y,8,3,skin)
    o(4,y-9,12,7,hair);r(4,y-6,3,6,hair)
    if di==2:
        r(5,y-5,10,6,hair);r(6,y-6,6,1,'70435b')
    elif n==0:
        r(4,y-3,13,3,INK);r(6,y-3,4,2,OCHRE);r(12,y-3,4,2,OCHRE);r(7,y-3,1,1,CREAM);r(13,y-3,1,1,CREAM)
        r(9,y+1,4,1,RUST)
    else:
        r(8,y-3,2,2,INK);r(13,y-3,2,2,INK)
        if n==1:r(9,y,5,1,INK);r(11,y+1,1,1,INK)
    if n==0:
        o(3,y-10,7,6,hair)
        for k in range(2 if di!=2 else 4):
          u=3+k*3 if k<2 or di==2 else 13
          l(hair,u,y-6,u-2,y+3+z,u+int(step*.45),y+6+z,w=3)
          r(u-1,y+4+z,1,2,OCHRE)
        o(4,y,2,3,OCHRE)
    elif n==1:
        r(8,y-8,4,1,'785157');r(13,y-8,3,2,hair);r(4,y-6,1,6,'613448')
    if side:
        if di==1:r(11,y-4,5,1,hair)
        r(15,y-1,2,1,skin)
    if di==3:a.im=a.im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return a
def atores():
    dirs=['sul','leste','norte','oeste'];nomes=['iara','davi','luz','mila','caio','gil']
    for ni,nome,num in [(0,'dupla',2),(2,'rua',4)]:
        art=Art(80,num*112);clips=[]
        for n in range(ni,ni+num):
            for di,d in enumerate(dirs):
                clips.append(nomes[n]+'_'+d)
                for i in range(4):art.add(personagem(n,di,i),20*i,((n-ni)*4+di)*28)
        art.save(nome);atlas(nome,20,28,clips,4)
def lancha():
    a=Art(57,24)
    a.poly(INK,2,4,39,4,53,9,56,12,53,16,39,21,2,21)
    a.poly(CREAM,3,3,38,3,52,9,55,12,51,15,37,19,3,19)
    a.box(6,5,31,12,ORANGE);a.box(10,6,23,10,INK);a.box(30,6,5,10,'2f779b');a.box(14,6,4,10,OCHRE)
    a.save('lancha')
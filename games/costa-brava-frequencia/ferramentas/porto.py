"""Arquitetura de Porto Coral, céu, letreiros e elementos de cena. CC0."""
from elenco import *

def textpic(s,color,h=7,w=5,sep=1):
    im=layer(len(s)*(w+sep)-sep,round(h*12/7))
    for k,c in enumerate(s):
        g=glyph(c).getchannel('A').resize((w,im.height),0)
        im.paste(color,(k*(w+sep),0,k*(w+sep)+w,g.height),g)
    return im

def sign(im,x,y,s,c,k=1):
    panel=textpic(s,c,7*k,5*k,k)
    im.alpha_composite(panel,(x-panel.width//2,y-3*k))

def sky():
    r=Random(358)
    im=Image.new('RGBA',(396,590),'#201958')
    z=Pen(im)
    for i in range(490):
        x,y=r.randrange(396),r.randrange(260)
        if i%29==0:spark(z.d,x,y,2,r.choice([GOLD,AQUA,CREAM]))
        else:z.r(r.choice(['#7367a9','#8eaaf9','#555aab','#9a6ab7']),x,y,1,1)
    for i in range(4):
        x,y=r.randint(30,380),r.randint(26,180);z.l('#8270c3',1,x,y,x-10,y+4);z.r(ICE,x-11,y+4,2,1)
    # O céu é recortado em silhuetas de nuvens, com sombras de cor chapada.
    z.o('#5852a3',241,134,37);z.o('#bc8ecc',241,134,34);z.o('#fde1bb',241,134,32)
    z.o('#fff3d2',247,129,25)
    for i in range(8):
        z.o('#f9c9b6',r.randrange(219,236),r.randrange(120,147),r.randrange(1,5))
    for i in range(24):
        x,y=r.randrange(-50,396),r.randrange(82,245)
        c=r.choice(['#493d8a','#4b347e','#343182','#75529c','#5b3a94'])
        w=r.randint(16,73)
        if abs(x-241)<60 and y<150:continue
        for k in range(5):z.o(c,x+r.randrange(w),y,r.randrange(5,14),r.randrange(2,8))
        z.r(c,x-19,y,w+42,3);z.r('#a968ab',x+12,y+3,w-16,1)
    for i in range(7):
        x,y=r.randrange(396),r.randrange(151,193)
        z.r('#fab8ba',x,y,r.randint(15,47),1)
    z.p('#744599',0,220,48,203,97,212,147,181,182,208,260,189,336,176,396,195,396,399,0,399)
    z.p('#473583',0,242,85,224,125,219,138,226,174,205,220,218,289,195,333,212,396,207,396,360,0,360)
    z.r('#134c7a',0,266,396,334)
    for k in range(2400):z.r(r.choice(['#256ba2','#12446d','#3867a3','#155681']),r.randrange(396),r.randrange(268,590),r.randrange(1,18),1)
    for i in range(74):
        y=r.randrange(267,550);z.r(r.choice([AQUA,ICE,'#398ea7','#6aa4c7']),r.randrange(230-(y-250)//10,249+(y-250)//10),y,r.randrange(3,24),1)
    im.save(OUT/'ceu.png')

def city():
    im=layer(536,412);r=Random(725)
    z=Pen(im)
    for row in range(2):
        x=-8
        while x<536:
            w=r.randrange(12,36);h=r.randint(52,163-row*66)
            y=210-h+row*9
            c=r.choice(['#393472','#242764','#393671','#402a70']) if row==0 else r.choice(['#30215b','#1e2353','#112656','#27205b'])
            edge=r.choice(['#7556b3','#156491','#764582','#27498a'])
            accent=r.choice([AQUA,'#f479a8','#ffb159','#7962da','#4dd4ff'])
            z.r(c,x,y,w,h);z.r(edge,x,y,5,h);z.r(edge,x+4,y-4,w-8,5)
            for i in range((h-11)//6):
                for j in range((w-6)//5):
                    shade=r.choice(['#1d164a','#225089','#484592',accent,edge,'#141941'])
                    z.r(shade,x+5+j*5,y+6+i*6,3,2)
            if r.random()<.6:
                z.r(accent,x,y,w,1);z.r(accent,x,y,1,h)
            if r.random()<.5:
                z.r(c,x+6,y-18,2,15);z.r(CORAL,x+6,y-19,2,2)
                z.r('#28214a',x+4,y-7,w//2,3)
            if r.random()<.4:
                for j in range(4):z.r(accent,x+2,y+11*j,w-2,1)
            x+=w-1
    z.r('#1f1643',0,219,536,8);z.r('#8966c5',0,219,536,1)
    for k in range(140):
        x=r.randint(2,532);c=r.choice([AQUA,'#e778a6','#ffb65a','#906bcd','#4dd4ff'])
        z.r(c,x,222,2,2)
        for j in range(14):
            y=r.randint(227,227+80-j*4)
            if r.random()<.58:z.r(c,x+r.randint(-3,2),y,r.randrange(2,5),1)
    # Ponte do rádio e sua mureta.
    for x in range(8,536,62):
        z.r('#291d47',x+4,288,7,34);z.r('#68396d',x+4,288,1,34)
        for y in range(0,24,3):
            z.r('#46367b',x+r.randint(0,7),325+y,r.randrange(3,8),1)
    for a,b in [(100,214),(376,468)]:
        for xx in [a,b]:
            z.r('#1d1a45',xx-1,237,5,70);z.r('#bd5776',xx-1,237,1,70)
            z.r(CORAL,xx,236,2,2)
            for i in range(4):z.l('#c57798',1,xx,241,xx+(6+7*i)*(1 if xx==a else -1),289)
    z.r('#1f1946',0,289,536,6);z.r('#73417a',0,289,536,1)
    for x in range(4,536,18):
        z.r('#241b48',x,280,1,9);z.r('#ffcf7a',x-2,280,3,1)
    im.save(OUT/'cidade.png')

def palm(z,x,y,h):
    w=max(1,h//16)
    z.l('#100f2a',w+2,x,y,x+h//9,y-h//2,x,y-h)
    z.l('#623759',w,x-1,y,x-1+h//9,y-h//2,x-1,y-h)
    for i in range(5):z.r('#bb6275',x+round(sin(pi*i/5)*h/9)-w//2,y-i*h//5,w,2)
    y-=h
    for i in range(11):
        a=i*tau/11
        dx,dy=int(h*.57*cos(a)),int(h*.36*sin(a))
        z.p('#19204b',x,y,x+dx//2,y-h//6+dy//3,x+dx,y+dy,x+dx//4,y+dy//4)
        z.l('#167577',2,x,y,x+dx//2,y-h//6+dy//3,x+dx,y+dy)
        if i%3==0:z.l('#35ba9e',1,x,y,x+dx//2,y-h//6+dy//3)
        for k in range(2,5):
            z.l('#114559',2,x+k*dx//5,y+int(dy*k/5)-8,x+k*dx//5+(2 if dx>0 else -2),y+int(dy*k/5)+3)

def gardens():
    im=layer(146,146);z=Pen(im)
    palm(z,67,138,91);palm(z,96,142,56)
    im.save(OUT/'coqueiros.png')
    im=layer(48,28);z=Pen(im)
    z.p('#121831',3,17,45,17,39,24,8,24)
    z.p(CREAM,3,16,45,16,44,19,6,19);z.p(ICE,15,16,20,9,32,9,39,16)
    z.p('#1f4167',19,15,22,10,29,10,34,15);z.r(HAIR,24,4,1,5)
    z.r(CORAL,23,3,3,2);z.r('#70edf1',5,22,39,1)
    im.save(OUT/'barco.png')

def roof(n):
    # Todas as fachadas partilham a borda superior para a colisão.
    im=layer(128,178);z=Pen(im);r=Random(n+27)
    side=['#29618c','#78315a','#45529e','#211d49'][n%4]
    trim=[AQUA,CORAL,GOLD,SKY][n%4]
    edge=['#385285','#6c325a','#392664','#2e3054'][n%4]
    if n in [1,4,8,10]:
        z.r(INK2,1,0,126,13);z.r(trim,1,0,126,2);z.r(side,2,3,124,4)
        for x in range(4,124,6):z.r(edge,x,8,4,4)
        for x in [11,107]:
            z.r(INK2,x,13,9,45);z.r(edge,x,14,2,43)
            z.p(INK2,x+7,13,x+38,13,x+7,44)
            z.l(side,1,x+8,40,x+34,14)
        z.l('#152043',2,16,15,40,26,70,31,110,15)
        for x in range(28,110,12):
            y=round(15+15*sin(pi*(x-16)/92))
            z.l(INK2,1,x,y,x,y+7);z.o(trim if x%3 else CREAM,x,y+7,2)
        return im
    z.r(INK2,0,0,128,178);z.r(side,2,5,124,162)
    z.r(INK2,4,16,120,158)
    for i in range(4):
        y=20+37*i
        for j in range(4):
            x=6+j*30
            z.r(edge,x,y,26,31)
            z.r('#222044',x+2,y+2,22,26)
            light=r.choice(['#41255e','#1e2954','#773559','#2c1957','#ef6a66','#ca5283','#176d8e'])
            z.r(light,x+3,y+3,20,22)
            z.r(side,x+3,y+3,20,4);z.r(INK2,x+12,y+7,2,22)
            z.r('#141736',x,y+22,26,1)
            if i%2==0 or r.random()<.2:
                for dy in range(11,20,4):z.r('#262147',x+4,y+dy,19,1)
            else:
                z.r(INK2,x+5,y+19,3,5);z.o(INK2,x+6,y+18,3)
        z.r(edge,1,y+29,126,3);z.r(side,2,y+30,123,1)
    z.r(edge,0,2,128,8);z.r(trim,0,0,128,3)
    z.r(CREAM,1,0,126,1);z.r(INK2,0,8,128,3)
    if n in [0,2,3,5,6,7,9,11,12,13]:
        title={0:'CINE',2:'ONDA',3:'AZUL',5:'MIX',6:'HOTEL',7:'RÁDIO',9:'LUA',11:'VÉRTICE',12:'FM',13:'97.3'}[n]
        size=3 if len(title)<5 else 2
        z.r(INK2,4,12,120,45);z.r(edge,5,13,118,41)
        z.r('#23173e',10,17,108,32)
        z.r(trim,5,14,118,1);z.r(trim,5,51,118,1)
        sign(im,64,35-size*4,title,trim,size)
        if n==0:
            z.p(INK2,0,55,127,55,119,87,10,87)
            z.r('#fa996e',6,58,116,25);z.r(CREAM,10,61,108,19)
            sign(im,64,64,'CORAL',DARK,2)
            for xx in range(10,120,8):
                z.r(GOLD,xx,56,3,2);z.r(GOLD,xx,82,3,2)
        for x in [7,119]:
            for y in range(16,51,8):z.r(CREAM,x,y,2,3)
    return im

def props():
    im=layer(128*4,178*4)
    for j in range(14):im.alpha_composite(roof(j),((j%4)*128,(j//4)*178))
    im.save(OUT/'fachadas.png')
    im=layer(50,96);z=Pen(im)
    for k in range(2):
        x=9+30*k
        z.l(INK2,4,x,94,24,19)
        z.l(AQUA if k else CORAL,1,x,94,24,19)
    for i in range(5):
        y=89-14*i;dx=14-2*i
        z.l('#773965',3,24-dx,y,24+dx,y-13)
        z.l('#3c5881',3,24+dx,y,24-dx,y-13)
        z.r(DARK,23-dx,y,dx*2+2,3)
    z.r(INK2,22,0,4,35);z.r(CORAL,23,0,2,17);z.r(CREAM,23,0,2,4)
    for x,y in [(10,46),(32,32)]:
        z.o('#527caa',x,y,7,10);z.o(ICE,x,y,5,8);z.o('#1b4272',x,y,3,5)
    im.save(OUT/'torre.png')
    im=layer(24);z=Pen(im)
    z.o(INK2,12,12,11);z.o('#555283',12,12,9);z.o(INK2,12,12,8)
    z.o('#34254f',12,12,7);z.o(INK2,12,12,6);z.o(GOLD,12,12,5);z.o(CORAL,12,12,2)
    z.l(ICE,1,5,9,6,7,9,5);z.l(CORAL,1,15,19,19,15)
    im.save(OUT/'disco.png')

def logo():
    im=layer(248,116)
    for y,s,col,edge in [(5,'COSTA',CREAM,'#ff9774'),(49,'BRAVA',CORAL,'#95254e')]:
        a=textpic(s,col,35,34,4).crop((0,15,186,50))
        z=Pen(a)
        # Título desenhado com projeção oblíqua e extrusão.
        b=layer(205,46)
        for i in range(35):
            b.alpha_composite(a.crop((0,i,a.width,i+1)),((35-i)//3,i+4))
        b=stroke(b,col,1)
        soft=layer(*b.size);soft.paste(edge,(0,0,*b.size),b.getchannel('A'))
        for dx,dy,img in [(3,4,soft),(0,0,b)]:
            im.alpha_composite(stroke(img,DARK,3),(24+dx,y+dy))
    z=Pen(im)
    z.p(AQUA,16,98,238,98,230,114,9,114)
    sign(im,122,102,'FREQUÊNCIA PIRATA',DARK,1)
    spark(z.d,221,12,6,GOLD);spark(z.d,15,71,5,GOLD)
    im.save(OUT/'logo.png')
if __name__=='__main__':
    sky();city();gardens();props();logo()
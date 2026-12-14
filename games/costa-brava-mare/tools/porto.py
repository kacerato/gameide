"""Porto Coral, mapa urbano e os mesmos limites usados para colisão."""
from pixel import *
W,H=920,1296
im=layer(W,H,'#237594');d=ImageDraw.Draw(im)
blockers=[]
land=[(0,73,248,1192),(429,182,666,508),(438,686,698,1090)]
docks=[(279,1056,'Marina Sul'),(279,361,'Cais do Cine'),(279,737,'Mercado'),(399,269,'Solar'),(408,822,'Riviera')]
def obstacle(x,y,w,h):blockers.append((x,y,x+w-1,y+h-1))
def water():
    # Manchas de recife e canais navegáveis
    for y in range(0,H,3):
        for x in range(0,W,3):
            s=math.sin(y*.044+x*.016)+math.cos((x-y)*.08)*.36+math.sin(x*.074+y*.01)*.29+math.sin(x*.018-y*.01)
            c='#116089' if s<-.5 else '#146689' if s<.4 else '#156f93' if s<1.35 else '#167995'
            box(d,x,y,3,3,c)
    for xp,yp,rx,ry in [(546,593,227,73),(701,798,143,164),(346,1185,228,88),(341,166,150,168),(266,750,59,150),(733,277,126,214)]:
        for z in range(3):
            for j in range(21):
                q=rr(-100,100)/100;u=rr(-100,100)/100
                x=int(xp+rx*q*.8);y=int(yp+ry*u*(1-q*q)**.5*.85)
                a,b=rr(12,rx//2),rr(9,ry//2)
                ov(d,x-a//2,y-b//2,a,b,['#16879c','#158fa4','#1d9eab'][z])
    for u,v,r,b in land:
        for n,col in [(38,'#1885a0'),(25,'#1b9fb0'),(13,'#28b6b6')]:
            for y in range(v-n,b+n):
                k=n+int(math.sin(y*.039)*n*.16+math.cos(y*.29)*n*.077)
                box(d,u-k,y,r-u+k*2,1,col)
    for x,y in [(756,252),(765,924),(333,145),(790,419),(643,573),(684,1175),(417,1187),(338,568),(357,625),(824,633)]:
        for _ in range(42):
            u,v=x+rr(-30,30),y+rr(-22,22)
            w,h=rr(5,16),rr(3,9)
            ov(d,u,v,w,h,'#165875')
            c=pick(['#217885','#279487','#208e91','#18a79c'])
            ov(d,u,v-2,w,h,c)
            for _ in range(6):
                dot(d,u+rr(1,w),v+rr(0,h),pick([c,'#70c6ab','#4ca390']),2)
    for _ in range(15340):
        x,y=rr(0,W-1),rr(0,H-1)
        c=pick(['#105276','#0f6d8c','#299ab2','#44b6c3','#62c2cc','#1c91aa'])
        w=rr(1,8)
        line(d,c,x,y,x+w,y,x+w+1,y-1,x+w+rr(1,4),y-1)
        if rr(0,26)==0:box(d,x+2,y+2,rr(1,5),1,mint)
def bench(x,y):
    box(d,x+1,y+2,16,5,wine)
    box(d,x,y,16,5,'#bd6951')
    line(d,gold,x,y,x+15,y)
    box(d,x+2,y-2,2,9,ink);box(d,x+12,y-2,2,9,ink)
def tree(x,y,h=42):
    ov(d,x-h//3+2,y-5,h*2//3,10,'#655c6e')
    stamp(im,palm(h),x-h,y-h)
def pool(x,y,w,h):
    box(d,x,y,w,h,sal)
    box(d,x+2,y+2,w-4,h-4,'#149ba6')
    box(d,x+3,y+4,w-6,h-8,'#23c3ba')
    for i in range(17):
        u,v=x+rr(2,w-7),y+rr(5,h-5)
        line(d,mint,u,v,u+4,v)
    ov(d,x+4,y+7,8,7,coral);ov(d,x+6,y+8,4,4,mint)
    obstacle(x,y,w,h)
def kiosk(x,y):
    box(d,x-6,y-1,15,16,'#907072')
    box(d,x-6,y-3,13,8,ink);box(d,x-6,y-3,13,7,gold)
    for i in range(-5,6,4):box(d,x+i,y-3,2,7,tom)
    ov(d,x-11,y-14,22,12,ink);ov(d,x-10,y-14,20,10,sal)
    for i in range(-8,11,6):poly(d,coral,x,y-14,x+i,y-6,x+i+4,y-6)
    obstacle(x-5,y-7,12,13)
def road(x,y,w,h,vertical=False):
    box(d,x,y,w,h,'#544a65')
    if vertical:
        box(d,x,y,2,h,sal);box(d,x+w-2,y,2,h,sal)
        for i in range(3,h-12,18):
            box(d,x+w//2,y+i,2,9,gold)
        for j in range(h//9):
            box(d,x-3,y+j*9,3,8,peach);box(d,x+w,y+j*9,3,8,peach)
    else:
        box(d,x,y,w,2,sal);box(d,x,y+h-2,w,2,sal)
        for i in range(4,w-9,19):box(d,x+i,y+h//2,9,1,gold)
    for _ in range(w*h//134):
        dot(d,x+rr(1,w-2),y+rr(2,h-3),'#65546c',2)
def coast():
    for left,top,right,btm in land:
        w,h=right-left,btm-top
        # molhe de pedra, espuma, calçadão
        box(d,left-2,top-2,w+5,h+8,'#95e0cd')
        box(d,left,top,w+1,h+5,deep)
        box(d,left,top,w,h,'#f6bd87')
        for i in range(0,w,8):
            box(d,left+i,btm,6,4,'#834b63')
            box(d,left+i,top,6,2,sal)
        for i in range(0,h,8):
            box(d,left,top+i,3,7,sal);box(d,right-3,top+i,3,7,sal)
        for x in range(left+3,right-9,8):
            for y in range(top+3,btm-8,8):box(d,x,y,7,7,pick(['#efaf88','#e7a582','#f4b384','#f9bc86']))
        for x in [left+19,right-19]:
            box(d,x,top+7,2,h-15,'#c98178')
            for y in range(top+16,btm-18,18):box(d,x-2,y,6,5,'#ffdd98')
        road(left+100,top+12,42,h-24,True)
    for y in [198,381,555,772,892,1102]:
        road(0,y,228,38)
        for n in range(4):
            for x in [88,148]:
                box(d,x,y+4+n*8,9,4,sal)
        box(d,96,y,50,38,'#544a65')

    road(429,426,237,38);road(438,892,260,38)
    for y in range(223,1090):
        if 508<y<686:continue
        start=666 if y<=508 else 698
        end=int(752+math.cos(y*.04)*5+math.sin(y*.078)*4)
        box(d,start,y,end-start,1,'#ffda8f')
        box(d,end,y,3,1,sal)
        box(d,end+3,y,5,1,'#78ddd0')
        for _ in range(2):dot(d,rr(start,end),y,pick(['#f0b87a','#ffecab']))
    # faixas arenosas caminháveis
    land.extend([(666,223,744,506),(698,686,744,1090)])
    for y in [256,301,367,454,719,771,865,928,1011,1059]:
        x=rr(705,725)
        for k in [-1,1]:
            box(d,x+k*8,y+5,6,16,'#d79865')
            box(d,x+k*8,y+6,5,11,sal)
            box(d,x+k*8,y+7,5,4,'#27baa9')
        ov(d,x-6,y-3,19,16,'#bf8260')
        ov(d,x-9,y-9,19,17,sal)
        c=pick([coral,'#52c6cb','#de4363'])
        for dx,dy in [(-4,-7),(4,7),(8,-3),(-8,3)]:
            poly(d,c,x,y,x+dx,y+dy,x+dx+dy//2,y+dy-dx//2)
        dot(d,x,y,gold,2)
def ac(x,y):
    box(d,x+1,y+2,12,10,'#594660')
    box(d,x,y,12,9,sal);box(d,x+1,y+1,10,7,'#ab7282')
    ov(d,x+2,y+1,7,7,'#584865')
    line(d,'#c99d98',x+5,y+2,x+5,y+6)
    line(d,'#c99d98',x+3,y+4,x+8,y+4)
def house(x,y,w,h,name='',style=0):
    palette=[(coral,tom,'#ffb374'),('#eb9160','#c5615b','#ffe08b'),('#258d96','#246481',mint),('#b75588','#7e426e','#fca2a0'),('#8a6fb5','#624f8e','#e8b4c2'),('#e6c570','#c8805d',sal)]
    wall,low,light=palette[style%len(palette)]
    floors=2 if h>=68 else 1;top=h-21-floors*13
    # sombra, fachada e terrace
    box(d,x+5,y+6,w,h,'#956272');box(d,x-1,y,w+2,h,ink)
    box(d,x,y,w,h-1,low)
    for j in range(floors):
        vy=y+top+j*13
        box(d,x,vy,w,11,wall)
        for u in range(x+3,x+w-8,10):
            box(d,u,vy+1,7,9,ink)
            box(d,u+1,vy+2,5,6,'#315881')
            box(d,u+2,vy+2,2,5,pick([mint,peach,'#5498a4']))
            box(d,u-1,vy+10,9,1,light)
        box(d,x,vy+11,w,2,low)
    box(d,x,y,w,top,ink);box(d,x,y,w,top-2,light)
    box(d,x+3,y+3,w-6,top-7,wall)
    box(d,x+4,y+5,w-8,top-10,low)
    for j in range(0,top-12,4):line(d,wall,x+5,y+6+j,x+w-6,y+6+j)
    if top>19:ac(x+8,y+6)
    if top>32:
        ac(x+8,y+17)
        box(d,x+w-27,y+9,19,11,ink)
        box(d,x+w-26,y+10,17,9,'#39849e')
        line(d,mint,x+w-18,y+11,x+w-24,y+17)
        box(d,x+w-27,y+22,19,5,wall)
    vy=y+h-20
    box(d,x+2,vy,w-4,18,ink)
    for u in range(x+4,x+w-10,9):
        box(d,u,vy+5,7,11,'#265677')
        box(d,u+1,vy+6,3,7,'#3f9fa5');line(d,sal,u+1,vy+10,u+4,vy+7)
    for j in range(0,w-4,6):
        box(d,x+j,vy-1,6,6,light if j%12 else wall)
        box(d,x+j,vy+4,6,2,wall if j%12 else low)
    box(d,x+w//2-4,vy+6,10,13,ink)
    box(d,x+w//2-3,vy+7,7,11,low);dot(d,x+w//2+2,vy+11,gold)
    if name:
        u=x+w//2-len(name)*3
        box(d,u-4,vy-9,len(name)*6+7,13,ink)
        box(d,u-3,vy-8,len(name)*6+5,11,dark)
        text(d,u,vy-6,name,pick([gold,sal,mint]))
    obstacle(x-1,y,w+2,h)
def cinema():
    house(152,257,73,77,'',0)
    x,y=151,256
    for u in [x,x+69]:
        box(d,u,y+13,6,64,wine);box(d,u,y+13,5,61,gold)
        box(d,u+1,y+15,2,58,coral)
        for j in range(6):dot(d,u+1,y+16+j*9,sal,2)
    for i in range(3):
        box(d,167+i*6,245-i*6,45-i*12,28+i*6,ink)
        box(d,168+i*6,246-i*6,43-i*12,26+i*6,coral)
    box(d,173,234,2,16,gold);box(d,200,234,2,16,gold)
    star(d,188,243,sal,5)
    box(d,154,252,69,24,ink);box(d,156,254,65,20,wine)
    text(d,165,258,'CINE',sal,2)
    box(d,148,293,81,21,ink)
    box(d,150,295,77,17,peach);box(d,153,298,71,11,sal)
    text(d,159,300,'PORTO CORAL',ink)
    for i in range(0,75,5):
        dot(d,151+i,295,sal,2);dot(d,151+i,310,sal,2)
    box(d,173,334,32,2,wine);box(d,175,336,28,14,coral)
    box(d,177,336,24,14,tom)
    tree(149,339,43);tree(224,341,37)
def dock(x,y,name):
    east=x>350
    start=x if east else 242
    box(d,start,y-9,38,25,deep)
    for m in range(0,38,5):
        box(d,start+m,y-10,4,20,pick(['#bc6b58','#f09a67','#da865b']))
        dot(d,start+m+1,y-9,gold)
    for k in (-1,1):
        box(d,start,y+k*10,38,2,'#fcbe71')
        for u in range(start,start+38,14):
            box(d,u-1,y+10*k-3,5,7,ink)
            box(d,u,y+10*k-4,4,4,sal);dot(d,u+1,y+10*k-3,peach)
    u=x if east else x-4
    ov(d,u-3,y-12,8,8,sal);ov(d,u-1,y-10,4,4,coral)
    land.append((start,y-10,start+37,y+10))
def bridges():
    im=layer(208,43);d=ImageDraw.Draw(im)
    box(d,0,7,208,34,'#42385a')
    box(d,1,3,206,33,'#63516d');box(d,0,1,208,4,sal)
    for j in range(0,208,15):box(d,j,18,8,1,gold)
    for y in (0,33):
        box(d,0,y,208,4,'#c46660');line(d,sal,0,y,207,y)
        for u in range(2,208,7):box(d,u,y,3,5,gold)
    for x in (5,185):
        for y in (0,30):
            box(d,x,y,14,10,ink);box(d,x+1,y+1,12,7,'#ba6163');box(d,x+2,y+2,10,4,gold)
    return im
def sedan(col,roof):
    im=layer(18,32);d=ImageDraw.Draw(im)
    box(d,1,4,16,24,ink);box(d,2,1,14,29,ink)
    box(d,3,2,12,26,col);box(d,2,5,14,20,col)
    box(d,3,9,12,14,ink);box(d,4,10,10,4,'#3689a1')
    box(d,4,14,10,6,col);box(d,5,14,8,5,roof)
    line(d,sal,4,13,7,10)
    for x in [3,12]:
        box(d,x,1,3,2,sal);box(d,x,27,3,2,tom)
    return im
def sail():
    im=layer(25,48);d=ImageDraw.Draw(im)
    ov(d,3,1,19,46,ink);ov(d,5,2,15,43,sal)
    ov(d,7,4,11,40,'#bd825f')
    poly(d,ink,5,25,13,0,24,34,13,31)
    poly(d,sal,5,24,13,1,12,30);poly(d,gold,14,5,23,33,14,30)
    poly(d,coral,8,15,13,11,12,16,6,22)
    return im
def town():
    water();coast()
    for x,start,seed in [(9,89,0),(155,103,1)]:
        for j,(y,name) in enumerate([(103,'HOTEL'),(260,'PADARIA'),(454,'DISCOS'),(640,'CORAL'),(821,'BAR'),(981,'OFICINA'),(1144,'')]):
            if seed and j==1:continue
            h=69 if j not in [4,6] else 58 if j==4 else 46
            house(x,y,74 if seed else 80,h,['CLUBE','CINE','CAFE','CASA','SORVETE','MARINA',''][j] if seed else name,(seed*3+j)%6)
    cinema()
    for x in (453,579):
        for j,y in enumerate([205,312,705,800,965]):
            if x==579 and j==1:
                pool(x+4,y+15,56,52)
                tree(x+12,y+50,32)
            else:
                house(x,y,63 if x<500 else 72,70,('HOTEL','SPA','BAR','CLUBE','SOL')[j] if x<500 else ('CASINO','PISCINA','MODA','MUSICA','VINIL')[j],j+(2 if x>500 else 0))
    for x,y in [(580,279),(451,390),(454,1042),(574,1045),(456,468),(584,470),(18,605)]:pool(x,y,60,24)
    for y in [180,343,536,728,1069]:
        bench(54,y);tree(83,y+4,41)
    for y in [176,512,609,682,731,854,1002,1087,1160]:
        tree(234,y,rr(26,46))
        if y not in (682,731,1002):bench(196,y)
    for y in [219,289,391,468,731,839,942,1047,1078]:
        tree(674 if y>500 else 650,y,rr(34,52))
    for x,y in [(53,747),(644,1064),(146,1072),(97,302),(704,895)]:
        kiosk(x,y)
    for x,y,name in docks:dock(x,y,name)
    for x,y in [(68,611),(52,932),(212,1070),(74,1079),(36,381),(223,133)]:
        for i in range(4):
            ov(d,x-2+i*4,y,5,6,leaf);dot(d,x+i*4,y+2,pick([coral,gold,sal]),2)
    # veleiros particulares, boias e marinas
    yacht=sail()
    for x,y in [(407,1018),(410,967),(274,168),(385,735),(420,753),(769,633),(632,1147),(789,856),(649,158),(407,376)]:
        stamp(im,yacht,x-12,y-24)
    for y in [273,466,681,863,1072]:
        x=382+(y%7)
        ov(d,x-3,y,9,7,deep);box(d,x-1,y-5,5,9,coral);box(d,x-1,y-2,5,3,sal)
    for x,y in [(807,404),(816,755),(383,1124),(534,73),(787,156)]:
        ov(d,x-29,y-17,58,35,mint);ov(d,x-25,y-16,50,32,gold)
        tree(x,y+3,44)
        land.append((x-18,y-12,x+18,y+12))
    write(im,'porto')
    write(bridges(),'ponte')
    write(sedan(coral,peach),'carro')
    write(sedan('#4657af','#3c9cd6'),'taxi')
    small=im.resize((138,194),0).convert('RGB')
    write(small,'radar')
    def as_lua(areas):return '{\n'+',\n'.join('    {'+', '.join(json.dumps(v,ensure_ascii=False) for v in row)+'}' for row in areas)+'\n}'
    a='-- Gerado por tools/porto.py. Coordenadas em pixels da arte.\nreturn {\n'
    for name,data in [('terra',land),('solidos',blockers),('cais',docks)]:
        a+='  '+name+'='+as_lua(data)+',\n'
    (assets.parent/'cidade.lua').write_text(a+'}\n',encoding='utf8')
if __name__=='__main__':town()



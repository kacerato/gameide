"""Recife submerso, nadadora, vida marinha e objetos."""
from pixel import *
def coral_reef(d,x,y,h,shade):
    colors=[('#145074','#23718a','#23718a'),('#852f69','#ff6572','#ffbc87'),('#59295e','#b355b9','#ffaaab'),('#137689','#30bea1','#80edb9')][shade]
    for s in [-1,1]:
        for i in range(5):
            u,v=x+rr(-3,3),y
            length=rr(h//2,h)
            for j in range(3):
                a,b=u+s*rr(-2,7),v-length//3
                for w,c in [(5,colors[0]),(3,colors[1])]:line(d,c,u,v,a,b,w=w)
                line(d,colors[1],u,v,u+s*6,v-3,u+s*7,v-7,w=3)
                dot(d,u+s*7,v-7,colors[2],2)
                u,v=a,b
            ov(d,u-1,v-2,4,4,colors[2])
def reef():
    im=layer(540,640,'#105478');d=ImageDraw.Draw(im)
    for j,(c,s) in enumerate([('#155f80',370),('#186c8c',245),('#16859e',139),('#1c9baf',98)]):
        for x in range(0,540,2):
            h=s+round(20*math.sin(x*.022+j)+14*math.cos(x*.044+j*.16))
            box(d,x,0,2,h,c)
    for j in range(10):
        x=rr(0,600);u=x-rr(35,175);v=rr(166,444)
        poly(d,'#227e99',x,0,x+rr(8,26),0,u,v)
    for i in range(120):
        x,y=rr(0,540),rr(55,587)
        if rr(0,5)==0:d.ellipse((x,y,x+3,y+3),outline='#55bbca')
        dot(d,x,y,'#67c9ca')
    for i in range(70):
        x,y=rr(0,540),rr(53,91)
        box(d,x,y,rr(3,36),1,'#5de4d3')
    # superfície acima da praia
    box(d,0,0,540,51,'#ffba76')
    for i in range(35):
        x,y=rr(0,520),rr(7,44);highrise(im,x,y,rr(12,31),50-y,1)
    box(d,0,50,540,2,sal)
    for x in range(0,540,18):
        poly(d,mint,x,53,x+10,55,x+18,51,x+18,53,x+9,58,x,55)
    def rock(x,y,w,c1,c2):
        ov(d,x-w//2,y,w,w*2,c1)
        box(d,x-w//2,y+w//2,w,640-y,c1)
        ov(d,x-w//2,y,w,w//2,c2)
    # contraluz em pedras, ruínas
    for x in range(0,575,26):
        y=rr(370,560)
        rock(x,y,rr(21,49),'#133e66','#195078')
        coral_reef(d,x,y+3,rr(22,60),0)
    for x,top,flip in [(18,181,1),(490,211,-1),(366,350,-1),(88,298,1)]:
        for j in range(4):
            u=x+j*30*flip
            y=top+rr(-7,16)
            box(d,u,y,9,169,'#115475');box(d,u+2,y,2,148,'#176286')
            box(d,u-1,y-5,11,5,'#176286')
            if j:line(d,'#164368',u,y+4,u-flip*15,y+10,u-flip*30,y+2,w=2)
    for i in range(235):
        x,y=rr(0,536),rr(90,535)
        dot(d,x,y,pick(['#5eafbe','#7ed4cb','#4996ad']),pick([1,1,2]))
    for side in [0,540]:
        for y in range(232,650,28):
            w=rr(32,79);x=side+(rr(0,25) if side==0 else -rr(0,25))
            rock(x,y,w,deep,'#145278')
            coral_reef(d,x,y+3,rr(22,60),rr(1,3))
    # casco do cargueiro acidentado
    poly(d,ink,206,452,480,419,476,460,460,587,300,587)
    poly(d,'#3c3159',212,456,477,425,454,569,303,577)
    poly(d,'#795069',213,455,477,423,472,455,240,490)
    poly(d,'#b36c65',210,452,480,419,477,427,215,460)
    for i in range(12):
        x,y=242+19*i,464-i*2
        ov(d,x,y,10,11,deep);ov(d,x+2,y+2,6,7,'#19778e')
        line(d,'#584468',x+4,y+13,x+9,y+61)
    poly(d,'#29586c',230,510,480,485,478,493,230,521)
    poly(d,ink,277,442,271,401,346,391,352,434)
    for k in range(4):
        box(d,277+17*k,406-2*k,12,11,'#1f8292')
    box(d,312,311,4,91,deep);box(d,280,371,59,4,deep)
    line(d,deep,235,446,314,323,415,430)
    poly(d,tom,316,313,337,322,316,328)
    for i in range(20):
        x,y=rr(0,540),rr(518,565)
        rock(x,y,rr(36,80),deep,'#1e6283')
    for x in range(540):
        y=553+round(8*math.cos(x*.049)+9*math.sin(x*.025))
        box(d,x,y,1,630-y,'#457dab')
        box(d,x,y,1,3,'#7fdad2')
        for _ in range(2):dot(d,x,y+rr(2,49),pick(['#205776','#faae7e','#57afbf']))
    for x in range(0,558,31):
        y=rr(575,618);rock(x,y,rr(43,82),ink,'#113858')
        coral_reef(d,x,y+4,rr(19,55),rr(1,3))
    for x,y in [(188,515),(238,558),(462,538),(83,484),(455,384),(71,341),(460,207)]:coral_reef(d,x,y,rr(31,52),rr(1,3))
    write(im,'recife')
def swimmer(n):
    im=layer(56,32);d=ImageDraw.Draw(im)
    h=[1,3,4,3,-1,-3,-4,-3][n]
    for i in [1,-1]:
        y=19+h*i
        line(d,ink,25,16,17,19+i*2,11,y,w=6);line(d,dark,25,16,17,19+i*2,11,y,w=4)
        poly(d,ink,15,y-3,4,y-4+i*h,0,y+4+i*h,12,y+3)
        poly(d,gold,14,y-2,5,y-3+i*h,1,y+3+i*h,12,y+2)
        line(d,coral,2,y+2+i*h,13,y)
    for i in range(2):
        line(d,ink,38,7+i*2,31,6-i,27,3+i+h//2,19,3+i+h//2,w=3)
        dot(d,21,3+i+h//2,gold,2)
    ov(d,20,9,20,13,ink);ov(d,22,11,16,9,coral)
    box(d,21,8,15,6,ink);box(d,22,9,12,4,mint)
    box(d,27,8,2,6,sea)
    ov(d,35,4,15,16,ink)
    box(d,39,9,11,8,'#b66152')
    box(d,41,8,10,7,ink);box(d,43,9,7,4,gold);box(d,43,9,2,2,sal)
    line(d,ink,34,17,42,20,53,18-h,w=5);line(d,'#d17457',34,17,42,20,53,18-h,w=3)
    return im
def fish(a):
    im=layer(24,16);d=ImageDraw.Draw(im)
    c=[gold,coral,mint,'#8b9cff'][a]
    poly(d,ink,1,2,11,8,1,14);poly(d,c,2,4,10,8,2,12)
    ov(d,5,2,18,13,ink);ov(d,6,3,16,11,c)
    box(d,11,4,3,9,sal);box(d,18,6,3,3,ink);dot(d,18,6,sal)
    line(d,ink,7,4,15,1,16,3)
    return im
def items():
    im=layer(448,32)
    for j in range(8):stamp(im,swimmer(j),56*j,0)
    sheet(im,'mergulho',56,32,[('iara',8)],9)
    for k in range(4):write(fish(k),'peixe'+str(k))
    im=layer(32,32);d=ImageDraw.Draw(im)
    ov(d,4,5,24,24,ink);ov(d,6,7,20,20,'#8265be');ov(d,6,6,19,19,mint);ov(d,7,6,15,15,'#b4fff2')
    ov(d,8,7,7,7,sal);star(d,23,6,sal,5)
    write(im,'perola')
    im=layer(32,32);d=ImageDraw.Draw(im)
    ov(d,1,3,30,29,ink);ov(d,2,3,28,27,'#c76946');ov(d,3,2,26,25,gold)
    for i in range(5):
        a=i*math.pi*.4
        ov(d,13+int(8*math.cos(a)),12+int(8*math.sin(a)),6,6,ink)
    ov(d,14,12,4,4,coral);star(d,24,6,sal,4)
    write(im,'filme')
    im=layer(28,33);d=ImageDraw.Draw(im)
    for i in range(5):
        x=4*i+5
        line(d,'#ee87bd',x,13,x+(-1)**i*3,19,x,25,x+(-1)**i*3,rr(28,32),w=2)
    ov(d,1,1,26,24,dark);ov(d,2,2,24,20,'#d352a2');ov(d,2,2,23,14,'#fc97bd');ov(d,6,4,7,5,sal)
    write(im,'viva')
if __name__=='__main__':reef();items()


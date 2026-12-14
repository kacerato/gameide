"""Personagens, rádio, drones e retratos em grade de pixels. CC0."""
from pixel import *
DARK='#130f2d'; PURP='#35234f'; GOLD='#ffbc42'; AQUA='#50f1d6'; CORAL='#ff585b'
SKY='#85e0ff'; WINE='#813352'; ICE='#d4faff'; INK2='#100e22'; HAIR='#23142d'

class Pen:
    def __init__(self,im):
        self.d=ImageDraw.Draw(im)
    def p(self,c,*xy):self.d.polygon(xy,c)
    def r(self,c,x,y,w,h):self.d.rectangle((x,y,x+w-1,y+h-1),c)
    def o(self,c,x,y,w,h=None):self.d.ellipse((x-w,y-(h or w),x+w,y+(h or w)),c)
    def l(self,c,w,*xy):self.d.line(xy,c,w,joint='curve')

def skin(girl):
    if girl:return ('#663044','#a74a43','#d6714e','#ffac60'),('#83264f','#d42c4a','#ff5a59','#ff986d')
    return ('#853748','#ce654a','#f79258','#ffd080'),('#154066','#057c87','#0cc5ae','#69fce6')

def face(girl):
    a,b,c,d=skin(girl)[0]; dark,mid,base,rim=skin(girl)[1]
    im=layer(86,100);z=Pen(im)
    # Retratos orientados para o centro da tela.
    if girl:
        z.o(HAIR,34,36,26,31);z.o(HAIR,24,18,16)
        for j in range(9):
            x=21+round(16*cos(j*.86))
            z.l(DARK,6,x,22,x-6,51,x-9,70,x-16,79)
            z.l('#525187',1,x-1,22,x-7,51,x-10,70,x-17,79)
            z.r(GOLD,x-10,66-j*4,4,2)
    z.p(a,30,40,53,46,54,66,34,88,21,69,28,58)
    z.p(c,27,48,45,56,43,70,32,81,23,67)
    z.p(b,20,26,33,12,57,15,63,28,60,37,66,43,61,45,57,59,49,62,29,52,24,45)
    z.p(c,38,20,56,17,61,28,59,36,64,42,56,44,58,50,55,57,47,57,39,50,36,35)
    z.p(a,21,30,25,42,34,45,39,54,51,60,46,61,29,53,24,44)
    z.p(d,57,19,61,29,57,26,43,23);z.p(d,59,35,59,39,63,42,61,42)
    z.o(b,24,38,5,6);z.l(a,2,23,36,26,38,24,39);z.o(d,22,37,1)
    z.l(HAIR,2,35,29,41,26,49,29);z.l(HAIR,2,55,29,60,27)
    if girl:
        z.p(DARK,26,21,44,10,53,14,46,20,34,24,27,36)
        for j in range(8):
            x=9+4*j
            z.l('#4c3258',2,x-5,22,x,10,24+j,4)
            z.l('#3f6179',1,x-3,21,x+1,11,25+j,4)
        z.p(DARK,23,31,42,29,54,31,65,29,63,38,58,41,54,37,51,36,47,42,37,42,32,35)
        z.p(GOLD,34,32,50,32,46,40,38,40);z.p(GOLD,55,33,63,31,61,37,58,39)
        z.p('#e66b29',35,33,43,32,38,38);z.l(CREAM,2,41,37,45,32);z.l(CREAM,1,58,35,61,31)
        z.l(GOLD,2,16,42,15,48,20,51,24,47,23,44)
        z.o(CREAM,22,42,1)
        z.p('#852347',45,48,53,47,55,48,60,47,55,52,50,52)
        z.r(CORAL,51,50,5,1)
    else:
        z.p(HAIR,16,30,9,20,13,21,11,11,22,14,24,9,28,11,37,2,44,6,53,2,59,9,66,9,63,17,55,23,42,20,35,25,29,25,27,36,23,31,19,38,15,32)
        z.l('#3c3862',3,14,16,25,18,36,9,49,9)
        z.l('#4e5b86',2,31,11,37,7,43,8);z.l('#4e5b86',2,18,22,30,21,41,15)
        z.p(HAIR,32,27,40,26,49,30,45,31,37,29)
        z.r(CREAM,39,33,8,2);z.r(DARK,44,32,3,4);z.r(DARK,58,31,2,4)
        z.p(HAIR,40,49,46,45,55,44,61,47,61,50,54,47,49,49,43,49,39,53)
        z.r(a,48,50,10,2);z.p(HAIR,46,57,53,57,57,55,55,60,48,62,44,60)
        z.l(DARK,2,28,41,31,50,41,58)
        z.r(AQUA,22,41,3,3)
    z.p(dark,1,97,4,77,18,64,20,55,30,61,41,79,52,62,70,71,85,98)
    z.p(mid,2,98,7,75,22,64,34,69,48,94,55,66,67,73,78,98)
    z.p(CREAM if girl else DARK,29,66,43,75,53,66,54,82,49,98,34,98)
    z.p(base,4,94,8,76,22,65,18,55,31,65,42,98,35,98,26,78,23,98)
    z.p(base,54,56,65,70,79,87,72,94,61,78,62,98,47,98,55,66)
    z.l(rim,2,5,82,10,74,21,68,18,58,31,66)
    z.l(rim,2,56,63,66,71,75,83)
    z.l(GOLD,1,35,70,45,88,51,69);z.o(GOLD,45,88,2)
    if not girl:
        for x,y in [(14,77),(22,83),(11,93),(30,94),(61,78),(55,91),(73,91)]:
            for i in range(4):
                z.l(rim,2,x,y,x+int(cos(i*1.6)*4),y+int(sin(i*1.6)*4))
            z.o(GOLD,x,y,1)
    else:
        z.l(CREAM,2,9,84,19,79);z.l(GOLD,2,8,88,18,83)
        for i in range(4):
            x=9+i*5
            z.l(DARK,4,x+2,32,x,47,x-6,59,x-4,70)
            z.l('#51467d',1,x+1,35,x-1,47,x-7,59,x-5,70)
            z.r(GOLD,x-5,65-i*3,4,2)
    im=stroke(im,DARK)
    return im if girl else im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

def player(girl,row,n):
    im=layer(48,56);z=Pen(im); (a,b,c,d),(deep,mid,base,rim)=skin(girl)
    walk=row==1; air=row==2; slide=row==3; work=row==4
    cycle=sin(tau*n/6); drift=round(2*cycle)
    x=24+(3 if walk else 0);y=11+((0,-2,0,0,-2,0)[n] if walk else 1 if n in [0,5] and not air else 0)
    if slide:y+=4
    if air:y+=1
    px=x-3 if walk else x;py=y+20
    if girl:
        for i in range(3):
            z.l(HAIR,3,x-3,y-5,x-7,y+i*3,x-12,y+6+i*3,x-17,y+6+i*3+drift)
            z.r(GOLD,x-17,y+5+i*3+drift,2,2)
    for side in [1,-1]:
        near=side<0
        span=round(11*cycle)*side if walk else side*4
        rise=round(max(0,side*cos(tau*n/6))*7) if walk else 0
        knee=(px+span//2+2,py+11-rise)
        foot=(px+span,53-rise)
        if air or slide:
            knee=(x-7 if near else x+9,py+(5 if near else -1))
            foot=(x-15 if near else x+6,py+11+(drift//2 if near else 0))
        leg=('#69426c' if girl else '#365284') if near else '#292144'
        z.l(leg,6,px,py,*knee,*foot)
        z.l('#a25780' if girl else '#427497',2,px-2,py+2,knee[0]-2,knee[1],foot[0]-2,foot[1])
        z.l(deep,2,knee[0]-1,knee[1]+1,foot[0],foot[1])
        z.r(base,foot[0]-2,foot[1]-3,6,3);z.r(CREAM,foot[0]-3,foot[1]-1,9,2)
    z.p(mid,x-5,y+6,x+6,y+7,px+5,py,px-6,py)
    z.p(base,x-4,y+6,x+3,y+6,px+4,py-4,px-4,py-2)
    z.p(CREAM if girl else DARK,x+1,y+7,x+5,y+8,px+4,py-3)
    z.r(DARK,px-6,py-1,12,3);z.r(GOLD,px+2,py-1,3,2)
    z.o(b,x,y,7,7);z.o(c,x+2,y,6,6);z.r(d,x+6,y-2,2,4);z.r(c,x+6,y+2,3,2)
    z.p(HAIR,x-7,y+4,x-9,y-3,x-5,y-8,x+3,y-8,x+8,y-6,x+7,y-3,x-2,y-4,x-5,y+3)
    z.l('#554274',1,x-8,y-3,x-5,y-6,x+2,y-7)
    if girl:
        z.o(HAIR,x-6,y-6,4,4);z.r('#575388',x-8,y-9,4,1)
        z.r(DARK,x-4,y-1,13,3);z.r(GOLD,x+1,y,5,3);z.r(CREAM,x+2,y,1,2)
        z.r(GOLD,x+7,y,2,2);z.r(GOLD,x-4,y+3,2,2);z.r(WINE,x+4,y+4,3,1)
    else:
        z.r(HAIR,x+3,y-9,5,4);z.r(HAIR,x+7,y-8,3,3)
        z.r(DARK,x+2,y-1,4,1);z.r(DARK,x+4,y,2,2);z.r(HAIR,x+2,y+3,6,2)
        z.r(HAIR,x+1,y+4,2,2);z.r(HAIR,x+4,y+6,3,1)
        for i in range(6):z.r(rim,x-5+(i*2)%7,y+10+(i*3)%9,2,1)
    for side in [1,-1]:
        hand=(x+side*7,y+20)
        elbow=(x+side*6,y+14)
        if walk:hand=(x-round(9*side*cycle),y+15+drift);elbow=(x-(6 if side<0 else 0)-round(6*side*cycle),y+17)
        if air:hand=(x+side*14,y+6+drift);elbow=(x+side*8,y+10)
        if slide:hand=(x+side*6,y-10);elbow=(x+side*10,y)
        if work:hand=(x+8,y+13+drift//2);elbow=(x+side*7,y+17)
        if side<0 or work or air or slide:
            z.l(mid,5,x+side*4,y+8,*elbow,*hand)
            z.l(base,3,x+side*4,y+8,*elbow,*hand)
            z.r(rim,elbow[0]-2,elbow[1],4,2)
            z.o(c,*hand,2)
    if work:z.r(DARK,x+7,y+10,6,6);z.r(AQUA,x+8,y+11,5,2)
    return stroke(im,DARK)

def drone(row,n):
    im=layer(38,26);z=Pen(im)
    for center in [7,30]:
        z.r('#506191',center-1,6,3,6)
        z.r(ICE,center-3,9,7,2)
        z.r(CORAL if n%3 else GOLD,center-1,11,3,2)
        z.l(AQUA,1,center-5,5+n%2,center+5,5-n%2)
        z.r(ICE,center-2,5,4,1)
    z.l(DARK,3,8,10,18,15,30,10)
    z.r(HAIR,11,10,16,8);z.r(AQUA,12,10,14,4);z.r(ICE,13,10,12,1)
    z.o(DARK,19,17,4);z.o('#3379a8',19,17,3);z.o(ICE if n%3 else GOLD,19,17,1)
    return stroke(im,DARK)

if __name__=='__main__':
    lettering()
    for i,who in enumerate(['iara','davi']):
        face(i==0).save(OUT/(who+'-retrato.png'))
        atlas(who,48,56,[('parado',5),('correr',11),('pular',8),('cabo',7),('radio',5)],6,lambda row,n:player(i==0,row,n))
    atlas('drone',38,26,[('voar',17)],6,drone)
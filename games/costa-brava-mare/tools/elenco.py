"""Bustos, trajes, veículo, fauna e animações de Maré Oculta."""
from pixel import *
def portrait(iara):
    # perfil de três quartos, braços em primeiro plano
    im=layer(120,139);d=ImageDraw.Draw(im)
    skin,high,shade,shadow=('#ac5548','#e08055','#7c3942','#4d2941') if iara else ('#db7650','#ffa069','#a74d44','#763143')
    c1,c2,c3=(coral,tom,'#913456') if iara else ('#27bdb0','#19849b','#285773')
    hair='#221d38';glint='#4a2e51'
    def p(c,*pts):poly(d,c,*pts)
    def l(c,*pts):line(d,c,*pts)
    if iara:
        ov(d,25,7,60,87,ink)
        ov(d,19,22,34,81,glint)
        for x in range(17,41,6):
            for j in range(16):
                u=x+round(math.sin(j*.49)*7);v=j*5+18+(28-x)//2
                ov(d,u,v,8,10,ink);dot(d,u+1,v+2,glint,3)
    p(shadow,43,40,68,54,65,81,79,109,41,121,33,80,42,65)
    p(skin,39,56,65,63,61,82,69,93,58,108,41,81)
    p(high,42,54,45,62,42,76,54,92,45,85,38,78)
    p(shade,47,62,66,66,65,83,55,77)
    # camiseta e casaco
    p(ink,6,139,12,95,31,76,42,70,48,85,65,98,69,86,64,74,93,82,107,98,117,139)
    p(sal,47,91,64,101,73,91,89,139,54,139)
    p('#77c6c3',51,95,61,103,65,112,63,139,49,139)
    p(c3,8,139,14,96,39,73,46,83,66,139)
    p(c1,12,139,16,96,38,76,44,84,32,99,27,139)
    p(c2,28,139,31,100,43,88,60,139)
    p(c2,65,76,90,83,105,99,115,139,78,139,69,95)
    p(c1,73,80,88,83,99,99,94,114,104,139,81,139)
    p(c3,100,107,108,117,113,138,104,134,98,114)
    l(gold,11,131,16,96,29,85,39,79);l(gold,76,80,93,88,105,99)
    if not iara:
        for x,y in [(21,109),(40,105),(30,128),(89,122),(101,128),(88,99),(48,132),(93,114)]:
            for m in (-1,1):
                p(mint,x,y,x+5*m,y-6,x+6*m,y-3,x+4*m,y-2)
                p('#17687c',x,y+2,x+7*m,y-2,x+5*m,y+3)
            l(mint,x,y,x+1,y+6)
    else:
        p(sal,17,94,22,92,15,138,11,138)
        p(gold,21,93,25,92,18,138,16,138)
        box(d,77,112,17,10,ink);box(d,78,113,15,8,gold)
        p(tom,79,120,84,114,87,118,90,114,92,120)
    p(c2,30,86,33,72,40,66,47,84,61,117,42,101,44,94)
    p(c1,33,84,35,72,40,68,46,85,57,111,45,100,46,93)
    l(gold,33,84,35,72,40,68,47,87)
    p(c3,68,91,64,73,74,74,84,90,76,90,78,96,72,102)
    p(c1,66,74,75,76,82,88,74,88,77,95,72,100)
    l(gold,47,80,55,92,66,99,70,92)
    ov(d,63,99,5,5,gold);dot(d,65,99,sal,2)
    # rosto
    p(ink,33,46,38,19,62,10,79,19,85,32,83,42,89,51,84,54,81,66,73,74,56,69,41,55)
    p(shade,38,44,42,22,64,13,79,22,82,33,81,43,86,51,82,53,79,65,73,71,56,66,44,52)
    p(skin,45,43,48,24,69,19,79,24,82,34,81,43,86,50,80,53,78,65,73,70,63,67,54,59,51,47)
    p(high,75,26,79,25,82,34,80,45,79,40)
    p(high,68,45,75,46,66,51,60,51,58,47)
    p(high,77,42,85,50,81,51,77,49)
    l(shadow,75,52,79,53,83,51)
    p(shadow,44,42,48,51,53,55,49,43)
    ov(d,36,38,10,15,skin)
    p(high,36,44,37,40,42,39,45,43,41,42,39,44,40,50)
    l(shadow,41,43,43,44,42,47,44,49)
    if iara:
        # tranças contornando a testa, argola e lentes de âmbar
        p(hair,30,37,27,21,35,12,48,5,63,5,78,12,84,21,81,27,61,21,51,29,47,41,40,36)
        for k in range(6):
            x0=58+k*5;y0=21+max(k-3,0)*3
            l(glint,x0,y0,x0-10,10+k,x0-23,8+k)
        for j in range(5):
            for k in range(11):
                x=20+j*5+int(4*math.sin(j+k*.53));y=12+5*k+j*2
                if x>35 and y>34:continue
                ov(d,x,y,8,9,hair);p(glint,x+2,y+1,x+6,y+2,x+5,y+5,x+1,y+4)
        for k in range(3):
            for j in range(10):
                x=21+6*k+int(6*math.sin(j*.47+k));y=56+j*5
                ov(d,x,y,8,9,ink);ov(d,x+2,y+1,4,5,glint)
                if (j+3*k)%8==3:box(d,x+1,y+2,6,3,gold)
        d.ellipse((40,50,48,64),outline=gold,width=2)
        l(sal,42,51,43,50,45,50)
        p(hair,55,31,61,29,71,33,62,32)
        p(hair,77,33,81,30,83,32)
        line(d,ink,43,37,59,39,w=3)
        line(d,gold,43,36,56,38)
        p(ink,52,35,72,35,76,37,86,35,84,45,81,48,78,47,75,41,73,42,69,48,60,49,55,46)
        p('#e45434',55,37,71,37,69,44,66,47,60,47,56,44)
        p(gold,55,37,72,37,68,42,57,42)
        p(gold,77,38,85,37,82,45,79,44)
        l(sal,61,38,58,42);l(sal,65,38,60,44);dot(d,81,38,sal,2)
        p(shadow,65,57,70,56,77,58,74,62,70,61)
        p('#f7585c',65,57,71,56,77,58,70,58)
        l(peach,70,60,74,60)
        l(high,71,65,75,64)
    else:
        p(hair,31,44,26,29,28,17,36,11,36,6,47,7,57,1,73,5,85,2,84,9,91,11,88,22,80,28,69,26,54,25,50,29,46,45,42,36,38,36)
        p(glint,32,25,37,14,49,12,56,6,69,9,85,7,81,14,67,13,57,17,45,17)
        p('#675063',51,13,60,8,72,10,66,11,58,10)
        p(glint,30,26,35,29,43,28,39,35,33,35)
        p(shadow,48,43,55,53,60,63,72,66,80,61,76,71,68,73,56,68,47,57)
        l(shade,48,51,59,63,69,66);dot(d,41,51,gold,2)
        p(hair,54,34,57,31,71,34,72,38,59,35)
        p(hair,78,36,81,32,84,34,80,37)
        p(sal,57,40,67,39,70,42,62,43)
        box(d,64,39,4,4,hair)
        dot(d,65,40,sal)
        l(hair,57,40,61,38,69,40)
        box(d,79,39,3,4,ink)
        p(hair,60,59,67,54,76,54,81,56,81,59,75,57,66,58)
        p(sal,66,59,77,59,73,61)
        l(shadow,65,60,69,62,75,62)
    return im
def pessoa(iara,face,step):
    im=layer(24,32);d=ImageDraw.Draw(im)
    s=('#bc604c' if iara else '#d37a55'); h='#f3aa66';c=coral if iara else '#30d3b3';b=tom if iara else '#187180'
    center=step%2
    for side in (-1,1):
        px=10 if side<0 else 14
        dx=([0,2,0,-2][step]*side)
        box(d,px-2,19,5,8+dx,ink);box(d,px-1,20,3,5+dx,'#54516b' if iara else '#825559')
        box(d,px-2,25+dx,5,4,ink);box(d,px-1,26+dx,4,2,sal)
    y=12+center
    box(d,6,y,13,10,ink);box(d,7,y+1,11,8,b)
    box(d,8,y+1,9,6,c)
    for k in range(2):
        u=4+k*13;v=y+1+([0,-1,0,1][step])*(-1 if k==0 else 1)
        box(d,u,v,5,9,ink);box(d,u+1,v,3,6,c);box(d,u+1,v+6,3,2,s)
    if not iara:
        for u in (9,14):
            for v in (y+3,y+6):dot(d,u,v,sal)
    box(d,11,y,3,8,sal if face==0 else b)
    ov(d,5,2+center,15,14,ink)
    if face<2:
        x=8+(1 if face==1 else 0)
        box(d,x-1,6+center,11,8,s);box(d,x+1,11+center,8,4,s)
        if iara:
            box(d,x-1,9+center,12,3,ink);box(d,x,9+center,4,2,gold);box(d,x+6,9+center,4,2,gold)
        else:
            box(d,x+2,9+center,2,2,ink);box(d,x+7,9+center,2,2,ink)
            box(d,x+3,12+center,5,1,wine)
    ov(d,6,1+center,14,7,ink);box(d,8,3+center,6,2,'#533858');box(d,10,2+center,6,1,wine)
    if iara:
        for x in ([4,16] if face!=2 else [7,12,16]):
            for j in range(5):
                q=x+int(math.sin(j+step+1)*1.5)
                box(d,q,5+j*3+center,4,4,ink);box(d,q+1,5+j*3+center,2,1,gold if j==4 else '#563652')
        dot(d,7,13+center,gold,2)
    if face==3:return pessoa(iara,1,step).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return im
def dupla():
    img=layer(96,256);clips=[]
    for k,actor in enumerate(['iara','davi']):
        for f,face in enumerate(['sul','leste','norte','oeste']):
            clips.append((actor+'_'+face,4))
            for j in range(4):stamp(img,pessoa(k==0,f,j),j*24,(k*4+f)*32)
    sheet(img,'dupla',24,32,clips,9)
def boat(a=0):
    im=layer(40,64);d=ImageDraw.Draw(im)
    p=lambda c,*pts:poly(d,c,*pts)
    p(ink,20,0,28,8,34,21,34,55,29,60,11,60,6,55,6,21,12,8)
    p(sal,20,2,27,9,32,21,32,55,29,57,10,57,8,54,8,22,13,9)
    p(coral if a==0 else '#4261ba',20,4,26,11,31,22,31,53,9,53,9,22,15,10)
    p(tom if a==0 else '#7949ae',20,4,29,20,29,22,19,18)
    p(gold,17,16,20,6,22,16,20,13)
    p(ink,9,24,15,19,25,19,31,24,30,47,10,47)
    p('#22699a',10,24,16,20,24,20,30,24,29,30,11,30)
    p(mint,11,24,16,21,20,21,13,29)
    p('#4bbfb0',14,29,21,21,23,21,16,29)
    box(d,12,32,16,14,wine)
    for x in (12,21):
        box(d,x,33,7,9,ink);box(d,x,34,7,6,'#d59574')
        box(d,x,38,7,2,sal)
    box(d,11,43,18,5,sal);line(d,peach,12,44,27,44)
    for x in (12,22):
        box(d,x,54,6,9,ink);box(d,x+1,55,4,5,'#70628e')
        box(d,x+1,56,4,1,sal)
    line(d,gold,10,50,29,50)
    return im
if __name__=='__main__':
    write(portrait(True),'iara')
    write(portrait(False),'davi')
    dupla()
    write(boat(),'lancha')
    write(boat(1),'turismo')


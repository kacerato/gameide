"""Três escritórios vivos e provas fotográficas. CC0."""
from porto import *

def fachada(n):
    # Uma pista legível dentro de cada um dos três enquadramentos do drone.
    colors=[('#1a3853','#10879a',AQUA),('#56204e','#be5063',GOLD),('#361b61','#935796','#e7b5e7')]
    wall,rim,edge=colors[n]
    im=layer(132,108);z=Pen(im)
    z.r(DARK,2,15,128,93);z.r(wall,5,18,122,90)
    z.r(rim,3,20,126,7);z.r(edge,3,20,126,1)
    for x in [8,116]:
        z.r(DARK,x,31,8,70);z.r(rim,x+2,33,2,68)
        for k in range(6):z.r(edge,x+2,39+k*11,4,2)
    z.r(DARK,18,30,96,55)
    z.r(rim,21,33,90,49)
    z.r(edge,21,33,90,1)
    z.r('#24193f',21,71,90,11)
    z.r('#564377',18,83,96,5)
    for i in range(12):
        z.r(DARK,16+i*9,97,6,9)
        z.r(rim,17+i*9,95,4,2)
    z.r(DARK,18,7,96,16);z.r(CORAL,21,9,90,12);sign(im,66,11,'VÉRTICE',CREAM)
    z.r(DARK,9,89,111,2)
    if n==0:
        z.r('#112148',35,36,59,41);z.r('#95fbee',36,37,57,39);z.r('#1e4975',37,38,55,37)
        for i in range(7):z.r('#365c85',40+i*8,40,1,34)
        for i in range(6):z.r('#365c85',39,41+i*6,50,1)
        z.l(ICE,1,44,69,44,55,52,55,52,42,73,42,73,51,84,51,84,70,44,70)
        z.l(ICE,1,56,62,66,62,66,51,70,51)
        z.l(CORAL,2,43,42,85,70);z.l(CORAL,2,84,43,44,69)
        z.r('#142342',95,55,9,23);z.r(GOLD,95,57,8,3)
        z.r('#14445c',28,59,5,14);z.o('#13bbb4',30,56,4,9)
    if n==1:
        for x in [23,98]:
            z.r('#ffae4f',x,34,11,38)
            z.r('#5c1e51',x+3,62,6,11)
            z.r('#782a5b',x+6,50,4,16)
        z.r(wall,38,36,15,21);z.r(GOLD,39,38,13,2)
        z.r(wall,81,35,10,17);z.r(GOLD,82,37,8,1)
        for x in [35,96]:
            z.p(DARK,x-9,76,x-8,60,x,54,x+9,61,x+9,76)
            z.o(DARK,x,52,6,7);z.r('#e48c78',x-3,57,5,5)
        z.r('#341932',40,62,54,13);z.r('#fa8758',40,61,54,2)
        z.r(CREAM,49,41,22,28)
        sign(im,60,44,'VCA',WINE)
        for yy in [53,56,59]:z.r('#bc6854',51,yy,16,1)
        z.l('#283854',1,55,65,59,62,57,66,62,64,66,65)
        z.r(HAIR,74,56,11,3);z.r(GOLD,68,58,21,13);z.r(HAIR,69,61,19,8)
        z.r(GOLD,78,61,3,3)
    if n==2:
        for x in range(26,112,9):
            z.r('#532f65',x,37,8,31);z.r('#72457e',x,53,8,2)
            z.r('#dab4cf',x+3,46,3,1);z.r('#dab4cf',x+3,64,3,1)
        z.r(HAIR,30,67,73,14);z.r(wall,37,70,61,10)
        z.r('#faa077',43,41,39,34);z.r(CREAM,46,39,35,33)
        for y in [44,48,52,64,68]:z.r('#b97e6b',50,y,21,1)
        z.r(WINE,47,53,32,11);sign(im,63,55,'FALSO',CREAM)
        z.o(DARK,92,53,4);z.r(DARK,90,57,5,8);z.r(DARK,84,64,16,7);z.r(CORAL,84,70,16,2)
        z.r(HAIR,27,53,13,14);z.r(AQUA,29,55,9,1)
    return im

def objetos():
    im=layer(132,108*3)
    for n in range(3):im.alpha_composite(fachada(n),(0,n*108))
    im.save(OUT/'escritorio.png')
if __name__=='__main__':objetos()
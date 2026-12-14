"""Ferramentas genéricas e glifos CC0 derivados da arte de Órbita de Mel."""
import json
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / 'Content'
OUT.mkdir(exist_ok=True)
INK = '#140e2b'
FOG = '#3e2154'
CREAM = '#fff7d5'
GOLD = '#ffca40'
AQUA = '#7ffff1'


def layer(w, h=None):
    return Image.new('RGBA', (w, h or w))


def stroke(im, color=INK, weight=1):
    mask = im.getchannel('A').filter(ImageFilter.MaxFilter(2*weight+1))
    shaded = layer(*im.size)
    shaded.paste(color, (0, 0, *im.size), mask)
    shaded.alpha_composite(im)
    return shaded


def pair(cx, cy, r, a):
    return round(cx+r*cos(a)), round(cy+r*sin(a))


def orb(d, x, y, rx, ry, color, border=None):
    d.ellipse((x-rx, y-ry, x+rx, y+ry), fill=color, outline=border)


def spark(d, x, y, r, c):
    d.line((x-r, y, x+r, y), fill=c)
    d.line((x, y-r-1, x, y+r+1), fill=c)
    if r >= 3:
        d.rectangle((x-1,y-1,x+1,y+1), fill=c)


def atlas(name, w, h, loops, frames, fn):
    sheet = layer(w*frames, h*len(loops))
    data = dict(format='gameide-atlas', version=1, image=f'Content/{name}.png', mode='slice',
                grid=dict(cellW=w, cellH=h, margin=0, spacing=0), sources=[], padding=0, pot=False, frames=[])
    anim = dict(format='gameide-anim', version=1, atlas=f'Content/{name}.atlas.json', clips=[])
    for r, (clip, fps) in enumerate(loops):
        sequence = []
        for i in range(frames):
            frame = fn(r,i)
            x, y = w*i, h*r
            sheet.alpha_composite(frame,(x,y))
            key = f'{clip}_{i}'
            data['frames'].append(dict(name=key, x=x, y=y, w=w, h=h))
            sequence.append(key)
        anim['clips'].append(dict(name=clip, frames=sequence, fps=fps, mode='loop'))
    sheet.save(OUT/(name+'.png'))
    for ext, obj in (('atlas', data), ('anim', anim)):
        (OUT/f'{name}.{ext}.json').write_text(json.dumps(obj, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


# Fonte de corpo próprio com ascendentes reservadas para os acentos.
GLYPHS={
 'A':'0e11111f111111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
 'E':'1f10101e10101f','F':'1f10101e101010','G':'0f10101311110f','H':'1111111f111111',
 'I':'0e04040404040e','J':'0702020202120c','K':'11121418141211','L':'1010101010101f',
 'M':'111b1515111111','N':'11191515131111','O':'0e11111111110e','P':'1e11111e101010',
 'Q':'0e11111115120d','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404',
 'U':'1111111111110e','V':'11111111110a04','W':'1111111515150a','X':'11110a040a1111',
 'Y':'1111110a040404','Z':'1f01020408101f','0':'0e11131519110e','1':'040c040404040e',
 '2':'1e01010e10101f','3':'1e01010e01011e','4':'02060a121f0202','5':'1f10101e01011e',
 '6':'0f10101e11110e','7':'1f010102040808','8':'0e11110e11110e','9':'0e11110f01011e',
 '!':'04040404040004','?':'0e110102040004','+':'0004041f040400','-':'0000001f000000',
 '.':'00000000000c0c',',':'00000000000c08',':':'00040400040400','/':'01010204081010',
 '<':'01020408040201','>':'10080402040810',' ':'00000000000000'
}
ACCENTS={'Á':'A','É':'E','Í':'I','Ó':'O','Ú':'U','Ê':'E','Â':'A','Ã':'A','Õ':'O','Ç':'C','À':'A'}
CHARS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?+-.,:/<> ÁÉÍÓÚÊÂÃÕÇÀ'


def glyph(letter):
    im=layer(5,12)
    d=ImageDraw.Draw(im)
    rows=bytes.fromhex(GLYPHS[ACCENTS.get(letter,letter)])
    for y,value in enumerate(rows):
        for x in range(5):
            if value&(1<<(4-x)):d.point((x,y+3), fill='white')
    if letter in 'ÁÉÍÓÚ':d.line([(3,0),(2,1)],fill='white')
    if letter in 'À':d.line([(1,0),(2,1)],fill='white')
    if letter in 'ÊÂ':d.line([(1,1),(2,0),(3,1)],fill='white')
    if letter in 'ÃÕ':d.line([(0,1),(1,0),(3,1),(4,0)],fill='white')
    if letter=='Ç':d.line([(2,10),(1,11)],fill='white')
    return im


def lettering():
    font=layer(6*len(CHARS),12)
    for i,c in enumerate(CHARS):font.alpha_composite(glyph(c),(i*6,0))
    font.save(OUT/'fonte.png')

from pathlib import Path
import sys,os,re,shutil,time,math,json,subprocess,io,base64,wave,zipfile
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).resolve().parents[1]
L=P/'lab'
R=P.parents[1]
E=P/'entrega'
OLD=P.parent/'estudio-aurora'
A=OLD/'lab'
SRC=P/'filme'
sys.path[:0]=[str(A/'python'),str(A/'libs'),str(OLD/'producao')]
GAMES={'asfalto':('Asfalto Quente','LÖVE'),'mare':('Maré Oculta','Solar2D'),'frequencia':('Frequência Pirata','MonoGame')}
def game(id):return R/'games'/('costa-brava-'+id)
def zipgame(id):return E/'Projetos'/('costa-brava-'+id+'.zip')
def label(id):return GAMES[id][0]
def engine(id):return GAMES[id][1]
def run(args,**kw):
    return subprocess.run(args,check=True,**kw)
def save(obj,file):
    file.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')

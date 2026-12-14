from pathlib import Path
import sys,os,wave,time,hashlib,re,json
P=Path(__file__).resolve().parents[1]
D=P/'lab'/'voz'
sys.path.insert(0,str(P/'lab'/'voicespy'))
from kokoro_onnx import Kokoro
import numpy as np, onnxruntime as rt
opts=rt.SessionOptions()
opts.intra_op_num_threads=4
opts.inter_op_num_threads=1
session=rt.InferenceSession(str(D/'kokoro-v1.0.onnx'),sess_options=opts,providers=['CPUExecutionProvider'])
tts=Kokoro.from_session(session,str(D/'voices-v1.0.bin'))
def say(s,f,voice='pf_dora',speed=1.02):
    t=time.time()
    a,r=tts.create(s,voice=voice,speed=speed,lang="pt-br")
    print(f.stem,len(a)/r,round(time.time()-t,2),flush=True)
    with wave.open(str(f),'w') as out:
        out.setparams((1,2,r,0,'NONE','uncompressed'))
        out.writeframes((np.clip(a/np.abs(a).max(),-1,1)*30000).astype('<i2').tobytes())
if __name__=='__main__' and len(sys.argv)==1:
    for v in ['pf_dora','pm_alex','pm_santa']:
        say('Um gato no telhado. Uma cidade inteira esperando pelo ritmo. Hoje a gente vai criar esse jogo, do início ao fim, na Gueime I D Ê.',D/(v+'.wav'),v)

from pathlib import Path
import os,sys
P=Path(__file__).resolve().parents[1]
D=P/'lab'/'voz'
sys.path.insert(0,str(P/'lab'/'asr'))
os.environ['HF_HOME']=str(P/'lab'/'hf')
os.environ['HF_HUB_DISABLE_XET']='1'
os.environ['HF_HUB_DISABLE_SYMLINKS_WARNING']='1'
from faster_whisper import WhisperModel
model=WhisperModel(str(P/'lab'/'whisper') if (P/'lab'/'whisper'/'model.bin').exists() else 'small',device='cpu',compute_type='int8',cpu_threads=4)
for f in sys.argv[1:] or ['pf_dora','pm_alex','pm_santa']:
 path=Path(f) if Path(f).exists() else D/(f+'.wav')
 import numpy as np,subprocess
 pcm=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-ar','16000','-f','f32le','-']),dtype='f4')
 segs,info=model.transcribe(pcm,language='pt',beam_size=3,condition_on_previous_text=False)
 for s in segs:print(path.stem,round(s.start,1),round(s.avg_logprob,2),s.text,flush=True)

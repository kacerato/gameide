from pathlib import Path
import shutil,subprocess
P=Path(__file__).resolve().parents[1]
D=P/'entrega/Partidas'
D.mkdir(exist_ok=True)
for src,dest in [('telhas','Telhas-e-Tambores'),('orbita','Orbita-de-Mel'),('mare','Mare-de-Cores')]:
    source=P/'lab'/src/'gameplay.mp4'
    f=D/(dest+'.mp4')
    if src!='mare':shutil.copyfile(source,f)
    else:subprocess.run(['ffmpeg','-v','error','-y','-i',str(source),'-i',str(source.with_suffix('.wav')),'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-ar','48000','-b:a','192k','-shortest','-movflags','+faststart',str(f)],check=True)
    subprocess.run(['ffmpeg','-v','error','-threads','2','-xerror','-i',str(f),'-map','0:v','-map','0:a','-f','null','-'],check=True)
    print(dest,f.stat().st_size)
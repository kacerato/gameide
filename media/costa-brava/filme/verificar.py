from roteiro import *
def verificar(sc):
    path=destino(sc,'mp4') if sc in OUT else L/sc/'gameplay.mp4'
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(path)]))['streams']
    v,a=streams
    duration=float(v['duration'])
    print(sc,v['width'],v['height'],v['codec_name'],v['pix_fmt'],v['nb_frames'],duration,a['codec_name'],a['sample_rate'],a['duration'])
    assert (v['width'],v['height'])==((1080,1920) if sc in OUT else (540,960))
    assert v['codec_name']=='h264' and v['pix_fmt']=='yuv420p' and v['r_frame_rate']=='30/1'
    assert a['codec_name']=='aac' and abs(float(a['duration'])-duration)<.09
    if sc in OUT:
        seq,lines,chapters,n=eventos(sc)
        assert n==int(v['nb_frames']) and int(a['sample_rate'])==48000
        srt=destino(sc,'pt-BR.srt').read_text(encoding='utf8')
        def t(x):
            h,m,s,f=map(int,re.split('[:,]',x))
            return h*3600+m*60+s+f/1000
        spoken=[]
        prev=0
        for j,cue in enumerate(srt.strip().split('\n\n')):
            i,times,*txt=cue.splitlines()
            ini,fim=map(t,times.split(' --> '))
            assert int(i)==j+1 and prev<=ini<fim<=duration and 1<=len(txt)<=2 and max(map(len,txt))<=31
            spoken.extend(txt)
            prev=fim
        assert ' '.join(spoken)==' '.join(titulo(t) for _,_,t,_ in lines)
        print('Legendas conferidas',j+1)
    log=L/(sc+'-ffmpeg.txt')
    with log.open('wb') as f:
        run(['ffmpeg','-hide_banner','-nostats','-xerror','-threads','4','-i',str(path),'-vf','blackdetect=d=0.22:pic_th=0.99:pix_th=0.055','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],stderr=f)
    s=log.read_text(encoding='utf8',errors='replace')
    print(s[s.rfind('Summary:'):].strip())
    assert 'black_start:' not in s
    if sc not in OUT:return
    import cv2,numpy as np
    cv2.setNumThreads(1)
    movie=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,2])
    ids=['h1','h4','a3','a6','a7','a8','a17','a22','m0','m5','m12','m15','m18','f1','f4','f9','f11','f17','x2','x3'] if sc=='costa' else ['s1','s2','s4','s7','s9','s11','s12','fim']
    out=np.zeros((int(math.ceil(len(ids)/4))*365,824,3),np.uint8)
    for i,k in enumerate(ids):
        row=[s for s in seq if s[3]==k]
        st,count,*_=row[-1] if k=='x3' else row[0]
        frame=st+int(count*(.87 if k=='a7' else .61))
        movie.set(cv2.CAP_PROP_POS_FRAMES,frame)
        ok,im=movie.read()
        assert ok and im.std()>12
        x=i%4*206;y=i//4*365
        out[y:y+362,x:x+204]=cv2.resize(im,(204,362),interpolation=cv2.INTER_AREA)
    movie.release()
    cv2.imwrite(str(L/('master-'+sc+'.jpg')),out)
if __name__=='__main__':
    for sc in sys.argv[1:] or [*OUT,*GAMES]:verificar(sc)

from faixas import *
import sys
sys.path.insert(0,str(L/'libs'))
import cv2
cv2.setNumThreads(2)
def framegrid(id,seq,vid):
    col=6 if id=='short' else 5
    w,h=(144,256) if id=='short' else (256,144)
    out=np.zeros(((h+20)*math.ceil(len(seq)/col),w*col,3),np.uint8)
    cap=cv2.VideoCapture(str(vid),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,2])
    zero=[]
    for idx,(start,n,it,label,ch,i) in enumerate(seq):
        cap.set(cv2.CAP_PROP_POS_FRAMES,start+int(n*.69))
        ok,img=cap.read()
        assert ok
        if np.mean(img)<8:zero.append(it[0])
        x=idx%col*w;y=idx//col*(h+20)
        out[y:y+h,x:x+w]=cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA)
        cv2.putText(out,f'{start//1800}:{start//30%60:02}  {it[0]}',(x+4,y+h+15),cv2.FONT_HERSHEY_SIMPLEX,.43,(217,246,253),1,cv2.LINE_AA)
        if id=='short' and it[0]=='capa':
            cv2.imwrite(str(nome(id,'jpg')),img,[cv2.IMWRITE_JPEG_QUALITY,95])
    cap.release()
    cv2.imwrite(str(L/('plano-'+id+'.jpg')),out,[cv2.IMWRITE_JPEG_QUALITY,89])
    assert not zero,zero
def review(id,full=True):
    vid=nome(id,'mp4')
    seq,lines,chap,frames=faixas(id)
    meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(vid)]))
    v,a=meta['streams'][:2]
    print(id,v['codec_name'],v['width'],v['height'],v['avg_frame_rate'],v['pix_fmt'],v['nb_frames'],v['duration'],a['codec_name'],a['sample_rate'],a['duration'],vid.stat().st_size,flush=True)
    assert v['codec_name']=='h264' and v['avg_frame_rate']=='30/1' and v['pix_fmt']=='yuv420p'
    assert {v['width'],v['height']}=={1080,1920} and int(v['nb_frames'])==frames
    assert a['codec_name']=='aac' and a['sample_rate']=='48000' and abs(float(v['duration'])-float(a['duration']))<.07
    subs=nome(id,'pt-BR.srt').read_text(encoding='utf8').strip().split('\n\n')
    def clock(t):
        h,m,s,ms=map(int,re.split('[:,]',t));return h*3600+m*60+s+ms/1000
    last=0
    for i,c in enumerate(subs):
        j,t,*l=c.splitlines()
        x,y=map(clock,t.split(' --> '))
        assert int(j)==i+1 and last<=x<y<=frames/30 and len(l)<=2 and max(map(len,l))<=42,(c,x,y)
        last=y
    print(len(subs),'legendas',len(chap),'capítulos',flush=True)
    framegrid(id,seq,vid)
    if full:
        res=subprocess.run(['ffmpeg','-hide_banner','-nostats','-loglevel','info','-xerror','-threads','3','-i',str(vid),'-af','ebur128=peak=true:framelog=verbose','-f','null','-'],capture_output=True,text=True)
        print(res.stderr[-500:])
        assert res.returncode==0
        assert 'Peak:' in res.stderr
if __name__=='__main__':
    for i in sys.argv[1:]:review(i)
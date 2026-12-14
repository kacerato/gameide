from montagem import *
import av
def video_rapido(id):
    w,h=(1080,1920) if id=='short' else (1920,1080)
    seq,lines,chap,num=faixas(id)
    tmp=L/(id+'-filme.mp4')
    out=av.open(str(tmp),'w')
    stream=out.add_stream('h264_nvenc',rate=30)
    stream.width=w;stream.height=h
    stream.pix_fmt='yuv420p';stream.gop_size=60
    stream.options={'preset':'p4','rc':'vbr','cq':'16','b':'0','maxrate':'22M','bufsize':'44M'}
    stream.codec_context.color_primaries=1
    stream.codec_context.color_trc=1
    stream.codec_context.colorspace=1
    begin=time.time()
    old=None
    conv=av.video.reformatter.VideoReformatter()
    for k,sh in enumerate(seq):
        n=sh[2][0]
        for j,pic in enumerate(generate(id,sh)):
            index=j+sh[0]
            if old is not None and (n in ('capa','fim','vinheta') or seq[k-1][2][0]=='vinheta') and j<12:
                x=round(w*ease((j+1)/12));pic=pic.copy()
                pic[:,x:]=old[:,x:]
                pic[:,max(0,x-20):x]=(194,248,92);pic[:,x:min(w,x+30)]=(35,19,16)
            elif old is not None and j<4 and id not in ('short','curto'):
                pic=cv2.addWeighted(pic,(j+1)/4,old,1-(j+1)/4,0)
            if index<7 or index>num-21:pic=cv2.convertScaleAbs(pic,alpha=min(1,(index+1)/7,(num-index-1)/20))
            v=av.VideoFrame.from_numpy_buffer(np.ascontiguousarray(pic),format='bgr24')
            v=conv.reformat(v,format='yuv420p',dst_colorspace='ITU709')
            v.pts=index
            for pkt in stream.encode(v):out.mux(pkt)
        old=pic
        print(f'{id} {k+1}/{len(seq)} {n} {(index+1)/(time.time()-begin):.1f} fps',flush=True)
    for pkt in stream.encode():out.mux(pkt)
    out.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(tmp),'-i',str(L/(id+'.m4a')),'-map','0:v','-map','1:a','-c','copy','-movflags','+faststart','-metadata','title='+nome(id,'txt').read_text(encoding='utf8').splitlines()[0],str(nome(id,'mp4'))],check=True)
if __name__=='__main__':video_rapido(sys.argv[1])
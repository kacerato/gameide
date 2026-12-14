from criacao import *
def filmar(pg,c):
    i='frequencia'
    c.novo(i,False)
    importar(pg,c,i,['ceu.png','cidade.png','drone.png'],False)
    metrics(pg,c)
    replace(pg,c,(E/'Oficina/Drone.cs').read_text(encoding='utf8'))
    c.click('.tb-btn.run',1.37)
    p=screen(pg,c)
    frame=next(f for f in pg.frames if f!=pg.main_frame)
    canvas=frame.locator('canvas').first
    print(canvas.evaluate("""cv=>{
       const stream=cv.captureStream(30);
       const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:7200000});
       const items=[];
       window.finishRecording=()=>new Promise((resolve,reject)=>{
           recorder.onstop=()=>{
             const reader=new FileReader();
             reader.onload=()=>resolve(reader.result.split(',')[1]);
             reader.readAsDataURL(new Blob(items,{type:recorder.mimeType}));
           };
           recorder.stop();
       });
       recorder.ondataavailable=e=>items.push(e.data);
       recorder.start();
       return [cv.width,cv.height]
    }"""))
    c.wait(.45)
    c.drag(*p(270,410),[p(422,220),p(382,530),p(219,713),p(111,505),p(69,306),p(255,212),p(409,238)],3.05)
    c.wait(1)
    data=frame.evaluate('finishRecording()')
    (L/'drone.webm').write_bytes(base64.b64decode(data))
    run(['ffmpeg','-v','error','-y','-i',str(L/'drone.webm'),'-vf','fps=30','-c:v','h264_nvenc','-cq','14','-b:v','0','-pix_fmt','yuv420p',str(L/'drone.mp4')])
    run(['ffprobe','-v','error','-show_entries','stream=duration,width,height,nb_frames','-of','compact',str(L/'drone.mp4')])
if __name__=='__main__':rodar(filmar)

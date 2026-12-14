from base import *
import base64,zipfile
FRAMES=L/'tomadas'
FRAMES.mkdir(exist_ok=True)
class Film:
    def __init__(self,page):
        self.p=page
        self.vp=page.viewport_size
        self.client=page.context.new_cdp_session(page)
        self.client.on("Page.screencastFrame",self._frame)
        self.name=None
        self.done=[]
    def now(self):return round(time.time()-self.t0,4)
    def _frame(self,evt):
        if self.name:
            t=evt["metadata"].get('timestamp',time.time())-self.t0
            self._add(evt["data"],t)
        self.client.send('Page.screencastFrameAck',{'sessionId':evt['sessionId']})
    def _add(self,data,t):
        if not self.name:return
        i=len(self.frames)
        (self.folder/f'{i:05}.jpg').write_bytes(base64.b64decode(data))
        self.frames.append(round(max(t,0),4))
    def wait(self,s):self.p.wait_for_timeout(1000*s)
    def record(self,name):
        if self.name:self.stop()
        self.folder=FRAMES/name
        self.folder.mkdir(exist_ok=True)
        self.name=name
        self.frames=[]
        self.moves=[]
        self.t0=time.time()
        self.client.send("Page.startScreencast",{"format":"jpeg","quality":94,"everyNthFrame":1})
        self.wait(.28)
        if not self.frames:self.snap()
        return self
    def snap(self):
        t=self.now()
        out=self.client.send('Page.captureScreenshot',{'format':'jpeg','quality':95,'fromSurface':True})
        self._add(out['data'],t)
    def stop(self,hold=.32):
        if self.name is None:return
        self.wait(hold)
        self.client.send('Page.stopScreencast')
        self.snap()
        width,height=Image.open(self.folder/'00000.jpg').size
        data=dict(frames=self.frames,events=self.moves,length=self.now(),size=[width,height],width=self.vp['width'],height=self.vp['height'])
        (self.folder/'take.json').write_text(json.dumps(data))
        print('take',self.name,data['size'],len(self.frames),data['length'],flush=True)
        self.done.append(self.name)
        self.name=None
    def point(self,x,y,kind="click"):
        if self.name:self.moves.append([self.now(),round(x,2),round(y,2),kind])
    def xy(self,x,y,wait=.43,hold=.1):
        self.wait(.24)
        self.p.mouse.move(x,y)
        self.point(x,y)
        self.p.mouse.down()
        self.wait(hold)
        self.p.mouse.up()
        self.wait(wait)
    def drag(self,x,y,ends,length=.8):
        self.wait(.32)
        self.p.mouse.move(x,y)
        self.point(x,y,'down')
        self.p.mouse.down()
        for u,v in ends:
            n=max(3,round(length/len(ends)*35))
            for i in range(1,n+1):
                t=i/n
                self.p.mouse.move(x+(u-x)*t,y+(v-y)*t)
                if i%3==0 or i==n:self.point(x+(u-x)*t,y+(v-y)*t,'drag')
                self.wait(length/n/len(ends))
            x,y=u,v
        self.p.mouse.up()
        self.point(x,y,'up')
        self.wait(.35)
    def loc(self,q):
        if isinstance(q,str):
            if q.startswith('='):return self.p.get_by_text(q[1:],exact=True).filter(visible=True).last
            if q.startswith('@'):return self.p.locator('[title="'+q[1:]+'"]:visible').first
            return self.p.locator(q).filter(visible=True).first
        return q
    def center(self,q):
        el=self.loc(q)
        el.wait_for(state='visible',timeout=3900)
        el.scroll_into_view_if_needed()
        b=el.bounding_box()
        return b['x']+b['width']/2,b['y']+b['height']/2
    def click(self,q,wait=.45):
        el=self.loc(q)
        x,y=self.center(el)
        self.wait(.24)
        self.point(x,y)
        el.click(delay=95,timeout=4000)
        self.wait(wait)
    def fill(self,q,val,delay=65):
        self.click(q,.09)
        self.p.keyboard.press("Control+a")
        self.loc(q).press_sequentially(str(val),delay=delay)
        self.wait(.28)
    def key(self,key,s=.28):self.p.keyboard.press(key);self.wait(s)
    def menu(self,foo):
        self.click('.nav-btn:has-text("Mais")')
        self.click('.grid-item:has-text("'+foo+'")')
    def nav(self,foo):
        self.click('.nav-btn:has-text("'+foo+'")')
    def file(self,f):
        self.click('button.tree-row:text-is("'+f+'")')
    def pick(self,q,files,wait=.6):
        with self.p.expect_file_chooser(timeout=4000) as picker:
            self.click(q,.08)
        picker.value.set_files(files)
        self.wait(wait)
    def load(self,name):
        path=P/'entrega'/'Projetos'/(name+'.zip')
        self.pick('=Importar',str(path))
        self.p.wait_for_selector('.cm-content, [aria-label^="Opções de "]',timeout=16000)
        if not self.p.locator('.cm-content:visible').count():
            title=json.loads(zipfile.ZipFile(path).read("gameide.json"))["name"]
            self.click('='+title)
        self.p.wait_for_selector('.cm-content',timeout=9000)
        self.wait(.75)
    def create(self,name,record=False):
        if record:self.record('criar')
        self.click('=Novo projeto')
        self.click('.wizard button:has-text("LÖVE")')
        self.click('.tpl-row:has-text("Vazio")')
        if record:self.record('configurar')
        self.fill('.wizard-form input',name,72)
        for i,v in [(1,960),(2,540)]:
            self.fill(self.p.locator('.wizard-form input').nth(i),str(v))
        self.click('.wizard-form button[type=submit]',.8)
        self.p.wait_for_selector('.cm-content',timeout=8000)
        self.wait(.4)
        if record:self.stop()
    def check(self):
        self.p.wait_for_timeout(180)
        self.p.screenshot(path=str(L/'estado.png'),scale='css')
def take(name,fn,dpr=5/3,w=1152,h=648):
    pg=setup(w,h,dpr)
    pg.set_default_timeout(4200)
    cam=Film(pg)
    try:
        fn(pg,cam)
        cam.stop()
    except Exception:
        cam.stop(.05);cam.check()
        print('falha em',name,pg.locator('body').inner_text()[-340:],flush=True)
        raise
    finally:end()
if __name__=='__main__':
    def teste(pg,c):
        c.create('Primeiro Compasso',True)
        c.record('ferramentas')
        c.nav('Assets')
        inspect(pg,'assets')
        buttons(pg,'.panel-assets')
        c.nav('Mais')
        inspect(pg,'mais')
    take('base',teste)

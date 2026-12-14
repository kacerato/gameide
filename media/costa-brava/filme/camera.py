from nucleo import *
import base,captura
from PIL import Image
base.URL='http://127.0.0.1:5284/'
base.L=captura.L=L
captura.FRAMES=FRAMES=L/'tomadas'
class Camera(captura.Film):
    def _add(self,data,t):
        if not self.name:return
        raw=base64.b64decode(data)
        with Image.open(io.BytesIO(raw)) as im:
            if im.size!=(1080,1920) and self.name!='drone_voo':return
            if self.frames and t-self.frames[-1]<.029:return
        (self.folder/f'{len(self.frames):05}.jpg').write_bytes(raw)
        self.frames.append(round(max(t,0),4))
    def snap(self):
        t=self.now()
        self._add(self.client.send('Page.captureScreenshot',{'format':'jpeg','quality':97,'fromSurface':True})['data'],t+.05)
    def shot(self,name):
        self.wait(.35)
        self.p.screenshot(path=str(L/(name+'.png')),scale='css')
    def openDrawer(self):
        if not self.p.locator('.drawer .tree-row:visible').count() or self.p.locator('.drawer').first.bounding_box()['x']<-5:self.click('@Arquivos')
    def closeDrawer(self):
        if self.p.locator('.drawer .tree-row:visible').count() and self.p.locator('.drawer').first.bounding_box()['x']>-5:self.click('@Arquivos')
    def novo(self,id,rec=True):
        if rec:self.record(id+'_novo')
        self.click('=Novo projeto')
        self.click('.wizard button:has-text("'+engine(id)+'")')
        self.click('.tpl-row:has-text("Vazio")')
        if rec:self.record(id+'_nome')
        self.fill('.wizard-form input',label(id),85)
        for n,v in [(1,540),(2,960)]:
            self.fill(self.p.locator('.wizard-form input').nth(n),str(v),98)
        self.wait(.4)
        self.click('.wizard-form button[type=submit]',.95)
        self.p.wait_for_selector('.cm-content',timeout=12000)
        self.wait(.3)
        if rec:self.stop()
    def put(self,txt):
        self.p.evaluate('t=>navigator.clipboard.writeText(t)',txt)
        self.key('Control+v',.3)
    def memo(self,n):
        print(n, self.p.locator('body').inner_text()[-265:].replace('\n',' / '))
        self.shot(n)
def rodar(fn,*params):
    pg=base.setup(432,768,2.5)
    pg.set_default_timeout(5000)
    pg.context.grant_permissions(['clipboard-read','clipboard-write'])
    cam=Camera(pg)
    try:
        fn(pg,cam,*params)
        cam.stop()
    except Exception:
        if cam.name:cam.stop(.08)
        cam.memo('erro-'+fn.__name__)
        raise
    finally:base.end()
def inicio(pg,c,i):
    c.novo(i)
    c.shot('inicio-'+i)
    c.openDrawer()
    c.memo('arquivos-'+i)
if __name__=='__main__':
    for id in GAMES:rodar(inicio,id)
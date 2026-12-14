from pathlib import Path
import os,sys,io,time,math,json,re,subprocess,shutil
P=Path(__file__).resolve().parents[1]
ROOT=P.parents[1]
L=P/'lab'
sys.path.insert(0,str(L/'python'))
from playwright.sync_api import sync_playwright
from PIL import Image
URL='http://127.0.0.1:5274/'
def setup(w=1152,h=648,dpr=1,video=None):
    global pl,browser
    pl=sync_playwright().start()
    exe=next((Path(os.environ['LOCALAPPDATA'])/'ms-playwright/chromium_headless_shell-1217').rglob('chrome-headless-shell.exe'))
    browser=pl.chromium.launch(headless=True,executable_path=str(exe),args=[f'--force-device-scale-factor={dpr}','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--no-sandbox','--enable-unsafe-swiftshader'])
    args={}
    if video:args=dict(record_video_dir=str(video),record_video_size={"width":w,"height":h})
    ctx=browser.new_context(viewport=dict(width=w,height=h),device_scale_factor=dpr,locale='pt-BR',accept_downloads=True,**args)
    ctx.add_init_script("localStorage.setItem('gameide.tour','done');")
    page=ctx.new_page()
    page.on('pageerror',lambda e:print('pageerror',str(e)[:210],flush=True))
    page.goto(URL,wait_until='domcontentloaded')
    page.wait_for_selector('.home-head',timeout=25000)
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(400)
    return page
def end():
    browser.close()
    pl.stop()
def inspect(pg,stem='look'):
    pg.wait_for_timeout(360)
    pg.screenshot(path=str(L/(stem+'.png')),scale='css')
    print(pg.locator('body').inner_text()[-500:])
def buttons(pg,scope='body'):
    print(pg.locator(scope).first.locator('button:visible').evaluate_all('''els=>els.map(e=>[e.title||e.getAttribute('aria-label')||e.textContent.trim(),e.className].join(' / '))'''))
if __name__=='__main__':
    pg=setup()
    print(pg.evaluate('[...gameide.registry.tools.keys()]'))
    print(pg.evaluate('Array.from(gameide.registry.panels.keys())'))
    print(pg.evaluate('gameide.registry.commands.map(c=>c.id).join(" ")'))
    inspect(pg)
    end()

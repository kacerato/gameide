from base import *
def check():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--autoplay-policy=no-user-gesture-required'])
        pg=browser.new_page(viewport={'width':1366,'height':868})
        errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.goto((P/'entrega/GameIDE.html').as_uri())
        pg.set_default_timeout(13000)
        pg.wait_for_function('document.querySelector("video").readyState>=1')
        pg.wait_for_function('Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)')
        pg.screenshot(path=str(L/'sala.png'))
        print('filme, legendas',pg.evaluate("""async()=>{let v=document.querySelector('video');v.textTracks[0].mode='showing';v.muted=true;await v.play();return [v.duration,v.videoWidth,v.videoHeight]}"""),flush=True)
        pg.wait_for_timeout(750)
        print('cues',pg.evaluate('document.querySelector("video").textTracks[0].cues?.length'))
        for i in range(4):
            pg.locator('#lista button').nth(i).click()
            path=Path(pg.locator('#arquivos a').first.get_attribute('href'))
            if not (P/'entrega'/path).is_file():print('render pendente',path);continue
            pg.wait_for_function('document.querySelector("video").readyState>=1')
            if i in [1,2]:
                pg.locator('#pontos button').nth(2).click()
                pg.wait_for_function('document.querySelector("video").currentTime>30 && document.querySelector("video").readyState>2')
            print('reprodução',i,pg.evaluate('[video.duration,video.currentTime,video.videoWidth,video.videoHeight]'),flush=True)
            assert pg.evaluate('Array.from(document.links).map(a=>a.getAttribute("href")).length')>=9
            assert all((P/'entrega'/k).is_file() for k in pg.evaluate('Array.from(document.links).map(a=>a.getAttribute("href"))') )
        pg.locator('#lista button').first.click()
        pg.set_viewport_size({'width':390,'height':844})
        pg.evaluate('window.scrollTo(0,0)')
        pg.wait_for_timeout(400)
        pg.screenshot(path=str(L/'sala-mobile.png'),full_page=True)
        assert pg.evaluate('document.documentElement.scrollWidth<=390')
        print('erros',errors)
        browser.close()
        assert not errors
if __name__=='__main__':check()
"""Simulate display timestamps. This checks interpolation, not hardware FPS."""
import os
from playwright.sync_api import sync_playwright, expect


def route(r):
    if r.request.url.endswith('/dev/'):
        r.fulfill(path='docs/dev/index.html',content_type='text/html')
    elif 'raw.githubusercontent' in r.request.url:
        r.fulfill(path='docs/index.html',content_type='text/html')
    else:
        r.abort()


with sync_playwright() as pw:
    live = os.getenv('LIVE')
    proxy = {'server':os.environ['HTTPS_PROXY']} if live else None
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'),proxy=proxy,
                                 args=['--disable-webgl'])
    errors = []
    paths = []
    for hz in [60,120]:
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,ignore_https_errors=bool(live))
        page.on('pageerror',lambda e: errors.append(str(e)))
        if not live:
            page.route('**/*',route)
        page.goto('https://lemur4ikcs.github.io/tracker/dev/' if live else 'https://localhost/dev/')
        page.wait_for_selector('iframe')
        if live:
            expect(page.locator('header')).to_contain_text(live)
        f=page.frames[-1]
        f.locator('.dock button').first.wait_for()
        page.wait_for_timeout(650)
        path=f.evaluate("""hz=>{
          const raf=window.requestAnimationFrame, pending=new Map(), samples=[]
          let id=0,now=performance.now()
          try{
            performance.now=()=>now
            window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id}
            const lens=document.querySelector('.dock i')
            document.querySelectorAll('.dock button')[3].click()
            for(let i=0;i<hz*.3;i++){
              now+=1000/hz
              const batch=[...pending.values()]
              pending.clear()
              batch.forEach(fn=>fn(now))
              const m=new DOMMatrixReadOnly(lens.style.transform)
              samples.push([m.m41,m.m11,m.m22])
            }
          }finally{
            delete performance.now
            window.requestAnimationFrame=raf
            pending.forEach(fn=>raf(fn))
          }
          return samples
        }""",hz)
        print(hz,len(path),len(set(x[0] for x in path)),flush=True)
        assert len(set(x[0] for x in path)) >= len(path)*.9
        paths.append(path)
        key=f.locator('.run-key')
        key.click()
        page.wait_for_timeout(280)
        circle=f.locator('.timer-arc')
        offset='e=>parseFloat(getComputedStyle(e).strokeDashoffset)'
        first=circle.evaluate(offset)
        page.wait_for_timeout(180)
        assert circle.evaluate(offset)>first>0
        key.click()
        paused=circle.evaluate(offset)
        page.wait_for_timeout(150)
        assert circle.evaluate(offset)==paused
        key.click()
        f.locator('.dock button').first.click()
        f.locator('.launch').wait_for()
        f.locator('.dock button').nth(3).click()
        assert circle.evaluate(offset)>paused
        page.close()
    delta=max(abs(x-y) for a,b in zip(paths[0],paths[1][1::2]) for x,y in zip(a,b))
    print('Maximum shared sample difference',delta)
    assert delta<.01 and not errors,errors
    browser.close()

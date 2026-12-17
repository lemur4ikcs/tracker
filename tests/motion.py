"""Offline E2E for the dev sandbox. Run from repository root after building."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader'])
page=browser.new_page(viewport={'width':390,'height':844})
page.set_default_timeout(20000)
errors=[]
page.on('pageerror',lambda e: errors.append(e))
def route(r):
 u=r.request.url
 if u.endswith('/dev/'):r.fulfill(path='docs/dev/index.html',content_type='text/html')
 elif 'raw.githubusercontent' in u:r.fulfill(path='docs/index.html',content_type='text/html')
 else:r.abort()
from legacy import seed
seed(page)
page.route('**/*',route)
def start():
 page.goto('https://localhost/dev/')
 page.wait_for_selector('iframe')
 frame=page.frames[-1]
 frame.locator('.route-brand').wait_for()
 return frame
f=start()
def shot(name):
 page.wait_for_timeout(270)
 if os.getenv('SHOTS'):page.screenshot(path=str(Path(os.environ['SHOTS'])/(name+'.png')))
 print(name,f.evaluate('''()=>[document.body.scrollWidth,document.body.scrollHeight,[...document.querySelectorAll('.exercise-panel,.compact')].filter(e=>e.getBoundingClientRect().bottom<innerHeight).length]'''))
def click(s):f.get_by_text(s,exact=True).last.click()
f.locator('.starts button').first.click()
page.wait_for_timeout(900)
print("Frames, approximate FPS, p95 frame interval (ms)")
print(f.evaluate("""async()=>{let frames=[],last=performance.now(),start=last,n=0;
return await new Promise(resolve=>{
function tick(now){
 if(now>last)frames.push(now-last);last=now
 if(now-start>=n*350&&n<10){document.querySelectorAll('.reveal')[n%3].click();n++}
 if(now-start<3800)requestAnimationFrame(tick)
 else resolve([frames.length,Math.round(frames.length*1000/(now-start)),Math.round(frames.sort((a,b)=>a-b)[Math.floor(frames.length*.95)])])}
requestAnimationFrame(tick)})}"""))
browser.close()

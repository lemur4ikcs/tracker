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
def nav(index):
 f.locator('.main-navigation [role=radio]').nth(index).click()
 page.wait_for_timeout(380)
def check(name):
 shot(name)
 assert f.evaluate('()=>document.body.scrollWidth <= innerWidth'),name
 outside=f.evaluate("""()=>[...document.querySelectorAll('button, input, select, h1, .week-context')].filter(e=>e.offsetWidth&&e.getBoundingClientRect().right>innerWidth+3&&!e.closest('.segment-scroll')).map(e=>[e.className.slice(0,32),Math.round(e.getBoundingClientRect().right)]).slice(0,4)""")
 assert not outside,(name,outside)
for w in (1280,320,390,768):
 page.set_viewport_size(dict(width=w,height=880))
 page.wait_for_timeout(420)
 nav(1)
 check('library'+str(w))
 nav(3)
 check('time'+str(w))
 nav(4)
 check('log'+str(w))
 click('Прогресс')
 check('stat'+str(w))
 nav(2)
 tabs=f.locator('.workout-picker [role=radio]')
 for i in [0,1,3,2]:
  tabs.nth(i).click()
  page.wait_for_timeout(430)
  tops=tabs.evaluate_all("els=>els.map(e=>[e.querySelector('svg').getBoundingClientRect().top,e.lastElementChild.getBoundingClientRect().top])")
  assert all(max(col)-min(col)<1 for col in zip(*tops)),(w,i,tops)
 check('homeWorkout'+str(w))
 f.locator('#workout-summary').scroll_into_view_if_needed()
 check('summary'+str(w))
 nav(0)
assert not errors,errors
browser.close()

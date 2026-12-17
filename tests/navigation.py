"""Offline E2E for the dev sandbox. Run from repository root after building."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader'])
page=browser.new_page(viewport={'width':390,'height':844})
page.set_default_timeout(30000)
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
 page.frames[-1].locator('.route-brand').wait_for()
 page.wait_for_timeout(800)
 return page.frames[-1]
f=start()
import json
dest=Path(os.environ.get('MOTION_OUT','/tmp/tracker-motion'))
dest.mkdir(parents=True,exist_ok=True)
def nav(i):f.locator('.main-navigation [role=radio]').nth(i).click()
def snap(name):
 page.wait_for_timeout(800)
 page.screenshot(path=str(dest/(name+'.png')))
for i,name in enumerate(['launch','plans','sessions','timer','journal']):
 nav(i);snap(name)
f.locator('.tracker-settings-button').click();snap('preferences')
page.keyboard.press('Escape');page.wait_for_timeout(600)
nav(0);page.wait_for_timeout(1400)
for mode in ('regular','rapid','timer'):
 if mode=='timer':
  nav(3);f.locator('.run-key').click();page.wait_for_timeout(800)
 f.evaluate('''()=>{window.deltas=[];let last;window.measure=true;function tick(now){if(last)deltas.push(now-last);last=now;if(measure)requestAnimationFrame(tick)}requestAnimationFrame(tick)}''')
 for i in [2,3,4,0,1,2,4,1,3,0]:
  b=f.locator('.main-navigation [role=radio]').nth(i).bounding_box()
  page.mouse.click(b['x']+b['width']/2,b['y']+12,delay=300 if i==4 and mode=='regular' else 38)
  page.wait_for_timeout(115 if mode=='rapid' else 920)
 d=f.evaluate("()=>{measure=false;return deltas}")
 json.dump(d,open(dest/(mode+'.json'),'w'))
 print(mode,len(d),round(1000*len(d)/sum(d),2),[round(sorted(d)[int(len(d)*p)],1) for p in [.5,.95,.99]],round(max(d),1),sum(x>25 for x in d),sum(x>=50 for x in d),sum(max(0,round(x/16.667)-1) for x in d),flush=True)
# A reverse tap can land before React commits the first destination.
# Wait past the lens handoff so the old screen cannot satisfy the check.
f.locator('.launch').wait_for()
buttons=f.locator('.main-navigation [role=radio]')
for order in ([2,0],[1,3,4,0,2]):
 f.evaluate("""order=>{const tabs=document.querySelectorAll('.main-navigation [role=radio]');
 for(const index of order)tabs[index].click()}""",order)
 page.wait_for_timeout(700)
 assert buttons.nth(order[-1]).get_attribute('aria-checked')=='true',order
 assert f.locator('.launch' if order[-1]==0 else '.session').is_visible(),order
buttons.nth(2).press('Home')
f.locator('.launch').wait_for()
assert buttons.first.get_attribute('aria-checked')=='true'
assert not errors,errors
browser.close()

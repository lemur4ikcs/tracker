"""Offline E2E for the dev sandbox. Run from repository root after building."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-webgl'])
page=browser.new_page(has_touch=True,viewport={'width':390,'height':844})
page.set_default_timeout(18000)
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
 return page.frames[-1]
f=start()
from playwright.sync_api import expect
def go(i): f.locator('.main-navigation [role=radio]').nth(i).click()
def check(i):return f.locator('.brief .check-control').nth(i)
def pressed(i,on):expect(check(i)).to_have_attribute("aria-pressed",str(on).lower())
def navweek(i):f.locator('.week-controls button').nth(i).click()
def state():return page.evaluate("()=>JSON.parse(JSON.parse(localStorage['tracker:dev:v1']).climbglass_apple_v2)")
go(2)
check(0).tap()
pressed(0,True)
page.wait_for_function("()=>JSON.parse(JSON.parse(localStorage['tracker:dev:v1']).climbglass_apple_v2).weeks[0].workouts[0].exercises[0].checks.every(Boolean)")
check(0).dblclick(delay=25)
pressed(0,True)
f.evaluate("""()=>{const c=document.querySelectorAll('.brief .check-control');c[1].click();c[2].click();c[3].click();c[3].click()}""")
for i in range(4):pressed(i,i!=3)
go(4);go(2);pressed(1,True)
f.locator('.week-add-button').click()
page.wait_for_timeout(700)
pressed(0,False)
check(1).click()
navweek(0)
pressed(0,True)
f=start()
go(2)
for i in range(4):pressed(i,i!=3)
navweek(2)
pressed(1,True)
assert not errors,errors
print('OK rapid, consecutive, tab, week and reload')
browser.close()

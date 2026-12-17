"""Offline E2E for the dev sandbox. Run from repository root after building."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader'])
page=browser.new_page(has_touch=True,viewport={'width':390,'height':844})
page.set_default_timeout(20000)
errors=[]
page.on('pageerror',lambda e: errors.append(e))
def route(r):
 u=r.request.url
 if u.endswith('/dev/'):r.fulfill(path='docs/dev/index.html',content_type='text/html')
 elif 'raw.githubusercontent' in u:r.fulfill(path=os.getenv('ASSET','docs/index.html'),content_type='text/html')
 else:r.abort()
page.route('**/*',route)
def start():
 page.goto('https://localhost/dev/')
 page.wait_for_selector('iframe')
 frame=page.frames[-1]
 frame.locator('.route-brand').wait_for()
 return frame
from legacy import seed
seed(page)
f=start()
def nav(i):f.locator('.dock button').nth(i).click()
def bench(mode):
 print(mode,f.evaluate("""async mode=>{
 let a=[],s=performance.now(),last=s,n=0
 const seq=[1,2,3,4,0,2,1,0]
 do{
 await new Promise(requestAnimationFrame)
 let t=performance.now()
 a.push(t-last);last=t
 if(n<8&&t-s>=n*(mode==='nav'||mode==='timer'?180:mode==='regular'?720:330)){
 if(mode==='open')document.querySelectorAll('.reveal')[n%2].click()
 else if(mode==='settings'){
 if(!n)document.querySelector('.tracker-settings-button').click()
 else {const el=document.querySelector('.tracker-settings-scroll');if(el)el.scrollTop=n%2?200:0
 if(n===3||n===6)document.querySelectorAll('.theme-picker [role=radio]')[n===3?1:0]?.click()}
 }else document.querySelectorAll('.dock button')[seq[n]].click()
 n++
 }
 }while(n<8||last-s<(mode==='nav'||mode==='timer'?1950:mode==='regular'?5950:3180))
 a.sort((a,b)=>a-b)
 return {n:a.length,p95:Math.round(a[Math.ceil(a.length*.95)-1]),long:a.filter(x=>x>=50).length,max:Math.round(a.at(-1))}
 }""",mode),flush=True)
 page.wait_for_timeout(1200)
bench('nav');bench('regular');nav(2);page.wait_for_timeout(1500);bench('open');bench('settings');page.keyboard.press('Escape');page.wait_for_timeout(1400)
nav(3);f.locator('.run-key').tap();page.wait_for_timeout(1200);bench('timer')
assert not errors, errors
browser.close()

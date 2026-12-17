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
page.evaluate("""()=>{
const key='tracker:dev:v1', all=JSON.parse(localStorage[key]), s=JSON.parse(all.climbglass_apple_v2)
const t=s.template[0], e=t.exercises[0]
s.studio.library=Array.from({length:300},(_,i)=>({...e,id:'item-'+i,name:'Статика '+i}))
s.studio.plans=Array.from({length:40},(_,i)=>({...t,id:'plan-'+i,title:'Шаблон '+i}))
s.weeks[0].workouts[0].exercises=s.studio.library.slice(0,100).map(e=>({...e,status:'active',checks:[false]}))
all.climbglass_apple_v2=JSON.stringify(s);localStorage[key]=JSON.stringify(all)
}""")
f=start()
click('＋ Конструктор')
assert f.locator('.studio section.paper.stack').count()==40
click('Создать тренировку')
click('＋ Добавить упражнение')
f.get_by_label('Поиск',exact=True).fill('Статика 299')
f.locator('.roll button').filter(has_text='Статика 299').wait_for()
assert f.locator('.roll button').count()==1
f.locator('.main-navigation [role=radio]').nth(2).click()
assert f.locator('.compact').count()==100
click('Найти упражнение')
f.get_by_label('Поиск упражнения').fill('Статика 98')
f.locator('.jump section button').first.click()
page.wait_for_timeout(950)
assert f.locator('.reveal').nth(98).evaluate('el=>el===document.activeElement')
print('OK 300 exercises, 40 templates, 100 rows')
f.evaluate("""async()=>{for(const i of [0,2,1,3,1,2,3,0,2]){document.querySelectorAll('.main-navigation [role=radio]')[i].click();await new Promise(r=>setTimeout(r,90))}}""")
page.wait_for_timeout(650)
print(f.locator('.main-navigation [aria-checked=true]').inner_text())
assert not errors,errors
assert f.locator('.main-navigation [aria-checked=true]').inner_text()=='Тренировки'
browser.close()

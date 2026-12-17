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
shot('first')
f.locator('.starts button').first.click()
shot('rows')
f.locator('.reveal').first.click()
shot('expanded')
f.locator('.main-navigation [role=radio]').nth(1).click()
shot('studio')
click('Создать тренировку')
shot('form')
def field(s,v):f.get_by_label(s,exact=True).fill(v)
def state():return page.evaluate("()=>JSON.parse(JSON.parse(localStorage['tracker:dev:v1']).climbglass_apple_v2)")
field('Название тренировки','Сила пальцев')
click('＋ Добавить упражнение')
shot('catalog')
f.locator('.roll button').nth(0).click()
f.locator('.roll button').nth(1).click()
f.locator('.sticky-add button').first.click()
click('＋ Добавить упражнение')
click('＋ Своё упражнение')
field('Название упражнения','На зацепке')
f.locator('.load-picker').click()
f.get_by_role('option',name='Интервалы').click()
field('Работа, с','7')
shot('edit')
click('Готово')
shot('custom')
page.wait_for_timeout(180);print('draft',len(state()['studio']['draft']['exercises']))
f=start()
click('Черновик →')
assert f.get_by_label('Название тренировки').input_value()=='Сила пальцев'
click('Сохранить')
shot('saved')
f.locator('.studio section.paper .tools button').first.click()
shot('plan')
f.locator('.brief .check-control').first.click()
page.wait_for_timeout(250)
assert state()['weeks'][0]['workouts'][-1]['exercises'][0]['checks'][0]
f.locator('.reveal').last.click()
shot('interval')
click('Запустить таймер')
shot('timer')
f.locator('.route-brand').click()
page.set_viewport_size({'width':1350,'height':920})
shot('desktop')
click('＋ Конструктор')
click('Изменить')
field('Название тренировки','Изменённая')
f.locator('.studio summary').click()
field('Название этапа','Сила')
click('＋ Добавить этап')
f.locator('.item select').first.select_option('Сила')
f.locator('.itemtitle').last.click()
field('Работа, с','9')
click('Готово')
f.locator('.item').last.get_by_label('Выше').click()
click('Сохранить')
page.wait_for_timeout(600)
st=state()
assert st['studio']['plans'][0]['exercises'][1]['seconds']==9
assert st['weeks'][0]['workouts'][-1]['exercises'][2]['seconds']==7
assert st['weeks'][0]['workouts'][-1]['title']=='Сила пальцев'
f.locator('.week-add-button').click()
page.wait_for_timeout(750)
f.locator('.studio section.paper .tools button').first.click()
page.wait_for_timeout(500)
assert state()['weeks'][1]['workouts'][-1]['title']=='Изменённая'
f.locator('.main-navigation [role=radio]').nth(1).click()
page.on('dialog',lambda dialog:dialog.accept())
f.get_by_title('Удалить шаблон').click()
f.locator('.week-confirm-actions button').last.click()
f.get_by_title('Удалить шаблон').wait_for(state='detached')
page.wait_for_function("()=>JSON.parse(JSON.parse(localStorage['tracker:dev:v1']).climbglass_apple_v2).studio.plans.length===0")
assert len(state()['studio']['plans'])==0 and state()['weeks'][0]['workouts'][-1]['exercises'][0]['checks'][0]
print('OK history')
f.get_by_text('Готовые ·',exact=False).first.click()
f.locator('.program-card').first.get_by_text('Создать копию').click()
click('Сохранить')
page.wait_for_timeout(500)
assert len(state()['studio']['plans'][0]['exercises'])==11
for width in [320,375,430,768,1280]:
 page.set_viewport_size({'width':width,'height':825})
 for section in ['Дневник','Таймер','Тренировки']:
  f.locator('.main-navigation [role=radio]').filter(has_text=section).click()
  page.wait_for_timeout(320)
  assert f.evaluate('()=>document.body.scrollWidth')<=width,(width,section)
  if width==320:shot(section)
print('OK responsive')
assert not errors,errors
browser.close()

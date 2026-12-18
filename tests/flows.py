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
def state():
 page.wait_for_timeout(170)
 return page.evaluate("()=>JSON.parse(JSON.parse(localStorage['tracker:dev:v1']).climbglass_apple_v2)")
def nav(label):
 f.locator('.main-navigation [role=radio]').filter(has_text=label).click()
def fill(label,text):
 f.get_by_label(label,exact=True).fill(text)
def add():
 click('＋ Добавить упражнение')
def new(title):
 click('Создать тренировку')
 fill('Название тренировки',title)
def save():
 click('Сохранить')
 page.wait_for_timeout(500)

page.on('dialog',lambda dialog:dialog.accept('Тяга') if dialog.type=='prompt' else dialog.accept())
click('＋ Конструктор')
new('Библиотека')
assert not state()['studio']['draft']['exercises']
add()
f.locator('.filters .load-picker').click()
f.get_by_role('option',name='Все',exact=True).click()
f.locator('.roll button').first.click()
f.locator('.sticky-add button').first.click()
f.locator('.itemtitle').first.click()
f.locator('.load-picker').click()
f.get_by_role('option',name='Подходы и повторения').click()
fill('Подходы','4')
click('Готово')
click('Просмотр')
click('Вернуться')
save()
s=state()
assert s['studio']['plans'][0]['exercises'][0]['sets']==4
assert s['template'][0]['exercises'][0]['sets']==1
click('Дублировать')
save()
s=state()['studio']['plans']
assert len(s)==2 and s[0]['id']!=s[1]['id'] and s[0]['exercises'][0]['id']!=s[1]['exercises'][0]['id']
print('OK library, local load, template duplicate')
new('Самостоятельная')
add()
click('＋ Своё упражнение')
fill('Название упражнения','Силовой блок')
click('Готово')
f.locator('.studio summary').click()
fill('Название этапа','Блок')
click('＋ Добавить этап')
f.locator('.item select').first.select_option('Блок')
f.locator('details .mini button').first.click()
assert state()['studio']['draft']['exercises'][0]['group']=='Тяга'
save()
f.locator('.studio section.paper .tools button').nth(4).click()
f.locator('.brief .check-control').first.click()
done=f.locator('.status-row [data-status=done]')
assert done.get_attribute('aria-pressed')=='true'
assert state()['weeks'][0]['workouts'][-1]['status']=='done'
f.locator('.brief .check-control').first.click()
assert done.get_attribute('aria-pressed')=='false'
assert state()['weeks'][0]['workouts'][-1]['status']=='in_progress'
done.click()
assert state()['weeks'][0]['workouts'][-1]['status']=='done'
print('OK custom, group rename, completion')
nav('Главная')
f.locator('.starts button').first.click()
click('Найти упражнение')
fill('Поиск упражнения','коврике')
f.locator('.jump section button').first.click()
assert f.locator('.reveal').first.evaluate('el=>el===document.activeElement')
nav('Таймер')
click('Фокус')
shot('focus')
click('Настроить')
fill('Название пресета','Тестовый таймер')
click('Сохранить')
f.locator('.saved-timer').first.wait_for()
f.locator('.run-key').click()
page.wait_for_timeout(700)
f.locator('.run-key').click()
f.locator('.clock-keys button').first.click()
nav('Дневник')
click('Прогресс')
click('Записи')
shot('journal')
assert f.evaluate('()=>document.body.scrollWidth')==390
f.locator('.tracker-settings-button').first.click()
page.wait_for_timeout(550)
shot('settings')
assert f.get_by_text('Аккаунт и синхронизация').count()
assert not f.get_by_text('Регистрация').count()
assert not errors,errors
print('OK search, timer, presets, journal, settings')
browser.close()

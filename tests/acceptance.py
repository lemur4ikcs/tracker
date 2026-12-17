"""Check preservation and cold navigation under both palettes on a disposable device."""
from guest import *
from pathlib import Path
import json, re
data=json.loads(Path('tests/legacy.json').read_text())
data['weeks'].append(dict(data['weeks'][0],id='later',number=2))
row=data['weeks'][0]['workouts'][0]
row['exercises'][0]['note']='Локальная проверка истории'
row['exercises'][0]['checks']=[True]
for theme in ['light','dark']:
 data['theme']=theme
 page.evaluate("x=>localStorage['tracker:dev:v1']=x",json.dumps({'climbglass_apple_v2':json.dumps(data)}))
 f=start()
 expect(f.locator('.tracker-v2')).to_have_class(re.compile('apple-'+theme))
 fit()
 for i,sel in [(1,'.create-tools button'),(2,'.brief .check-control'),(3,'.run-key'),(4,'main .week-index'),(0,'.starts .home-row')]:
  nav(i)
  target=f.locator(sel).first
  target.wait_for()
  fit()
  assert target.is_enabled()
  if i==2:
   expect(target).to_have_attribute('aria-pressed','true')
   f.locator('.reveal').nth(1).click()
   f.locator('.reveal').nth(1).click()
   check=f.locator('.brief .check-control').nth(1)
   check.tap()
   expect(check).to_have_attribute('aria-pressed','true')
  elif i==3:
   target.tap()
   expect(target).to_contain_text('Пауза')
   target.tap()
  elif i==0:
   assert target.evaluate("el=>getComputedStyle(el,'::after').borderTopWidth==='1px'")
   assert f.locator('.week-trash').first.evaluate("el=>el.offsetWidth===el.offsetHeight")
   f.locator('.week-index').click()
   expect(f.locator('.week-menu [aria-selected=true]')).to_have_count(1)
   page.keyboard.press('Escape')
 f.locator('.tracker-settings-button').click()
 f.locator('.preference-block summary').click()
 f.locator('.tracker-settings-scroll').evaluate('e=>e.scrollTop=e.scrollHeight')
 f.locator('.theme-picker [role=radio][aria-checked=false]').first.click()
 page.wait_for_timeout(600)
 page.keyboard.press('Escape')
 f=start()
 assert state()['theme']!=theme
 nav(2)
 expect(f.locator('.brief .check-control').nth(1)).to_have_attribute('aria-pressed','true')
 assert state()['weeks'][0]['workouts'][0]['exercises'][0]['note']=='Локальная проверка истории'
 print(theme,'OK',flush=True)
assert not errors,errors
browser.close()

"""Exercise the actual controls on a disposable copy of a populated week."""
from guest import *
import json
data=json.load(open('tests/legacy.json'))
row=data['weeks'][0]['workouts']
row[0]['exercises'][0]['note']='Прогулка'
for i,w in enumerate(row):
 w.update(icon=['◈','☆','◎','△'][i],tone=[4,3,2,1][i])
def switch(name,index=0):
 rail=f.locator(name).nth(index)
 options=rail.locator('[role=radio]')
 rail.wait_for()
 print(name,options.all_text_contents(),flush=True)
 assert rail.locator('.dock-surface').count()==1
 target=options.last if options.last.get_attribute('aria-checked')!='true' else options.first
 target.click()
 expect(target).to_have_attribute('aria-checked','true')
 # Capture the position after the recorded rebound. Log any late frames separately.
 page.wait_for_timeout(1100)
 pill=rail.locator('i')
 if pill.evaluate("e=>e.getAnimations().length || !/scale\\(1, 1\\)$/.test(e.style.transform)"):
  print('Still animating after 1100 ms',name)
  f.wait_for_function('e=>e.style.transform.endsWith("scale(1, 1)") && !e.getAnimations().length',arg=pill.element_handle(),timeout=8000)
 assert rail.evaluate("""r=>{
 const x=e=>{const b=e.getBoundingClientRect();return b.x+b.width/2}
 return Math.abs(x(r.querySelector('i'))-x(r.querySelector('[aria-checked=true]')))<2
 }""")
 fit()
for theme in ('light','dark'):
 data['theme']=theme
 page.evaluate("x=>localStorage['tracker:dev:v1']=x",json.dumps({'climbglass_apple_v2':json.dumps(data)}))
 f=start()
 nav(2)
 tabs=f.locator('.workout-picker [role=radio]')
 tabs.first.wait_for()
 for tab in tabs.all():
  tab.click()
  expect(tab).to_have_attribute('aria-checked','true')
  assert tab.evaluate("""e=>{
   const x=n=>{const b=n.getBoundingClientRect();return b.x+b.width/2}
   const icon=e.querySelector('.workout-mark'), lens=e.querySelector('.tracker-tab-highlight')
   return getComputedStyle(icon).color===getComputedStyle(e).color &&
    [icon,lens,e.lastElementChild].every(n=>Math.abs(x(n)-x(e))<1)
  }""")
 tabs.first.click()
 check=f.locator('.brief .check-control').first
 check.click()
 expect(check).to_have_attribute('aria-pressed','true')
 assert check.evaluate("e=>getComputedStyle(e).getPropertyValue('--glass-swap-time').trim()")=='192.31ms'
 done=f.locator('.status-row [data-status=done]')
 done.click()
 expect(done).to_have_attribute('aria-pressed','true')
 page.wait_for_timeout(430)
 color="e=>[getComputedStyle(e).getPropertyValue('--glass-tint').trim(),getComputedStyle(e).color]"
 print(theme,check.evaluate(color),done.evaluate(color))
 if theme=='light':assert check.evaluate(color)==done.evaluate(color)==['#41d989','rgb(4, 28, 17)']
 for n in range(f.locator('.wellbeing-control').count()):switch('.wellbeing-control',n)
 nav(3)
 switch('.timer-modes')
 switch('.shelf-tabs')
 nav(4)
 fill('Поиск по дневнику','Прогулка')
 f.locator('.log-filters button').last.click()
 expect(f.locator('.log-book .log-session')).to_have_count(1)
 fill('Поиск по дневнику','ZZZZ')
 expect(f.locator('.log-empty')).to_be_visible()
 f.locator('.clear-log').click()
 switch('.log-switch .section-dock')
 if f.locator('.segment-scroll .section-dock').count():switch('.segment-scroll .section-dock')
 nav(1)
 switch('.shelf-tabs')
 switch('.builder-tabs')
 f.locator('.tracker-settings-button').click()
 switch('.theme-picker')
 page.keyboard.press('Escape')
 print(theme,'OK')
assert not errors
browser.close()

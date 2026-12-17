from guest import *
import json
data=json.load(open('tests/legacy.json'))
data['weeks'].append(dict(data['weeks'][0],id='second',number=2))
row=data['weeks'][0]['workouts']
for i in range(4):
 row.append(dict(row[0],id='custom'+str(i),shortTitle='Очень длинное название '+str(i)))
page.evaluate("x=>localStorage['tracker:dev:v1']=x",json.dumps({'climbglass_apple_v2':json.dumps(data)}))
f=start()
nav(2)
rail=f.locator('.segment-scroll[data-section=workout]')
last=rail.locator('[role=radio]').last
if not os.getenv('WEBKIT'):
 session=page.context.new_cdp_session(page)
 page.wait_for_timeout(800)
 box=rail.bounding_box()
 def drag(kind,x):
  session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if x is None else [{'x':box['x']+x,'y':box['y']+32}]})
 drag('touchStart',235)
 for x in range(229,25,-17):drag('touchMove',x)
 drag('touchEnd',None)
 page.wait_for_timeout(650)
 print('Swipe',rail.evaluate("e=>[e.scrollLeft,getComputedStyle(e.querySelector('.workout-picker')).touchAction]"),flush=True)
 assert rail.evaluate('e=>e.scrollLeft>50')
 assert state()['activeWeekIndex']==0
last.evaluate('e=>e.click()')
page.wait_for_timeout(850)
print(rail.evaluate('e=>[e.scrollLeft,e.clientWidth,e.scrollWidth]'),last.bounding_box())
fit()
assert rail.evaluate('e=>e.scrollLeft>0 && e.querySelector("[aria-checked=true]").getBoundingClientRect().right<=innerWidth')
assert not errors
browser.close()

exec(open('tests/builder.py').read().split('fit()\nexpect')[0])
import json
data=json.load(open('tests/legacy.json'))
row=data['weeks'][0]['workouts']
for i in range(4):
 row.append(dict(row[0],id='custom'+str(i),shortTitle='Очень длинное название '+str(i)))
page.evaluate("x=>localStorage['tracker:dev:v1']=x",json.dumps({'climbglass_apple_v2':json.dumps(data)}))
f=start()
nav(2)
rail=f.locator('.segment-scroll[data-section=workout]')
last=rail.locator('[role=radio]').last
last.evaluate('e=>e.click()')
page.wait_for_timeout(850)
print(rail.evaluate('e=>[e.scrollLeft,e.clientWidth,e.scrollWidth]'),last.bounding_box())
fit()
assert rail.evaluate('e=>e.scrollLeft>0 && e.querySelector("[aria-checked=true]").getBoundingClientRect().right<=innerWidth')
assert not errors
browser.close()

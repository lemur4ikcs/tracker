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
page.route('**/*',route)
def start():
 page.goto('https://localhost/dev/')
 page.wait_for_selector('iframe')
 return page.frames[-1]
# Measure scheduled Web Audio times independently of physical output devices.
page.add_init_script("""window.tones=[]
window.AudioContext=class {
 state='running'
 get currentTime(){return performance.now()/1000}
 createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}
 createOscillator(){let tone={}
 return {frequency:{setValueAtTime(hz){tone.hz=hz}},connect(){},disconnect(){},
 start(t){tone.at=t*1000;tones.push(tone)},stop(t){if(!t&&performance.now()<tone.at)tone.cancel=true}}}
}""")
f=start()
f.locator('.main-navigation [role=radio]').nth(3).click()
f.locator('.run-key').wait_for()
def phase(p): f.locator('.chronos[data-phase='+p+']').wait_for()
def press(i): f.locator('.clock-keys button').nth(i).evaluate('e=>e.click()')
def configure(label,val):
 field=f.get_by_label(label,exact=True)
 field.fill(str(val))
 field.blur()
def tones():return f.evaluate('()=>tones.filter(t=>!t.cancel)')
assert f.locator('.clock-count b').all_inner_texts()==['1','1']
assert f.locator('.interval-strip span').count()==20
assert f.locator('.interval-strip').get_attribute('aria-valuemax')=='279'
configure('Подготовка',2)
configure('Вис',1)
configure('Пауза',0)
configure('Висов в серии',2)
configure('Серий',1)
f.evaluate("""()=>{window.changes=[];const root=document.querySelector('.chronos')
new MutationObserver(()=>changes.push([root.dataset.phase,performance.now()])).observe(root,{attributes:true,attributeFilter:['data-phase']})}""")
press(1);phase('prep')
page.wait_for_timeout(240)
press(1)
frozen=f.locator('[role=timer]').inner_text()
page.wait_for_timeout(1150)
assert f.locator('[role=timer]').inner_text()==frozen
assert [x['hz'] for x in tones()]==[660]
press(1);phase('hang');phase('done')
events=tones()
assert [x['hz'] for x in events]==[660,660,1046,1046,659,880,1174],events
assert abs(events[3]['at']-events[2]['at']-1000)<2
changes=f.evaluate('changes')
errors_ms=[round(t-next(x['at'] for x in events if x['hz']==hz),1) for p,hz in [('hang',1046),('done',659)] for k,t in changes if k==p]
print('Visual phase commit minus scheduled audio (ms)',errors_ms,flush=True)
assert len(errors_ms)==2 and all(abs(v)<100 for v in errors_ms)
press(0);phase('idle')
configure('Пауза',1)
configure('Серий',2)
assert f.locator('.interval-strip span').evaluate_all("es=>es.map(e=>e.dataset.kind)")==['prep','hang','pause','hang','rest','hang','pause','hang']
press(1);press(2);phase('hang');press(2);phase('pause')
press(2);phase('hang');press(2);phase('rest')
press(0);phase('idle')
assert all(t['at']<=f.evaluate('performance.now()') for t in tones())
assert not errors,errors
print('OK timer, pause, skip, reset, end chord, zero pause and rest')
browser.close()

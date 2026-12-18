"""Compare cold and repeat visits without holding references to detached pages."""
import os
os.environ['GL']='1'
from guest import *
f.evaluate('window.seen=new WeakSet()')
total=0
for visit in range(3):
 nav(3)
 rail=f.locator('.timer-modes')
 rail.wait_for()
 page.wait_for_timeout(750)
 born=f.evaluate("""()=>[...document.querySelectorAll('.section-dock canvas')].filter(c=>{
   if(seen.has(c))return false
   seen.add(c);return true
 }).length""")
 total+=born
 print('New panel canvases',visit,born)
 target=rail.locator('[role=radio]').nth(1 if visit%2==0 else 0)
 target.click()
 expect(target).to_have_attribute('aria-checked','true')
 page.wait_for_timeout(1500)
 assert rail.evaluate("""e=>e.querySelectorAll('canvas').length===1 &&
  [...e.querySelectorAll('button')].every(b=>getComputedStyle(b).opacity==='1')""")
 if os.getenv('EVIDENCE'):page.screenshot(path=os.environ['EVIDENCE']+str(visit)+'.png')
 nav(0)
 f.locator('.route-title').first.wait_for()
assert total==2
assert not errors,errors
browser.close()

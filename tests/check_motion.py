"""Sample actual button pixels and the swapped glyph on the same simulated frames."""
import os
os.environ['GL']='1'
from guest import *
from pathlib import Path
import json
page.evaluate("x=>localStorage['tracker:dev:v1']=x",json.dumps({'climbglass_apple_v2':Path('tests/legacy.json').read_text()}))
f=start()
nav(2)
c=f.locator('.brief .check-control').first
c.wait_for()
page.wait_for_timeout(1200)
for i in range(2):
 if i:
  f=start()
  nav(2)
  c=f.locator('.brief .check-control').first
  c.wait_for()
  page.wait_for_timeout(1200)
 res=c.evaluate("""async e=>{
 const box=e.getBoundingClientRect(),can=e.querySelector('canvas'),ctx=can.getContext('2d')
 const native=window.requestAnimationFrame, pending=new Map(), samples=[]
 let id=0,now=performance.now()
 const sample=()=>{
   let w=can.width,h=can.height
   let data=ctx.getImageData(Math.round(w*.5),Math.round(h*.5),1,1).data
   let glyph=e.querySelector('[data-glass-letter]')
   samples.push([glyph?.textContent,...data])
 }
 try{
  performance.now=()=>now
  window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id}
  let ptr={bubbles:true,button:0,pointerId:51,pointerType:'touch',clientX:box.x+box.width/2,clientY:box.y+box.height/2,isPrimary:true}
  sample()
  for(let t of ['pointerdown','pointerup'])e.dispatchEvent(new PointerEvent(t,ptr))
  e.click()
  await Promise.resolve()
  for(let i=0;i<12;i++){
   now+=1000/60
   const batch=[...pending.values()]
   pending.clear()
   batch.forEach(fn=>fn(now))
   await Promise.resolve()
   sample()
  }
 }finally{
  delete performance.now
  window.requestAnimationFrame=native
  pending.forEach(fn=>native(fn))
 }
 return samples
}""")
 values=[sample[2] for sample in res[1:]]
 print(res[1][0],values,flush=True)
 assert res[1][0]==('✓' if not i else '1')
 assert values[0]>values[5]>values[10],values
 if not i:assert res[1][2]>res[1][1]+50,res[1]
 page.wait_for_timeout(1400)
assert not errors,errors
browser.close()

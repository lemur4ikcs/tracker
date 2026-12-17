"""Check synchronized intermediate positions and real touch events in Chromium."""
import os
from playwright.sync_api import sync_playwright, expect


def route(r):
    if r.request.url.endswith('/dev/'):
        r.fulfill(path='docs/dev/index.html', content_type='text/html')
    elif 'raw.githubusercontent' in r.request.url:
        r.fulfill(path='docs/index.html', content_type='text/html')
    else:
        r.abort()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader' if os.getenv('GL') else '--disable-webgl'],proxy={'server':os.environ['HTTPS_PROXY']} if os.getenv('LIVE') else None)
 p=b.new_page(viewport={'width':360,'height':820},has_touch=True,ignore_https_errors=True)
 if not os.getenv('LIVE'):p.route('**/*',route)
 p.goto('https://lemur4ikcs.github.io/tracker/dev/' if os.getenv('LIVE') else 'https://localhost/dev/')
 p.wait_for_selector('iframe')
 print(p.locator('header').inner_text(),flush=True)
 f=p.frames[-1]
 f.locator('.week-add-button').click()
 p.wait_for_timeout(1200)
 deck=f.locator('.week-deck')
 expect(f.locator('.week-deck>div')).to_have_count(1,timeout=20000)
 samples=f.evaluate("""async()=>{
  const deck=document.querySelector('.week-deck'), samples=[]
  document.querySelector('.week-controls button').click()
  for(let i=0;i<80;i++){
   await new Promise(requestAnimationFrame)
   const [current,old]=deck.children
   if(!old)break
   const rail=document.querySelector('.week-index-rail')
   const number=[...rail.children].find(n=>n.textContent==='Неделя 1')
   const x=e=>e.getBoundingClientRect().left
   samples.push([(x(current)-x(deck))/(deck.clientWidth+12),
     (x(old)-x(deck))/(deck.clientWidth+12),(x(number)-x(rail))/rail.clientWidth])
  }
  return samples
 }""")
 print('positions', [round(r[0],2) for r in samples], flush=True)
 assert len(set(round(x,2) for x,_,_ in samples if -.98<x<-.02))>=3
 assert all(abs(x+1-y)<.02 and abs(x-n)<.02 for x,y,n in samples)
 c=p.context.new_cdp_session(p)
 box=deck.bounding_box()
 for direction,target in [(-1,2),(1,1)]:
  for i in range(7):
   c.send('Input.dispatchTouchEvent',{'type':'touchStart' if not i else 'touchMove',
    'touchPoints':[{'x':180+direction*(i-3)*32,'y':box['y']+95}]})
  c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  expect(f.locator('.week-index')).to_have_attribute('aria-label',f'Неделя {target}. Выбрать неделю',timeout=15000)
  expect(f.locator('.week-deck>div')).to_have_count(1,timeout=20000)
  expect(f.locator('.week-deck>[data-week]')).to_have_attribute('data-week',str(target-1))
 print('swipes OK')
 # Reverse at a reproducible halfway position, even on a slow GPU.
 jump=f.evaluate("""async()=>{
  const deck=document.querySelector('.week-deck')
  const buttons=document.querySelectorAll('.week-controls button')
  buttons[2].click()
  await Promise.resolve()
  const original=deck.lastElementChild
  const tracks=document.querySelectorAll('.week-deck>div,.week-index-number')
  for(const node of tracks){
   for(const a of node.getAnimations()){
    a.pause()
    a.currentTime=170
   }
  }
  const x=()=>original.getBoundingClientRect().left
  const before=x()
  if(Math.abs(before-deck.getBoundingClientRect().left)<100)throw Error('Missing slide')
  buttons[0].click()
  await Promise.resolve()
  if(deck.firstElementChild!==original)throw Error('Replaced page')
  return Math.abs(before-x())
 }""")
 assert jump<2,jump
 expect(f.locator('.week-deck>div')).to_have_count(1)
 expect(f.locator('.week-deck>[data-week]')).to_have_attribute('data-week','0')
 print('reversal jump',jump)
 b.close()

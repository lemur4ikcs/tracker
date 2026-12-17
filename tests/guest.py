"""Clean guest fixture, no cloud writes. LIVE expects the public dev digest."""
import os
from playwright.sync_api import sync_playwright,expect
pw=sync_playwright().start()
live=os.getenv('LIVE')
browser=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN')) if os.getenv('WEBKIT') else pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader' if os.getenv('GL') else '--disable-webgl'],proxy={'server':os.environ['HTTPS_PROXY']} if live else None)
page=browser.new_page(has_touch=True,viewport={'width':int(os.getenv('WIDTH','320')),'height':820},ignore_https_errors=bool(live))
page.set_default_timeout(30000)
errors=[]
page.on('pageerror',lambda e: (errors.append(str(e)),print(e,flush=True)))
def route(r):
 if r.request.url.endswith('/dev/'):r.fulfill(path='docs/dev/index.html',content_type='text/html')
 elif 'raw.githubusercontent' in r.request.url:r.fulfill(path='docs/index.html',content_type='text/html')
 else:r.abort()
if not live:page.route('**/*',route)
def start():
 global f
 page.goto('https://lemur4ikcs.github.io/tracker/dev/' if live else 'https://localhost/dev/',timeout=60000)
 page.wait_for_selector('iframe',timeout=60000)
 if live:expect(page.locator('header')).to_contain_text(live)
 f=page.frames[-1]
 f.locator('.route-brand').wait_for()
 return f
f=start()
def nav(i):f.locator('.main-navigation [role=radio]').nth(i).click()
def click(s):
 print(s,flush=True)
 f.get_by_text(s,exact=True).last.click()
def fill(s,v):f.get_by_label(s,exact=True).fill(v)
def state():return page.evaluate("()=>JSON.parse(JSON.parse(localStorage['tracker:dev:v1']).climbglass_apple_v2)")
def fit():
 assert f.evaluate('document.documentElement.scrollWidth<=innerWidth+1')

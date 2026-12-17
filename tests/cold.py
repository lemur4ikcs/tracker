"""Fresh guest contexts, including navigation before the idle warm-up."""
import os
from playwright.sync_api import sync_playwright, expect


def route(r):
    if r.request.url.endswith('/dev/'):
        r.fulfill(path='docs/dev/index.html', content_type='text/html')
    elif 'raw.githubusercontent' in r.request.url:
        r.fulfill(path='docs/index.html', content_type='text/html')
    else:
        r.abort()


def weeks(f, page):
    tabs = f.locator('.main-navigation [role=radio]')
    f.locator('.week-add-button').click()
    page.wait_for_timeout(900)
    tabs.nth(2).click()
    f.locator('.brief .check-control').first.tap()
    tabs.first.click()
    heading = f.locator('.week-deck>[data-week] h2')
    expect(heading).to_have_text('Продолжить тренировку')
    for theme in ['dark', 'light']:
        if theme == 'light':
            f.locator('.tracker-settings-button').click()
            f.locator('.theme-picker [role=radio]').nth(1).click()
            page.wait_for_timeout(550)
            page.keyboard.press('Escape')
            page.wait_for_timeout(700)
        page.wait_for_timeout(500)
        colors = f.evaluate("""()=>{
          const css=s=>getComputedStyle(document.querySelector(s))
          return [css('.starts button:not([data-featured=true]) .start-next').color,
            css('.week-controls>button[title="Предыдущая неделя"] svg').color,
            css('.week-controls>button[title="Следующая неделя"] svg').color,
            css('.week-controls>button[title="Следующая неделя"]').opacity,
            css('.dock-surface').backgroundColor,css('.dock button').color]
        }""")
        print(theme, colors, flush=True)
        assert colors[0] == colors[1] == colors[2] and float(colors[3]) < .5
        if theme == 'light':
            assert colors[5] == 'rgb(16, 16, 17)'
        f.evaluate("""async ()=>{
          const b=document.querySelectorAll('.week-controls button')
          for(const i of [0,2,0,2,0]){
            b[i].click()
            await new Promise(r=>setTimeout(r,55))
          }
        }""")
        page.wait_for_timeout(450)
        expect(heading).to_have_text('Выбери тренировку')
        expect(f.locator('.week-deck>div')).to_have_count(1)
        expect(f.locator('.week-index')).to_have_attribute('aria-label','Неделя 1. Выбрать неделю')
        f.locator('.week-index').click()
        options = f.locator('.week-menu [role=option]')
        expect(options).to_have_count(2)
        page.wait_for_timeout(450)
        assert options.evaluate_all('els=>els.map(e=>getComputedStyle(e).color)') == colors[:2]
        assert options.first.evaluate("e=>getComputedStyle(e,'::after').backgroundColor") == colors[0]
        options.last.click()
        expect(heading).to_have_text('Продолжить тренировку')
        expect(f.locator('.week-index')).to_have_attribute('aria-label','Неделя 2. Выбрать неделю')
        expect(f.locator('.week-deck>[data-week="1"] [data-resume=true]')).to_have_count(1)
        expect(f.locator('.week-deck>div')).to_have_count(1)


with sync_playwright() as pw:
    live = os.getenv('LIVE')
    proxy = {'server':os.environ['HTTPS_PROXY']} if live and os.getenv('HTTPS_PROXY') else None
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'),proxy=proxy,
        args=['--disable-webgl' if os.getenv('FLAT') else '--enable-unsafe-swiftshader'])
    for index, selector in enumerate(['.starts .home-row','main .week-index','.brief .check-control','.run-key','main .week-index']):
        page = browser.new_page(has_touch=True,viewport={'width':320,'height':800},ignore_https_errors=bool(live))
        errors = []
        page.on('pageerror',lambda e: errors.append(str(e)))
        if not live:
            page.route('**/*',route)
        probe="""()=>{
          function activate(){
            const tab=document.querySelectorAll('.main-navigation [role=radio]')[%d]
            if(!tab)return
            observer.disconnect()
            tab.click()
            requestAnimationFrame(function probe(){
              const b=document.querySelector('%s')
              if(!b || tab.getAttribute('aria-checked')!=='true')return requestAnimationFrame(probe)
              const r=b.getBoundingClientRect(),s=getComputedStyle(b)
              window.firstPaint=[r.width,r.height,s.visibility,s.opacity,s.pointerEvents,b.disabled,s.backgroundColor,
                b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
            })
          }
          const observer=new MutationObserver(activate)
          activate()
          if(!document.querySelector(".main-navigation")) observer.observe(document,{subtree:true,childList:true})
        }""" % (index,selector)
        page.goto('https://lemur4ikcs.github.io/tracker/dev/' if live else 'https://localhost/dev/')
        page.wait_for_selector('iframe')
        if live:
            expect(page.locator('header')).to_contain_text(live)
        f=page.frames[-1]
        f.evaluate(probe)
        f.locator(selector).first.wait_for()
        page.wait_for_timeout(250)
        result=f.evaluate('window.firstPaint')
        print(index,result,flush=True)
        assert min(result[:2])>0 and result[2:4]==['visible','1'] and result[4]!='none' and not result[5] and result[7]
        if not os.getenv('FLAT'):
            f.locator(selector+'[data-glass-ready]').first.wait_for()
        if index==0:
            weeks(f,page)
        assert not errors,errors
        page.context.close()
    browser.close()

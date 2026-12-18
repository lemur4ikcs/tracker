"""Glass should start on the first frames of a new page, independently of dock travel."""
import os
from playwright.sync_api import sync_playwright, expect


def route(request):
    url = request.request.url
    if url.endswith("/dev/"):
        request.fulfill(path="docs/dev/index.html", content_type="text/html")
    elif "raw.githubusercontent" in url:
        request.fulfill(path="docs/index.html", content_type="text/html")
    else:
        request.abort()


with sync_playwright() as pw:
    live = os.getenv("LIVE")
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"),
        args=["--enable-unsafe-swiftshader"],
        proxy={"server":os.environ["HTTPS_PROXY"]} if live else None)
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, ignore_https_errors=bool(live))
    from legacy import seed
    if not live:
        seed(page)
        page.route("**/*", route)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if live:
        import json
        from pathlib import Path
        # Seed the disposable guest before the first render can save its empty state.
        snapshot = json.dumps({"climbglass_apple_v2": Path("tests/legacy.json").read_text()})
        page.add_init_script("if(self===top && location.hostname==='lemur4ikcs.github.io' && location.pathname==='/tracker/dev/')localStorage['tracker:dev:v1']="+json.dumps(snapshot))
        page.goto("https://lemur4ikcs.github.io/tracker/dev/")
        expect(page.locator("header")).to_contain_text(live, timeout=60000)
    else:
        page.goto("https://localhost/dev/")
    page.wait_for_selector("iframe")
    frame = page.frames[-1]
    frame.locator(".starts .home-row").first.wait_for()
    frame.locator(".starts .home-row[data-glass-ready]").first.wait_for()
    tabs = frame.locator(".main-navigation [role=radio]")

    # Count paints after React mounts each target. Wall time alone is sensitive
    # to GPU emulation and can hide a delay behind expensive initial rendering.
    for index, selector in [(3, ".run-key"), (2, ".brief .check-control"),
                            (4, "main .week-index"), (1, "main .week-index"),
                            (0, ".starts .home-row")]:
        result = frame.evaluate("""async ([index,selector]) => {
          const tab=document.querySelectorAll('.main-navigation [role=radio]')[index]
          const start=performance.now()
          tab.click()
          if(document.querySelector('[data-dock-sliding]')) throw Error('Glass blocked by dock')
          let frames=0,first=null
          for (;;) {
            await new Promise(requestAnimationFrame)
            const elapsed=Math.round(performance.now()-start)
            if (elapsed>6000) throw Error('Missing glass on '+selector)
            if (tab.getAttribute('aria-checked')!=='true') continue
            const button=document.querySelector(selector)
            if (!button) continue
            if (frames===0) {
              const rect=button.getBoundingClientRect()
              const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)
              const css=getComputedStyle(button)
              if (!button.contains(hit)||button.disabled||css.visibility!=='visible'||Number(css.opacity)===0)
                throw Error('First frame unusable: '+selector)
              if (!button.hasAttribute('data-glass-ready') && css.backgroundColor==='rgba(0, 0, 0, 0)' && css.backgroundImage==='none')
                throw Error('First frame material missing: '+selector)
            }
            if (first===null && document.querySelector('main button[data-glass-ready]')) first=frames
            if (button.hasAttribute('data-glass-ready')) return {first,frames,elapsed}
            frames++
          }
        }""", [index, selector])
        print(index, selector, result, flush=True)
        # The target should be ready with the first group of visible buttons.
        assert result["first"] <= 5, result
        assert result["frames"] <= 5, result
        page.wait_for_timeout(1200)

    frame.evaluate("""()=>{
      const tabs=document.querySelectorAll('.main-navigation [role=radio]')
      for(const i of [1,3,2,0]){
        tabs[i].click()
        if(document.querySelector('[data-dock-sliding]')) throw Error('Glass blocked on repeat')
      }
    }""")
    page.wait_for_timeout(600)
    # Touch the first available control right after navigation.
    tabs.nth(2).tap()
    check = frame.locator(".brief .check-control").first
    check.tap()
    expect(check).to_have_attribute("aria-pressed", "true")
    tabs.nth(3).tap()
    frame.locator(".run-key").tap()
    expect(frame.locator(".run-key")).to_contain_text("Пауза")
    assert not errors, errors
    browser.close()

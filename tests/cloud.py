"""Offline smoke test for tracker_state. No network, email or credentials."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json

mock="""
let userId=window.testId
const api={
 auth:{getSession:async()=>({data:{session:userId?{user:{id:userId}}:null}}),
 onAuthStateChange(){},signInWithOtp:async()=>({}),verifyOtp:async()=>({error:true})},
 channel:()=>({on:()=>({subscribe(){}})}),
 from(){return {
 select(){return this},eq(k,v){if(k==='owner'&&v!==userId)throw Error('owner');return this},
 insert(x){this.write=x;return this},update(x){this.write=x;return this},
 async maybeSingle(){
   const data=await window.exchange(userId,this.write||null)
   if(window.hold=== (this.write?'write':'read')){
     window.hold=null
     await new Promise(resolve=>window.release=()=>{window.release=null;resolve()})
   }
   return {data}
 }
 }}
}
"""
cloud=mock+'\n'+'\n'.join(Path('src/cloud.js').read_text().splitlines()[3:])
rows={'isolated':{'owner':'isolated','revision':1,'payload':json.loads(Path('tests/legacy.json').read_text())}}
def exchange(user,write):
    if write:
        rows[user]=dict(write,revision=write.get('revision',1))
    return rows.get(user)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-webgl'])
    def device(user):
        p=b.new_page(viewport={'width':375,'height':812},service_workers='block')
        p.set_default_timeout(18000)
        p.expose_function('exchange',exchange)
        p.add_init_script('window.testId='+json.dumps(user))
        def route(r):
            if r.request.url=='https://local.test/':r.fulfill(path='docs/index.html',content_type='text/html')
            elif r.request.url=='https://local.test/cloud.js':r.fulfill(body=cloud,content_type='text/javascript')
            else:r.abort()
        p.route('**/*',route)
        p.goto('https://local.test/')
        return p
    test=device('isolated')
    test.on('pageerror',lambda e: print(e))
    test.wait_for_function("()=>!!JSON.parse(localStorage['climbglass:isolated']||'{}').rev")
    test.locator('.starts button').first.click()
    marks=test.locator('.brief .check-control')
    test.evaluate("window.hold='write'")
    marks.nth(0).click()
    test.wait_for_function('()=>!!window.release')
    marks.nth(1).click()
    test.evaluate("window.release()")
    test.wait_for_function("()=>!JSON.parse(localStorage['climbglass:isolated']||'{}').dirty")
    saved=rows['isolated']
    assert all(all(x['checks']) for x in saved['payload']['weeks'][0]['workouts'][0]['exercises'][:2])
    # A cached replica returns a revision older than the acknowledged writes.
    rows['isolated']=json.loads(json.dumps(saved))
    rows['isolated']['revision']-=1
    rows['isolated']['payload']['weeks'][0]['workouts'][0]['exercises'][1]['checks']=[False]
    test.evaluate("window.hold='read';dispatchEvent(new Event('online'))")
    test.wait_for_function('()=>!!window.release')
    rows['isolated']=saved
    test.evaluate("window.release()")
    test.wait_for_timeout(180)
    print('revisions after stale response',saved['revision'],test.evaluate("JSON.parse(localStorage['climbglass:isolated']).rev"),test.locator('#syncMark').text_content())
    assert test.evaluate("JSON.parse(localStorage['climbglass:isolated']).rev")==saved['revision']
    assert marks.nth(1).get_attribute('aria-pressed')=='true','stale response undid a check'
    test.reload()
    test.locator('.starts button').first.click()
    assert marks.nth(1).get_attribute('aria-pressed')=='true'
    test.close()
    print('OK delayed write, stale read, reload')
    login=device(None)
    login.locator('input').fill('tester@example.invalid')
    login.locator('form button').click()
    login.locator('.otp input').fill('123456')
    login.get_by_text('Проверь код',exact=False).wait_for()
    login.close()
    p=device('a')
    p.get_by_text('Создать тренировку').click()
    p.get_by_label('Название тренировки').fill('Тест синхронизации')
    p.wait_for_timeout(1450)
    assert rows['a']['payload']['studio']['draft']['title']=='Тест синхронизации'
    q=device('a')
    q.get_by_text('Черновик →').click()
    assert q.get_by_label('Название тренировки').input_value()=='Тест синхронизации'
    q.context.set_offline(True)
    q.get_by_label('Название тренировки').fill('Без сети')
    q.wait_for_timeout(750)
    assert rows['a']['payload']['studio']['draft']['title']!='Без сети'
    q.context.set_offline(False)
    q.wait_for_timeout(1200)
    assert rows['a']['payload']['studio']['draft']['title']=='Без сети'
    q.get_by_text('＋ Добавить упражнение').click()
    q.locator('.roll button').first.click()
    q.locator('.sticky-add button').first.click()
    q.get_by_text('Сохранить',exact=True).click()
    q.locator('.studio section.paper .tools button').first.click()
    q.locator('.brief .check-control').first.click()
    q.wait_for_timeout(1450)
    assert rows['a']['payload']['studio']['plans'][0]['title']=='Без сети'
    assert rows['a']['payload']['weeks'][0]['workouts'][-1]['exercises'][0]['checks'][0]
    p.evaluate("window.dispatchEvent(new Event('online'))")
    p.get_by_text('Мои · 1',exact=True).first.click()
    p.get_by_role('heading',name='Без сети',exact=False).wait_for()
    other=device('b')
    other.locator('.main-navigation [role=radio]').nth(1).click()
    other.get_by_text('Создать тренировку').wait_for()
    assert not other.get_by_text('Без сети').count()
    assert not other.get_by_label('Название тренировки').count()
    print('OK: OTP error, draft sync, offline retry, separate accounts')
    b.close()

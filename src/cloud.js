import {createClient} from '@supabase/supabase-js'
import config from './cloud-config.json'
const api=config.url?createClient(config.url,config.key,{auth:{detectSessionInUrl:false,storageKey:'climbglass-auth'}}):null
const main='climbglass_apple_v2', timer='vertical-custom-timers', json=JSON.stringify, parse=JSON.parse
let user,valid,boot,db,record,scope,dirty=false,busy=false,again=false,scheduled,conflict=false,last='',mounted=false
const dialog=document.createElement('dialog'),badge=document.createElement('output')
dialog.id='access';badge.id='syncMark'
const style=document.createElement('style')
style.textContent=`
#access{margin:auto;color-scheme:dark;box-sizing:border-box;width:min(410px,94vw);max-height:90dvh;overflow:auto;background:#15171b;border:1px solid #ffffff24;border-radius:32px;color:#fafafa;font:16px/1.45 system-ui;padding:clamp(16px,5vw,28px);box-shadow:0 24px 80px #0008;text-align:center}
#access[open]{animation:enterGlass .25s ease-out}#access::backdrop{background:#05070ad9;backdrop-filter:blur(16px)}
#access h2{font:650 26px system-ui;letter-spacing:-.8px;margin:12px 0}
#access p,#access small{color:#acb5c3;font-size:14px;overflow-wrap:anywhere;display:block;margin:8px 0}
#access input,#access button{display:block;box-sizing:border-box;width:100%;margin:10px 0 0;padding:14px 12px;border:1px solid #ffffff1a;border-radius:15px;background:#ffffff0b;font:500 16px system-ui;color:inherit;transition:transform .18s}
#access input{background:#0003;text-align:center}#access input:focus{outline:2px solid #00a8ff88}
#access button:active{transform:scale(.97)}#access button:disabled{opacity:.5}
#access .primary{background:#00a8ff;color:#101827}#access .low{background:none;border:none;color:#b1bfce;font-size:14px}
#access .danger,#access [role=alert]{color:#ff9999;font-size:14px}
#access img{margin:0;width:44px;border-radius:13px}
#access{background:#19191b;border-radius:24px;text-align:left;color:#f3f5fa;padding:clamp(20px,5vw,32px)}
#access h2{font-size:30px;line-height:1.1;letter-spacing:-1px;margin-block:20px 10px}
#access .primary{background:#00a8ff;color:#101525;font-weight:640}
#access input{background:#28282b;text-align:left}
#access .otp span{text-align:center}
#access p{font-size:15px;line-height:1.55}
#access p[role=alert]{color:#ffb6ad}
#access #auth{margin-top:22px}
#access form{margin-top:22px}
#access p:empty{margin:0}
#access .otp:focus-within span.next{box-shadow:0 0 0 2px #00a8ff4a}
#access #sync,#access #backup,#access #name{border:0;background:#28282b}
#access button:focus-visible{outline:2px solid #00a8ff;outline-offset:2px}
@media(max-height:540px){#access img{display:none}#access{padding:16px}}
#access .otp{position:relative;display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:20px 0}
#access .otp span{border-radius:13px;border:1px solid #ffffff26;background:#fff1;font:500 24px/54px system-ui;height:54px}
#access .otp span.next{border-color:#00a8ff}
#access .otp input{position:absolute;inset:0;opacity:.01;height:100%;margin:0;color:transparent}
#syncMark{position:fixed;top:calc(65px + env(safe-area-inset-top));right:10px;z-index:9999;pointer-events:none;border-radius:30px;background:#19191bed;padding:6px 10px;color:#72efad;font:13px system-ui;transition:opacity .25s}
#syncMark:empty{opacity:0}
@keyframes enterGlass{from{opacity:0;transform:translateY(12px) scale(.96)}}
`
document.head.append(style);document.body.append(dialog,badge)
let fade,tick
function status(msg,hide=false){clearTimeout(fade);badge.textContent=msg;if(hide)fade=setTimeout(()=>badge.textContent='',1800)}
function safeParse(raw,fallback=null){if(typeof raw!=='string'||!raw)return fallback;try{return parse(raw)}catch{return fallback}}
function screen(title,body){
 clearInterval(tick)
 const img=document.createElement('img');img.src='./180.png';img.alt=''
 const h2=document.createElement('h2');h2.textContent=title
 const tpl=document.createElement('template');tpl.innerHTML=body
 const alertBox=document.createElement('p');alertBox.setAttribute('role','alert')
 dialog.replaceChildren(img,h2,tpl.content,alertBox)
 dialog.setAttribute('aria-label',title)
 if(!dialog.open)dialog.showModal()
}
dialog.oncancel=e=>{if(!mounted)e.preventDefault()}
dialog.onclose=()=>clearInterval(tick)
const el=s=>dialog.querySelector(s)
function error(s){el('[role=alert]').textContent=s;dialog.animate([{translate:'-5px'},{translate:'5px'},{translate:'0px'}],{duration:130,iterations:2})}
function login(email=''){
 screen('Вход в трекер','<p>Отправим на почту шестизначный код. После входа тренировки будут доступны на твоих устройствах.</p><form><input type=email required autocomplete=email placeholder="Электронная почта" aria-label="Электронная почта"><button class=primary>Получить код</button></form><button class=low>Продолжить без аккаунта</button>')
 el('input').value=email;el('.low').onclick=()=>{localStorage.guestMode='yes';dialog.close();if(!mounted)openData()}
 el('form').onsubmit=async e=>{
 e.preventDefault();const mail=el('input').value.trim(),button=el('button')
 if(!api)return error('Почтовый вход ещё не подключён. Доступен гостевой режим.')
 button.disabled=true
 try{const {error:err}=await api.auth.signInWithOtp({email:mail});if(err)throw err;if(button.isConnected&&dialog.open)code(mail)}
 catch{error('Не удалось отправить код. Проверь адрес и повтори позже.')}finally{button.disabled=false}
 }
}
function code(mail){
 screen('Введите код','<p></p><label class=otp>'+ '<span></span>'.repeat(6)+'<input aria-label="Код из письма" inputmode=numeric maxlength=6 autocomplete=one-time-code></label><button id=resend disabled></button><button class=low>Изменить почту</button>')
 el('p').textContent='Отправили письмо на '+mail
 const field=el('input'),resend=el('#resend')
 let seconds=60
 function count(){resend.disabled=seconds>0;resend.textContent=seconds?'Повторная отправка через '+seconds--+' с':'Отправить ещё раз'}
 count();tick=setInterval(count,1000)
 resend.onclick=async()=>{seconds=60;count();const {error:err}=await api.auth.signInWithOtp({email:mail});if(err)error('Не удалось отправить письмо')}
 el('.low').onclick=()=>login(mail)
 function paint(){dialog.querySelectorAll('span').forEach((x,i)=>{x.textContent=field.value[i]||'';x.classList.toggle('next',i===field.value.length)})}
 field.oninput=async()=>{
 field.value=field.value.replace(/\D/g,'').slice(0,6);paint()
 if(field.value.length!==6||field.disabled)return
 field.disabled=true;el('.low').disabled=true
 const {error:err}=await api.auth.verifyOtp({email:mail,token:field.value,type:'email'})
 if(!err){localStorage.removeItem('guestMode');location.reload();return}
 error('Проверь код и срок его действия.');field.value='';field.disabled=false;el('.low').disabled=false;paint();field.focus()
 };paint();field.focus()
}
function download(data){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json(data)],{type:'application/json'}));a.download='tracker-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function profile(){
 screen('Аккаунт','<p></p><small></small>'+(user?'<input aria-label="Имя" placeholder="Имя" maxlength=48><button id=name>Сохранить имя</button><button id=sync>Синхронизировать</button>':'')+'<button id=auth class=primary></button><button id=backup>Скачать копию</button>'+(user?'<button class=danger>Удалить аккаунт</button>':'')+'<button class=low>Закрыть</button>')
 el('p').textContent=user?.email||'Гостевой режим'
 el('small').textContent=user?(dirty?'Есть несохранённые изменения':last?'Синхронизация · '+last:'Ожидание синхронизации'):'Данные хранятся в этом браузере'
 el('.low').onclick=()=>dialog.close();el('#backup').onclick=()=>download(record.data)
 el('#auth').textContent=user?'Выйти':'Войти по почте'
 el('#auth').onclick=async()=>{
  if(!user)return login()
  if(dirty)return error('Сначала синхронизируй изменения.')
  const key=scope
  try{await api.auth.signOut({scope:'local'})}catch{}
  finally{
   localStorage.removeItem(key)
   localStorage.removeItem('climbglass-auth')
   if(db)await new Promise(ok=>{try{const tx=db.transaction('copies','readwrite');tx.oncomplete=tx.onabort=tx.onerror=ok;tx.objectStore('copies').delete(key)}catch{ok()}})
   location.reload()
  }
 }
 if(!user)return
 const guestData=safeParse(localStorage.getItem(guest))?.data
 if(guestData){
 const copy=document.createElement('button');copy.textContent='Перенести гостевые данные';copy.onclick=()=>restore(guestData);el('#backup').after(copy)
 }
 el('input').value=user.user_metadata?.name||''
 el('#name').onclick=async()=>{const r=await api.auth.updateUser({data:{name:el('input').value.trim()}});if(r.error)return error('Не удалось обновить имя');user=r.data.user;dialog.close()}
 el('#sync').onclick=()=>{dialog.close();sync(true)}
 el('.danger').onclick=async()=>{if(!confirm('Удалить аккаунт и все тренировки навсегда?')||prompt('Напиши УДАЛИТЬ для подтверждения')!=='УДАЛИТЬ')return
 const r=await api.rpc('delete_tracker_account');if(r.error)return error('Войди заново и повтори удаление в течение пяти минут.')
 dirty=false;el('#auth').click()}
}
const guest='climbglass:guest'
function check(data){return (!data.timers||Array.isArray(data.timers)&&data.timers.every(t=>typeof t?.name==='string'&&['hang','pause','rest','sets','prep','reps'].every(k=>Number.isFinite(t[k])&&t[k]>=0&&t[k]<=86400)))&&(!data.theme||['light','dark'].includes(data.theme))}
function persist(){
 record.dirty=dirty
 try{localStorage.setItem(scope,json(record))}catch(e){status('Нет места');throw e}
 try{db?.transaction('copies','readwrite').objectStore('copies').put(record,scope)}catch{}
}
function stable(x){
 return json(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
function update(data){
 if(json(record.data)===json(data)||stable(record.data)===stable(data))return
 const previous=record, wasDirty=dirty
 record={...record,data};dirty=!!user
 try{persist()}catch(error){record=previous;dirty=wasDirty;throw error}
 if(user){clearTimeout(scheduled);scheduled=setTimeout(sync,550)}
}
function restore(data){
 if(!confirm('Заменить текущие тренировки? Сначала будет скачана копия.'))return
 download(record.data);update({...record.data,...data});location.reload()
}
function mount(){if(!mounted){mounted=true;boot()}}
function receive(row){
 const data=row.payload
 if(!valid(data)||!check(data))throw Error('format')
 if(dirty&&row.revision!==record.rev){
 conflict=true
 if(!confirm('На другом устройстве есть изменения. ОК — скачать местную копию и открыть облачную. Отмена — оставить обе версии до следующей синхронизации.')){
 if(!confirm('Заменить облачную версию местной? Облачную копию скачаем перед заменой.')){status('Конфликт версий');mount();return}
 download(data);record.rev=row.revision;persist();conflict=false;again=true;return
 }
 download(record.data);conflict=false
 }
 record={data,rev:row.revision};dirty=false;persist()
 if(mounted)window.applyTracker(data);else if(dialog.open)dialog.close()
}
async function sync(manual=false){
 if(!user||conflict&&!manual)return
 if(busy){again=true;return}
 busy=true
 try{
 if(!navigator.onLine)throw Error()
 if(dirty)status('↻')
 const table=()=>api.from('tracker_state')
 const {data:row,error:err}=await table().select('revision,payload').eq('owner',user.id).maybeSingle()
 if(err)throw err
 // A delayed replica read must never roll back an acknowledged snapshot.
 // Writes use the server revision for compare-and-swap, even when a newer
 // local edit was made while the previous write was in flight.
 if(row&&row.revision>record.rev)receive(row)
 if(conflict)return
 if(!row&&!record.rev&&!record.data){
 const g=safeParse(localStorage.getItem(guest))?.data
 if(g&&valid(g)&&confirm('Скопировать гостевые тренировки в новый аккаунт?'))update(g)
 }
 mount()
 if(dirty&&record.data){
 const payload=record.data
 const q=record.rev?table().update({payload,revision:record.rev+1}).eq('owner',user.id).eq('revision',record.rev):table().insert({payload})
 const r=await q.select('revision').maybeSingle()
 if(r.error?.code==='23505'||!r.error&&!r.data){again=true;return}
 if(r.error)throw r.error
 record.rev=r.data.revision;dirty=record.data!==payload;persist();if(dirty)again=true
 if(!dirty)status('✓',true)
 }else status('')
 last=new Date().toLocaleString('ru-RU')
 }catch{
 status(navigator.onLine?'Ошибка синхронизации':'Офлайн')
 if(record.data)mount()
 else{screen('Нет связи','<p>Не удалось загрузить тренировки.</p><button>Повторить</button><button class=low>Выйти</button>');el('button').onclick=()=>{dialog.close();sync(true)};el('.low').onclick=async()=>{await api.auth.signOut({scope:'local'});location.reload()}}
 }finally{busy=false;if(again){again=false;setTimeout(sync,500)}}
}
async function openData(){
 scope=user?'climbglass:'+user.id:guest
 record=safeParse(localStorage.getItem(scope))
 if(!record&&db)record=await new Promise(ok=>{const r=db.transaction('copies').objectStore('copies').get(scope);r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)})
 record??={rev:0,data:null};dirty=!!record.dirty
 if(!user){mount();return}
 if(record.data)mount()
 api.channel('tracker-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'tracker_state',filter:'owner=eq.'+user.id},()=>sync()).subscribe()
 addEventListener('online',()=>sync());addEventListener('offline',()=>status('Офлайн'))
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
 setInterval(()=>{if(!document.hidden&&navigator.onLine)sync()},60000)
 sync()
}
window.vault={
 getItem(k){if(k===main&&record.data)return json(record.data);if(k===timer&&record.data?.timers)return json(record.data.timers);return user?null:localStorage.getItem(k)},
 setItem(k,v){
 if(k===main){const next=safeParse(v);if(next&&typeof next==='object')update({...next,timers:record.data?.timers||safeParse(this.getItem(timer),[])})}
 else if(k===timer){const next=safeParse(v);if(Array.isArray(next))update({...record.data,timers:next})}
 },
 check,profile,restore,
 async start(validate,render){
 valid=validate;boot=render
 navigator.serviceWorker?.register('./sw.js',{updateViaCache:'none'}).catch(()=>status('Офлайн недоступен'))
 db=await new Promise(ok=>{try{const r=indexedDB.open('climbglass-cache',1);r.onupgradeneeded=()=>r.result.createObjectStore('copies');r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>ok(null)}catch{ok(null)}})
 user=(await api?.auth.getSession())?.data.session?.user
 api?.auth.onAuthStateChange((event,session)=>{if(mounted&&session?.user.id!==user?.id){user=null;location.reload()}})
 if(user||localStorage.guestMode||localStorage.getItem(main)||localStorage.getItem(guest))openData();else login()
 }
}

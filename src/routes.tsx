import {Dock} from './dock'
import React from 'react'
import {Button,Tabs,Input} from './controls'

import {GlassLayer} from './components/liquid-glass/glass-layer'

const rowOptics={cursorLight:false,rim:0,light:0,reflection:0,caustic:0,shadow:0}
function HomeRow({children,...props}){
 return <button type="button" className="home-row" data-glass-host="" data-glass-tempo="quick" {...props}>
  <GlassLayer material="tinted" optics={rowOptics} pull={false}/>
  {children}
 </button>
}
const desktop=matchMedia('(min-width: 980px)')
const listen=fn=>{desktop.addEventListener('change',fn);return ()=>desktop.removeEventListener('change',fn)}
const sports={w1:'bolt',w2:'board',w3:'home',w4:'extra'}
const glyphs={
 home:'M3 10 12 3l9 7v11h-6v-8H9v8H3Z',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
 done:'M4 12l5 5L20 6',
 board:'M3 20 9 4h6l6 16z M9 4l6 16 M12 9h2 M8 15h1',
 extra:'M4 12h16 M4 8v8 M8 5v14 M16 5v14 M20 8v8',
 workouts:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
 studio:'m2 8 10-5 10 5-10 5z M3 12l9 5 9-5M3 16l9 5 9-5',
 timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 4V2m0 12 3-4m3-2 2-2',
 progress:'M3 3v18h18M7 16v-5m5 5V6m5 10V9',
 settings:'M9.6 2h4.8l.6 2.7 2 .98 2.6-.84 2.35 4.1-2.05 1.91v2.3l2.05 1.91-2.35 4.1-2.6-.84-2 .98-.6 2.7H9.6L9 19.3l-2-.98-2.6.84-2.35-4.1 2.05-1.91v-2.3L2.05 8.94l2.35-4.1 2.6.84 2-.98ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
 logo:'M2 19 10 4l4 7 3-4 5 12H2Zm5 0 5-9m-1 9 4-6'
}
export function Sign({name}){
 return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" aria-hidden="true"><path d={glyphs[name]}/></svg>
}
const destinations=[['home','Главная'],['studio','Программы'],['workouts','Тренировки'],['timer','Таймер'],['progress','Дневник']].map(([value,label])=>({value,label,icon:<Sign name={value}/>}))
// All paths and styles ship inline. Warm the shared renderer and the icon
// styles after paint without mounting any of the destination screens.
function WarmControls(){
 const [warm,setWarm]=React.useState(false)
 React.useEffect(()=>{
  let idle,stop
  const prepare=()=>{
   setWarm(true)
   stop=setTimeout(()=>setWarm(false),1200)
  }
  const frame=requestAnimationFrame(()=>{
   idle=window.requestIdleCallback?requestIdleCallback(prepare,{timeout:500}):setTimeout(prepare,32)
  })
  return ()=>{
   cancelAnimationFrame(frame)
   if(window.cancelIdleCallback)cancelIdleCallback(idle)
   else clearTimeout(idle)
   clearTimeout(stop)
  }
 },[])
 return warm?<div className="warm-controls" inert aria-hidden="true">
  <Button icon={<Sign name="timer"/>}>Старт</Button>
  {Object.keys(glyphs).map(name=><Sign key={name} name={name}/>)}
 </div>:null
}
export function Navigation({view,go,settings,reset}){
 const wide=React.useSyncExternalStore(listen,()=>desktop.matches)
 return <header className="route-nav">
  <WarmControls/>
  <button className="route-brand" onClick={()=>{go('home');window.scrollTo(0,0)}} aria-label="Главная"><Sign name="logo"/>Tracker</button>
  <nav aria-label="Навигация" onClickCapture={event=>{
    if(!event.target.closest('[role=radio][aria-checked=true]'))return
    reset()
    window.scrollTo({top:0,behavior:'instant'})
  }}>{!wide ? <Dock items={destinations} value={view==='builder'?'studio':view} onValueChange={go}/> : <Tabs key={String(wide)} orientation={wide?'vertical':'horizontal'} items={destinations} className="main-navigation" aria-label="Разделы" value={view==='builder'?'studio':view} onValueChange={go}/>}</nav>
  <Button className="tracker-settings-button" aria-label="Настройки" onClick={settings} icon={<Sign name="settings"/>}>{wide?'Настройки':null}</Button>
 </header>
}
const title=t=>t.title.replace(/^Тренировка \d+\.\s*/,'')
const label=(t,p)=>({done:'Выполнено',skipped:'Пропущено',rescheduled:'Перенесено'}[t.status]|| (p.started?'В процессе':t.optional?'По желанию':'По плану'))
// Nested contour lines follow the same asymmetric ridge.
export const Ridge=React.memo(function Ridge(){
 return <svg className="ridge" viewBox="0 0 420 340" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
 {Array.from({length:34},(_,i)=><path key={i} d="M0 -43 C40 -55 46 -20 36 8 S21 23 14 43 S-16 61 -33 42 S-25 16 -45 0 S-61 -25 -34 -27 S-16 -40 0 -43Z" transform={'translate('+(331-i*.98)+' '+(108+i*2.7)+') rotate('+(i*1.1-27)+') scale('+(0.26+i*.145)+' '+(.37+i*.19)+')'} fill="none" stroke="currentColor" opacity={i%5===0?.73:.45} strokeWidth={i%5===0?1.65:1} vectorEffect="non-scaling-stroke"/>)}
 <path d="M168 350Q204 305 287 289T347 217T297 148L331 108" stroke="currentColor" strokeWidth="2" fill="none" strokeDasharray="4 5"/>
 {[[287,289],[347,217],[297,148],[331,108]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i===3?8:5} fill="currentColor" stroke="var(--map)" strokeWidth="3"/>)}
 </svg>
})
const record=e=>[e.weight&&e.weight+' кг',e.edge&&e.edge+' мм',e.reps&&'Повторы: '+e.reps,e.note].filter(Boolean).join(' · ')
const normalize=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').trim()
export function Home({week,weeks,picker,open,go,stats,studio}){
 return <div className="launch animate-viewEnter">
  <div className="route-title"><h1>Главная</h1>{picker}</div>
  <HomeContent {...{week,weeks,open,go,stats,studio}}/>
 </div>
}
// The shared document timeline lets the compositor move both rails without
// a JS write per frame. Linear Bezier time gives exactly 3t² − 2t³.
export function slideWeek(node:HTMLElement,from:number,to:number){
 const transform=(x:number)=>'translate3d('+x+'px,0,0)'
 node.style.transform=transform(to)
 return node.animate([{transform:transform(from)},{transform:transform(to)}],{
  duration:340,easing:'cubic-bezier(.33333333,0,.66666667,1)'
 })
}

function WeekDeck({index,children}){
 const rail=React.useRef<HTMLDivElement>(null)
 const last=React.useRef(children)
 const touch=React.useRef(null)
 const [page,setPage]=React.useState({index,previous:null})
 if(index!==page.index)setPage({index,previous:{index:page.index,children:last.current}})
 React.useLayoutEffect(()=>{last.current=children})
 React.useLayoutEffect(()=>{
  if(!page.previous)return
  const finish=()=>setPage(current=>current===page?{index,previous:null}:current)
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return finish()
  const direction=Math.sign(index-page.previous.index)
  // Reuse the renderer's short motion guard. Keep existing textures and
  // CSS fills visible. Pointer/keyboard input can resume lighting immediately.
  const deck=rail.current
  const deadline=String(performance.now()+800)
  deck.dataset.dockSliding=deadline
  const nodes=Array.from(deck.children) as HTMLElement[]
  const width=rail.current.clientWidth+12
  const offsets=nodes.map(node=>new DOMMatrixReadOnly(getComputedStyle(node).transform).m41)
  const animations=nodes.map((node,i)=>slideWeek(node,
   i||node.style.transform?offsets[i]:direction*width,i?-direction*width:0))
  animations[1].onfinish=()=>{
   nodes[0].style.transform=''
   finish()
  }
  return ()=>{
   // Preserve the actual offsets on reversal. Let the last frame reach
   // the screen before resuming the expensive lighting pass.
   if(animations[1].playState!=='finished'){
    const positions=nodes.map(node=>getComputedStyle(node).transform)
    nodes.forEach((node,i)=>{node.style.transform=positions[i]})
   }
   animations.forEach(a=>a.cancel())
   requestAnimationFrame(()=>{
    if(deck.dataset.dockSliding===deadline)delete deck.dataset.dockSliding
   })
  }
 },[page])
 function end(event){
  const origin=touch.current
  touch.current=null
  if(!origin||event.touches.length)return
  const finger=event.changedTouches[0]
  const dx=finger.clientX-origin.clientX,dy=finger.clientY-origin.clientY
  if(Math.abs(dx)<Math.max(36,Math.abs(dy)*1.5))return
  const title=dx<0?'Следующая неделя':'Предыдущая неделя'
  rail.current.closest('.launch')?.querySelector<HTMLButtonElement>('button[title="'+title+'"]')?.click()
 }
 return <div ref={rail} className="week-deck"
  onTouchStart={e=>{touch.current=e.touches.length===1?e.touches[0]:null}}
  onTouchCancel={()=>{touch.current=null}} onTouchEnd={end}>
  <div key={index} data-week={index}>{children}</div>
  {page.previous&&<div key={page.previous.index} inert aria-hidden="true">{page.previous.children}</div>}
 </div>
}
function HomeContent({week,weeks,open,go,stats,studio}){
 const [query,search]=React.useState('')
 React.useLayoutEffect(()=>search(''),[week.id])
 const rows=week.workouts
 const history=React.useMemo(()=>{
  const map=new Map()
  for(const w of weeks.slice(0,weeks.indexOf(week)).reverse()){
   for(const t of w.workouts)for(const e of t.exercises){
    const key=JSON.stringify([title(t),normalize(e.name)]), text=record(e)
    if(text&&!map.has(key))map.set(key,{text,number:w.number})
   }
  }
  return map
 },[weeks,week])
 const entries=rows.flatMap(t=>t.exercises.map((e,i)=>({t,e,i,last:history.get(JSON.stringify([title(t),normalize(e.name)]))})))
 const term=normalize(query)
 const matches=entries.filter(({e,t})=>normalize(e.name+' '+title(t)).includes(term))
 const next=t=>t.exercises.findIndex(e=>!['skipped','rescheduled'].includes(e.status)&&!e.checks?.every(Boolean))
 const active=rows.filter(t=>t.status==='in_progress'&&stats(t).done>0&&next(t)>=0)
 function visit(t,i){
  open(t.id)
  if(i==null||i<0)return
  requestAnimationFrame(()=>{
   const row=document.querySelectorAll('.compact .reveal')[i]
   if(!row)return
   if(row.getAttribute('aria-expanded')!=='true')row.click()
   row.focus({preventScroll:true})
   requestAnimationFrame(()=>row.scrollIntoView({block:'center',behavior:'instant'}))
  })
 }
 function result({t,e,i,last}){
  return <HomeRow key={t.id+'-'+i} onClick={()=>visit(t,i)}>
   <strong>{e.name}</strong><small>{title(t)}</small>
   {last&&<span>Неделя {last.number} · {last.text}</span>}
  </HomeRow>
 }
 const saved=entries.filter(x=>x.last)
 const featured=active[0]??rows.find(t=>t.status==='in_progress'&&t.exercises.length)
 return <div className="launch-grid">
   <section>
    <WeekDeck index={weeks.indexOf(week)}>
    <h2>{active.length?'Продолжить тренировку':'Выбери тренировку'}</h2>
    {!rows.length&&<p>На этой неделе пока нет тренировок. Выбери готовую программу или создай свою.</p>}
    <div className="starts">
     {[...active,...rows.filter(t=>!active.includes(t))].map(t=>{
      const s=stats(t),resume=active.includes(t),i=next(t)
      return <HomeRow key={t.id} data-featured={t===featured} data-resume={resume} onClick={()=>visit(t,resume?i:null)}>
       {t===featured&&<Ridge/>}
       <span className="start-icon" data-sport={t.id}><Sign name={t.status==='done'?'done':t.id in sports?sports[t.id]:'workouts'}/></span>
       <span className="start-copy"><strong>{title(t)}</strong><small>{resume?s.done+' / '+s.total+' · '+t.exercises[i].name:t.status==='in_progress'?t.exercises.length+' упр.'+(t.optional?' · По желанию':''):label(t,s)}</small></span>
       <span className="start-next" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6"/></svg></span>
      </HomeRow>
     })}
    </div>
    </WeekDeck>
    <div className="launch-tools">
     <Button onClick={()=>go('studio')}>{studio.draft?'Черновик →':rows.length?'＋ Конструктор':'Выбрать программу'}</Button>
     <Button icon={<Sign name="timer"/>} onClick={()=>go('timer')}>Таймер</Button>
    </div>
   </section>
   <section className="finder">
    <h2>Быстрый доступ</h2>
    <Input type="search" aria-label="Найти упражнение недели" placeholder="Поиск по неделе" value={query} onValueChange={search} onKeyDown={ev=>{
     if(ev.key==='Escape')search('')
     if(ev.key==='Enter'&&term&&matches.length)visit(matches[0].t,matches[0].i)
    }}/>
    <div key={term?"results":"recent"} className="animate-viewEnter">{term?<div>{matches.map(result)}{!matches.length&&<p role="status">В этой неделе ничего не найдено</p>}</div>:<>
     {saved.length>0&&<><h3>Прошлые результаты и заметки</h3>{saved.map(result)}</>}
     {!saved.length&&<>{entries.length>0&&<h3>К упражнению</h3>}{entries.filter(({e})=>['strength','hang','repeater'].includes(e.type)||/висы|подтягивания|пресс/i.test(e.name)).slice(0,4).map(result)}</>}
     <Button onClick={()=>go('progress')}>Открыть дневник →</Button>
    </>}</div>
   </section>
 </div>
}
export function Session({week,item,stats,picker,tabs,go,children}){

 const [rows,summary]=React.Children.toArray(children)
 const next=item.exercises.findIndex(e=>!['skipped','rescheduled'].includes(e.status)&&!e.checks?.every(Boolean))
 return <div className="session animate-viewEnter">
  <aside className="session-rail">
   <div className="training-context switcher">{picker}</div>
   <div className="training-context pinned-picker">{tabs}</div>
   <div className="workout-overview" key={item.id}>
    <h1>{title(item)}</h1>{item.description&&<p>{item.description}</p>}
    <div className="meter">{item.exercises.map(e=><span key={e.id} data-ok={item.status==='done'||e.checks?.every(Boolean)} data-part={e.checks?.some(Boolean)}/>)}</div>
    <div className="spread"><span>{label(item,stats)} · {stats.done} из {stats.total}</span>
     <button onClick={()=>document.getElementById('workout-summary')?.scrollIntoView({block:'start'})}>К итогам ↓</button></div>
   </div>
   <button className="rail-action" onClick={()=>go('timer')}><Sign name="timer"/>Таймер</button>
   <button className="rail-action" onClick={()=>go('studio')}><Sign name="studio"/>Мои программы</button>
  </aside>
  <div className="session-content" key={week.id+item.id} data-next={next}>{rows}{summary}</div>
 </div>
}

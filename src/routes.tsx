import {Dock} from './dock'
import React from 'react'
import {Button,Tabs,Input,StudioIcon,WorkoutGlyph} from './controls'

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
const destinations=[['home','Главная'],['studio','Конструктор'],['workouts','Тренировки'],['timer','Таймер'],['progress','Дневник']].map(([value,label])=>({value,label,icon:<Sign name={value}/>}))
// Styles, SVGs and the New Liquid Glass engine ship inline. Warm just two
// common resting surfaces in the engine's bounded cache after first paint.
function PrimeControls(){
 const [warm,setWarm]=React.useState(false)
 React.useEffect(()=>{
  if (!matchMedia('(pointer:coarse) and (max-width:979px)').matches) return
  let idle,release
  const prime=()=>{
   if(document.hidden)return
   setWarm(true)
   release=setTimeout(()=>setWarm(false),650)
  }
  const paint=requestAnimationFrame(()=>{
   idle=window.requestIdleCallback?window.requestIdleCallback(prime):setTimeout(prime,180)
  })
  return ()=>{
   cancelAnimationFrame(paint)
   if(window.cancelIdleCallback)window.cancelIdleCallback(idle)
   else clearTimeout(idle)
   clearTimeout(release)
  }
 },[])
 return warm?<div inert aria-hidden="true" data-glass-skip="" className="control-primer">
  <Button className="prime-check">1</Button>
  <Button className="prime-clock" icon={<Sign name="timer"/>}/>
 </div>:null
}
function BackButton({ canBack, onBack }: { canBack?: boolean; onBack?: () => void }) {
 const [pulse, setPulse] = React.useState(0)
 return (
  <button
   type="button"
   className="route-back-button"
   aria-label="Назад"
   title="Назад"
   disabled={!canBack}
   data-pulsing={pulse > 0 ? 'true' : undefined}
   onClick={() => {
    if (!canBack) return
    setPulse((p) => p + 1)
    onBack?.()
   }}
  >
   {pulse > 0 && <span key={pulse} className="back-glass-ring" aria-hidden="true" />}
   <span className="back-glass-sheen" aria-hidden="true" />
   <svg key={'a-' + pulse} className="back-glass-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 18l-6-6 6-6" />
   </svg>
  </button>
 )
}
export function Navigation({view,go,settings,reset,canBack,onBack}){
 const wide=React.useSyncExternalStore(listen,()=>desktop.matches)
 return <header className="route-nav">
  <PrimeControls/>
  {!wide&&<BackButton canBack={canBack} onBack={onBack}/>}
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
// Varied topographic/geometric contour motifs so each workout card feels distinct.
function PatternSvg({ variant }: { variant: number }) {
  if (variant === 0)
    return (
      <>
        {Array.from({ length: 34 }, (_, i) => (
          <path
            key={i}
            d="M0 -43 C40 -55 46 -20 36 8 S21 23 14 43 S-16 61 -33 42 S-25 16 -45 0 S-61 -25 -34 -27 S-16 -40 0 -43Z"
            transform={'translate(' + (331 - i * 0.98) + ' ' + (108 + i * 2.7) + ') rotate(' + (i * 1.1 - 27) + ') scale(' + (0.26 + i * 0.145) + ' ' + (0.37 + i * 0.19) + ')'}
            opacity={i % 5 === 0 ? 0.73 : 0.45}
            strokeWidth={i % 5 === 0 ? 1.65 : 1}
          />
        ))}
        <path d="M168 350Q204 305 287 289T347 217T297 148L331 108" strokeWidth="2" strokeDasharray="4 5" />
        {[[287, 289], [347, 217], [297, 148], [331, 108]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i === 3 ? 8 : 5} fill="currentColor" stroke="var(--map)" strokeWidth="3" />
        ))}
      </>
    )
  if (variant === 1)
    return (
      <>
        {Array.from({ length: 18 }, (_, i) => {
          const y = -20 + i * 22
          return (
            <path
              key={i}
              d={`M90 ${y + 38} C165 ${y - 24}, 255 ${y + 52}, 330 ${y - 12} S410 ${y + 24}, 460 ${y - 18}`}
              opacity={i % 4 === 0 ? 0.75 : 0.42}
              strokeWidth={i % 4 === 0 ? 1.6 : 1}
            />
          )
        })}
        <path d="M210 340 C260 270, 310 220, 358 140 T400 40" strokeWidth="1.9" strokeDasharray="4 5" opacity="0.65" />
        <circle cx="358" cy="140" r="6" fill="currentColor" stroke="var(--map)" strokeWidth="2.5" />
      </>
    )
  if (variant === 2)
    return (
      <>
        {Array.from({ length: 14 }, (_, i) => {
          const dy = i * 16
          const dx = i * 9
          return (
            <path
              key={i}
              d={`M${120 + dx * 0.4} ${340 - dy * 0.15} L${245 - dx * 0.25} ${128 + dy * 0.8} L${292 + dx * 0.1} ${190 + dy * 0.65} L${352 - dx * 0.2} ${68 + dy * 0.9} L${450} ${225 + dy * 0.45}`}
              opacity={i % 3 === 0 ? 0.76 : 0.42}
              strokeWidth={i % 3 === 0 ? 1.65 : 1}
              strokeLinejoin="round"
            />
          )
        })}
      </>
    )
  if (variant === 3)
    return (
      <>
        {Array.from({ length: 16 }, (_, i) => {
          const rx = 26 + i * 19
          const ry = 22 + i * 15.5
          return (
            <ellipse
              key={i}
              cx={372 - i * 4.5}
              cy={168 + i * 3}
              rx={rx}
              ry={ry}
              transform={`rotate(${-18 + i * 1.6} ${372 - i * 4.5} ${168 + i * 3})`}
              opacity={i % 4 === 0 ? 0.76 : 0.42}
              strokeWidth={i % 4 === 0 ? 1.6 : 1}
            />
          )
        })}
        <circle cx="372" cy="168" r="5" fill="currentColor" stroke="var(--map)" strokeWidth="2.5" />
      </>
    )
  if (variant === 4)
    return (
      <>
        {Array.from({ length: 16 }, (_, i) => {
          const x = 148 + i * 19
          return (
            <path
              key={i}
              d={`M${x} -10 Q${x + 64} 88, ${x - 28} 176 T${x + 34} 355`}
              opacity={i % 4 === 0 ? 0.74 : 0.4}
              strokeWidth={i % 4 === 0 ? 1.65 : 1}
            />
          )
        })}
      </>
    )
  return (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const r = 48 + i * 24
        return (
          <path
            key={i}
            d={`M${430 - r} 350 A${r} ${r * 0.88} 0 0 1 430 ${350 - r * 0.88}`}
            opacity={i % 3 === 0 ? 0.76 : 0.42}
            strokeWidth={i % 3 === 0 ? 1.65 : 1}
          />
        )
      })}
      <path d="M250 326 Q315 245 390 210" strokeWidth="1.9" strokeDasharray="4 5" opacity="0.65" />
      <circle cx="390" cy="210" r="6" fill="currentColor" stroke="var(--map)" strokeWidth="2.5" />
    </>
  )
}

export const WorkoutPattern = React.memo(function WorkoutPattern({ variant = 0 }: { variant?: number }) {
  return (
    <svg className="ridge" viewBox="0 0 420 340" preserveAspectRatio="xMaxYMid slice" fill="none" stroke="currentColor" aria-hidden="true">
      <g vectorEffect="non-scaling-stroke">
        <PatternSvg variant={((variant % 6) + 6) % 6} />
      </g>
    </svg>
  )
})

export const Ridge = React.memo(function Ridge() {
  return <WorkoutPattern variant={0} />
})

function patternIndex(t: any, prev: number) {
  const fixed: Record<string, number> = { w1: 0, w2: 1, w3: 2, w4: 3 }
  let v = t.id in fixed ? fixed[t.id] : 0
  if (!(t.id in fixed)) {
    const key = String(t.id || '') + String(t.title || '')
    let h = 0
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0
    v = Math.abs(h) % 6
  }
  if (v === prev) v = (v + 1) % 6
  return v
}

const record=e=>[e.weight&&e.weight+' кг',e.edge&&e.edge+' мм',e.reps&&'Повторы: '+e.reps,e.note].filter(Boolean).join(' · ')
const normalize=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').trim()
export function Home({create,week,weeks,picker,open,openStudio,go,stats,studio}){
 return <div className="launch animate-viewEnter">
  <div className="route-title"><h1>Главная</h1>{picker}</div>
  <HomeContent key={week.id} {...{create,week,weeks,open,openStudio,go,stats,studio}}/>
 </div>
}
function HomeContent({create,week,weeks,open,openStudio,go,stats,studio}){
 const [query,search]=React.useState('')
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
 const ordered=[...active,...rows.filter(t=>!active.includes(t))]
 let prevPattern=-1
 const goStudioArea=(area)=>{if(openStudio)openStudio(area);else go('studio')}
 return <div className="launch-grid">
   <section>
    <h2>{active.length?'Продолжить тренировку':'Выбери тренировку'}</h2>
    {!rows.length&&<div className="empty-week-card stack">
     <p>На этой неделе пока нет тренировок. Выбери готовые, создай свою или собери программу.</p>
     <div className="empty-week-actions stack">
      <Button variant="filled" onClick={()=>goStudioArea('week')}>Выбрать тренировки</Button>
      <Button onClick={create}>Создать свою тренировку</Button>
      <Button onClick={()=>goStudioArea('programs')}>Составить программу</Button>
     </div>
    </div>}
    <div className="starts">
     {ordered.map(t=>{
      const s=stats(t),resume=active.includes(t),i=next(t)
      const isCustom=!(t.id in sports)
      const variant=patternIndex(t,prevPattern)
      prevPattern=variant
      return <HomeRow key={t.id} data-featured={resume} data-resume={resume} data-tone={isCustom?(t.tone??0):undefined} onClick={()=>visit(t,resume?i:null)}>
       <WorkoutPattern variant={variant}/>
       <span className="start-icon" data-sport={t.id} data-tone={isCustom?(t.tone??0):undefined}>{t.status==='done'?<Sign name="done"/>:t.id in sports?<Sign name={sports[t.id]}/>:t.icon?<WorkoutGlyph icon={t.icon} size={22}/>:<Sign name="workouts"/>}</span>
       <span className="start-copy"><strong>{title(t)}</strong><small>{resume?s.done+' / '+s.total+' · '+t.exercises[i].name:t.status==='in_progress'?t.exercises.length+' упр.'+(t.optional?' · По желанию':''):label(t,s)}</small></span>
       <span className="start-next" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6"/></svg></span>
      </HomeRow>
     })}
    </div>
    {rows.length>0&&<div className="launch-tools">
     <Button onClick={()=>go('studio')}>{studio.draft?'Черновик →':'＋ Конструктор'}</Button>
     <Button icon={<Sign name="timer"/>} onClick={()=>go('timer')}>Таймер</Button>
    </div>}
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
    <div className="meter">{item.exercises.map(e=><span key={e.id} data-ok={!!e.checks?.every(Boolean)} data-part={e.checks?.some(Boolean)}/>)}</div>
    <div className="spread"><span>{label(item,stats)} · {stats.done} из {stats.total}</span>
     <button onClick={()=>document.getElementById('workout-summary')?.scrollIntoView({block:'start'})}>К итогам ↓</button></div>
   </div>
   <button className="rail-action" onClick={()=>go('timer')}><Sign name="timer"/>Таймер</button>
   <button className="rail-action" onClick={()=>go('studio')}><Sign name="studio"/>Конструктор</button>
  </aside>
  <div className="session-content" key={week.id+item.id} data-next={next}>{rows}{summary}</div>
 </div>
}

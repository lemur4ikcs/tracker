import React from 'react'
import {Button,Tabs} from './controls'

const desktop=matchMedia('(min-width: 980px)')
const listen=fn=>{desktop.addEventListener('change',fn);return ()=>desktop.removeEventListener('change',fn)}
const glyphs={
 home:'M3 9 10 3l5 4 6-3v15l-6 2-6-4-6 3z M9 5v12m6-10v14',
 workouts:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
 studio:'m2 8 10-5 10 5-10 5z M3 12l9 5 9-5M3 16l9 5 9-5',
 timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 4V2m0 12 3-4m3-2 2-2',
 progress:'M3 3v18h18M7 16v-5m5 5V6m5 10V9',
 settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 logo:'M2 19 10 4l4 7 3-4 5 12H2Zm5 0 5-9m-1 9 4-6'
}
export function Sign({name}){
 return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" aria-hidden="true"><path d={glyphs[name]}/></svg>
}
const destinations=[['home','План'],['workouts','Занятие'],['studio','Программы'],['timer','Таймер'],['progress','Дневник']].map(([value,label])=>({value,label,icon:<Sign name={value}/>}))
export function Navigation({view,go,settings}){
 const wide=React.useSyncExternalStore(listen,()=>desktop.matches)
 return <header className="route-nav">
  <button className="route-brand" onClick={()=>{go('home');window.scrollTo(0,0)}} aria-label="Главная"><Sign name="logo"/>Трекер</button>
  <nav aria-label="Навигация"><Tabs key={String(wide)} orientation={wide?'vertical':'horizontal'} items={destinations} className="main-navigation" aria-label="Разделы" value={view==='builder'?'studio':view} onValueChange={go}/></nav>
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
export function Home({week,picker,open,go,stats,studio}){
 const rows=week.workouts, scores=rows.map(stats)
 const current=rows.find(t=>t.status==='in_progress'&&stats(t).started)||rows.find(t=>t.status==='in_progress')
 const done=rows.filter(t=>t.status==='done').length
 const remaining=current?.exercises.find(e=>e.status==='active'&&!e.checks?.every(Boolean))
 return <div className="atlas animate-viewEnter">
  <div className="route-title"><h1>План недели</h1>{picker}</div>
  <div className="atlas-grid">
   <div className="atlas-lead">
   <section className="hero summit">
    <Ridge/>
    <span className="eyebrow">{current?stats(current).started?'В процессе':'Дальше по плану':'Итоги недели'}</span>
    <h2>{current?title(current):'Неделя завершена'}</h2>
    <p>{current?(stats(current).started&&remaining?'Далее · '+remaining.name:current.exercises.length+' упр. · '+stats(current).total+' отметок'):'Выполнено '+done+' из '+rows.length}</p>
    <Button onClick={()=>current?open(current.id):go('progress')}>{current?stats(current).started?'Продолжить':'Начать занятие':'В дневник'}　↗</Button>
   </section>
   <div className="track-numbers">{[['Занятия',done+' / '+rows.length],['Отметки',scores.reduce((a,x)=>a+x.done,0)],['Упражнения',rows.reduce((n,t)=>n+t.exercises.length,0)]].map(([s,v])=><div key={s}><b>{v}</b><span>{s}</span></div>)}</div>
   </div>
   <section className="schedule">
    <div className="spread"><h2>Занятия</h2><button className="create-plan" onClick={()=>go('studio')}>{studio.draft?'Черновик →':'＋ Конструктор'}</button></div>
    <div className="roll">{rows.map((t,i)=><button key={t.id} onClick={()=>open(t.id)} data-current={current===t}>
     <span className="route-dot">{t.status==='done'?'✓':t.icon||String(i+1).padStart(2,'0')}</span>
     <span>{title(t)}<small>{label(t,scores[i])} · {t.exercises.length} упр.</small></span>
     <span className="route-score">{scores[i].started?scores[i].percent+'%':'↗'}</span>
    </button>)}</div>
    <button className="new-session" onClick={()=>go('studio')}>＋ Добавить из программ</button>
   </section>
  </div>
 </div>
}
export function Session({week,item,stats,picker,tabs,go,children}){
 const [switching,setSwitch]=React.useState(false)
 const [rows,summary]=React.Children.toArray(children)
 const next=item.exercises.findIndex(e=>!['skipped','rescheduled'].includes(e.status)&&!e.checks?.every(Boolean))
 return <div className="session animate-viewEnter">
  <aside className="session-rail">
   <div className="spread"><button className="back-plan" onClick={()=>go('home')}>‹　Неделя {week.number}</button>
   <button className="change-session" aria-expanded={switching} onClick={()=>setSwitch(!switching)}>{switching?'Скрыть':'Сменить'} {switching?'−':'＋'}</button></div>
   <div className="training-context switcher" hidden={!switching}>{switching&&<div className="animate-viewEnter">{picker}{tabs}<button className="builder-shortcut" onClick={()=>go('studio')}>Открыть программы →</button></div>}</div>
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

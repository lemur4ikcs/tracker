import React,{useState} from 'react'
import {Button,notify,AddMark} from './controls'

// Programs reference templates. Each application creates independent week records.
export const matchesPlan=(item,plan)=>item.planId===plan.id||item.id===plan.id
export function Planner({plans,weeks,week,data,patch,apply,arrows,create}){
 const programs=data.programs||[]
 const program=programs.find(p=>p.id===data.programId)
 const [preview,show]=useState(false)
 const first=weeks.some(w=>w.id===program?.firstWeek)?program.firstWeek:week.id
 const [policy,choose]=useState('')
 const edit=(fields)=>patch({programs:programs.map(p=>p===program?{...p,...fields}:p)})
 if(!program)return <>
  <section className="create-tools stack">
   <Button variant="filled" onClick={()=>{
    const id=crypto.randomUUID()
    patch({programId:id,programs:[...programs,{id,title:'',firstWeek:week.id,rows:[[],[]]}]})
   }}>Создать программу</Button>
   <small>Распредели тренировки по неделям. Расписание изменится только после подтверждения.</small>
  </section>
  {programs.map(p=><button key={p.id} className="weekly-session" onClick={()=>patch({programId:p.id})}>
   <span>{p.title||'Черновик'}<small>{p.rows.length} нед. · {p.rows.flat().length} тренировок</small></span><b>Открыть ›</b>
  </button>)}
 </>
 const rows=program.rows
 const index=weeks.findIndex(w=>w.id===first)
 const changeRow=(i,ids)=>edit({rows:rows.map((row,j)=>i===j?ids:row)})
 const targets=rows.map((ids,i)=>{
  const current=weeks[index+i]
  const items=ids.map(id=>plans.find(p=>p.id===id)).filter(Boolean)
  const pending=items.filter(p=>!current?.workouts.some(t=>matchesPlan(t,p)))
  return {current,items,pending,number:current?.number??weeks.at(-1).number+index+i-weeks.length+1}
 })
 const conflict=targets.some(t=>t.current?.workouts.length&&t.pending.length)
 const ready=!!program.title.trim()&&index>=0&&targets.every((t,i)=>t.items.length&&t.items.length===rows[i].length)
 const changes=targets.map(t=>policy==='skip'&&t.current?.workouts.length?[]:t.pending)
 const count=changes.flat().length
 if(preview)return <>
  <h1>Предпросмотр</h1>
  <h2>{program.title}</h2>
  {targets.map(({current,items,number,pending},i)=><section key={i} className="paper stack">
   <h3>Неделя {number}</h3>
   {!!current?.workouts.length&&<small>Уже в плане · {current.workouts.map(t=>t.title).join(', ')}</small>}
   {current?.workouts.some(t=>t.status==='done'||t.note||t.exercises.some(e=>e.note||e.checks?.some(Boolean)))&&
    <small>Есть записи. Отметки и заметки сохранятся.</small>}
   {items.map(t=><div key={t.id}>{t.title} · {!pending.includes(t)?'уже есть':changes[i].includes(t)?'добавить':'пропустить'}</div>)}
  </section>)}
  {conflict&&<fieldset className="paper stack"><legend>В некоторых неделях уже есть план</legend>
   <label><input type="radio" name="policy" checked={policy==='append'} onChange={()=>choose('append')}/> Добавить недостающие тренировки</label>
   <label><input type="radio" name="policy" checked={policy==='skip'} onChange={()=>choose('skip')}/> Пропустить занятые недели</label>
  </fieldset>}
  {!count&&<p role="status">Новых тренировок для добавления нет.</p>}
  <Button variant="filled" disabled={!ready||!count||(conflict&&!policy)} onClick={()=>{
    apply(index,changes)
    patch({programId:null})
    notify('Добавлено тренировок · '+count)
  }}>Применить программу · {count}</Button>
  <Button onClick={()=>show(false)}>Назад</Button>
 </>
 return <>
  <div className="line"><h1>Программа</h1><button className="link" onClick={()=>patch({programId:null})}>К программам</button></div>
  <label>Название программы<input maxLength={80} value={program.title} onChange={e=>edit({title:e.target.value})}/></label>
  <label>Начать с недели<select value={first} onChange={e=>edit({firstWeek:e.target.value})}>
   {weeks.map(w=><option key={w.id} value={w.id}>Неделя {w.number}</option>)}
  </select></label>
  <Button onClick={create}>Создать тренировку</Button>
  {!plans.length&&<small>Сначала собери тренировку. После сохранения вернёшься к этой программе.</small>}
  {rows.map((ids,i)=><section key={i} className="paper stack">
   <div className="line"><h3>Неделя {targets[i].number}</h3>
    {rows.length>1&&<div className="mini" role="group" aria-label={'Порядок недели '+targets[i].number}>
      {arrows(rows,i,rows=>edit({rows}))}
    </div>}
   </div>
   {plans.length>0&&!ids.length&&<small>Выбери тренировки в нужном порядке.</small>}
   {[...targets[i].items,...plans.filter(t=>!ids.includes(t.id))].map(t=>{
    const position=ids.indexOf(t.id)
    const included=position>=0
    return <div className="plan-row" key={t.id}>
     <button className="weekly-session" aria-pressed={included}
      onClick={()=>changeRow(i,included?ids.filter(id=>id!==t.id):[...ids,t.id])}>
      <span>{included&&<b>{position+1}. </b>}<span className="workout-mark" data-tone={t.tone}>{t.icon}</span> {t.title}</span>
      <AddMark selected={included}/>
     </button>
     {included&&ids.length>1&&<div className="mini" role="group" aria-label={'Порядок · '+t.title}>
      {arrows(ids,position,next=>changeRow(i,next))}
     </div>}
    </div>
   })}
   {rows.length>1&&<button className="link danger" onClick={()=>{
    if(!ids.length||confirm('Убрать неделю из программы? Расписание сохранится.'))edit({rows:rows.filter((_,j)=>j!==i)})
   }}>Убрать неделю</button>}
   {ids.length!==targets[i].items.length&&<button className="link" onClick={()=>edit({rows:rows.map((r,j)=>i===j?targets[i].items.map(t=>t.id):r)})}>Убрать ссылки на удалённые тренировки</button>}
  </section>)}
  <Button onClick={()=>edit({rows:[...rows,[]]})}>＋ Ещё неделя</Button>
  <small>Сохранено автоматически. {ready?'Расписание изменится только после применения.':'Укажи название и выбери тренировки для каждой недели.'}</small>
  <Button onClick={()=>{patch({programId:null});notify('Программа сохранена')}} disabled={!program.title.trim()}>Сохранить программу</Button>
  <Button variant="filled" disabled={!ready} onClick={()=>{choose('');show(true);window.scrollTo(0,0)}}>Предпросмотр</Button>
  <button className="link danger" onClick={()=>{if(confirm('Удалить программу? Расписание сохранится.'))patch({programId:null,programs:programs.filter(p=>p!==program)})}}>Удалить программу</button>
 </>
}

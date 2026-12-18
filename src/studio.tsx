import React, { useState, useRef } from 'react'
import { Button, notify, Tabs, WeekButton, DeleteControl, AddMark } from './controls'

import {Planner,matchesPlan} from './planner'
const tones=['Голубой','Зелёный','Янтарный','Фиолетовый','Розовый','Бирюзовый']
const recorded=e=>e.checks?.some(Boolean)||e.note||e.weight||e.edge||e.reps||e.pullSets?.some(x=>Object.values(x).some(Boolean))||['skipped','rescheduled'].includes(e.status)
const uid = () =>
  crypto.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2)
const types = {
  block: 'Отметка',
  strength: 'Подходы и повторения',
  hang: 'Время',
  repeater: 'Интервалы',
}
const icons = ['◈', '◎', '△', '✦', '◉', '☆', '◇', '✳︎', '♡', '⚡︎', '∞', '✚', '◒', '☀︎', '↑', '↔︎', '◷', '≋']
const fresh = () => ({
  id: 'w-' + uid(),
  title: '',
  icon: icons[0],tone:0,
  description: '',
  exercises: [],
  groups: [],
})
const duplicate = (e) => ({ ...e, id: uid() })
const copy = (t) => ({
  ...fresh(),
  title: t.title + ' · копия',
  description: t.description || '',
  icon: t.icon || icons[0],tone:t.tone??0,
  groups: t.groups || [],
  exercises: t.exercises.map(duplicate),
})
export const emptyStudio = () => ({ plans: [], library: [], draft: null })
const move = (a, i, j) => {
  let b = a.slice()
  b.splice(j, 0, ...b.splice(i, 1))
  return b
}
function dose(e) {
  const extra = [
    e.minutes && e.minutes + ' мин',
    e.load && e.load + ' кг',
    e.breakSec && 'отдых ' + e.breakSec + ' с',
  ].filter(Boolean)
  const work = e.seconds ? e.seconds + ' с' : ''
  const body =
    e.type === 'repeater'
      ? (e.series || 2) +
        ' × ' +
        (e.sets || 5) +
        ' · ' +
        (e.seconds || 7) +
        '/' +
        (e.pauseSec ?? 3) +
        ' с'
      : e.type === 'block'
        ? ''
        : e.type === 'hang'
          ? (e.sets || 1) + ' × ' + (work || 'вис')
          : e.target
            ? e.sets + ' × ' + e.target
            : e.sets
              ? e.sets + ' подх.'
              : ''
  return [body, ...extra].filter(Boolean).join(' · ')
}
const head = (s) => s?.replace(/^Тренировка \d+\.\s*/, '')
export const Compact = React.memo(function Compact({
  entry,
  B,
  status,
  actions,
  w,
  Row,
  group,
  ...rest
}: any) {
  const [open, set] = useState(false),
    [mounted, show] = useState(false)
  React.useEffect(()=>{
    if(!mounted||open)return
    const release=setTimeout(()=>show(false),350)
    return ()=>clearTimeout(release)
  },[mounted,open])
  const done = status === 'done' || (entry.checks?.length && entry.checks.every(Boolean))
  const count = entry.checks?.filter(Boolean).length
  const hint = dose(entry)
  return (
    <div className="compact">
      {group && <h3>{group}</h3>}
      <div className="brief">
        <Button
          aria-label={'Отметить ' + entry.name}
          aria-pressed={!!done}
          disabled={
            status !== 'done' &&
            ['skipped', 'rescheduled'].includes(entry.status)
          }
          className={
            'check-control ' +
            (w === entry.id + '-all' ? 'animate-springPop' : '')
          }
          onClick={() => actions.sd(entry.id, 'all')}
        >
          {done ? '✓' : B + 1}
        </Button>
        <button
          className="reveal"
          aria-expanded={open}
          onClick={() => {
            show(true)
            set(!open)
          }}
        >
          <span>
            <strong style={{ textDecoration: done ? 'line-through' : 'none' }}>
              {entry.name}
            </strong>
            {(hint || (count > 0 && !done)) && (
              <small>
                {hint}
                {count > 0 && !done
                  ? ' · ' + count + '/' + entry.checks.length
                  : ''}
              </small>
            )}
          </span>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M3 6l5 5 5-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            />
          </svg>
        </button>
      </div>
      <div
        className="unfold"
        data-open={open}
        inert={!open}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName==='grid-template-rows' && !open) show(false)
        }}
      >
        <div>
          {mounted && (
            <>
              {entry.instruction && <p>{entry.instruction}</p>}
              <Row {...{ entry, B, status, actions, w, ...rest }} />
            </>
          )}
        </div>
      </div>
    </div>
  )
})
function Field({ label, value, on, type = 'text', max = 180, min = 1 }: any) {
  return (
    <label>
      {label}
      <input
        type={type}
        {...(type === 'number' ? { min, max } : { maxLength: max })}
        value={value ?? ''}
        onChange={(e) =>
          on(
            type === 'number' && e.target.value !== ''
              ? Number(e.target.value)
              : e.target.value,
          )
        }
      />
    </label>
  )
}
function Pick({ label, value, options, on }: any) {
  if(options===types || label==='Фильтр'){
    const choices=Object.entries(options).map(([id,label])=>({id,number:'option-'+id,label}))
    return <div className="load-field">{label}
      <WeekButton label={label} number={'option-'+value} weeks={choices} choose={i=>on(choices[i].id)}><span>{options[value]} ▾</span></WeekButton>
    </div>
  }
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => on(e.target.value)}
      >
        {Object.entries<string>(options).map(([v, s]) => (
          <option key={v} value={v}>
            {s}
          </option>
        ))}
      </select>
    </label>
  )
}
function Exercise({ e, save, cancel, update }) {
  const field = (k, label, max?, min?) => (
    <Field
      label={label}
      value={e[k]}
      type={max ? 'number' : 'text'}
      max={max}
      min={min}
      on={(v) => update({ ...e, [k]: v })}
    />
  )
  const timed = ['hang', 'repeater'].includes(e.type)
  function submit(ev) {
    ev.preventDefault()
    if (!ev.currentTarget.closest('form').reportValidity()) return
    if (!e.name.trim()) return notify('Укажи название упражнения')
    if (e.videoUrl && !/^https?:\/\/[^\s]+$/i.test(e.videoUrl))
      return notify('Проверь ссылку на видео')
    const x = {
      ...e,
      name: e.name.trim(),
      metrics:
        e.type === 'block'
          ? []
          : timed
            ? (e.metrics?.includes('edge') ? ['weight', 'edge'] : ['weight'])
            : ['weight', 'reps'],
      sets: e.type === 'block' ? 1 : e.sets || 1,
      series: e.type === 'repeater' ? e.series || 1 : 1,
    }
    if (e.type !== 'block') delete x.minutes
    if (timed) x.seconds = e.seconds || (e.type === 'hang' ? 10 : 7)
    if (e.type === 'repeater' && e.pauseSec === '') x.pauseSec = 3
    if (!timed) {
      delete x.seconds
      delete x.pauseSec
    }
    if (e.type === 'hang') delete x.pauseSec
    if (e.type !== 'strength') delete x.target
    if (e.type === 'block') {
      delete x.load
      delete x.breakSec
    }
    save(x)
  }
  return (
    <form className="stack paper" onSubmit={submit}>
      {field('name', 'Название упражнения')}
      <Pick
        label="Тип нагрузки"
        options={types}
        value={e.type}
        on={(type) =>
          update({
            ...e,
            type,
            sets: type === 'block' ? 1 : 3,
            series: type === 'repeater' ? 2 : 1,
            seconds: 10,
            pauseSec: 3,
          })
        }
      />
      <div className="fields">
        {e.type === 'block' && field('minutes', 'Время, мин', 1440)}
        {e.type !== 'block' &&
          field(
            'sets',
            e.type === 'repeater' ? 'Повторов в серии' : 'Подходы',
            12,
          )}
        {e.type === 'strength' && field('target', 'Повторения, напр. 4–6')}
        {timed && field('seconds', 'Работа, с', 120)}
        {e.type === 'repeater' && field('pauseSec', 'Пауза, с', 60, 0)}
        {e.type === 'repeater' && field('series', 'Серии', 8)}
        {e.type !== 'block' && field('breakSec', 'Отдых, с', 600, 5)}
        {e.type !== 'block' && field('load', 'Вес, кг')}
      </div>
      {field('category', 'Категория')}
      {field('description', 'Описание')}
      {field('videoUrl', 'Ссылка на видео')}
      {field('instruction', 'Заметка к заданию')}
      <div className="tools">
        <Button onClick={submit} variant="filled">
          Готово
        </Button>
        <Button onClick={cancel}>Отмена</Button>
      </div>
    </form>
  )
}
export function Studio({ rootVisit, weeks, updateWeek, instantiate, apply, data, set, standard, week, picker, add, go, open, stats }) {
  const { plans, library, draft: d } = data
  const [area,areaTo]=useState(data.programId&&!rootVisit?'programs':data.exerciseDraft&&!rootVisit?'exercises':'workouts')
  const [section,sectionTo]=useState('mine')
  const [term,searchPlans]=useState('')
  const [mode, view] = useState(data.programId&&!rootVisit?'program':data.exerciseDraft&&!rootVisit?'standalone':d && !rootVisit ? 'edit' : 'list'),
    [query, find] = useState(''),
    [category, filter] = useState(''),
    [chosen, select] = useState<any[]>([]),
    [groupName, name] = useState('')
  const drag = useRef<any>(null)
  const patch = (p) => set((prev) => ({ ...prev, ...p }))
  function screen(v) {
    view(v)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function begin(t) {
    areaTo('workouts')
    const pending=[d,...(data.drafts||[])].filter(Boolean)
    patch({draft:structuredClone(pending.find(x=>x.id===t.id)||t),drafts:pending.filter(x=>x.id!==t.id),programId:null})
    screen('edit')
  }
  React.useEffect(()=>{if(rootVisit==='create')begin(fresh())},[])
  function oneWeek(w){
    const existing=[d,...(data.drafts||[])].find(x=>x?.localWeek===week.id&&x.localItem===w.id)
    begin(existing||{...structuredClone(w),id:'w-'+uid(),localWeek:week.id,localItem:w.id})
  }
  const change = (p) => patch({ draft: { ...d, ...p } })
  const list = d?.exercises || [],
    groups = d?.groups || []
  const rows = (exercises) => change({ exercises })
  function insert(items, more = {}) {
    const a = list.slice()
    a.splice(d.at ?? list.length, 0, ...items.map(duplicate))
    patch({ ...more, draft: { ...d, exercises: a, edit: null, at: null } })
    select([])
    screen('edit')
    requestAnimationFrame(() =>
      document
        .querySelector('[data-place="'+(d.at??list.length)+'"]')
        ?.scrollIntoView({ block: 'center' }),
    )
  }
  function choose(at) {
    change({ at })
    find('')
    filter('@')
    select([])
    screen('library')
  }
  const deferredQuery=React.useDeferredValue(query.trim().toLowerCase())
  const pool = React.useMemo(() => {
    const seen = new Set()
    return [...library, ...standard.flatMap((t) => t.exercises)].filter((e) => {
      const key = JSON.stringify([
        e.name.trim().toLowerCase(),
        e.type,
        e.videoUrl,
        e.description,
        e.category,
        e.instruction,
        dose(e),
      ])
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [library, standard])
  const group = (old, next) => {
    next = next?.trim()
    if (next && groups.includes(next)) return
    change({
      groups: groups.flatMap((g) => (g === old ? (next ? [next] : []) : [g])),
      exercises: list.map((e) =>
        e.group === old ? { ...e, group: next || '' } : e,
      ),
    })
  }
  function save() {
    if (!d.title.trim() || !list.length)
      return notify('Добавь название и упражнения')
    const plan = {
      ...d,
      title: d.title.trim(),
      shortTitle: d.title.trim(),
      edit: null,
      at: null,
    }
    delete plan.returnProgram
    if(d.localWeek){
      const target=weeks.find(w=>w.id===d.localWeek)
      const old=target?.workouts.find(t=>t.id===d.localItem)
      if(!old)return notify('Тренировка удалена. Черновик сохранён.')
      const next=instantiate(plan)
      const previous=new Map(old.exercises.map(e=>[e.id,e]))
      for(const e of old.exercises){
        const updated=next.exercises.find(n=>n.id===e.id)
        if((recorded(e)||old.status==='done')&&(!updated||e.type!==updated.type||updated.checks.length!==e.checks.length))
          return notify('Сохрани отмеченные упражнения и число подходов. Для нового состава создай копию.')
      }
      const exercises=next.exercises.map(e=>{
        const before=previous.get(e.id)
        if(!before)return e
        const result={...e,checks:e.checks.map((_,i)=>!!before.checks?.[i])}
        for(const key of ['note','weight','edge','reps','status','pullSets'])if(key in before)result[key]=before[key]
        return result
      })
      const item={...old,title:plan.title,shortTitle:plan.title,icon:d.icon,tone:d.tone,description:d.description,groups,exercises}
      updateWeek(target.id,target.workouts.map(w=>w===old?item:w))
      patch({draft:null});screen('list');notify('Изменена только неделя '+target.number)
      return
    }
    patch({
      plans: plans.some((p) => p.id === d.id)
        ? plans.map((p) => (p.id === d.id ? plan : p))
        : [...plans, plan],
      draft: null,
      programId:d.returnProgram||null,
    })
    sectionTo('mine'); searchPlans('')
    if(d.returnProgram){areaTo('programs');screen('program')}
    else screen('list')
    notify('Тренировка сохранена')
  }
  function arrows(a, i, put) {
    return (
      <>
        <button
          disabled={!i}
          aria-label="Выше"
          onClick={() => put(move(a, i, i - 1))}
        >
          ↑
        </button>
        <button
          disabled={i === a.length - 1}
          aria-label="Ниже"
          onClick={() => put(move(a, i, i + 1))}
        >
          ↓
        </button>
      </>
    )
  }
  function finish() {
    const r = drag.current
    if (!r) return
    drag.current = null
    if (r.i !== r.to) {
      const area = document.querySelectorAll<HTMLElement>('.studio .item')
      const from = area[r.i]?.getBoundingClientRect().top
      rows(move(list, r.i, r.to))
      if (from != null && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        requestAnimationFrame(() => {
          const item = area[r.i]
          if (!item?.isConnected) return
          const dy = Math.max(-120,Math.min(120,from-item.getBoundingClientRect().top))
          item.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'})
        })
    }
    document
      .querySelectorAll('.drop-here')
      .forEach((x) => x.classList.remove('drop-here'))
  }
  const q=term.trim().toLowerCase()
  const matches=(t)=>[t.title,t.description,...t.exercises.map(e=>e.name)].join(' ').toLowerCase().includes(q)
  function showSession(w){
    open(w.id)
    if(w.status==='done'){
      requestAnimationFrame(()=>document.getElementById('workout-summary')?.scrollIntoView({block:'start'}))
    }else if(stats(w).done){
      requestAnimationFrame(()=>{
        const next=document.querySelector<HTMLElement>('.session-content')?.dataset.next
        if(next&&Number(next)>=0)document.querySelectorAll<HTMLButtonElement>('.compact .reveal')[Number(next)]?.scrollIntoView({block:'center'})
      })
    }
  }
  function workoutCard(t) {
    const current=week.workouts.find(w=>w.planId===t.id||w.id===t.id)
    const progress=current&&stats(current)
    const action=!current?'Добавить и начать':current.status==='done'?'Посмотреть итоги':progress.started?'Продолжить':'Начать'
    return <article className="program-card" key={t.id}>
      <h3>{head(t.title)}</h3>
      <details className="preview-plan">
        <summary>Упражнения · {t.exercises.length}</summary>
        {t.description&&<p>{t.description}</p>}
        {t.exercises.map((e,i)=><div key={e.id}>{i+1}. {e.name}<small>{dose(e)}</small></div>)}
      </details>
      <div className="program-choices">
        <Button variant="filled" onClick={()=>current?showSession(current):add(t)}>{action}</Button>
        <Button onClick={()=>begin(copy(t))}>Создать копию</Button>
      </div>
    </article>
  }
  const exercises = <>
    <section className="create-tools stack">
      <Button variant="filled" onClick={()=>{
        if(!data.exerciseDraft)patch({exerciseDraft:{id:uid(),type:'block',sets:1,name:''}})
        screen('standalone')
      }}>{data.exerciseDraft?'Продолжить упражнение':'Создать упражнение'}</Button>
      {!library.length&&<small>Сохрани упражнение, чтобы добавить его в любую тренировку.</small>}
    </section>
    {library.map(e=><section key={e.id} className="paper stack">
      <h3>{e.name}</h3>
      <small>{[types[e.type],dose(e)].filter(Boolean).join(' · ')}</small>
      {e.description&&<p>{e.description}</p>}
      <Button onClick={()=>{
        if(data.exerciseDraft&&data.exerciseDraft.id!==e.id)return notify('Сначала закончи черновик упражнения')
        patch({exerciseDraft:data.exerciseDraft||structuredClone(e)})
        screen('standalone')
      }}>Изменить упражнение</Button>
    </section>)}
  </>
  const menu = (
    <>
      <section className="create-tools stack">
        <Button variant="filled" onClick={()=>begin(fresh())}>Создать тренировку</Button>
        {[d,...(data.drafts||[])].filter(Boolean).map(t=><button key={t.id} className="link" onClick={()=>begin(t)}>
          Продолжить черновик · {t.title||'Без названия'}{t.localWeek?' · неделя '+weeks.find(w=>w.id===t.localWeek)?.number:''}
        </button>)}
      </section>
      {!!week.workouts.length&&<details className="paper week-order" open>
        <summary>Тренировки недели · {week.workouts.length}</summary>
        {week.workouts.map((w,i)=><div key={w.id}>
          <button className="weekly-session" onClick={()=>showSession(w)}>
           <span>{head(w.title)}<small>{w.exercises.length} упр.</small></span>
           <b>{w.status==='done'?'Итоги':stats(w).started?'Продолжить':'Начать'} ›</b>
          </button>
          <div className="mini">
           {arrows(week.workouts,i,rows=>updateWeek(week.id,rows))}
           <button className="link" onClick={()=>oneWeek(w)}>Изменить только эту неделю</button>
          </div>
        </div>)}
      </details>}
      <h2>Шаблоны тренировок</h2>
      <Tabs className="shelf-tabs" aria-label="Источник тренировок" value={section} onValueChange={v=>{sectionTo(v);searchPlans('')}} items={[{value:'mine',label:'Мои · '+plans.length},{value:'base',label:'Готовые · '+standard.length}]}/>
      {(section==='mine'?plans:standard).length>4&&<input type="search" aria-label="Найти тренировку" value={term} onChange={ev=>searchPlans(ev.target.value)} placeholder="Название или упражнение"/>}
      {section==='mine'&&!plans.length&&<div className="start-plan">
        <p>Сохранённые тренировки можно добавлять в разные недели и программы.</p>
      </div>}
      {q&&!(section==='mine'?plans:standard).some(matches)&&<p role="status">Таких тренировок нет</p>}
      {section==='mine'&&plans.map((t, i) => matches(t)&&(
        <section className="paper stack" key={t.id}>
          <h3>
            {t.icon}　{t.title}
          </h3>
          <details className="preview-plan"><summary>{t.exercises.length} упр. · Посмотреть состав</summary>
          {t.description&&<p>{t.description}</p>}{t.exercises.map((e,j)=><div key={e.id}>{j+1}. {e.name}<small>{dose(e)}</small></div>)}</details>
          <div className="tools">
            <Button variant="filled" onClick={() => {const found=week.workouts.find(w=>matchesPlan(w,t));found?open(found.id):add(t)}}>
              {week.workouts.some(w=>matchesPlan(w,t))?'Открыть в неделе':'В неделю '+week.number}
            </Button>
            <Button onClick={() => begin(t)}>Изменить</Button>
          </div>
          <div className="mini">
            {arrows(plans, i, (plans) => patch({ plans }))}
            <button onClick={() => begin(copy(t))}>Дублировать</button>
            <DeleteControl number={t.id} plan={t.title} onDelete={()=>patch({plans:plans.filter(x=>x.id!==t.id)})}/>
          </div>
        </section>
      ))}
      {section==='base'&&<div className="program-grid">{standard.filter(matches).map(workoutCard)}</div>}

    </>
  )
  const catalog = mode === 'library' && (
    <>
      <div className="line"><h1>Библиотека</h1><small>{pool.length} упр.</small></div>
      <Button
        onClick={() => {
          change({ edit: { id: uid(), type: 'block', name: '', sets: 1 } })
          screen('edit')
        }}
      >
        ＋ Своё упражнение
      </Button>
      <div className="filters"><Field label="Поиск" value={query} on={find} />
      <Pick
        label="Фильтр"
        value={category}
        on={filter}
        options={{
          '': 'Все',
          '@': 'Свои',
          ...Object.fromEntries(
            pool
              .map((e) => e.category || types[e.type] || 'Другое')
              .map((c) => [c, c]),
          ),
        }}
      />
      </div>
      <div className="tools sticky-add">
        <Button
          variant="filled"
          disabled={!chosen.length}
          onClick={() => insert(chosen)}
        >
          Добавить · {chosen.length}
        </Button>
        <Button onClick={() => screen('edit')}>Назад</Button>
      </div>
      <section className="paper roll">
        {pool
          .filter(
            (e) =>
              (!category ||
                (category === '@'
                  ? library.includes(e)
                  : category === (e.category || types[e.type] || 'Другое'))) &&
              e.name.toLowerCase().includes(deferredQuery),
          )
          .map((e) => (
            <button
              key={e.id}
              aria-pressed={chosen.includes(e)}
              onClick={() =>
                select(
                  chosen.includes(e)
                    ? chosen.filter((x) => x !== e)
                    : [...chosen, e],
                )
              }
            >
              <span>
                {e.name}
                <small>{dose(e) || e.description || types[e.type]}</small>
              </span>
              <AddMark selected={chosen.includes(e)}/>
            </button>
          ))}
        <p className="empty">Ничего не найдено</p>
      </section>
    </>
  )
  const editor =
    d &&
    mode === 'edit' &&
    (d.edit ? (
      <>
        <h1>
          {list.some((x) => x.id === d.edit.id)
            ? 'Параметры'
            : 'Своё упражнение'}
        </h1>
        <Exercise
          e={d.edit}
          update={(edit) => change({ edit })}
          cancel={() => change({ edit: null })}
          save={(x) => {
            if (list.some((e) => e.id === x.id))
              change({
                edit: null,
                exercises: list.map((e) => (e.id === x.id ? x : e)),
              })
            else insert([x], { library: [...library, x] })
          }}
        />
      </>
    ) : (
      <>
        <div className="line">
          <h1>
            {plans.some((p) => p.id === d.id)
              ? 'Редактирование'
              : 'Новая тренировка'}
          </h1>
          <button className="link" onClick={() => screen('list')}>
            К списку
          </button>
        </div>
        <div className="compose">
        <div className="paper stack meta">
          <Field
            label="Название тренировки"
            value={d.title}
            on={(title) => change({ title })}
            max={64}
          />
          <div className="line"><strong>Значок и цвет</strong><span className="workout-mark" data-tone={d.tone??0}>{d.icon}</span></div>
          <div className="mini" role="group" aria-label="Значок тренировки">
            {icons.map((icon, i) => (
              <button
                key={icon}
                aria-label={'Значок ' + (i + 1)}
                aria-pressed={d.icon === icon}
                onClick={() => change({ icon })}
              >
                {icon}
              </button>
            ))}
          </div>
          <div className="mini palette" role="group" aria-label="Цвет тренировки">
            {tones.map((tone,i)=><button key={tone} data-tone={i} aria-label={tone} aria-pressed={(d.tone??0)===i} onClick={()=>change({tone:i})}><span>{(d.tone??0)===i?'✓':''}</span></button>)}
          </div>
          <small>{d.localWeek?'Изменения только для недели '+weeks.find(w=>w.id===d.localWeek)?.number:'Черновик сохраняется автоматически'}</small>
          <Field
            label="Описание"
            value={d.description}
            on={(description) => change({ description })}
          />
          <details>
            <summary>Этапы тренировки · {groups.length}</summary>
            {groups.map((g) => (
              <div key={g} className="mini">
                {g}
                <button
                  onClick={() => {
                    const s = prompt('Новое название', g)
                    if (s?.trim()) group(g, s)
                  }}
                >
                  Изменить
                </button>
                <button
                  onClick={() =>
                    confirm('Убрать этап и оставить упражнения?') &&
                    group(g, '')
                  }
                >
                  Убрать
                </button>
              </div>
            ))}
            <Field label="Название этапа" value={groupName} on={name} />
            <button
              className="link"
              onClick={() => {
                if (groupName.trim() && !groups.includes(groupName.trim())) {
                  change({ groups: [...groups, groupName.trim()] })
                  name('')
                }
              }}
            >
              ＋ Добавить этап
            </button>
          </details>
        </div>
        <div className="arrange">
        <div className="line"><h2>Упражнения · {list.length}</h2>
        <Button onClick={()=>choose(list.length)}>＋ Добавить упражнение</Button></div>
        {!list.length&&<button className="empty-plan" onClick={()=>choose(0)}>Открыть библиотеку или создать своё упражнение →</button>}
        {list.map((e, i) => (
          <section className="paper item" data-place={i} key={e.id}>
            <div className="line">
              <button
                className="drag"
                aria-label="Перетащить"
                onPointerDown={(ev) => {
                  ev.currentTarget.setPointerCapture(ev.pointerId)
                  drag.current = { i, to: i }
                }}
                onPointerMove={(ev) => {
                  if (!drag.current) return
                  const y = ev.clientY
                  if (y < 90 || y > innerHeight - 100)
                    window.scrollBy(0, y < 90 ? -14 : 14)
                  const target = document
                    .elementFromPoint(ev.clientX, y)
                    ?.closest('[data-place]')
                  if (target && !target.classList.contains('drop-here')) {
                    document
                      .querySelector('.drop-here')
                      ?.classList.remove('drop-here')
                    target.classList.add('drop-here')
                    drag.current.to = Number(target.dataset.place)
                  }
                }}
                onPointerUp={finish}
                onPointerCancel={() => {
                  drag.current = null
                  document
                    .querySelector('.drop-here')
                    ?.classList.remove('drop-here')
                }}
              >
                ⠿
              </button>
              <button
                className="itemtitle"
                onClick={() => {
                  change({ edit: e })
                  screen('edit')
                }}
              >
                {e.name}
                <small>{dose(e) || 'Настроить'} ›</small>
              </button>
            </div>
            {!!groups.length && (
              <Pick
                label="Этап"
                value={e.group || ''}
                options={{
                  '': 'Без этапа',
                  ...Object.fromEntries(groups.map((g) => [g, g])),
                }}
                on={(group) =>
                  rows(list.map((x) => (x === e ? { ...x, group } : x)))
                }
              />
            )}
            <div className="mini">
              {arrows(list, i, rows)}
              <Button className="insert-exercise" onClick={() => choose(i + 1)} aria-label="Вставить ниже">＋</Button>
              <button
                onClick={() =>
                  rows([
                    ...list.slice(0, i + 1),
                    duplicate(e),
                    ...list.slice(i + 1),
                  ])
                }
              >
                Копия
              </button>
              <button
                className="danger"
                onClick={() =>
                  confirm('Убрать упражнение?') &&
                  rows(list.filter((x) => x !== e))
                }
              >
                Убрать
              </button>
            </div>
          </section>
        ))}
        </div></div>
        <div className="tools compose-actions">
          <Button variant="filled" onClick={save}>
            Сохранить
          </Button>
          <Button onClick={() => screen('preview')}>Просмотр</Button>
        </div>
        <button
          className="link danger"
          onClick={() => {
            if (confirm('Удалить черновик?')) {
              patch({ draft: null })
              screen('list')
            }
          }}
        >
          Удалить черновик
        </button>
      </>
    ))
  const listing=mode==='list'||(mode==='program'&&!data.programId)
  const existing=library.some(e=>e.id===data.exerciseDraft?.id)
  return (
    <div
      key={listing?'list':mode+(d?.edit?.id||'')}
      className="studio stack animate-viewEnter" data-mode={listing?'list':d?.edit&&mode==='edit'?'exercise':mode}
    >
      {listing&&<>
        <div className="line"><h1>Конструктор</h1>{picker}</div>
        <Tabs className="builder-tabs" aria-label="Конструктор" value={area}
          items={[{value:'exercises',label:'Упражнения'},{value:'workouts',label:'Тренировки'},{value:'programs',label:'Программы'}]}
          onValueChange={next=>{
            areaTo(next)
            if(next==='programs')patch({programId:null})
            screen(next==='programs'?'program':'list')
          }}/>
      </>}
      {mode==='program'?<Planner {...{plans,weeks,week,data,patch,apply,arrows}}
        create={()=>begin({...fresh(),returnProgram:data.programId})}/>:
       mode==='standalone'&&data.exerciseDraft?<><div className="line">
        <h1>{existing?'Упражнение':'Новое упражнение'}</h1>
        <button className="link" onClick={()=>screen('list')}>К списку</button></div>
        <small>Черновик сохраняется автоматически. Изменения не затронут уже собранные тренировки.</small>
        <Exercise e={data.exerciseDraft} update={exerciseDraft=>patch({exerciseDraft})}
         cancel={()=>{patch({exerciseDraft:null});screen('list')}}
         save={x=>{
           patch({library:existing?library.map(e=>e.id===x.id?x:e):[...library,x],exerciseDraft:null})
           screen('list');notify('Упражнение сохранено')
         }}/>
       </>:mode === 'list' || !d ? (
        area==='exercises'?exercises:menu
      ) : mode === 'library' ? (
        catalog
      ) : mode === 'preview' ? (
        <>
          <h1>
            {d.icon} {d.title}
          </h1>
          <p>{d.description}</p>
          {list.map((e, i) => (
            <div className="paper" key={e.id}>
              <small>{e.group}</small>
              {i + 1}. {e.name}
              <small>
                {dose(e)} {e.description}
              </small>
            </div>
          ))}
          <Button onClick={() => screen('edit')}>Вернуться</Button>
        </>
      ) : (
        editor
      )}
    </div>
  )
}

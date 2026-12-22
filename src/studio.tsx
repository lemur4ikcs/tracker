import React, { useState, useRef } from 'react'
import {
  Button,
  Input,
  notify,
  notifyAction,
  animateWave,
  Tabs,
  WeekButton,
  DeleteControl,
  TrashButton,
  AddMark,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  StudioIcon,
  WORKOUT_ICONS,
  WorkoutGlyph,
} from './controls'

import { Planner, matchesPlan } from './planner'

const exTypeIcon = {
  block: 'activity',
  strength: 'bars',
  hang: 'timer',
  repeater: 'repeat',
}

const tones = ['Голубой', 'Зелёный', 'Янтарный', 'Фиолетовый', 'Розовый', 'Бирюзовый']
const recorded = (e) =>
  e.checks?.some(Boolean) ||
  e.note ||
  e.weight ||
  e.edge ||
  e.reps ||
  e.pullSets?.some((x) => Object.values(x).some(Boolean)) ||
  ['skipped', 'rescheduled'].includes(e.status)
const hasProgress = (w) =>
  w.status === 'done' || !!w.note?.trim() || w.exercises?.some(recorded)
const uid = () =>
  crypto.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2)
const types = {
  block: 'Отметка',
  strength: 'Подходы и повторения',
  hang: 'Время',
  repeater: 'Интервалы',
}
const typeHints = {
  block: 'Просто отметить выполненным',
  strength: 'Подходы, повторы и рабочий вес',
  hang: 'Подходы с таймером виса',
  repeater: 'Серии интервалов работа / пауза',
}
const defaultIcon = 'bolt'
const fresh = () => ({
  id: 'w-' + uid(),
  title: '',
  icon: defaultIcon,
  tone: 0,
  summaryMode: 'feeling',
  description: '',
  exercises: [],
  groups: [],
})
const duplicate = (e) => ({ ...e, id: uid() })
const copy = (t) => ({
  ...fresh(),
  title: t.title + ' · копия',
  description: t.description || '',
  icon: t.icon || defaultIcon,
  tone: t.tone ?? 0,
  summaryMode: t.summaryMode || 'feeling',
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
  React.useEffect(() => {
    if (!mounted || open) return
    const release = setTimeout(() => show(false), 350)
    return () => clearTimeout(release)
  }, [mounted, open])
  const checked = !!(entry.checks?.length && entry.checks.every(Boolean))
  const finished = status === 'done'
  const count = entry.checks?.filter(Boolean).length
  const hint = dose(entry)
  return (
    <div className="compact">
      {group && <h3>{group}</h3>}
      <div className="brief">
        <Button
          aria-label={'Отметить ' + entry.name}
          aria-pressed={checked}
          disabled={
            !finished &&
            ['skipped', 'rescheduled'].includes(entry.status)
          }
          className={
            'check-control ' +
            (w === entry.id + '-all' ? 'animate-springPop' : '')
          }
          onClick={() => actions.sd(entry.id, 'all')}
        >
          {checked ? '✓' : finished ? '' : B + 1}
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
            <strong style={{ textDecoration: checked ? 'line-through' : 'none' }}>
              {entry.name}
            </strong>
            {(hint || (count > 0 && !checked)) && (
              <small>
                {hint}
                {count > 0 && !checked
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
          if (e.target === e.currentTarget && e.propertyName === 'grid-template-rows' && !open) show(false)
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

function Field({ label, value, on, type = 'text', max = 180, min = 1, placeholder, inputMode, inputId }: any) {
  const autoId = React.useId()
  const id = inputId ?? autoId
  return (
    <div className="studio-field">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        size="lg"
        type={type}
        placeholder={placeholder}
        inputMode={inputMode}
        {...(type === 'number' ? { min, max } : { maxLength: max })}
        value={value ?? ''}
        onValueChange={(val) =>
          on(type === 'number' && val !== '' ? Number(val) : val)
        }
      />
    </div>
  )
}

function Pick({ label, value, options, on }: any) {
  const choices = Object.entries(options).map(([id, label]) => ({ id, number: 'option-' + id, label }))
  return (
    <div className="load-field">
      <span>{label}</span>
      <WeekButton label={label} number={'option-' + value} weeks={choices} choose={(i) => on(choices[i].id)}>
        <span>{options[value] ?? Object.values(options)[0]} ▾</span>
      </WeekButton>
    </div>
  )
}

function Exercise({ e, save, cancel, update }) {
  const hasExtra = Boolean(e.category || e.description || e.videoUrl || e.instruction)
  const field = (k, label, max?, min?, opts: any = {}) => (
    <Field
      label={label}
      value={e[k]}
      type={opts.type ?? (max ? 'number' : 'text')}
      max={max}
      min={min}
      inputMode={opts.inputMode ?? (max ? 'numeric' : undefined)}
      placeholder={opts.placeholder}
      inputId={opts.inputId}
      on={(v) => update({ ...e, [k]: v })}
    />
  )
  const timed = ['hang', 'repeater'].includes(e.type)
  function submit(ev) {
    ev.preventDefault()
    if (!(e.name || '').trim()) {
      document.getElementById('studio-exercise-name')?.focus()
      return notify('Укажи название упражнения')
    }
    if (!ev.currentTarget.closest('form').reportValidity()) return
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
      sets: e.type === 'block' ? 1 : Math.min(12, Math.max(1, Math.round(Number(e.sets) || 1))),
      series: e.type === 'repeater' ? Math.min(8, Math.max(1, Math.round(Number(e.series) || 1))) : 1,
    }
    if (e.type !== 'block') delete x.minutes
    if (timed) x.seconds = e.seconds || (e.type === 'hang' ? 10 : 7)
    if (e.type === 'repeater' && (e.pauseSec === '' || e.pauseSec == null)) x.pauseSec = 3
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
    save(x, ev.currentTarget)
  }
  return (
    <form className="stack paper" onSubmit={submit}>
      {field('name', 'Название упражнения', undefined, undefined, {
        placeholder: 'Например, Висы на планке',
        inputId: 'studio-exercise-name',
      })}
      <div className="stack" style={{ gap: 6 }}>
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
        <small className="studio-hint">{typeHints[e.type]}</small>
      </div>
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
        {e.type !== 'block' && field('load', 'Вес, кг', undefined, undefined, { inputMode: 'decimal' })}
      </div>
      <details className="studio-fold" open={hasExtra}>
        <summary><span>Дополнительно</span></summary>
        <div className="stack studio-fold-body">
          {field('category', 'Категория')}
          {field('description', 'Описание')}
          {field('videoUrl', 'Ссылка на видео', undefined, undefined, { type: 'url', placeholder: 'https://...' })}
          {field('instruction', 'Заметка к заданию')}
        </div>
      </details>
      <div className="tools">
        <Button onClick={submit} variant="filled" icon={<StudioIcon name="check" />}>
          Готово
        </Button>
        <Button onClick={cancel}>Отмена</Button>
      </div>
    </form>
  )
}

const validAreas = ['exercises', 'workouts', 'programs', 'week']
const isEmptyExerciseDraft = (ex) =>
  !ex ||
  (!(ex.name || '').trim() &&
    !ex.description &&
    !ex.category &&
    !ex.videoUrl &&
    !ex.instruction &&
    !ex.minutes &&
    !ex.load &&
    !ex.breakSec &&
    !ex.target &&
    (ex.type || 'block') === 'block')

function initialLocation(data, rootVisit) {
  const savedArea = validAreas.includes(data.lastArea) ? data.lastArea : null
  if (rootVisit === 'create') return { area: 'workouts', mode: 'edit' }
  if (rootVisit === true) {
    const area = savedArea || 'workouts'
    return { area, mode: area === 'programs' ? 'program' : 'list' }
  }
  if (savedArea) {
    const savedMode = data.lastMode
    if (savedMode === 'standalone' && data.exerciseDraft) return { area: 'exercises', mode: 'standalone' }
    if (savedMode === 'program') return { area: 'programs', mode: 'program' }
    if (['edit', 'library', 'preview'].includes(savedMode) && data.draft) return { area: 'workouts', mode: savedMode }
    return { area: savedArea, mode: savedArea === 'programs' ? 'program' : 'list' }
  }
  if (data.programId) return { area: 'programs', mode: 'program' }
  if (data.exerciseDraft && !isEmptyExerciseDraft(data.exerciseDraft)) return { area: 'exercises', mode: 'standalone' }
  if (data.draft) return { area: 'workouts', mode: 'edit' }
  return { area: 'workouts', mode: 'list' }
}

export function Studio({ rootVisit, weeks, updateWeek, instantiate, apply, data, set, standard, week, picker, add, go, open, stats }) {
  const { plans, library, draft: d } = data
  const [startLoc] = useState(() => initialLocation(data, rootVisit))
  const [area, setAreaState] = useState(startLoc.area)
  const [section, sectionTo] = useState('mine')
  const [exerciseSource, setExerciseSource] = useState('all')
  const [exerciseQuery, setExerciseQuery] = useState('')
  const [weekSource, setWeekSource] = useState(plans.length ? 'mine' : 'base')
  const [weekQuery, setWeekQuery] = useState('')
  const [pickingProgramFor, setPickingProgramFor] = useState<string | null>(null)
  const [term, searchPlans] = useState('')
  const [mode, setModeState] = useState(startLoc.mode),
    [query, find] = useState(''),
    [category, filter] = useState(''),
    [chosen, select] = useState<any[]>([]),
    [groupName, name] = useState(''),
    [editingGroup, setEditingGroup] = useState<string | null>(null),
    [editingGroupValue, setEditingGroupValue] = useState('')
  const drag = useRef<any>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const arrangeRef = useRef<HTMLDivElement>(null)
  const patch = (p) => set((prev) => ({ ...prev, ...p }))
  function areaTo(next) {
    setAreaState(next)
    patch({ lastArea: next })
  }
  function screen(v) {
    setModeState(v)
    patch({ lastMode: v })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  React.useEffect(() => {
    if (data.lastArea !== area || data.lastMode !== mode) {
      patch({ lastArea: area, lastMode: mode })
    }
  }, [area, mode])
  function begin(t) {
    areaTo('workouts')
    const pending = [d, ...(data.drafts || [])].filter(Boolean)
    patch({
      draft: structuredClone(pending.find((x) => x.id === t.id) || t),
      drafts: pending.filter((x) => x.id !== t.id),
      programId: null,
      lastArea: 'workouts',
      lastMode: 'edit',
    })
    screen('edit')
  }
  const pruneEmptyPrograms = (programs) =>
    (programs || []).filter((p) => p?.title?.trim() || p?.rows?.some((r) => r?.length))
  React.useEffect(() => {
    if (rootVisit === 'create') begin(fresh())
    else if (rootVisit === true && area === 'programs' && data.programId) {
      set((prev) => ({ ...prev, programId: null, programs: pruneEmptyPrograms(prev.programs) }))
    }
  }, [])
  function oneWeek(w) {
    const existing = [d, ...(data.drafts || [])].find(
      (x) => x?.localWeek === week.id && x.localItem === w.id,
    )
    begin(existing || { ...structuredClone(w), id: 'w-' + uid(), localWeek: week.id, localItem: w.id })
  }
  const change = (p) => set((prev) => ({ ...prev, draft: { ...prev.draft, ...p } }))
  const list = d?.exercises || [],
    groups = d?.groups || []
  const rows = (exercises) => change({ exercises })
  function insert(items, more = {}) {
    const at = d.at ?? list.length
    const a = list.slice()
    a.splice(at, 0, ...items.map(duplicate))
    patch({ ...more, draft: { ...d, exercises: a, edit: null, at: null } })
    select([])
    screen('edit')
    requestAnimationFrame(() =>
      document
        .querySelector('[data-place="' + at + '"]')
        ?.scrollIntoView({ block: 'center' }),
    )
  }
  function choose(at) {
    change({ at })
    find('')
    filter('')
    select([])
    screen('library')
  }
  const deferredQuery = React.useDeferredValue(query.trim().toLowerCase())
  const deferredExQuery = React.useDeferredValue(exerciseQuery.trim().toLowerCase())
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
  const baseExercises = React.useMemo(() => {
    const customIds = new Set(library.map((e) => e.id))
    return pool.filter((e) => !customIds.has(e.id))
  }, [pool, library])

  const group = (old, next) => {
    next = next?.trim()
    if (next && next !== old && groups.includes(next)) return notify('Такой этап уже есть')
    change({
      groups: groups.flatMap((g) => (g === old ? (next ? [next] : []) : [g])),
      exercises: list.map((e) =>
        e.group === old ? { ...e, group: next || '' } : e,
      ),
    })
  }
  function removeGroupWithUndo(g) {
    const prevGroups = groups.slice()
    const prevExercises = list.slice()
    change({
      groups: groups.filter((x) => x !== g),
      exercises: list.map((e) => (e.group === g ? { ...e, group: '' } : e)),
    })
    notifyAction('Этап «' + g + '» убран', 'Вернуть', () =>
      set((prev) =>
        prev.draft ? { ...prev, draft: { ...prev.draft, groups: prevGroups, exercises: prevExercises } } : prev,
      ),
    )
  }
  function save(saveTarget?: Element | null) {
    if (!d.title.trim()) {
      const el = document.getElementById('studio-workout-title')
      el?.focus()
      el?.scrollIntoView({ block: 'center' })
      return notify('Укажи название тренировки')
    }
    if (!list.length) {
      arrangeRef.current?.scrollIntoView({ block: 'start' })
      return notify('Добавь хотя бы одно упражнение')
    }
    const plan = {
      ...d,
      title: d.title.trim(),
      shortTitle: d.title.trim(),
      edit: null,
      at: null,
    }
    delete plan.returnProgram
    if (d.localWeek) {
      const target = weeks.find((w) => w.id === d.localWeek)
      const old = target?.workouts.find((t) => t.id === d.localItem)
      if (!old) return notify('Тренировка удалена. Черновик сохранён.')
      const next = instantiate(plan)
      const previous = new Map(old.exercises.map((e) => [e.id, e]))
      for (const e of old.exercises) {
        const updated = next.exercises.find((n) => n.id === e.id)
        if ((recorded(e) || old.status === 'done') && (!updated || e.type !== updated.type || updated.checks.length !== e.checks.length))
          return notify('Сохрани отмеченные упражнения и число подходов. Для нового состава создай копию.')
      }
      const exercises = next.exercises.map((e) => {
        const before = previous.get(e.id)
        if (!before) return e
        const result = { ...e, checks: e.checks.map((_, i) => !!before.checks?.[i]) }
        for (const key of ['note', 'weight', 'edge', 'reps', 'status', 'pullSets'])
          if (key in before) result[key] = before[key]
        return result
      })
      const item = {
        ...old,
        title: plan.title,
        shortTitle: plan.title,
        icon: d.icon,
        tone: d.tone,
        description: d.description,
        groups,
        exercises,
      }
      updateWeek(target.id, target.workouts.map((w) => (w === old ? item : w)))
      patch({ draft: null })
      screen('list')
      animateWave(saveTarget)
      return
    }
    patch({
      plans: plans.some((p) => p.id === d.id)
        ? plans.map((p) => (p.id === d.id ? plan : p))
        : [...plans, plan],
      draft: null,
      programId: d.returnProgram || null,
    })
    sectionTo('mine')
    searchPlans('')
    if (d.returnProgram) {
      areaTo('programs')
      screen('program')
    } else screen('list')
    animateWave(saveTarget)
  }
  function arrows(a, i, put) {
    return (
      <GlassButtonGroup size="sm" material="tinted" className="studio-group bg-transparent" aria-label="Порядок">
        <GlassButtonGroupItem
          aria-label="Выше"
          disabled={!i}
          onClick={() => put(move(a, i, i - 1))}
        >
          <StudioIcon name="up" />
        </GlassButtonGroupItem>
        <GlassButtonGroupSeparator />
        <GlassButtonGroupItem
          aria-label="Ниже"
          disabled={i === a.length - 1}
          onClick={() => put(move(a, i, i + 1))}
        >
          <StudioIcon name="down" />
        </GlassButtonGroupItem>
      </GlassButtonGroup>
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
          const dy = Math.max(-120, Math.min(120, from - item.getBoundingClientRect().top))
          item.animate(
            [{ transform: 'translateY(' + dy + 'px)' }, { transform: 'translateY(0)' }],
            { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' },
          )
        })
    }
    document
      .querySelectorAll('.drop-here')
      .forEach((x) => x.classList.remove('drop-here'))
  }
  const q = term.trim().toLowerCase()
  const matches = (t) => [t.title, t.description, ...t.exercises.map((e) => e.name)].join(' ').toLowerCase().includes(q)
  function showSession(w) {
    open(w.id)
    if (w.status === 'done') {
      requestAnimationFrame(() => document.getElementById('workout-summary')?.scrollIntoView({ block: 'start' }))
    } else if (stats(w).done) {
      requestAnimationFrame(() => {
        const next = document.querySelector<HTMLElement>('.session-content')?.dataset.next
        if (next && Number(next) >= 0) document.querySelectorAll<HTMLButtonElement>('.compact .reveal')[Number(next)]?.scrollIntoView({ block: 'center' })
      })
    }
  }
  function addToWeek(plan, target?) {
    const item = instantiate(plan)
    item.tone = plan.tone ?? 0
    item.groups = plan.groups || []
    item.icon = plan.icon || defaultIcon
    item.description = plan.description || ''
    item.planId = plan.id
    item.summaryMode = plan.summaryMode
    if (week.workouts.some((t) => t.id === item.id)) item.id = 'w-' + uid()
    updateWeek(week.id, [...week.workouts, item])
    animateWave(target)
  }
  function removeFromWeek(w, targetEl?) {
    const prevWorkouts = week.workouts
    updateWeek(week.id, prevWorkouts.filter((x) => x.id !== w.id))
    if (!hasProgress(w)) {
      notifyAction('Тренировка убрана', 'Вернуть', () => updateWeek(week.id, prevWorkouts))
    } else {
      animateWave(targetEl)
    }
  }
  function assignToNewProgram(plan, target?) {
    const id = uid()
    const clean = (data.programs || []).filter((p) => p?.title?.trim() || p?.rows?.some((r) => r?.length))
    setPickingProgramFor(null)
    patch({
      programId: id,
      programs: [...clean, { id, title: head(plan.title), firstWeek: week.id, rows: [[plan.id]] }],
      lastArea: 'programs',
      lastMode: 'program',
    })
    setAreaState('programs')
    setModeState('program')
    window.scrollTo({ top: 0, behavior: 'instant' })
    animateWave(target)
  }
  function assignToExistingProgram(prog, plan, target?) {
    const rows = prog.rows.length ? prog.rows.map((r, i) => (i === 0 && !r.includes(plan.id) ? [...r, plan.id] : r)) : [[plan.id]]
    const clean = (data.programs || []).filter((p) => p?.title?.trim() || p?.rows?.some((r) => r?.length))
    setPickingProgramFor(null)
    patch({
      programId: prog.id,
      programs: clean.map((p) => (p.id === prog.id ? { ...p, rows } : p)),
      lastArea: 'programs',
      lastMode: 'program',
    })
    setAreaState('programs')
    setModeState('program')
    window.scrollTo({ top: 0, behavior: 'instant' })
    animateWave(target)
  }
  function workoutCard(t) {
    const existingPrograms = (data.programs || []).filter((p) => p?.title?.trim() || p?.rows?.some((r) => r?.length))
    const openMenu = pickingProgramFor === t.id
    return (
      <article className="program-card" key={t.id}>
        <h3>{head(t.title)}</h3>
        <details className="preview-plan studio-fold">
          <summary><span>Упражнения · {t.exercises.length}</span></summary>
          {t.description && <p>{t.description}</p>}
          {t.exercises.map((e, i) => (
            <div key={e.id}>
              {i + 1}. {e.name}
              <small>{dose(e)}</small>
            </div>
          ))}
        </details>
        <div className="program-choices">
          <Button
            variant="filled"
            icon={<StudioIcon name="calendar" />}
            onClick={(ev) => {
              if (!existingPrograms.length) assignToNewProgram(t, ev.currentTarget)
              else setPickingProgramFor(openMenu ? null : t.id)
            }}
          >
            Добавить в программу
          </Button>
          <Button icon={<StudioIcon name="copy" />} onClick={() => begin(copy(t))}>Создать копию</Button>
        </div>
        {openMenu && existingPrograms.length > 0 && (
          <div className="program-assign-menu stack animate-viewEnter" role="group" aria-label="Выбрать программу">
            {existingPrograms.map((p) => (
              <button
                key={p.id}
                type="button"
                className="weekly-session"
                onClick={(ev) => assignToExistingProgram(p, t, ev.currentTarget)}
              >
                <span className="studio-session-lead">
                  <span className="studio-badge studio-badge-sm" data-tone="0">
                    <StudioIcon name="calendar" />
                  </span>
                  <span>
                    <strong>{p.title || 'Без названия'}</strong>
                    <small>{p.rows.length} нед. · {p.rows.flat().length} тр.</small>
                  </span>
                </span>
                <b>Добавить ›</b>
              </button>
            ))}
            <Button size="sm" icon={<StudioIcon name="plus" />} onClick={(ev) => assignToNewProgram(t, ev.currentTarget)}>
              Новая программа
            </Button>
          </div>
        )}
      </article>
    )
  }

  // --- Tab 1: Exercises ---
  const visibleCustom = library.filter((e) =>
    [e.name, e.category, e.description].filter(Boolean).join(' ').toLowerCase().includes(deferredExQuery),
  )
  const visibleBase = baseExercises.filter((e) =>
    [e.name, e.category, e.description].filter(Boolean).join(' ').toLowerCase().includes(deferredExQuery),
  )
  const exercises = (
    <>
      <section className="create-tools stack">
        <Button
          variant="filled"
          icon={<StudioIcon name={data.exerciseDraft ? 'edit' : 'plus'} />}
          onClick={() => {
            if (!data.exerciseDraft) patch({ exerciseDraft: { id: uid(), type: 'block', sets: 1, name: '' } })
            screen('standalone')
          }}
        >
          {data.exerciseDraft ? 'Продолжить черновик' : 'Создать упражнение'}
        </Button>
        {!library.length && (
          <small className="studio-hint">
            Добавляй свои упражнения или сохраняй базовые, чтобы собирать тренировки быстрее.
          </small>
        )}
      </section>
      <Input
        type="search"
        size="lg"
        aria-label="Поиск упражнения"
        placeholder="Поиск упражнения"
        value={exerciseQuery}
        onValueChange={setExerciseQuery}
      />
      <Tabs
        className="shelf-tabs"
        aria-label="Источник упражнений"
        value={exerciseSource}
        onValueChange={setExerciseSource}
        items={[
          { value: 'all', label: 'Все · ' + pool.length },
          { value: 'mine', label: 'Мои · ' + library.length },
        ]}
      />
      {exerciseSource === 'mine' && !library.length && (
        <div className="start-plan">
          <p>Пока нет своих упражнений. Создай первое или скопируй из вкладки «Все».</p>
        </div>
      )}
      {deferredExQuery && !visibleCustom.length && (exerciseSource === 'mine' || !visibleBase.length) && (
        <p role="status" className="studio-hint">Таких упражнений нет</p>
      )}
      {visibleCustom.map((e) => (
        <section key={e.id} className="paper stack exercise-card">
          <div className="studio-card-head">
            <span className="studio-badge" data-ex-type={e.type}>
              <StudioIcon name={exTypeIcon[e.type] ?? 'activity'} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h3>{e.name}</h3>
              <small>{[types[e.type], dose(e)].filter(Boolean).join(' · ')}</small>
            </div>
            <span className="week-status-badge" data-tone="mine">Своё</span>
          </div>
          {e.description && <p>{e.description}</p>}
          <div className="tools exercise-card-actions">
            <Button
              size="sm"
              icon={<StudioIcon name="edit" />}
              onClick={() => {
                patch({ exerciseDraft: structuredClone(e) })
                screen('standalone')
              }}
            >
              Изменить
            </Button>
            <Button
              size="sm"
              icon={<StudioIcon name="copy" />}
              onClick={(ev) => {
                const dup = { ...structuredClone(e), id: uid(), name: e.name + ' · копия' }
                patch({ library: [...library, dup] })
                animateWave(ev.currentTarget)
              }}
            >
              Копия
            </Button>
            <DeleteControl
              number={'ex-' + e.id}
              label={'упражнение «' + e.name + '»'}
              description="Упражнение исчезнет из библиотеки. Уже собранные тренировки сохранятся."
              onDelete={(el) => {
                patch({ library: library.filter((x) => x.id !== e.id) })
                animateWave(el)
              }}
            />
          </div>
        </section>
      ))}
      {exerciseSource === 'all' && visibleBase.map((e) => (
        <section key={e.id} className="paper stack exercise-card">
          <div className="studio-card-head">
            <span className="studio-badge" data-ex-type={e.type}>
              <StudioIcon name={exTypeIcon[e.type] ?? 'activity'} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h3>{e.name}</h3>
              <small>{[types[e.type], dose(e)].filter(Boolean).join(' · ')}</small>
            </div>
            <span className="week-status-badge" data-tone="base">База</span>
          </div>
          {e.description && <p>{e.description}</p>}
          <div className="tools exercise-card-actions">
            <Button
              size="sm"
              icon={<StudioIcon name="plus" />}
              onClick={(ev) => {
                const saved = { ...structuredClone(e), id: uid() }
                patch({ library: [...library, saved] })
                animateWave(ev.currentTarget)
              }}
            >
              В мои
            </Button>
            <Button
              size="sm"
              icon={<StudioIcon name="edit" />}
              onClick={() => {
                patch({ exerciseDraft: { ...structuredClone(e), id: uid() } })
                screen('standalone')
              }}
            >
              Изменить копию
            </Button>
          </div>
        </section>
      ))}
    </>
  )

  // --- Tab 2: Workouts ---
  const pendingDrafts = [d, ...(data.drafts || [])].filter(Boolean)
  const menu = (
    <>
      <section className="create-tools stack">
        <Button variant="filled" icon={<StudioIcon name="plus" />} onClick={() => begin(fresh())}>
          Создать тренировку
        </Button>
        {pendingDrafts.map((t) => (
          <div key={t.id} className="draft-row">
            <Button size="sm" icon={<StudioIcon name="edit" />} className="draft-resume" onClick={() => begin(t)}>
              Продолжить черновик · {t.title || 'Без названия'}
              {t.localWeek ? ' · неделя ' + weeks.find((w) => w.id === t.localWeek)?.number : ''}
            </Button>
            <DeleteControl
              number={'draft-' + t.id}
              label={'черновик «' + (t.title || 'Без названия') + '»'}
              description="Несохранённые изменения исчезнут."
              onDelete={(el) => {
                if (d?.id === t.id) patch({ draft: null })
                else patch({ drafts: (data.drafts || []).filter((x) => x.id !== t.id) })
                animateWave(el)
              }}
            />
          </div>
        ))}
      </section>
      {!!week.workouts.length && (
        <details className="paper week-order studio-fold" open>
          <summary><span>Тренировки недели · {week.workouts.length}</span></summary>
          {week.workouts.map((w, i) => (
            <div key={w.id}>
              <button className="weekly-session" onClick={() => showSession(w)}>
                <span className="studio-session-lead">
                  <span className="studio-badge" data-tone={w.tone ?? 0}><WorkoutGlyph icon={w.icon} id={w.planId || w.id} size={20} /></span>
                  <span>
                    <strong>{head(w.title)}</strong>
                    <small>{w.exercises.length} упр.</small>
                  </span>
                </span>
                <b>{w.status === 'done' ? 'Итоги' : stats(w).started ? 'Продолжить' : 'Начать'} ›</b>
              </button>
              <div className="studio-row-bar">
                {arrows(week.workouts, i, (nextRows) => updateWeek(week.id, nextRows))}
                <Button
                  size="sm"
                  icon={<StudioIcon name="edit" />}
                  aria-label="Изменить только эту неделю"
                  title="Изменить только эту неделю"
                  onClick={() => oneWeek(w)}
                >
                  Эта неделя
                </Button>
              </div>
            </div>
          ))}
          <Button
            size="sm"
            icon={<StudioIcon name="calendar" />}
            className="week-shortcut-btn"
            onClick={() => {
              areaTo('week')
              screen('list')
            }}
          >
            Настроить неделю
          </Button>
        </details>
      )}
      <h2>Шаблоны тренировок</h2>
      <Tabs
        className="shelf-tabs"
        aria-label="Источник тренировок"
        value={section}
        onValueChange={(v) => {
          sectionTo(v)
          searchPlans('')
        }}
        items={[
          { value: 'mine', label: 'Мои · ' + plans.length },
          { value: 'base', label: 'Готовые · ' + standard.length },
        ]}
      />
      {(section === 'mine' ? plans : standard).length > 4 && (
        <Input
          type="search"
          size="lg"
          aria-label="Найти тренировку"
          value={term}
          onValueChange={searchPlans}
          placeholder="Название или упражнение"
        />
      )}
      {section === 'mine' && !plans.length && (
        <div className="start-plan">
          <p>Сохранённые тренировки можно добавлять в разные недели и программы.</p>
        </div>
      )}
      {q && !(section === 'mine' ? plans : standard).some(matches) && (
        <p role="status">Таких тренировок нет</p>
      )}
      {section === 'mine' &&
        plans.map(
          (t, i) =>
            matches(t) && (
              <section className="paper stack" key={t.id}>
                <div className="studio-card-head">
                  <span className="studio-badge" data-tone={t.tone ?? 0}><WorkoutGlyph icon={t.icon} id={t.planId || t.id} size={20} /></span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <h3>{t.title}</h3>
                    <small>{t.exercises.length} упр.</small>
                  </div>
                </div>
                <details className="preview-plan studio-fold">
                  <summary><span>Посмотреть состав</span></summary>
                  {t.description && <p>{t.description}</p>}
                  {t.exercises.map((e, j) => (
                    <div key={e.id}>
                      {j + 1}. {e.name}
                      <small>{dose(e)}</small>
                    </div>
                  ))}
                </details>
                <div className="tools">
                  <Button
                    variant="filled"
                    icon={<StudioIcon name={week.workouts.some((w) => matchesPlan(w, t)) ? 'chevron' : 'plus'} />}
                    onClick={() => {
                      const found = week.workouts.find((w) => matchesPlan(w, t))
                      found ? open(found.id) : add(t)
                    }}
                  >
                    {week.workouts.some((w) => matchesPlan(w, t)) ? 'Открыть в неделе' : 'В неделю ' + week.number}
                  </Button>
                  <Button icon={<StudioIcon name="edit" />} onClick={() => begin(t)}>Изменить</Button>
                </div>
                <div className="studio-row-bar">
                  {arrows(plans, i, (nextPlans) => patch({ plans: nextPlans }))}
                  <Button size="sm" icon={<StudioIcon name="copy" />} onClick={() => begin(copy(t))}>Дублировать</Button>
                  <DeleteControl
                    number={t.id}
                    plan={t.title}
                    onDelete={(el) => {
                      patch({ plans: plans.filter((x) => x.id !== t.id) })
                      animateWave(el)
                    }}
                  />
                </div>
              </section>
            ),
        )}
      {section === 'base' && <div className="program-grid">{standard.filter(matches).map(workoutCard)}</div>}
    </>
  )

  // --- Tab 4: Week Editor ---
  const wq = weekQuery.trim().toLowerCase()
  const weekMatches = (t) => [t.title, t.description, ...t.exercises.map((e) => e.name)].join(' ').toLowerCase().includes(wq)
  const weekSourceList = weekSource === 'mine' ? plans : standard
  const weekEditor = (
    <>
      <section className="paper stack">
        <div className="line">
          <h2>План недели {week.number}</h2>
          <span className="week-status-badge" data-tone="neutral">{week.workouts.length} тр.</span>
        </div>
        {!week.workouts.length && (
          <p className="studio-hint">
            В этой неделе пока пусто. Добавь тренировку из списка ниже или создай новую.
          </p>
        )}
        {week.workouts.map((w, i) => {
          const progress = stats(w)
          const started = hasProgress(w)
          const statusText =
            w.status === 'done'
              ? 'Выполнено'
              : progress.started
                ? 'В процессе · ' + progress.percent + '%'
                : 'Не начата'
          const statusTone = w.status === 'done' ? 'done' : progress.started ? 'active' : 'neutral'
          return (
            <div className="week-editor-item" key={w.id}>
              <button className="weekly-session" onClick={() => showSession(w)}>
                <span className="studio-session-lead">
                  <span className="studio-badge" data-tone={w.tone ?? 0}><WorkoutGlyph icon={w.icon} id={w.planId || w.id} size={20} /></span>
                  <span>
                    <strong>{head(w.title)}</strong>
                    <small>
                      {w.exercises.length} упр. ·{' '}
                      <span className="week-status-badge" data-tone={statusTone}>{statusText}</span>
                    </small>
                  </span>
                </span>
                <b>Открыть ›</b>
              </button>
              <div className="studio-row-bar">
                {arrows(week.workouts, i, (nextRows) => updateWeek(week.id, nextRows))}
                <Button size="sm" icon={<StudioIcon name="edit" />} onClick={() => oneWeek(w)}>
                  Изменить
                </Button>
                {started ? (
                  <DeleteControl
                    number={'wk-' + w.id}
                    label={'тренировку «' + head(w.title) + '»'}
                    description="В тренировке уже есть отметки и заметки. Они исчезнут из этой недели."
                    onDelete={() => removeFromWeek(w)}
                  />
                ) : (
                  <TrashButton
                    label={'Удалить тренировку «' + head(w.title) + '»'}
                    onClick={() => removeFromWeek(w)}
                  />
                )}
              </div>
            </div>
          )
        })}
      </section>

      <section className="stack">
        <h2>Добавить в неделю {week.number}</h2>
        <Tabs
          className="shelf-tabs"
          aria-label="Источник для недели"
          value={weekSource}
          onValueChange={(v) => {
            setWeekSource(v)
            setWeekQuery('')
          }}
          items={[
            { value: 'mine', label: 'Мои · ' + plans.length },
            { value: 'base', label: 'Готовые · ' + standard.length },
          ]}
        />
        {weekSourceList.length > 4 && (
          <Input
            type="search"
            size="lg"
            aria-label="Найти тренировку для недели"
            placeholder="Название или упражнение"
            value={weekQuery}
            onValueChange={setWeekQuery}
          />
        )}
        {weekSource === 'mine' && !plans.length && (
          <div className="start-plan">
            <p>Своих шаблонов пока нет. Выбери вкладку «Готовые» или создай новую тренировку.</p>
          </div>
        )}
        {wq && !weekSourceList.some(weekMatches) && (
          <p role="status" className="studio-hint">Таких тренировок нет</p>
        )}
        <div className="paper stack week-add-list">
          {weekSourceList.filter(weekMatches).map((t) => {
            const already = week.workouts.some((w) => matchesPlan(w, t))
            return (
              <div className="week-add-row" key={t.id}>
                <span className="studio-badge" data-tone={t.tone ?? 0}><WorkoutGlyph icon={t.icon} id={t.planId || t.id} size={20} /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="week-add-title">
                    <strong>{head(t.title)}</strong>
                  </div>
                  <small>
                    {t.exercises.length} упр.
                    {already && <> · <span className="week-already">В неделе</span></>}
                  </small>
                </div>
                <button
                  type="button"
                  className="week-add-trigger"
                  aria-label={(already ? 'Добавить ещё раз · ' : 'Добавить · ') + head(t.title)}
                  title={already ? 'Добавить ещё раз' : 'Добавить в неделю'}
                  aria-pressed={already}
                  onClick={(ev) => addToWeek(t, ev.currentTarget)}
                >
                  <AddMark selected={already} />
                </button>
              </div>
            )
          })}
        </div>
        <Button icon={<StudioIcon name="plus" />} onClick={() => begin(fresh())}>Создать новую тренировку</Button>
      </section>
    </>
  )

  // --- Library picker inside Workout Editor ---
  const filteredPool = pool.filter(
    (e) =>
      (!category ||
        (category === '@'
          ? library.includes(e)
          : category === (e.category || types[e.type] || 'Другое'))) &&
      e.name.toLowerCase().includes(deferredQuery),
  )
  const catalog = mode === 'library' && (
    <>
      <div className="line">
        <h1>Библиотека</h1>
        <small>{pool.length} упр.</small>
      </div>
      <Button
        icon={<StudioIcon name="plus" />}
        onClick={() => {
          change({ edit: { id: uid(), type: 'block', name: '', sets: 1 } })
          screen('edit')
        }}
      >
        Своё упражнение
      </Button>
      <div className="filters">
        <Field label="Поиск" value={query} on={find} placeholder="Название" />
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
          icon={<StudioIcon name="check" />}
          onClick={() => insert(chosen)}
        >
          Добавить · {chosen.length}
        </Button>
        <Button icon={<StudioIcon name="back" />} onClick={() => screen('edit')}>Назад</Button>
      </div>
      <section className="paper roll">
        {filteredPool.map((e) => (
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
            <span className="studio-roll-lead">
              <span className="studio-badge studio-badge-sm" data-ex-type={e.type}>
                <StudioIcon name={exTypeIcon[e.type] ?? 'activity'} />
              </span>
              <span>
                {e.name}
                <small>{dose(e) || e.description || types[e.type]}</small>
              </span>
            </span>
            <AddMark selected={chosen.includes(e)} />
          </button>
        ))}
        {!filteredPool.length && <p className="empty">Ничего не найдено</p>}
      </section>
    </>
  )

  // --- Workout Editor ---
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
          save={(x, targetEl) => {
            if (list.some((e) => e.id === x.id))
              change({
                edit: null,
                exercises: list.map((e) => (e.id === x.id ? x : e)),
              })
            else insert([x], { library: [...library, x] })
            animateWave(targetEl)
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
          <div className="line-actions">
            <Button size="sm" icon={<StudioIcon name="back" />} onClick={() => screen('list')}>
              К списку
            </Button>
            <DeleteControl
              number={'discard-' + d.id}
              label="черновик тренировки"
              description="Несохранённые изменения исчезнут."
              title="Удалить черновик"
              onDelete={(el) => {
                patch({ draft: null })
                screen('list')
                animateWave(el)
              }}
            />
          </div>
        </div>
        <div className="compose">
          <div className="paper stack meta">
            <Field
              label="Название тренировки"
              value={d.title}
              on={(title) => change({ title })}
              max={64}
              placeholder="Например, Сила пальцев"
              inputId="studio-workout-title"
            />
            <div className="summary-mode-field">
              <span>Итоги тренировки</span>
              <Tabs
                className="shelf-tabs"
                aria-label="Итоги тренировки"
                value={d.summaryMode || 'feeling'}
                onValueChange={(summaryMode) => change({ summaryMode })}
                items={[
                  { value: 'feeling', label: 'Усталость' },
                  { value: 'skin', label: 'Пальцы' },
                  { value: 'both', label: 'Оба' },
                ]}
              />
            </div>
            <details className="studio-fold">
              <summary>
                <span>Оформление и детали</span>
                <span className="studio-badge studio-badge-sm" data-tone={d.tone ?? 0}>
                  <WorkoutGlyph icon={d.icon} size={17} />
                </span>
              </summary>
              <div className="stack studio-fold-body">
                <div className="line"><strong>Значок и цвет</strong></div>
                <div className="mini icon-pack-grid" role="group" aria-label="Значок тренировки">
                  {WORKOUT_ICONS.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={'Значок ' + (i + 1) + ' · ' + item.label}
                      title={item.label}
                      aria-pressed={d.icon === item.id}
                      onClick={() => change({ icon: item.id })}
                    >
                      <WorkoutGlyph icon={item.id} size={20} />
                    </button>
                  ))}
                </div>
                <div className="mini palette" role="group" aria-label="Цвет тренировки">
                  {tones.map((tone, i) => (
                    <button
                      key={tone}
                      data-tone={i}
                      aria-label={tone}
                      aria-pressed={(d.tone ?? 0) === i}
                      onClick={() => change({ tone: i })}
                    >
                      <span>{(d.tone ?? 0) === i ? '✓' : ''}</span>
                    </button>
                  ))}
                </div>
                <Field
                  label="Описание"
                  value={d.description}
                  on={(description) => change({ description })}
                />
                <div className="stack stage-block">
                  <strong>Этапы тренировки · {groups.length}</strong>
                  {groups.map((g) => (
                    <div key={g} className="stage-row">
                      {editingGroup === g ? (
                        <>
                          <Input
                            type="text"
                            size="md"
                            aria-label="Новое название этапа"
                            value={editingGroupValue}
                            onValueChange={setEditingGroupValue}
                            onKeyDown={(ev) => {
                              if (ev.key === 'Enter' && editingGroupValue.trim()) {
                                group(g, editingGroupValue)
                                setEditingGroup(null)
                              } else if (ev.key === 'Escape') {
                                setEditingGroup(null)
                              }
                            }}
                            maxLength={60}
                            autoFocus
                          />
                          <Button
                            size="sm"
                            variant="filled"
                            onClick={() => {
                              if (editingGroupValue.trim()) group(g, editingGroupValue)
                              setEditingGroup(null)
                            }}
                          >
                            Ок
                          </Button>
                          <Button size="sm" onClick={() => setEditingGroup(null)}>
                            Отмена
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="stage-name">{g}</span>
                          <Button
                            size="sm"
                            icon={<StudioIcon name="edit" />}
                            onClick={() => {
                              setEditingGroup(g)
                              setEditingGroupValue(g)
                            }}
                          >
                            Изменить
                          </Button>
                          <TrashButton
                            label={'Удалить этап «' + g + '»'}
                            onClick={() => removeGroupWithUndo(g)}
                          />
                        </>
                      )}
                    </div>
                  ))}
                  <div className="stage-add">
                    <Field label="Название этапа" value={groupName} on={name} placeholder="Например, Разминка" />
                    <Button
                      size="sm"
                      icon={<StudioIcon name="plus" />}
                      onClick={() => {
                        const trimmed = groupName.trim()
                        if (!trimmed) return notify('Укажи название этапа')
                        if (groups.includes(trimmed)) return notify('Такой этап уже есть')
                        change({ groups: [...groups, trimmed] })
                        name('')
                      }}
                    >
                      Добавить этап
                    </Button>
                  </div>
                </div>
              </div>
            </details>
            <small className="studio-hint">
              {d.localWeek
                ? 'Изменения только для недели ' + weeks.find((w) => w.id === d.localWeek)?.number
                : 'Черновик сохраняется автоматически'}
            </small>
          </div>
          <div className="arrange" ref={arrangeRef}>
            <div className="line">
              <h2>Упражнения · {list.length}</h2>
            </div>
            {!list.length && (
              <div className="empty-plan stack">
                <p>Добавь упражнения, чтобы собрать тренировку.</p>
                <div className="empty-plan-actions">
                  <Button variant="filled" icon={<StudioIcon name="layers" />} onClick={() => choose(0)}>
                    Выбрать из библиотеки
                  </Button>
                  <Button
                    icon={<StudioIcon name="plus" />}
                    onClick={() => {
                      change({ edit: { id: uid(), type: 'block', name: '', sets: 1 } })
                      screen('edit')
                    }}
                  >
                    Создать своё упражнение
                  </Button>
                </div>
              </div>
            )}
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
                        drag.current.to = Number((target as HTMLElement).dataset.place)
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
                <div className="studio-row-bar">
                  {arrows(list, i, rows)}
                  <button
                    type="button"
                    className="insert-exercise"
                    onClick={() => choose(i + 1)}
                    aria-label="Вставить ниже"
                    title="Вставить ниже"
                  >
                    <AddMark />
                  </button>
                  <Button
                    size="sm"
                    icon={<StudioIcon name="copy" />}
                    onClick={() =>
                      rows([
                        ...list.slice(0, i + 1),
                        duplicate(e),
                        ...list.slice(i + 1),
                      ])
                    }
                  >
                    Копия
                  </Button>
                  <TrashButton
                    label={'Удалить упражнение «' + e.name + '»'}
                    onClick={() => {
                      const idx = i
                      const removed = e
                      rows(list.filter((x) => x !== e))
                      notifyAction('Упражнение убрано', 'Вернуть', () => {
                        set((prev) => {
                          if (!prev.draft) return prev
                          const cur = prev.draft.exercises || []
                          if (cur.some((x) => x.id === removed.id)) return prev
                          const next = cur.slice()
                          next.splice(Math.min(idx, next.length), 0, removed)
                          return { ...prev, draft: { ...prev.draft, exercises: next } }
                        })
                      })
                    }}
                  />
                </div>
              </section>
            ))}
            {list.length > 0 && (
              <div className="empty-plan-actions workout-add-actions">
                <Button icon={<StudioIcon name="layers" />} onClick={() => choose(list.length)}>
                  Выбрать из библиотеки
                </Button>
                <Button
                  icon={<StudioIcon name="plus" />}
                  onClick={() => {
                    change({ edit: { id: uid(), type: 'block', name: '', sets: 1 } })
                    screen('edit')
                  }}
                >
                  Создать своё упражнение
                </Button>
              </div>
            )}
          </div>
        </div>
        <div className="tools compose-actions">
          <Button variant="filled" icon={<StudioIcon name="check" />} onClick={(ev) => save(ev.currentTarget)}>
            Сохранить
          </Button>
          <Button icon={<StudioIcon name="eye" />} onClick={() => screen('preview')}>Просмотр</Button>
        </div>
      </>
    ))

  const listing = mode === 'list' || (mode === 'program' && !data.programId)
  const existing = library.some((e) => e.id === data.exerciseDraft?.id)
  return (
    <div
      key={listing ? 'list' : mode + (d?.edit?.id || '')}
      className="studio stack animate-viewEnter"
      data-mode={listing ? 'list' : d?.edit && mode === 'edit' ? 'exercise' : mode}
    >
      {listing && (
        <>
          <div className="line">
            <h1>Конструктор</h1>
            {picker}
          </div>
          <Tabs
            className="builder-tabs"
            aria-label="Конструктор"
            value={area}
            items={[
              { value: 'exercises', label: 'Упражнения' },
              { value: 'workouts', label: 'Тренировки' },
              { value: 'programs', label: 'Программы' },
              { value: 'week', label: 'Неделя' },
            ]}
            onValueChange={(next) => {
              areaTo(next)
              if (next === 'programs') {
                set((prev) => ({ ...prev, programId: null, programs: pruneEmptyPrograms(prev.programs) }))
              }
              screen(next === 'programs' ? 'program' : 'list')
            }}
          />
        </>
      )}
      {mode === 'program' ? (
        <div key={data.programId ? 'program-edit' : 'programs-list'} className="stack studio-pane animate-viewEnter">
          <Planner
            {...{ plans, standard, weeks, week, data, patch, apply, arrows }}
            create={() => begin({ ...fresh(), returnProgram: data.programId })}
          />
        </div>
      ) : mode === 'standalone' && data.exerciseDraft ? (
        <>
          <div className="line">
            <h1>{existing ? 'Упражнение' : 'Новое упражнение'}</h1>
            <Button size="sm" icon={<StudioIcon name="back" />} onClick={() => screen('list')}>
              К списку
            </Button>
          </div>
          <small className="studio-hint">
            Черновик сохраняется автоматически. Изменения не затронут уже собранные тренировки.
          </small>
          <Exercise
            e={data.exerciseDraft}
            update={(exerciseDraft) => patch({ exerciseDraft })}
            cancel={() => {
              patch({ exerciseDraft: null })
              screen('list')
            }}
            save={(x, targetEl) => {
              patch({
                library: existing
                  ? library.map((e) => (e.id === x.id ? x : e))
                  : [...library, x],
                exerciseDraft: null,
              })
              screen('list')
              animateWave(targetEl)
            }}
          />
        </>
      ) : mode === 'list' || !d ? (
        <div key={area} className="stack studio-pane animate-viewEnter">
          {area === 'exercises' ? exercises : area === 'week' ? weekEditor : menu}
        </div>
      ) : mode === 'library' ? (
        catalog
      ) : mode === 'preview' ? (
        <>
          <div className="line">
            <h1 className="preview-heading">
              <span className="studio-badge studio-badge-sm" data-tone={d.tone ?? 0}>
                <WorkoutGlyph icon={d.icon} size={18} />
              </span>
              <span>{d.title}</span>
            </h1>
            <Button size="sm" icon={<StudioIcon name="back" />} onClick={() => screen('edit')}>
              Назад
            </Button>
          </div>
          {d.description && <p>{d.description}</p>}
          {list.map((e, i) => (
            <div className="paper" key={e.id}>
              {e.group && <small>{e.group}</small>}
              <strong>{i + 1}. {e.name}</strong>
              <small>
                {dose(e)} {e.description}
              </small>
            </div>
          ))}
          <Button icon={<StudioIcon name="back" />} onClick={() => screen('edit')}>Вернуться</Button>
        </>
      ) : (
        editor
      )}
    </div>
  )
}

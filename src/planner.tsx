import React, { useState, useRef } from 'react'
import {
  Button,
  Input,
  Tabs,
  WeekButton,
  notify,
  notifyAction,
  animateWave,
  AddMark,
  DeleteControl,
  TrashButton,
  StudioIcon,
  WorkoutGlyph,
} from './controls'

// Programs reference templates (custom or ready-made). Each application creates independent week records.
export const matchesPlan = (item, plan) => item.planId === plan.id || item.id === plan.id
const head = (s: string) => s?.replace(/^Тренировка \d+\.\s*/, '')
const isEmptyProgram = (p) =>
  !p?.title?.trim() && (!Array.isArray(p?.rows) || p.rows.every((r) => !r?.length))
const recorded = (e) =>
  e.checks?.some(Boolean) ||
  e.note ||
  e.weight ||
  e.edge ||
  e.reps ||
  e.pullSets?.some((x) => Object.values(x).some(Boolean)) ||
  ['skipped', 'rescheduled'].includes(e.status)
const hasStarted = (w) =>
  w.status === 'done' || !!w.note?.trim() || w.exercises?.some(recorded)

const policies = [
  {
    id: 'replace',
    title: 'Заменить нетронутые',
    hint: 'Начатые тренировки сохранятся',
  },
  {
    id: 'append',
    title: 'Добавить к текущим',
    hint: 'Оставить все существующие в неделе',
  },
  {
    id: 'skip',
    title: 'Пропустить занятые недели',
    hint: 'Изменять только пустые недели',
  },
]

export function Planner({ plans, standard = [], weeks, week, data, patch, apply, arrows, create }) {
  const programs = data.programs || []
  const program = programs.find((p) => p.id === data.programId)
  const [preview, show] = useState(false)
  const [openWeeks, setOpenWeeks] = useState<Record<number, boolean>>({})
  const [pickerSource, setPickerSource] = useState<'mine' | 'base'>(plans.length ? 'mine' : 'base')
  const isFutureId = typeof program?.firstWeek === 'string' && /^future-\d+$/.test(program.firstWeek)
  const first = weeks.some((w) => w.id === program?.firstWeek) || isFutureId ? program.firstWeek : week.id
  const [policy, choose] = useState('replace')
  const weekRefs = useRef<(HTMLElement | null)[]>([])
  const edit = (fields) => patch({ programs: programs.map((p) => (p === program ? { ...p, ...fields } : p)) })

  React.useEffect(() => {
    setOpenWeeks({})
    setPickerSource(plans.length ? 'mine' : 'base')
  }, [program?.id])

  React.useEffect(() => {
    if (!program && programs.some(isEmptyProgram)) {
      patch({ programs: programs.filter((p) => !isEmptyProgram(p)) })
    }
  }, [program, programs])

  const allPlans = React.useMemo(() => [...plans, ...standard], [plans, standard])
  const planMap = React.useMemo(() => new Map(allPlans.map((p) => [p.id, p])), [allPlans])

  function backToList() {
    patch({ programId: null, programs: programs.filter((p) => !isEmptyProgram(p)) })
  }

  if (!program) {
    const visiblePrograms = programs.filter((p) => !isEmptyProgram(p))
    return (
      <>
        <section className="create-tools stack">
          <Button
            variant="filled"
            icon={<StudioIcon name="plus" />}
            onClick={() => {
              const id = crypto.randomUUID()
              patch({
                programId: id,
                programs: [...visiblePrograms, { id, title: '', firstWeek: week.id, rows: [[]] }],
              })
            }}
          >
            Создать программу
          </Button>
          <small className="studio-hint">
            Выбери тренировки для нужных недель. Недостающие недели создадутся сами.
          </small>
        </section>
        {!visiblePrograms.length && (
          <div className="start-plan">
            <p>Пока нет программ. Собери план на одну или несколько недель и примени к расписанию.</p>
          </div>
        )}
        {visiblePrograms.map((p) => (
          <button key={p.id} className="weekly-session program-list-row" onClick={() => patch({ programId: p.id })}>
            <span className="studio-session-lead">
              <span className="studio-badge" data-tone="0">
                <StudioIcon name="calendar" />
              </span>
              <span>
                <strong>{p.title || 'Без названия'}</strong>
                <small>
                  {p.rows.length} нед. · {p.rows.flat().length} тренировок
                </small>
              </span>
            </span>
            <b>Открыть ›</b>
          </button>
        ))}
      </>
    )
  }

  const rows = program.rows
  const lastWeekNum = weeks.at(-1)?.number ?? 0
  const nextWeekNum = lastWeekNum + 1
  const nextWeekId = 'future-' + nextWeekNum
  const weekChoices = [
    ...weeks.map((w) => ({ id: w.id, number: w.number, label: 'Неделя ' + w.number })),
    { id: nextWeekId, number: nextWeekNum, label: 'Неделя ' + nextWeekNum + ' (новая)' },
  ]
  const existingIdx = weeks.findIndex((w) => w.id === first)
  const futureMatch = typeof first === 'string' && first.match(/^future-(\d+)$/)
  const index = existingIdx >= 0
    ? existingIdx
    : futureMatch
      ? weeks.length + Math.max(0, Number(futureMatch[1]) - nextWeekNum)
      : Math.max(0, weeks.findIndex((w) => w.id === week.id))
  const firstWeekObj = weekChoices.find((w) => w.id === first) ?? weekChoices[index] ?? weekChoices[0]
  const changeRow = (i, ids) => edit({ rows: rows.map((row, j) => (i === j ? ids : row)) })
  const activeSource = pickerSource === 'mine' && plans.length ? 'mine' : standard.length ? 'base' : 'mine'
  const pickerItems = activeSource === 'mine' ? plans : standard
  const targets = rows.map((ids, i) => {
    const current = weeks[index + i]
    const items = ids.map((id) => planMap.get(id)).filter(Boolean)
    const kept = current ? current.workouts.filter(hasStarted) : []
    const removed = current ? current.workouts.filter((w) => !hasStarted(w)) : []
    const pendingAppend = items.filter((p) => !current?.workouts.some((t) => matchesPlan(t, p)))
    const pendingReplace = items.filter((p) => !kept.some((t) => matchesPlan(t, p)))
    return {
      current,
      items,
      kept,
      removed,
      pendingAppend,
      pendingReplace,
      number: current?.number ?? lastWeekNum + (index + i - weeks.length + 1),
    }
  })

  const conflict = targets.some((t) => t.current?.workouts.length)
  const changes = targets.map((t) => {
    if (policy === 'skip') return t.current?.workouts.length ? [] : t.items
    if (policy === 'append') return t.pendingAppend
    return t.items
  })
  const count = targets.reduce((sum, t) => {
    if (policy === 'skip') return sum + (t.current?.workouts.length ? 0 : t.items.length)
    if (policy === 'append') return sum + t.pendingAppend.length
    return sum + t.pendingReplace.length
  }, 0)

  if (preview)
    return (
      <div className="stack studio-pane animate-viewEnter">
        <div className="line">
          <h1>Применить?</h1>
          <Button size="sm" icon={<StudioIcon name="back" />} onClick={() => show(false)}>
            Изменить
          </Button>
        </div>
        <h2>{program.title}</h2>
        {conflict && (
          <div className="paper stack" role="radiogroup" aria-label="В некоторых неделях уже есть тренировки">
            <strong className="policy-heading">В некоторых неделях уже есть тренировки</strong>
            {policies.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={policy === opt.id}
                className="policy-card"
                onClick={() => choose(opt.id)}
              >
                <span className="policy-dot" aria-hidden="true" />
                <span className="policy-copy">
                  <strong>{opt.title}</strong>
                  <small>{opt.hint}</small>
                </span>
              </button>
            ))}
          </div>
        )}
        {targets.map((t, i) => {
          const isSkipped = policy === 'skip' && !!t.current?.workouts.length
          return (
            <section key={i} className="paper stack">
              <div className="line">
                <h3>Неделя {t.number}</h3>
                {!t.current && <span className="week-status-badge" data-tone="active">Создастся</span>}
              </div>
              {policy === 'replace' && t.kept.length > 0 && (
                <small className="studio-hint">Сохранятся (есть записи): {t.kept.map((w) => w.title).join(', ')}</small>
              )}
              {policy === 'replace' && t.removed.length > 0 && (
                <small className="studio-hint">Заменятся: {t.removed.map((w) => w.title).join(', ')}</small>
              )}
              {policy === 'append' && !!t.current?.workouts.length && (
                <small className="studio-hint">Уже в плане: {t.current.workouts.map((w) => w.title).join(', ')}</small>
              )}
              {isSkipped && !!t.current?.workouts.length && (
                <small className="studio-hint">Неделя не изменится: {t.current.workouts.map((w) => w.title).join(', ')}</small>
              )}
              {t.items.map((plan) => {
                let state = 'add'
                if (isSkipped) state = 'skip'
                else if (policy === 'append' && !t.pendingAppend.includes(plan)) state = 'exists'
                else if (policy === 'replace' && !t.pendingReplace.includes(plan)) state = 'exists'
                const label = state === 'exists' ? 'уже есть' : state === 'skip' ? 'пропустить' : null
                return (
                  <div className="preview-item-row" key={plan.id}>
                    <span>{head(plan.title)}</span>
                    {label && (
                      <span className="week-status-badge" data-tone={state === 'exists' ? 'done' : 'neutral'}>
                        {label}
                      </span>
                    )}
                  </div>
                )
              })}
            </section>
          )
        })}
        {!count && <p role="status" className="studio-hint">Новых тренировок для добавления нет.</p>}
        <div className="tools program-preview-actions">
          <Button
            variant="filled"
            disabled={!count}
            icon={<StudioIcon name="check" />}
            onClick={(ev) => {
              animateWave(ev.currentTarget)
              apply(index, changes, policy === 'append' ? 'append' : 'replace')
              patch({ programId: null })
            }}
          >
            Применить программу · {count}
          </Button>
          <Button onClick={() => show(false)}>Назад</Button>
        </div>
      </div>
    )

  function removeWeekRow(i, targetEl?) {
    const prevRows = rows.slice()
    const nextRows = rows.filter((_, j) => j !== i)
    edit({ rows: nextRows })
    if (!rows[i].length) {
      notifyAction('Неделя убрана из программы', 'Вернуть', () => edit({ rows: prevRows }))
    } else {
      animateWave(targetEl)
    }
  }

  function duplicateWeekRow(i, targetEl?) {
    const nextRows = [...rows.slice(0, i + 1), rows[i].slice(), ...rows.slice(i + 1)]
    edit({ rows: nextRows })
    animateWave(targetEl)
  }

  function focusProgramTitle() {
    const el = document.getElementById('program-title-input')
    el?.focus()
    el?.scrollIntoView({ block: 'center' })
  }

  function openPreview() {
    if (!program.title.trim()) {
      focusProgramTitle()
      return notify('Укажи название программы')
    }
    const emptyIdx = targets.findIndex((t, i) => !t.items.length || t.items.length !== rows[i].length)
    if (emptyIdx >= 0) {
      weekRefs.current[emptyIdx]?.scrollIntoView({ block: 'center' })
      return notify('Выбери хотя бы одну тренировку для недели ' + targets[emptyIdx].number)
    }
    choose('replace')
    show(true)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function renderOption(t, ids, i) {
    const position = ids.indexOf(t.id)
    const included = position >= 0
    return (
      <button
        key={t.id}
        type="button"
        className="weekly-session program-option-row"
        aria-pressed={included}
        onClick={() => {
          setOpenWeeks((prev) => (prev[i] === undefined ? { ...prev, [i]: true } : prev))
          changeRow(i, included ? ids.filter((id) => id !== t.id) : [...ids, t.id])
        }}
      >
        <span className="studio-session-lead">
          <span className="studio-badge studio-badge-sm" data-tone={t.tone ?? 0}>
            <WorkoutGlyph icon={t.icon} id={t.planId || t.id} size={17} />
          </span>
          <span>
            <strong>
              {included && <b>{position + 1}. </b>}
              {head(t.title)}
            </strong>
            <small>{t.exercises.length} упр.</small>
          </span>
        </span>
        <AddMark selected={included} />
      </button>
    )
  }

  return (
    <div className="stack studio-pane animate-viewEnter">
      <div className="line">
        <h1>Программа</h1>
        <div className="line-actions">
          <Button size="sm" icon={<StudioIcon name="back" />} onClick={backToList}>
            К программам
          </Button>
          <DeleteControl
            number={'prog-' + program.id}
            label={'программу «' + (program.title || 'Без названия') + '»'}
            description="Уже добавленные в недели тренировки сохранятся."
            title="Удалить программу"
            onDelete={(el) => {
              patch({ programId: null, programs: programs.filter((p) => p !== program) })
              animateWave(el)
            }}
          />
        </div>
      </div>
      <section className="paper stack">
        <div className="studio-field">
          <label htmlFor="program-title-input">Название программы</label>
          <Input
            id="program-title-input"
            size="lg"
            maxLength={80}
            placeholder="Например, Подготовка к сезону"
            value={program.title}
            onValueChange={(title) => edit({ title })}
          />
        </div>
        <div className="load-field">
          <span>Начать с недели</span>
          <WeekButton
            label="Начать с недели"
            number={firstWeekObj.number}
            weeks={weekChoices}
            choose={(i) => edit({ firstWeek: weekChoices[i].id })}
          >
            <span>Неделя {firstWeekObj.number} ▾</span>
          </WeekButton>
        </div>
        <Button size="sm" icon={<StudioIcon name="plus" />} onClick={create}>
          Создать свою тренировку
        </Button>
      </section>
      {rows.map((ids, i) => {
        const target = targets[i]
        const isOpen = openWeeks[i] !== undefined ? openWeeks[i] : !ids.length
        const copySources = rows
          .map((r, j) => ({ id: 'copy-' + j, number: targets[j].number, label: 'Неделя ' + targets[j].number + ' (' + r.length + ' тр.)', ids: r }))
          .filter((_, j) => j !== i && rows[j].length > 0)
        return (
          <section
            key={i}
            className="paper stack"
            ref={(el) => {
              weekRefs.current[i] = el
            }}
          >
            <div className="line">
              <div className="program-week-heading">
                <h3>Неделя {target.number}</h3>
                <span className="week-status-badge" data-tone={target.items.length ? 'active' : 'neutral'}>
                  {target.items.length} тр.
                </span>
              </div>
              <div className="studio-row-bar" role="group" aria-label={'Управление неделей ' + target.number}>
                {ids.length > 0 && (
                  <Button
                    size="sm"
                    className="week-copy-btn"
                    icon={<StudioIcon name="copy" />}
                    aria-label={'Дублировать неделю ' + target.number}
                    title="Дублировать неделю"
                    onClick={(ev) => duplicateWeekRow(i, ev.currentTarget)}
                  />
                )}
                {rows.length > 1 && arrows(rows, i, (nextRows) => edit({ rows: nextRows }))}
                {rows.length > 1 &&
                  (ids.length > 0 ? (
                    <DeleteControl
                      number={'pw-' + i}
                      label={'неделю ' + target.number + ' из программы'}
                      description="Расписание уже применённых недель сохранится."
                      title="Удалить неделю"
                      onDelete={(el) => removeWeekRow(i, el)}
                    />
                  ) : (
                    <TrashButton label={'Удалить неделю ' + target.number} onClick={(ev) => removeWeekRow(i, ev.currentTarget)} />
                  ))}
              </div>
            </div>
            {!ids.length && copySources.length > 0 && (
              <div className="program-copy-row">
                <WeekButton
                  label={'Скопировать в неделю ' + target.number}
                  number=""
                  weeks={copySources}
                  choose={(idx) => {
                    changeRow(i, copySources[idx].ids.slice())
                    setOpenWeeks((prev) => ({ ...prev, [i]: false }))
                    animateWave(weekRefs.current[i])
                  }}
                >
                  <span>Скопировать из другой недели ▾</span>
                </WeekButton>
              </div>
            )}
            {target.items.length > 0 && (
              <div className="stack program-selected-list">
                {target.items.map((t, pos) => (
                  <div className="plan-row" key={t.id}>
                    <div className="program-selected-title">
                      <b>{pos + 1}.</b>
                      <span className="studio-badge studio-badge-sm" data-tone={t.tone ?? 0}>
                        <WorkoutGlyph icon={t.icon} id={t.planId || t.id} size={17} />
                      </span>
                      <span>{head(t.title)}</span>
                    </div>
                    <div className="studio-row-bar" role="group" aria-label={'Порядок · ' + head(t.title)}>
                      {target.items.length > 1 && arrows(ids, pos, (next) => changeRow(i, next))}
                      <TrashButton
                        subtle
                        label={'Удалить · ' + head(t.title)}
                        onClick={() => changeRow(i, ids.filter((id) => id !== t.id))}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <details className="studio-fold program-picker-fold" open={isOpen}>
              <summary
                onClick={(ev) => {
                  ev.preventDefault()
                  setOpenWeeks((prev) => ({ ...prev, [i]: !isOpen }))
                }}
              >
                <span>{isOpen ? 'Выбрать тренировки' : ids.length ? 'Добавить тренировку' : 'Выбрать тренировки'}</span>
                <span className="week-status-badge" data-tone="neutral">
                  {target.items.length}
                </span>
              </summary>
              <div className="stack studio-fold-body">
                {!allPlans.length && (
                  <small className="studio-hint">
                    Сначала собери тренировку. После сохранения вернёшься к этой программе.
                  </small>
                )}
                {plans.length > 0 && standard.length > 0 && (
                  <Tabs
                    className="shelf-tabs"
                    aria-label={'Источник тренировок · Неделя ' + target.number}
                    value={activeSource}
                    onValueChange={(next) => setPickerSource(next)}
                    items={[
                      { value: 'mine', label: 'Мои · ' + plans.length },
                      { value: 'base', label: 'Готовые · ' + standard.length },
                    ]}
                  />
                )}
                {pickerItems.length > 0 && (
                  <div className="stack program-picker-group">
                    {pickerItems.map((t) => renderOption(t, ids, i))}
                  </div>
                )}
                {ids.length > 0 && (
                  <Button
                    size="sm"
                    icon={<StudioIcon name="check" />}
                    onClick={() => setOpenWeeks((prev) => ({ ...prev, [i]: false }))}
                  >
                    Готово
                  </Button>
                )}
              </div>
            </details>
            {ids.length !== target.items.length && (
              <Button
                size="sm"
                onClick={() =>
                  edit({ rows: rows.map((r, j) => (i === j ? target.items.map((t) => t.id) : r)) })
                }
              >
                Очистить удалённые тренировки
              </Button>
            )}
          </section>
        )
      })}
      <Button icon={<StudioIcon name="plus" />} onClick={() => edit({ rows: [...rows, []] })}>
        Ещё неделя
      </Button>
      <small className="studio-hint">Черновик сохраняется автоматически. Расписание изменится после применения.</small>
      <div className="stack program-footer-actions">
        <Button variant="filled" icon={<StudioIcon name="check" />} onClick={openPreview}>
          Применить к расписанию
        </Button>
        <Button
          onClick={(ev) => {
            if (!program.title.trim()) {
              focusProgramTitle()
              return notify('Укажи название программы')
            }
            animateWave(ev.currentTarget)
            patch({ programId: null })
          }}
        >
          Сохранить без применения
        </Button>
      </div>
    </div>
  )
}

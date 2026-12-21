import React, { useState, useRef } from 'react'
import { Button, notify, notifyAction, animateWave, AddMark, DeleteControl, TrashButton } from './controls'

// Programs reference templates (custom or ready-made). Each application creates independent week records.
export const matchesPlan = (item, plan) => item.planId === plan.id || item.id === plan.id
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

export function Planner({ plans, standard = [], weeks, week, data, patch, apply, arrows, create }) {
  const programs = data.programs || []
  const program = programs.find((p) => p.id === data.programId)
  const [preview, show] = useState(false)
  const first = weeks.some((w) => w.id === program?.firstWeek) ? program.firstWeek : week.id
  const [policy, choose] = useState('replace')
  const titleRef = useRef<HTMLInputElement>(null)
  const weekRefs = useRef<(HTMLElement | null)[]>([])
  const edit = (fields) => patch({ programs: programs.map((p) => (p === program ? { ...p, ...fields } : p)) })

  const allPlans = React.useMemo(() => [...plans, ...standard], [plans, standard])
  const planMap = React.useMemo(() => new Map(allPlans.map((p) => [p.id, p])), [allPlans])

  function backToList() {
    if (program && !program.title.trim() && program.rows.every((r) => !r.length)) {
      patch({ programId: null, programs: programs.filter((p) => p !== program) })
    } else {
      patch({ programId: null })
    }
  }

  if (!program)
    return (
      <>
        <section className="create-tools stack">
          <Button
            variant="filled"
            onClick={() => {
              const id = crypto.randomUUID()
              patch({ programId: id, programs: [...programs, { id, title: '', firstWeek: week.id, rows: [[]] }] })
            }}
          >
            Создать программу
          </Button>
          <small className="studio-hint">
            Выбери тренировки для нужных недель. Недостающие недели создадутся сами.
          </small>
        </section>
        {!programs.length && (
          <div className="start-plan">
            <p>Пока нет программ. Собери план на одну или несколько недель и примени к расписанию.</p>
          </div>
        )}
        {programs.map((p) => (
          <button key={p.id} className="weekly-session program-list-row" onClick={() => patch({ programId: p.id })}>
            <span>
              {p.title || 'Без названия'}
              <small>
                {p.rows.length} нед. · {p.rows.flat().length} тренировок
              </small>
            </span>
            <b>Открыть ›</b>
          </button>
        ))}
      </>
    )

  const rows = program.rows
  const index = weeks.findIndex((w) => w.id === first)
  const changeRow = (i, ids) => edit({ rows: rows.map((row, j) => (i === j ? ids : row)) })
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
      number: current?.number ?? weeks.at(-1).number + index + i - weeks.length + 1,
    }
  })

  const conflict = targets.some((t) => t.current?.workouts.length)
  const changes = targets.map((t) => {
    if (policy === 'skip') return t.current?.workouts.length ? [] : t.items
    if (policy === 'append') return t.pendingAppend
    return t.items
  })
  const count = targets.reduce((sum, t, i) => {
    if (policy === 'skip') return sum + (t.current?.workouts.length ? 0 : t.items.length)
    if (policy === 'append') return sum + t.pendingAppend.length
    return sum + t.pendingReplace.length
  }, 0)

  if (preview)
    return (
      <div className="stack studio-pane animate-viewEnter">
        <div className="line">
          <h1>Применить?</h1>
          <button className="link" onClick={() => show(false)}>
            Изменить
          </button>
        </div>
        <h2>{program.title}</h2>
        {conflict && (
          <fieldset className="paper stack">
            <legend>В некоторых неделях уже есть тренировки</legend>
            <label className="policy-option">
              <input type="radio" name="policy" checked={policy === 'replace'} onChange={() => choose('replace')} />
              <span>Заменить нетронутые (начатые сохранятся)</span>
            </label>
            <label className="policy-option">
              <input type="radio" name="policy" checked={policy === 'append'} onChange={() => choose('append')} />
              <span>Добавить к текущим</span>
            </label>
            <label className="policy-option">
              <input type="radio" name="policy" checked={policy === 'skip'} onChange={() => choose('skip')} />
              <span>Пропустить занятые недели</span>
            </label>
          </fieldset>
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
                const label = state === 'exists' ? 'уже есть' : state === 'add' ? 'добавить' : 'пропустить'
                return (
                  <div className="preview-item-row" key={plan.id}>
                    <span>{plan.title}</span>
                    <span className="week-status-badge" data-tone={state === 'add' ? 'active' : state === 'exists' ? 'done' : 'neutral'}>
                      {label}
                    </span>
                  </div>
                )
              })}
            </section>
          )
        })}
        {!count && <p role="status" className="studio-hint">Новых тренировок для добавления нет.</p>}
        <div className="tools compose-actions">
          <Button
            variant="filled"
            disabled={!count}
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

  function removeWeekRow(i) {
    const prevRows = rows.slice()
    const nextRows = rows.filter((_, j) => j !== i)
    edit({ rows: nextRows })
    if (!rows[i].length) {
      notifyAction('Неделя убрана из программы', 'Вернуть', () => edit({ rows: prevRows }))
    } else {
      animateWave()
    }
  }

  function openPreview() {
    if (!program.title.trim()) {
      titleRef.current?.focus()
      titleRef.current?.scrollIntoView({ block: 'center' })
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
        className="weekly-session"
        aria-pressed={included}
        onClick={() => changeRow(i, included ? ids.filter((id) => id !== t.id) : [...ids, t.id])}
      >
        <span>
          {included && <b>{position + 1}. </b>}
          <span className="workout-mark" data-tone={t.tone ?? 0}>
            {t.icon || '◈'}
          </span>{' '}
          {t.title}
          <small>{t.exercises.length} упр.</small>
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
          <button className="link" onClick={backToList}>
            К программам
          </button>
          <DeleteControl
            number={'prog-' + program.id}
            label={'программу «' + (program.title || 'Без названия') + '»'}
            description="Уже добавленные в недели тренировки сохранятся."
            title="Удалить программу"
            onDelete={() => {
              patch({ programId: null, programs: programs.filter((p) => p !== program) })
              animateWave()
            }}
          />
        </div>
      </div>
      <section className="paper stack">
        <label>
          Название программы
          <input
            ref={titleRef}
            maxLength={80}
            placeholder="Например, Подготовка к сезону"
            value={program.title}
            onChange={(e) => edit({ title: e.target.value })}
          />
        </label>
        <label>
          Начать с недели
          <select value={first} onChange={(e) => edit({ firstWeek: e.target.value })}>
            {weeks.map((w) => (
              <option key={w.id} value={w.id}>
                Неделя {w.number}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={create}>＋ Создать свою тренировку</Button>
      </section>
      {rows.map((ids, i) => {
        const target = targets[i]
        return (
          <section
            key={i}
            className="paper stack"
            ref={(el) => {
              weekRefs.current[i] = el
            }}
          >
            <div className="line">
              <h3>Неделя {target.number}</h3>
              <div className="mini" role="group" aria-label={'Управление неделей ' + target.number}>
                {rows.length > 1 && arrows(rows, i, (nextRows) => edit({ rows: nextRows }))}
                {rows.length > 1 &&
                  (ids.length > 0 ? (
                    <DeleteControl
                      number={'pw-' + i}
                      label={'неделю ' + target.number + ' из программы'}
                      description="Расписание уже применённых недель сохранится."
                      title="Удалить неделю"
                      onDelete={() => removeWeekRow(i)}
                    />
                  ) : (
                    <TrashButton label={'Удалить неделю ' + target.number} onClick={() => removeWeekRow(i)} />
                  ))}
              </div>
            </div>
            {target.items.length > 0 && (
              <div className="stack program-selected-list">
                {target.items.map((t, pos) => (
                  <div className="plan-row" key={t.id}>
                    <div className="program-selected-title">
                      <b>{pos + 1}.</b>
                      <span className="workout-mark" data-tone={t.tone ?? 0}>
                        {t.icon || '◈'}
                      </span>
                      <span>{t.title}</span>
                    </div>
                    <div className="mini" role="group" aria-label={'Порядок · ' + t.title}>
                      {target.items.length > 1 && arrows(ids, pos, (next) => changeRow(i, next))}
                      <TrashButton
                        label={'Удалить · ' + t.title}
                        onClick={() => changeRow(i, ids.filter((id) => id !== t.id))}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <details className="studio-fold" open={!ids.length}>
              <summary>
                <span>＋ Выбрать тренировки</span>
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
                {plans.length > 0 && (
                  <div className="stack program-picker-group">
                    <small className="program-group-label">Мои тренировки · {plans.length}</small>
                    {plans.map((t) => renderOption(t, ids, i))}
                  </div>
                )}
                {standard.length > 0 && (
                  <div className="stack program-picker-group">
                    <small className="program-group-label">Готовые тренировки · {standard.length}</small>
                    {standard.map((t) => renderOption(t, ids, i))}
                  </div>
                )}
              </div>
            </details>
            {ids.length !== target.items.length && (
              <button
                className="link"
                onClick={() =>
                  edit({ rows: rows.map((r, j) => (i === j ? target.items.map((t) => t.id) : r)) })
                }
              >
                Очистить удалённые тренировки
              </button>
            )}
          </section>
        )
      })}
      <Button onClick={() => edit({ rows: [...rows, []] })}>＋ Ещё неделя</Button>
      <small className="studio-hint">Черновик сохраняется автоматически. Расписание изменится после применения.</small>
      <div className="stack program-footer-actions">
        <Button variant="filled" onClick={openPreview}>
          Применить к расписанию
        </Button>
        <Button
          onClick={(ev) => {
            if (!program.title.trim()) {
              titleRef.current?.focus()
              titleRef.current?.scrollIntoView({ block: 'center' })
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

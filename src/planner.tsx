import React, { useState } from 'react'
import { Button, notify, notifyAction, AddMark, DeleteControl } from './controls'

// Programs reference templates (custom or ready-made). Each application creates independent week records.
export const matchesPlan = (item, plan) => item.planId === plan.id || item.id === plan.id

export function Planner({ plans, standard = [], weeks, week, data, patch, apply, arrows, create }) {
  const programs = data.programs || []
  const program = programs.find((p) => p.id === data.programId)
  const [preview, show] = useState(false)
  const first = weeks.some((w) => w.id === program?.firstWeek) ? program.firstWeek : week.id
  const [policy, choose] = useState('')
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
              patch({ programId: id, programs: [...programs, { id, title: '', firstWeek: week.id, rows: [[], []] }] })
            }}
          >
            Создать программу
          </Button>
          <small className="studio-hint">
            Распредели свои и готовые тренировки по неделям. Расписание изменится только после подтверждения.
          </small>
        </section>
        {!programs.length && (
          <div className="start-plan">
            <p>Пока нет программ. Собери план на несколько недель — его можно применять к любым неделям.</p>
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
    const pending = items.filter((p) => !current?.workouts.some((t) => matchesPlan(t, p)))
    return { current, items, pending, number: current?.number ?? weeks.at(-1).number + index + i - weeks.length + 1 }
  })
  const conflict = targets.some((t) => t.current?.workouts.length && t.pending.length)
  const ready =
    !!program.title.trim() &&
    index >= 0 &&
    targets.every((t, i) => t.items.length && t.items.length === rows[i].length)
  const changes = targets.map((t) => (policy === 'skip' && t.current?.workouts.length ? [] : t.pending))
  const count = changes.flat().length

  if (preview)
    return (
      <>
        <div className="line">
          <h1>Предпросмотр</h1>
          <button className="link" onClick={() => show(false)}>
            Изменить
          </button>
        </div>
        <h2>{program.title}</h2>
        {targets.map(({ current, items, number, pending }, i) => (
          <section key={i} className="paper stack">
            <h3>Неделя {number}</h3>
            {!!current?.workouts.length && (
              <small>Уже в плане · {current.workouts.map((t) => t.title).join(', ')}</small>
            )}
            {current?.workouts.some(
              (t) => t.status === 'done' || t.note || t.exercises.some((e) => e.note || e.checks?.some(Boolean)),
            ) && <small>Есть записи. Отметки и заметки сохранятся.</small>}
            {items.map((t) => {
              const state = !pending.includes(t) ? 'exists' : changes[i].includes(t) ? 'add' : 'skip'
              const label = state === 'exists' ? 'уже есть' : state === 'add' ? 'добавить' : 'пропустить'
              return (
                <div className="preview-item-row" key={t.id}>
                  <span>{t.title}</span>
                  <span className="week-status-badge" data-tone={state === 'add' ? 'active' : state === 'exists' ? 'done' : 'neutral'}>
                    {label}
                  </span>
                </div>
              )
            })}
          </section>
        ))}
        {conflict && (
          <fieldset className="paper stack">
            <legend>В некоторых неделях уже есть план</legend>
            <label className="policy-option">
              <input type="radio" name="policy" checked={policy === 'append'} onChange={() => choose('append')} />
              <span>Добавить недостающие тренировки</span>
            </label>
            <label className="policy-option">
              <input type="radio" name="policy" checked={policy === 'skip'} onChange={() => choose('skip')} />
              <span>Пропустить занятые недели</span>
            </label>
          </fieldset>
        )}
        {!count && <p role="status" className="studio-hint">Новых тренировок для добавления нет.</p>}
        <Button
          variant="filled"
          disabled={!ready || !count || (conflict && !policy)}
          onClick={() => {
            apply(index, changes)
            patch({ programId: null })
            notify('Добавлено тренировок · ' + count)
          }}
        >
          Применить программу · {count}
        </Button>
        <Button onClick={() => show(false)}>Назад</Button>
      </>
    )

  function removeWeekRow(i) {
    const prevRows = rows.slice()
    const nextRows = rows.filter((_, j) => j !== i)
    edit({ rows: nextRows })
    if (!rows[i].length) {
      notifyAction('Неделя убрана из программы', 'Вернуть', () => edit({ rows: prevRows }))
    }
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

  const missingHint = !program.title.trim()
    ? 'Укажи название программы.'
    : targets.some((t, i) => !t.items.length || t.items.length !== rows[i].length)
      ? 'Выбери хотя бы одну тренировку для каждой недели.'
      : 'Расписание изменится только после применения.'

  return (
    <>
      <div className="line">
        <h1>Программа</h1>
        <button className="link" onClick={backToList}>
          К программам
        </button>
      </div>
      <label>
        Название программы
        <input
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
      {rows.map((ids, i) => {
        const target = targets[i]
        return (
          <section key={i} className="paper stack">
            <div className="line">
              <h3>Неделя {target.number}</h3>
              {rows.length > 1 && (
                <div className="mini" role="group" aria-label={'Порядок недели ' + target.number}>
                  {arrows(rows, i, (nextRows) => edit({ rows: nextRows }))}
                </div>
              )}
            </div>
            {target.items.length > 0 && (
              <div className="stack program-selected-list">
                {target.items.map((t, pos) => (
                  <div className="plan-row" key={t.id}>
                    <div className="program-selected-title">
                      <b>{pos + 1}.</b>{' '}
                      <span className="workout-mark" data-tone={t.tone ?? 0}>
                        {t.icon || '◈'}
                      </span>{' '}
                      <span>{t.title}</span>
                    </div>
                    <div className="mini" role="group" aria-label={'Порядок · ' + t.title}>
                      {target.items.length > 1 && arrows(ids, pos, (next) => changeRow(i, next))}
                      <button
                        className="danger"
                        aria-label={'Убрать · ' + t.title}
                        onClick={() => changeRow(i, ids.filter((id) => id !== t.id))}
                      >
                        ×
                      </button>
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
                Убрать ссылки на удалённые тренировки
              </button>
            )}
            {rows.length > 1 && (
              <div className="program-week-remove">
                {ids.length > 0 ? (
                  <>
                    <DeleteControl
                      number={'pw-' + i}
                      label={'неделю ' + target.number + ' из программы'}
                      description="Расписание уже применённых недель сохранится."
                      title="Убрать неделю"
                      onDelete={() => removeWeekRow(i)}
                    />
                    <small>Убрать неделю</small>
                  </>
                ) : (
                  <button className="link danger" onClick={() => removeWeekRow(i)}>
                    Убрать неделю
                  </button>
                )}
              </div>
            )}
          </section>
        )
      })}
      <Button onClick={() => edit({ rows: [...rows, []] })}>＋ Ещё неделя</Button>
      <small className="studio-hint">Сохранено автоматически. {missingHint}</small>
      <Button
        onClick={() => {
          patch({ programId: null })
          notify('Программа сохранена')
        }}
        disabled={!program.title.trim()}
      >
        Сохранить программу
      </Button>
      <Button
        variant="filled"
        disabled={!ready}
        onClick={() => {
          choose('')
          show(true)
          window.scrollTo(0, 0)
        }}
      >
        Предпросмотр
      </Button>
      <div className="draft-discard">
        <DeleteControl
          number={'prog-' + program.id}
          label={'программу «' + (program.title || 'Черновик') + '»'}
          description="Уже добавленные в недели тренировки сохранятся."
          title="Удалить программу"
          onDelete={() => {
            patch({ programId: null, programs: programs.filter((p) => p !== program) })
            notify('Программа удалена')
          }}
        />
        <small>Удалить программу</small>
      </div>
    </>
  )
}

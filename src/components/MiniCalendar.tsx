import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { DaysMap } from '../types'
import {
  WEEKDAYS_SHORT,
  addMonths,
  formatMonthYear,
  getMonthGrid,
  isSameDay,
  isToday,
  toKey,
} from '../utils/date'

interface MiniCalendarProps {
  selectedDate: Date
  days: DaysMap
  onSelect: (date: Date) => void
}

export function MiniCalendar({ selectedDate, days, onSelect }: MiniCalendarProps) {
  const [viewDate, setViewDate] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  )

  useEffect(() => {
    setViewDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1))
  }, [selectedDate])

  const grid = useMemo(
    () => getMonthGrid(viewDate.getFullYear(), viewDate.getMonth()),
    [viewDate],
  )

  return (
    <section className="card calendar-card">
      <div className="calendar-head">
        <h2 className="card-title">{formatMonthYear(viewDate)}</h2>
        <div className="calendar-nav">
          <button
            type="button"
            className="icon-btn small"
            onClick={() => setViewDate((d) => addMonths(d, -1))}
            aria-label="Предыдущий месяц"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="icon-btn small"
            onClick={() => setViewDate((d) => addMonths(d, 1))}
            aria-label="Следующий месяц"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="calendar-grid">
        {WEEKDAYS_SHORT.map((day) => (
          <span key={day} className="calendar-weekday">
            {day}
          </span>
        ))}
        {grid.map((date) => {
          const key = toKey(date)
          const tasks = days[key]?.tasks ?? []
          const hasTasks = tasks.length > 0
          const hasWorkouts = (days[key]?.workouts ?? []).length > 0
          const allDone = hasTasks && tasks.every((t) => t.done)
          const inMonth = date.getMonth() === viewDate.getMonth()
          const selected = isSameDay(date, selectedDate)

          return (
            <button
              key={key}
              type="button"
              className={[
                'calendar-day',
                inMonth ? '' : 'outside',
                selected ? 'selected' : '',
                isToday(date) ? 'today' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelect(date)}
              aria-label={date.toDateString()}
              aria-pressed={selected}
            >
              <span>{date.getDate()}</span>
              {(hasTasks || hasWorkouts) && (
                <span className="calendar-dots">
                  {hasTasks && (
                    <i className={`calendar-dot ${allDone ? 'done' : ''}`} />
                  )}
                  {hasWorkouts && <i className="calendar-dot is-workout" />}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}

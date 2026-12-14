import { useState, type FormEvent, type RefObject } from 'react'
import { Check, ChevronDown, Clock, Flag, Plus } from 'lucide-react'
import {
  CATEGORIES,
  CATEGORY_IDS,
  PRIORITIES,
  type CategoryId,
  type Priority,
} from '../types'

interface AddTaskProps {
  onAdd: (task: {
    title: string
    time: string
    category: CategoryId
    priority: Priority
  }) => void
  inputRef: RefObject<HTMLInputElement>
}

export function AddTask({ onAdd, inputRef }: AddTaskProps) {
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [category, setCategory] = useState<CategoryId>('work')
  const [priority, setPriority] = useState<Priority>('medium')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    onAdd({ title: trimmed, time, category, priority })
    setTitle('')
    setTime('')
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <div className="composer-title">
        <Plus size={20} className="composer-plus" />
        <input
          ref={inputRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Что нужно сделать?"
          aria-label="Название задачи"
          maxLength={140}
        />
      </div>
      <div className="composer-controls">
        <label className="field time-field">
          <Clock size={15} />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-label="Время"
          />
        </label>

        <label className="field select-field">
          <span
            className="dot"
            style={{ background: CATEGORIES[category].color }}
          />
          <span className="select-wrap">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryId)}
              aria-label="Категория"
            >
              {CATEGORY_IDS.map((id) => (
                <option key={id} value={id}>
                  {CATEGORIES[id].label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </span>
        </label>

        <label className="field select-field">
          <Flag size={15} style={{ color: PRIORITIES[priority].color }} />
          <span className="select-wrap">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              aria-label="Приоритет"
            >
              {(Object.keys(PRIORITIES) as Priority[]).map((id) => (
                <option key={id} value={id}>
                  {PRIORITIES[id].label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </span>
        </label>

        <button type="submit" className="btn-primary">
          <Check size={17} />
          <span>Добавить</span>
        </button>
      </div>
    </form>
  )
}

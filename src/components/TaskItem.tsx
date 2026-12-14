import { useState, type CSSProperties } from 'react'
import { Check, Clock, Flag, Pencil, Trash2, X } from 'lucide-react'
import { CATEGORIES, PRIORITIES, type Task } from '../types'

interface TaskItemProps {
  task: Task
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onEdit: (id: string, title: string) => void
}

export function TaskItem({ task, onToggle, onDelete, onEdit }: TaskItemProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task.title)

  const category = CATEGORIES[task.category]
  const priority = PRIORITIES[task.priority]

  const startEditing = () => {
    setDraft(task.title)
    setEditing(true)
  }

  const commitEdit = () => {
    const trimmed = draft.trim()
    if (trimmed && trimmed !== task.title) {
      onEdit(task.id, trimmed)
    }
    setEditing(false)
  }

  const style = {
    '--cat': category.color,
    '--prio': priority.color,
  } as CSSProperties

  return (
    <li className={`task ${task.done ? 'done' : ''}`} style={style}>
      <button
        type="button"
        className={`check ${task.done ? 'checked' : ''}`}
        onClick={() => onToggle(task.id)}
        aria-label={task.done ? 'Снять отметку' : 'Отметить выполненной'}
        aria-pressed={task.done}
      >
        <Check size={14} strokeWidth={3} />
      </button>

      {editing ? (
        <form
          className="task-edit"
          onSubmit={(e) => {
            e.preventDefault()
            commitEdit()
          }}
        >
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraft(task.title)
                setEditing(false)
              }
            }}
            maxLength={140}
            aria-label="Название задачи"
          />
          <button type="submit" className="icon-btn small" aria-label="Сохранить">
            <Check size={15} />
          </button>
          <button
            type="button"
            className="icon-btn small"
            onClick={() => {
              setDraft(task.title)
              setEditing(false)
            }}
            aria-label="Отмена"
          >
            <X size={15} />
          </button>
        </form>
      ) : (
        <div className="task-body">
          <p className="task-title" onDoubleClick={startEditing}>
            {task.title}
          </p>
          <div className="task-meta">
            {task.time && (
              <span className="meta">
                <Clock size={12} />
                {task.time}
              </span>
            )}
            <span className="meta category">
              <i className="dot" />
              {category.label}
            </span>
            {task.priority !== 'low' && (
              <span className="meta priority">
                <Flag size={12} />
                {priority.label}
              </span>
            )}
          </div>
        </div>
      )}

      {!editing && (
        <div className="task-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={startEditing}
            aria-label="Редактировать задачу"
          >
            <Pencil size={16} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            onClick={() => onDelete(task.id)}
            aria-label="Удалить задачу"
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </li>
  )
}

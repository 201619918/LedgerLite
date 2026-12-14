import { useState } from 'react'
import type { Category, TxType } from '../types'
import { isCustom, ICON_CHOICES, colorAt, nameExists, nameExistsForEdit } from '../lib/categories'
import { countByCategory } from '../lib/store'
import { DropSelect, type DropOption } from './DropSelect'

interface Props {
  categories: Category[]
  items: Array<{ categoryId: string }>
  onAdd: (input: {
    name: string
    icon: string
    type: TxType
    color: string
  }) => Promise<Category | null>
  onUpdate: (id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>) => Promise<void>
  onRemove: (id: string) => Promise<void>
  onBack: () => void
  busy: boolean
  error: string
}

const typeOptions: DropOption[] = [
  { value: 'expense', label: '支出分类' },
  { value: 'income', label: '收入分类' },
]

interface FormState {
  id: string | null  // null = 新增
  name: string
  icon: string
  type: TxType
  color: string
}

/** 自定义分类管理：系统分类只读，自定义分类可新增/改名/改图标/删除。 */
export function CategoryManager({
  categories, items, onAdd, onUpdate, onRemove, onBack, busy, error,
}: Props) {
  const [type, setType] = useState<TxType>('expense')
  const [form, setForm] = useState<FormState | null>(null)
  const [localError, setLocalError] = useState('')
  const [pendingRemove, setPendingRemove] = useState<Category | null>(null)

  const visible = categories.filter((c) => c.type === type)

  function openAdd() {
    setLocalError('')
    setForm({
      id: null,
      name: '',
      icon: '🏷️',
      type,
      color: colorAt(categories.length),
    })
  }

  function openEdit(cat: Category) {
    setLocalError('')
    setForm({ id: cat.id, name: cat.name, icon: cat.icon, type: cat.type, color: cat.color })
  }

  async function saveForm() {
    if (!form) return
    const current = form
    const name = current.name.trim()
    if (!name) { setLocalError('请输入分类名称'); return }
    // 新增时禁止和任何已有分类重名；编辑时只和其他自定义分类比较，
    // 允许保留历史上与预置同名的名称，避免改个图标都被拦下。
    const duplicated = current.id
      ? nameExistsForEdit(name, current.type, current.id)
      : nameExists(name, current.type)
    if (duplicated) {
      setLocalError('同类型下已有同名分类')
      return
    }
    setLocalError('')
    if (current.id) {
      await onUpdate(current.id, { name, icon: current.icon, color: current.color })
    } else {
      await onAdd({ name, icon: current.icon, type: current.type, color: current.color })
    }
    setForm(null)
  }

  async function confirmRemove() {
    if (!pendingRemove) return
    await onRemove(pendingRemove.id)
    setPendingRemove(null)
  }

  return (
    <div className="category-manager">
      <div className="manager-head">
        <button className="manager-back" onClick={onBack} aria-label="返回">‹</button>
        <h2>分类管理</h2>
      </div>

      <div className="manager-filter">
        <DropSelect
          className="manager-type-drop"
          value={type}
          options={typeOptions}
          onChange={(v) => { setType(v as TxType); setForm(null) }}
          ariaLabel="分类类型"
        />
        <button className="manager-add-btn" onClick={openAdd} disabled={busy}>＋ 新增分类</button>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="manager-list">
        {visible.map((cat) => {
          const custom = isCustom(cat.id)
          const used = countByCategory(items, cat.id)
          return (
            <div key={cat.id} className="manager-row">
              <span className="manager-icon" style={{ background: `${cat.color}1a` }}>{cat.icon}</span>
              <div className="manager-info">
                <span className="manager-name">{cat.name}</span>
                <span className="manager-meta">{custom ? '自定义' : '系统内置'} · {used} 笔</span>
              </div>
              {custom && (
                <div className="manager-actions">
                  <button onClick={() => openEdit(cat)} aria-label="编辑分类" title="编辑">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                  <button
                    className="danger"
                    onClick={() => setPendingRemove(cat)}
                    disabled={used > 0}
                    aria-label="删除分类"
                    title={used > 0 ? `有 ${used} 笔账单，不能删除` : '删除分类'}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {form && (
        <div className="dialog-backdrop" onClick={() => setForm(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="dialog-title">{form.id ? '编辑分类' : '新增分类'}</div>
            <div className="dialog-form">
              <input
                className="note-input"
                placeholder="分类名称（最多 8 字）"
                value={form.name}
                maxLength={8}
                onChange={(e) => { setForm({ ...form, name: e.target.value }); setLocalError('') }}
              />
              <div className="icon-picker">
                {ICON_CHOICES.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    className={form.icon === icon ? 'selected' : ''}
                    onClick={() => setForm({ ...form, icon })}
                  >
                    {icon}
                  </button>
                ))}
              </div>
              <div className="color-picker">
                {Array.from({ length: 8 }, (_, i) => colorAt(i)).map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={form.color === color ? 'selected' : ''}
                    style={{ background: color }}
                    onClick={() => setForm({ ...form, color })}
                    aria-label={`颜色 ${color}`}
                  />
                ))}
              </div>
              {localError && <p className="form-error">{localError}</p>}
              <button className="primary-btn" onClick={() => void saveForm()} disabled={busy}>
                {busy ? '请稍候…' : form.id ? '保存修改' : '创建分类'}
              </button>
              <button className="dialog-link" onClick={() => setForm(null)}>取消</button>
            </div>
          </div>
        </div>
      )}

      {pendingRemove && (
        <div className="dialog-backdrop" onClick={() => setPendingRemove(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
            <div className="dialog-title">删除分类</div>
            <div className="dialog-body">确定删除分类「{pendingRemove.name}」吗？此操作不可恢复。</div>
            <div className="dialog-actions">
              <button className="dialog-btn ghost" onClick={() => setPendingRemove(null)}>取消</button>
              <button className="dialog-btn danger" onClick={() => void confirmRemove()} disabled={busy}>确认删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

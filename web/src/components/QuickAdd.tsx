import { useEffect, useRef, useState } from 'react'
import type { Transaction, TxType, Category } from '../types'
import {
  yuanToCents,
  sanitizeAmountInput,
  isValidAmount,
  todayKey,
  dateToOccurredAt,
} from '../lib/money'
import { DatePicker } from './DatePicker'
import { newId } from '../lib/id'
import { ICON_CHOICES, colorAt, nameExists } from '../lib/categories'

interface Props {
  onAdd: (tx: Transaction) => void
  categories: Category[]
  onAddCategory: (input: {
    name: string
    icon: string
    type: TxType
    color: string
  }) => Promise<Category | null>
}

export function QuickAdd({ onAdd, categories, onAddCategory }: Props) {
  const [type, setType] = useState<TxType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('food')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayKey)
  const [error, setError] = useState('')
  const [addingCategory, setAddingCategory] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatIcon, setNewCatIcon] = useState('🏷️')
  const [newCatColor, setNewCatColor] = useState(() => colorAt(categories.length))
  const [catError, setCatError] = useState('')
  const [catBusy, setCatBusy] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)

  // 打开即聚焦金额框，随手记的核心体验
  useEffect(() => {
    amountRef.current?.focus()
  }, [])

  // 分类列表或收支类型变化时校正选中项；新建分类后列表刷新会带上它，
  // 所以这里不能用 categoryId 做依赖，否则刚选中的新分类会被立刻重置掉。
  useEffect(() => {
    if (!categories.length) return
    setCategoryId((prev) => {
      if (categories.some((c) => c.id === prev && c.type === type)) return prev
      return categories.find((c) => c.type === type)?.id ?? ''
    })
  }, [categories, type])

  const visibleCategories = categories.filter((c) => c.type === type)

  function switchType(next: TxType) {
    setType(next)
    setCategoryId(categories.find((c) => c.type === next)?.id ?? '')
    setError('')
  }

  function openAddCategory() {
    setNewCatName('')
    setNewCatIcon('🏷️')
    setNewCatColor(colorAt(categories.length))
    setCatError('')
    setAddingCategory(true)
  }

  async function saveCategory() {
    const name = newCatName.trim()
    if (!name) {
      setCatError('请输入分类名称')
      return
    }
    if (nameExists(name, type)) {
      setCatError('同类型下已有同名分类')
      return
    }
    setCatBusy(true)
    setCatError('')
    try {
      const created = await onAddCategory({ name, icon: newCatIcon, type, color: newCatColor })
      if (created) setCategoryId(created.id)
      setAddingCategory(false)
      setError('')
    } catch (err) {
      setCatError(err instanceof Error ? err.message : '新增分类失败')
    } finally {
      setCatBusy(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (date > todayKey()) {
      setError('记账日期不能晚于今天')
      return
    }
    const cents = yuanToCents(amount)
    if (cents === null) {
      // 区分错误类型，给出可操作的提示
      if (!amount.trim()) setError('请输入金额')
      else if (!isValidAmount(amount)) setError('金额格式错误：整数最多 7 位，小数最多 2 位，且必须大于 0')
      else setError('金额超出上限（最大 9999999.99）')
      amountRef.current?.focus()
      return
    }
    onAdd({
      id: newId(),
      type,
      amountCents: cents,
      categoryId,
      note: note.trim(),
      // 发生时间取用户选择的日期；今天是当前时刻，补记历史日期取当天中午
      occurredAt: dateToOccurredAt(date),
      createdAt: new Date().toISOString(),
    })
    setAmount('')
    setNote('')
    setDate(todayKey()) // 记完回到今天，避免连续记账误记为历史日期
    setError('')
    amountRef.current?.focus()
  }

  return (
    <form className="card quick-add" onSubmit={handleSubmit}>
      <div className="add-top-row">
        <div className="type-switch">
          <button
            type="button"
            className={type === 'expense' ? 'active expense' : ''}
            onClick={() => switchType('expense')}
          >
            支出
          </button>
          <button
            type="button"
            className={type === 'income' ? 'active income' : ''}
            onClick={() => switchType('income')}
          >
            收入
          </button>
        </div>
        <DatePicker value={date} onChange={setDate} maxDate={todayKey()} />
      </div>

      <div className="amount-row">
        <span className="currency">¥</span>
        <input
          ref={amountRef}
          className="amount-input"
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          value={amount}
          onChange={(e) => {
            // 即时过滤非法字符，用户根本敲不进字母/多余小数点
            setAmount(sanitizeAmountInput(e.target.value))
            setError('')
          }}
          aria-label="金额，整数最多7位，小数最多2位"
          title="整数最多 7 位，小数最多 2 位"
        />
      </div>
      {error && <p className="form-error">{error}</p>}

      <div className="category-grid">
        {visibleCategories.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`category-chip ${categoryId === c.id ? 'selected' : ''}`}
            onClick={() => setCategoryId(c.id)}
            style={{ '--chip-color': c.color } as React.CSSProperties}
          >
            <span className="chip-icon">{c.icon}</span>
            <span>{c.name}</span>
          </button>
        ))}
        <button type="button" className="category-chip add-chip" onClick={openAddCategory}>
          <span className="chip-icon">＋</span>
          <span>新增类型</span>
        </button>
      </div>

      <input
        className="note-input"
        type="text"
        placeholder="备注（可选）"
        value={note}
        maxLength={40}
        onChange={(e) => setNote(e.target.value)}
        aria-label="备注"
      />

      <button className="primary-btn" type="submit">
        记一笔
      </button>

      {addingCategory && (
        <div className="dialog-backdrop" onClick={() => { if (!catBusy) setAddingCategory(false) }}>
          <div
            className="dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="dialog-title">新增{type === 'expense' ? '支出' : '收入'}类型</div>
            <div className="dialog-form">
              <input
                className="note-input"
                placeholder="分类名称（最多 8 字）"
                value={newCatName}
                maxLength={8}
                onChange={(e) => { setNewCatName(e.target.value); setCatError('') }}
              />
              <div className="icon-picker">
                {ICON_CHOICES.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    className={newCatIcon === icon ? 'selected' : ''}
                    onClick={() => setNewCatIcon(icon)}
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
                    className={newCatColor === color ? 'selected' : ''}
                    style={{ background: color }}
                    onClick={() => setNewCatColor(color)}
                    aria-label={`颜色 ${color}`}
                  />
                ))}
              </div>
              {catError && <p className="form-error">{catError}</p>}
              <button
                className="primary-btn"
                type="button"
                onClick={() => void saveCategory()}
                disabled={catBusy}
              >
                {catBusy ? '请稍候…' : '创建并选中'}
              </button>
              <button
                className="dialog-link"
                type="button"
                onClick={() => setAddingCategory(false)}
                disabled={catBusy}
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  )
}

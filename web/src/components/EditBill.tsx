import { useEffect, useRef, useState } from 'react'
import type { Transaction, TxType, Category } from '../types'
import {
  centsToYuan,
  yuanToCents,
  sanitizeAmountInput,
  isValidAmount,
  todayKey,
  dateToOccurredAt,
  dayKey,
} from '../lib/money'
import { DatePicker } from './DatePicker'

interface Props {
  tx: Transaction
  categories: Category[]
  onSave: (tx: Transaction) => void
  onCancel: () => void
}

/** 编辑账单弹窗：字段与「记一笔」一致，保存时保留原 id / createdAt。 */
export function EditBill({ tx, categories, onSave, onCancel }: Props) {
  const [type, setType] = useState<TxType>(tx.type)
  const [amount, setAmount] = useState(centsToYuan(tx.amountCents))
  const [categoryId, setCategoryId] = useState(tx.categoryId)
  const [note, setNote] = useState(tx.note)
  const [date, setDate] = useState(dayKey(tx.occurredAt))
  const [error, setError] = useState('')
  const amountRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    amountRef.current?.focus()
    amountRef.current?.select()
  }, [])

  const visibleCategories = categories.filter((c) => c.type === type)

  // 切换类型时若当前分类不属于新类型，落到该类型第一个分类
  function switchType(next: TxType) {
    setType(next)
    const stillValid = categories.some((c) => c.id === categoryId && c.type === next)
    if (!stillValid) {
      setCategoryId(categories.find((c) => c.type === next)?.id ?? '')
    }
    setError('')
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (date > todayKey()) {
      setError('日期不能晚于今天')
      return
    }
    const cents = yuanToCents(amount)
    if (cents === null) {
      if (!amount.trim()) setError('请输入金额')
      else if (!isValidAmount(amount)) setError('金额格式错误：整数最多 7 位，小数最多 2 位，且必须大于 0')
      else setError('金额超出上限')
      amountRef.current?.focus()
      return
    }
    if (!categoryId) {
      setError('请选择一个分类')
      return
    }
    onSave({
      ...tx,
      type,
      amountCents: cents,
      categoryId,
      note: note.trim(),
      occurredAt: dateToOccurredAt(date),
    })
  }

  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div
        className="dialog edit-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="dialog-title">编辑账单</div>
        <form className="edit-form" onSubmit={handleSubmit}>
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
                setAmount(sanitizeAmountInput(e.target.value))
                setError('')
              }}
              aria-label="金额"
            />
          </div>

          <div className="category-grid edit-category-grid">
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
          {error && <p className="form-error">{error}</p>}

          <div className="dialog-actions edit-actions">
            <button type="button" className="dialog-btn ghost" onClick={onCancel}>取消</button>
            <button type="submit" className="dialog-btn danger">保存修改</button>
          </div>
        </form>
      </div>
    </div>
  )
}

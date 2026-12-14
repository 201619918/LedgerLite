import { useMemo, useState } from 'react'
import type { Transaction, TxType, Category } from '../types'
import { categoryOf, categoriesOfType } from '../lib/categories'
import { centsToYuan, formatDayLabel, dayKey, currentMonth, todayKey } from '../lib/money'
import { groupByDay } from '../lib/stats'
import { DatePicker } from './DatePicker'
import { DropSelect, type DropOption } from './DropSelect'
import { EditBill } from './EditBill'

interface Props {
  items: Transaction[]
  categories: Category[]
  onRemove: (id: string) => void
  onUpdate: (tx: Transaction) => void
  loggedIn: boolean
  onClearLocal: () => void
  onManageCategories: () => void
}

export function BillList({
  items, categories, onRemove, onUpdate, loggedIn, onClearLocal, onManageCategories,
}: Props) {
  // 默认查询区间：当月 1 号 ~ 今天；收支必须二选一，默认查支出
  const defaultFrom = `${currentMonth()}-01`
  const defaultTo = todayKey()
  const [filter, setFilter] = useState<TxType>('expense')
  const [categoryId, setCategoryId] = useState('all')
  const [fromDate, setFromDate] = useState(defaultFrom)
  const [toDate, setToDate] = useState(defaultTo)
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null)
  const [pendingEdit, setPendingEdit] = useState<Transaction | null>(null)
  const [pendingClear, setPendingClear] = useState(false)

  const rangeInvalid = Boolean(fromDate && toDate && fromDate > toDate)
  const isDefault = filter === 'expense' && categoryId === 'all'
    && fromDate === defaultFrom && toDate === defaultTo

  // 分类下拉选项：只显示当前收支类型下的分类
  const categoryOptions: DropOption[] = [
    { value: 'all', label: '全部分类' },
    ...categoriesOfType(filter).map((c) => ({ value: c.id, label: c.name, icon: c.icon })),
  ]

  // 收支类型 + 消费分类 + 日期范围筛选。日期用 dayKey（本地日历日），与输入同一口径。
  const visible = useMemo(() => {
    const rows = items.filter((tx) => {
      if (tx.type !== filter) return false
      if (categoryId !== 'all' && tx.categoryId !== categoryId) return false
      if (!fromDate && !toDate) return true
      const day = dayKey(tx.occurredAt)
      if (fromDate && day < fromDate) return false
      if (toDate && day > toDate) return false
      return true
    })
    // 显式按发生时间降序，不依赖存储适配器的返回顺序
    return rows.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
  }, [items, filter, categoryId, fromDate, toDate])

  const groups = useMemo(() => groupByDay(visible), [visible])

  function resetQuery() {
    setFilter('expense')
    setCategoryId('all')
    setFromDate(defaultFrom)
    setToDate(defaultTo)
  }

  // 切换收支类型时，若当前分类不属于新类型则清空，避免出现「收入+餐饮」这类空结果
  function switchFilter(next: TxType) {
    setFilter(next)
    if (categoryId !== 'all' && categoryOf(categoryId).type !== next) {
      setCategoryId('all')
    }
  }

  const confirmDelete = () => {
    if (!pendingDelete) return
    onRemove(pendingDelete.id)
    setPendingDelete(null)
  }

  const confirmClear = () => {
    onClearLocal()
    setPendingClear(false)
  }

  return (
    <div className="bill-list">
      <div className="query-bar">
        {/* 第一个查询条件：时间范围 */}
        <div className="date-range-row">
          <DatePicker value={fromDate} onChange={setFromDate} clearable maxDate={todayKey()} />
          <span className="date-range-sep">至</span>
          <DatePicker value={toDate} onChange={setToDate} clearable maxDate={todayKey()} />
          {!isDefault && (
            <button className="reset-query-btn" onClick={resetQuery}>重置</button>
          )}
        </div>
        {rangeInvalid && (
          <p className="form-error">开始日期不能晚于结束日期</p>
        )}
        {/* 第二个查询条件：收支类型（二选一） + 消费分类 */}
        <div className="filter-bar">
          {(['expense', 'income'] as TxType[]).map((f) => (
            <button
              key={f}
              className={filter === f ? 'filter-chip active' : 'filter-chip'}
              onClick={() => switchFilter(f)}
            >
              {f === 'expense' ? '支出' : '收入'}
            </button>
          ))}
          <DropSelect
            className="category-drop"
            value={categoryId}
            options={categoryOptions}
            onChange={setCategoryId}
            ariaLabel="消费分类筛选"
          />
          <button
            className="manage-cat-btn"
            onClick={onManageCategories}
            aria-label="分类管理"
            title="分类管理"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
        <div className="query-summary">
          <span>共 {visible.length} 条</span>
          <span>按时间从新到旧</span>
        </div>
      </div>

      {!loggedIn && items.length > 0 && (
        <div className="clear-local-bar">
          <span>这些数据仅保存在本机</span>
          <button className="clear-local-btn" onClick={() => setPendingClear(true)}>清空本地数据</button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty-state">还没有账单，先在「记一笔」里添加吧</div>
      ) : visible.length === 0 ? (
        <div className="empty-state">没有符合查询条件的账单</div>
      ) : (
        [...groups.entries()].map(([day, txs]) => {
          const dayExpense = txs
            .filter((tx) => tx.type === 'expense')
            .reduce((s, tx) => s + tx.amountCents, 0)
          return (
            <section key={day} className="day-group">
              <div className="day-header">
                <span>{formatDayLabel(txs[0].occurredAt)}</span>
                {dayExpense > 0 && <span>支出 ¥{centsToYuan(dayExpense)}</span>}
              </div>
              {txs.map((tx) => {
                const cat = categoryOf(tx.categoryId)
                return (
                  <div key={tx.id} className="bill-row">
                    <span className="bill-icon" style={{ background: `${cat.color}1a` }}>
                      {cat.icon}
                    </span>
                    <div className="bill-main">
                      <span className="bill-name">{cat.name}</span>
                      <span className="bill-note">{tx.note || '—'}</span>
                    </div>
                    <span className={`bill-amount ${tx.type}`}>
                      {tx.type === 'expense' ? '-' : '+'}¥{centsToYuan(tx.amountCents)}
                    </span>
                    <button
                      className="row-edit-btn"
                      onClick={() => setPendingEdit(tx)}
                      aria-label="编辑"
                      title="编辑"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      className="delete-btn"
                      onClick={() => setPendingDelete(tx)}
                      aria-label="删除"
                      title="删除"
                    >
                      ×
                    </button>
                  </div>
                )
              })}
            </section>
          )
        })
      )}

      {pendingClear && (
        <div className="dialog-backdrop" onClick={() => setPendingClear(false)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
            <div className="dialog-title">清空本地数据</div>
            <div className="dialog-body">
              确定清空本机全部 {items.length} 条账单吗？清空后本机数据无法恢复，云端数据不受影响。
            </div>
            <div className="dialog-actions">
              <button className="dialog-btn ghost" onClick={() => setPendingClear(false)}>取消</button>
              <button className="dialog-btn danger" onClick={confirmClear}>确认清空</button>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="dialog-backdrop" onClick={() => setPendingDelete(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
            <div className="dialog-title">删除账单</div>
            <div className="dialog-body">
              确定删除「{categoryOf(pendingDelete.categoryId).name} · ¥{centsToYuan(pendingDelete.amountCents)}」这条账单吗？删除后无法恢复。
            </div>
            <div className="dialog-actions">
              <button className="dialog-btn ghost" onClick={() => setPendingDelete(null)}>取消</button>
              <button className="dialog-btn danger" onClick={confirmDelete}>确认删除</button>
            </div>
          </div>
        </div>
      )}

      {pendingEdit && (
        <EditBill
          tx={pendingEdit}
          categories={categories}
          onSave={(updated) => {
            onUpdate(updated)
            setPendingEdit(null)
          }}
          onCancel={() => setPendingEdit(null)}
        />
      )}
    </div>
  )
}

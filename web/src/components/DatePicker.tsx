import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { todayKey } from '../lib/money'

interface Props {
  value: string // YYYY-MM-DD，本地日历日；空串表示不限日期
  onChange: (value: string) => void
  clearable?: boolean // 账单查询用：允许清空表示「不限日期」
  maxDate?: string // 可选上限（YYYY-MM-DD）；超出则置灰不可选，且不显示该日期之后的月份
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

/**
 * 账单日期选择器（自研日历面板）。
 * 原生 input[type=date] 的弹窗由浏览器/系统渲染，样式无法定制，
 * 因此这里用统一的浮层日历，手机与桌面外观一致。
 * 选中值仍是 YYYY-MM-DD，默认今天；写入逻辑由 money.dateToOccurredAt 处理。
 */
export function DatePicker({ value, onChange, clearable = false, maxDate }: Props) {
  const [open, setOpen] = useState(false)
  const [viewMonth, setViewMonth] = useState(() => dayjs(value || todayKey()).startOf('month'))
  const [popLeft, setPopLeft] = useState(0)
  const wrapRef = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const selected = value || todayKey()
  const today = todayKey()
  const limit = maxDate || ''
  // 视图月份不能超过上限所在月（否则会露出整月不可选的空白）
  const maxMonth = limit ? dayjs(limit).startOf('month') : null

  // 浮层水平偏移：相对触发按钮，左对齐为基准，超出视口右边界时左移，保证不溢出屏幕
  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const wrap = wrapRef.current
      const pop = popRef.current
      if (!wrap || !pop) return
      const wrapRect = wrap.getBoundingClientRect()
      const popW = pop.offsetWidth
      const margin = 8
      // 期望浮层左边缘与触发按钮左边缘对齐；若右侧溢出则改为右对齐触发按钮
      let leftOnScreen = wrapRect.left
      if (leftOnScreen + popW > window.innerWidth - margin) {
        leftOnScreen = wrapRect.right - popW
      }
      leftOnScreen = Math.max(margin, Math.min(leftOnScreen, window.innerWidth - popW - margin))
      setPopLeft(leftOnScreen - wrapRect.left) // 转成相对 .date-picker 的偏移
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open])

  // 点击面板外关闭（pointerdown 兼容鼠标与触摸）
  useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    if (!open) setViewMonth(dayjs(selected).startOf('month'))
    setOpen((v) => !v)
  }

  function pick(key: string) {
    if (limit && key > limit) return // 兜底：不选超过上限的日期
    onChange(key)
    setOpen(false)
  }

  // 生成日历格子：以周一为一周起点，固定 6 行 × 7 列，布局稳定
  const startPad = (viewMonth.day() + 6) % 7
  const gridStart = viewMonth.subtract(startPad, 'day')
  const cells = Array.from({ length: 42 }, (_, i) => gridStart.add(i, 'day'))

  const display = clearable && !value
    ? '不限日期'
    : dayjs(selected).format('YYYY年M月D日')

  return (
    <div className="date-picker" ref={wrapRef}>
      <button
        type="button"
        className="date-trigger"
        onClick={toggle}
        aria-label="选择账单日期"
        aria-expanded={open}
      >
        <svg className="date-cal-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3 10h18" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span>{display}</span>
      </button>

      {open && (
        <div
          className="date-popover"
          ref={popRef}
          role="dialog"
          aria-label="选择日期"
          style={{ left: popLeft }}
        >
          <div className="cal-head">
            <button
              type="button"
              className="cal-nav"
              onClick={() => setViewMonth((m) => m.subtract(1, 'month'))}
              aria-label="上个月"
            >
              ‹
            </button>
            <span className="cal-title">{viewMonth.format('YYYY年M月')}</span>
            <button
              type="button"
              className="cal-nav"
              onClick={() => setViewMonth((m) => m.add(1, 'month'))}
              aria-label="下个月"
              disabled={Boolean(maxMonth && !viewMonth.isBefore(maxMonth, 'month'))}
            >
              ›
            </button>
          </div>

          <div className="cal-weekdays">
            {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
          </div>

          <div className="cal-grid">
            {cells.map((d) => {
              const key = d.format('YYYY-MM-DD')
              const inMonth = d.isSame(viewMonth, 'month')
              const disabled = Boolean(limit && key > limit)
              const cls = ['cal-day']
              if (!inMonth) cls.push('outside')
              if (key === today) cls.push('today')
              if (value && key === value) cls.push('selected')
              if (disabled) cls.push('disabled')
              return (
                <button
                  key={key}
                  type="button"
                  className={cls.join(' ')}
                  onClick={() => pick(key)}
                  disabled={disabled}
                >
                  {d.date()}
                </button>
              )
            })}
          </div>

          <div className="cal-footer">
            {clearable && (
              <button type="button" className="cal-clear" onClick={() => pick('')}>
                清除
              </button>
            )}
            <button
              type="button"
              className="cal-today"
              onClick={() => { setViewMonth(dayjs().startOf('month')); pick(today) }}
            >
              回到今天
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

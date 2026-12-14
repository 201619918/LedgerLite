import { useEffect, useRef, useState } from 'react'

export interface DropOption {
  value: string
  label: string
  icon?: string // 可选 emoji 图标（分类下拉用）
}

interface Props {
  value: string
  options: DropOption[]
  onChange: (value: string) => void
  ariaLabel: string
  className?: string // 触发按钮的附加样式（账单分类 / 统计周期各一套）
  align?: 'left' | 'right' // 浮层相对触发按钮的对齐方向
  maxHeight?: number // 浮层列表最大高度（超出滚动）
}

/**
 * 自定义下拉：原生 <select> 的弹窗由系统渲染、样式无法统一，
 * 这里用与日期浮层一致的浮层列表，手机与桌面外观相同。
 * 点击外部 / Esc 关闭，选中项高亮，支持图标。
 */
export function DropSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  align = 'right',
  maxHeight = 320,
}: Props) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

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

  const current = options.find((o) => o.value === value)

  function pick(next: string) {
    onChange(next)
    setOpen(false)
  }

  return (
    <div className={`drop-select ${className}`} ref={wrapRef}>
      <button
        type="button"
        className="drop-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-expanded={open}
      >
        <span className="drop-trigger-text">
          {current?.icon && <span className="drop-icon">{current.icon}</span>}
          {current?.label ?? ''}
        </span>
        <svg className="drop-chevron" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          className={`drop-popover ${align === 'left' ? 'align-left' : ''}`}
          role="listbox"
          aria-label={ariaLabel}
        >
          <div className="drop-list" style={{ maxHeight }}>
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={o.value === value}
                className={`drop-option ${o.value === value ? 'selected' : ''}`}
                onClick={() => pick(o.value)}
              >
                {o.icon && <span className="drop-icon">{o.icon}</span>}
                <span className="drop-option-label">{o.label}</span>
                {o.value === value && (
                  <svg className="drop-check" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                    <path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

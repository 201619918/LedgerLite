import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { PieChart } from 'echarts/charts'
import { TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

// 按需注册，避免全量引入 ECharts 导致包体积过大
echarts.use([PieChart, TooltipComponent, CanvasRenderer])
import { centsToYuan } from '../lib/money'
import type { StatsData } from '../lib/insights'
import {
  periodOptions,
  periodFromAnchor,
  periodLabel,
  shiftPeriod,
  isFuturePeriod,
  type Granularity,
  type Period,
} from '../lib/period'
import type { TxType } from '../types'
import { DropSelect } from './DropSelect'

interface Props {
  stats: StatsData
  txType: TxType
  loading: boolean
  onTypeChange: (type: TxType) => void
  onGranularityChange: (granularity: Granularity) => void
  onPeriodChange: (period: Period) => void
}

const GRANULARITIES: Array<{ value: Granularity; label: string }> = [
  { value: 'week', label: '周' },
  { value: 'month', label: '月' },
  { value: 'year', label: '年' },
]

export function MonthlyStats({
  stats,
  txType,
  loading,
  onTypeChange,
  onGranularityChange,
  onPeriodChange,
}: Props) {
  const chartRef = useRef<HTMLDivElement>(null)
  const chartInstance = useRef<ReturnType<typeof echarts.init> | null>(null)

  const period = stats.period
  const isExpense = txType === 'expense'
  const total = isExpense ? stats.expenseCents : stats.incomeCents
  const slices = isExpense ? stats.expenseSlices : stats.incomeSlices

  useEffect(() => {
    if (!chartRef.current) return
    chartInstance.current = echarts.init(chartRef.current)
    const onResize = () => chartInstance.current?.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chartInstance.current?.dispose()
    }
  }, [])

  useEffect(() => {
    chartInstance.current?.setOption({
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string; value: number; percent: number }) =>
          `${p.name}<br/>¥${centsToYuan(p.value)} (${p.percent.toFixed(1)}%)`,
      },
      series: [
        {
          type: 'pie',
          // 加宽环、缩小镂空，让各分类占比扇区更大更直观
          radius: ['28%', '72%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: true,
          label: {
            show: true,
            formatter: '{d}%',
            fontSize: 11,
            color: '#4b5563',
          },
          labelLine: { length: 8, length2: 6 },
          emphasis: { scale: true, scaleSize: 6 },
          data: slices.map((s) => ({
            name: s.name,
            value: s.amountCents,
            itemStyle: { color: s.color },
          })),
        },
      ],
    })
  }, [slices])

  return (
    <div className="stats-view">
      {/* 第一查询条件：时间粒度。周/月/年占满整行 */}
      <div className="period-block">
        <div className="granularity-tabs">
          {GRANULARITIES.map((g) => (
            <button
              key={g.value}
              className={period.granularity === g.value ? 'active' : ''}
              onClick={() => onGranularityChange(g.value)}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* 同一行：左=支出/收入大类，右=查询时间（周切换器 / 月年下拉） */}
      <div className="stats-filter-row">
        <div className="type-tabs">
          <button
            className={isExpense ? 'active' : ''}
            onClick={() => onTypeChange('expense')}
          >
            支出
          </button>
          <button
            className={!isExpense ? 'active' : ''}
            onClick={() => onTypeChange('income')}
          >
            收入
          </button>
        </div>
        <div className="period-control">
          {period.granularity === 'week' ? (
            <div className="week-switcher">
              <button onClick={() => onPeriodChange(shiftPeriod(period, -1))} aria-label="上一周">‹</button>
              <span>{periodLabel(period)}</span>
              <button
                onClick={() => onPeriodChange(shiftPeriod(period, 1))}
                aria-label="下一周"
                disabled={isFuturePeriod(shiftPeriod(period, 1))}
              >›</button>
            </div>
          ) : (
            <DropSelect
              className="period-drop"
              value={period.anchor}
              options={periodOptions(period)}
              onChange={(anchor) => onPeriodChange(periodFromAnchor(period.granularity, anchor))}
              ariaLabel={period.granularity === 'month' ? '选择月份' : '选择年份'}
              maxHeight={280}
            />
          )}
        </div>
      </div>

      {/* 汇总卡片跟随大类展示：只显示当前大类的金额与笔数，结余作为整体指标保留 */}
      <div className="summary-cards">
        <div className={`summary-card ${isExpense ? 'expense' : 'income'}`}>
          <span>本期{isExpense ? '支出' : '收入'}</span>
          <strong>¥{centsToYuan(total)}</strong>
        </div>
        <div className="summary-card count">
          <span>{isExpense ? '支出' : '收入'}笔数</span>
          <strong>{(isExpense ? stats.expenseCount : stats.incomeCount)} 笔</strong>
        </div>
        <div className="summary-card balance">
          <span>结余</span>
          <strong>¥{centsToYuan(stats.balanceCents)}</strong>
        </div>
      </div>

      <div className="card chart-card">
        <h3>{isExpense ? '支出' : '收入'}构成 · {centsToYuan(total)} 元 · {(isExpense ? stats.expenseCount : stats.incomeCount)} 笔</h3>
        <div ref={chartRef} className="chart" />
        {slices.length === 0 && (
          <div className="chart-empty">{loading ? '统计加载中…' : `本期暂无${isExpense ? '支出' : '收入'}数据`}</div>
        )}
      </div>

      {slices.length > 0 && (
        <div className="card category-list">
          {slices.map((s) => (
            <div key={s.categoryId} className="category-row">
              <span className="dot" style={{ background: s.color }} />
              <span className="cat-name">{s.name}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{ width: `${s.percent}%`, background: s.color }}
                />
              </div>
              <span className="cat-amount">¥{centsToYuan(s.amountCents)}</span>
              <span className="cat-percent">{s.percent.toFixed(0)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, Picker, Canvas } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { centsToYuan } from '../../shared/money'
import {
  currentPeriod, periodRange, periodLabel, shiftPeriod, periodOptions,
  isFuturePeriod, type Granularity, type Period,
} from '../../shared/period'
import { totalByRange, countByRange, summarizeByCategory } from '../../shared/stats'
import type { TxType } from '../../shared/types'
import * as store from '../../lib/store'

type ChartCache = {
  node: { width: number; height: number; getContext: (t: '2d') => CanvasRenderingContext2D }
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  dpr: number
}

export default function Stats() {
  const [granularity, setGranularity] = useState<Granularity>('month')
  const [period, setPeriod] = useState<Period>(() => currentPeriod('month'))
  const [type, setType] = useState<TxType>('expense')
  const [version, setVersion] = useState(0)
  const chartRef = useRef<ChartCache | null>(null)

  useEffect(() => store.subscribe(() => setVersion((v) => v + 1)), [])

  const changeGranularity = (g: Granularity) => {
    setGranularity(g)
    setPeriod(currentPeriod(g))
  }
  const shift = (delta: number) => {
    const next = shiftPeriod(period, delta)
    if (!isFuturePeriod(next)) setPeriod(next)
  }

  // 月/年用下拉选择，选项本身只到当前周期，天然不含未来周期
  const options = useMemo(() => periodOptions(period), [period])
  const optionLabels = useMemo(() => options.map((o) => o.label), [options])
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === period.anchor))
  const choosePeriod = (index: number) => {
    const option = options[index]
    if (!option) return
    const next = { granularity, anchor: option.value }
    if (!isFuturePeriod(next)) setPeriod(next)
  }

  const { transactions } = store.getSnapshot()
  const range = useMemo(() => periodRange(period), [period])
  const total = useMemo(() => totalByRange(transactions, range, type), [transactions, range, type, version])
  const count = useMemo(() => countByRange(transactions, range, type), [transactions, range, type, version])
  const expenseTotal = useMemo(
    () => totalByRange(transactions, range, 'expense'),
    [transactions, range, version],
  )
  const incomeTotal = useMemo(
    () => totalByRange(transactions, range, 'income'),
    [transactions, range, version],
  )
  const balance = incomeTotal - expenseTotal
  const slices = useMemo(
    () => summarizeByCategory(transactions, range, type, store.categoryOf),
    [transactions, range, type, version],
  )

  // Canvas 2D 自绘实心扇形图：首次异步拿节点，之后复用缓存的 ctx 同步重绘，避免每次切换都卡顿
  useEffect(() => {
    if (!slices.length) {
      chartRef.current = null // canvas 会因空态卸载，缓存作废
      return
    }

    // 高清屏最多按 2x 渲染，避免 3x 屏上重绘像素过多
    const dpr = Math.min(Taro.getSystemInfoSync().pixelRatio || 1, 2)

    const draw = (cache: ChartCache) => {
      const { ctx, width, height } = cache
      ctx.clearRect(0, 0, width, height)

      const size = Math.min(width, height)
      const cx = width / 2
      const cy = height / 2
      // 实心扇形：半径给外侧引导线和百分比文字留出空间
      const radius = size / 2 - 46
      const labelR = radius + 14

      ctx.font = '10px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#6b7280'

      let angle = -Math.PI / 2
      for (const slice of slices) {
        const sweep = (slice.percent / 100) * Math.PI * 2
        // 实心扇区：从圆心出发画弧再闭合填充
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.arc(cx, cy, radius, angle, angle + sweep)
        ctx.closePath()
        ctx.fillStyle = slice.color
        ctx.fill()
        // 扇区之间加白色分隔线，多个扇区时才画（单扇区无接缝）
        if (slices.length > 1) {
          ctx.strokeStyle = '#fff'
          ctx.lineWidth = 2
          ctx.stroke()
        }

        const mid = angle + sweep / 2
        const dx = Math.cos(mid)
        const dy = Math.sin(mid)
        ctx.beginPath()
        ctx.strokeStyle = '#d1d5db'
        ctx.lineWidth = 1
        ctx.moveTo(cx + dx * radius, cy + dy * radius)
        ctx.lineTo(cx + dx * labelR, cy + dy * labelR)
        ctx.stroke()

        ctx.fillStyle = '#6b7280'
        ctx.fillText(`${slice.percent.toFixed(2)}%`, cx + dx * labelR, cy + dy * labelR)
        angle += sweep
      }
    }

    const cached = chartRef.current
    if (cached && cached.dpr === dpr) {
      draw(cached)
      return
    }

    Taro.createSelectorQuery()
      .select('#stats-donut')
      .fields({ node: true, size: true })
      .exec((res) => {
        const info = res?.[0] as any
        if (!info?.node) return
        const node = info.node as ChartCache['node']
        const ctx = node.getContext('2d')
        node.width = info.width * dpr
        node.height = info.height * dpr
        ctx.scale(dpr, dpr)
        const cache: ChartCache = { node, ctx, width: info.width, height: info.height, dpr }
        chartRef.current = cache
        draw(cache)
      })
  }, [slices])

  return (
    <View className='page'>
      <View className='card'>
        <View className='stats-filter-row'>
          <View className='seg granularity-seg'>
            {(['week', 'month', 'year'] as Granularity[]).map((g) => (
              <View key={g} className={`seg-item ${granularity === g ? 'active' : ''}`} onClick={() => changeGranularity(g)}>
                {g === 'week' ? '周' : g === 'month' ? '月' : '年'}
              </View>
            ))}
          </View>
          {granularity === 'week' ? (
            <View className='period-nav'>
              <Text className='period-nav-arrow' onClick={() => shift(-1)}>‹</Text>
              <Text className='period-nav-label'>{periodLabel(period)}</Text>
              <Text
                className={`period-nav-arrow ${isFuturePeriod(shiftPeriod(period, 1)) ? 'disabled' : ''}`}
                onClick={() => shift(1)}
              >›</Text>
            </View>
          ) : (
            <View className='period-picker-wrap'>
              <Picker
                className='period-picker'
                mode='selector'
                range={optionLabels}
                value={selectedIndex}
                onChange={(e) => choosePeriod(Number(e.detail.value))}
              >
                <View className='period-dropdown'>
                  <Text className='period-dropdown-text'>{periodLabel(period)}</Text>
                  <Text className='period-dropdown-caret'>▾</Text>
                </View>
              </Picker>
            </View>
          )}
        </View>
      </View>

      <View className='card'>
        <View className='seg'>
          <View className={`seg-item ${type === 'expense' ? 'active' : ''}`} onClick={() => setType('expense')}>支出</View>
          <View className={`seg-item ${type === 'income' ? 'active' : ''}`} onClick={() => setType('income')}>收入</View>
        </View>
        <View className='summary-grid'>
          <View className='summary-item'>
            <Text className='summary-label'>本期{type === 'expense' ? '支出' : '收入'}</Text>
            <Text className={`summary-value ${type === 'expense' ? 'expense' : 'income'}`}>
              ¥{centsToYuan(total)}
            </Text>
          </View>
          <View className='summary-item'>
            <Text className='summary-label'>{type === 'expense' ? '支出' : '收入'}笔数</Text>
            <Text className='summary-value'>{count} 笔</Text>
          </View>
          <View className='summary-item'>
            <Text className='summary-label'>结余</Text>
            <Text className={`summary-value ${balance >= 0 ? 'income' : 'expense'}`}>
              ¥{centsToYuan(balance)}
            </Text>
          </View>
        </View>
      </View>

      <View className='card'>
        <View className='chart-card-title'>
          {type === 'expense' ? '支出' : '收入'}构成 · ¥{centsToYuan(total)} 元 · {count} 笔
        </View>
        {slices.length === 0 ? (
          <View className='empty'>该周期暂无数据</View>
        ) : (
          <View className='chart-wrap'>
            <Canvas type='2d' id='stats-donut' className='stats-donut' />
          </View>
        )}
      </View>

      <View className='card'>
        <Text className='title'>分类占比</Text>
        {slices.length === 0 && <View className='empty'>该周期暂无数据</View>}
        {slices.map((s) => (
          <View key={s.categoryId} style='margin-top:24rpx'>
            <View className='row between'>
              <Text>{s.name}</Text>
              <Text className='muted'>¥{centsToYuan(s.amountCents)} · {s.percent.toFixed(1)}%</Text>
            </View>
            <View style='background:#f0f1f5;height:12rpx;border-radius:6rpx;margin-top:10rpx'>
              <View style={`background:${s.color};height:12rpx;border-radius:6rpx;width:${Math.min(100, s.percent)}%`} />
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}

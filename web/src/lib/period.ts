/**
 * 统计周期：支出/收入两个大类下的 周 / 月 / 年 三种时间粒度。
 * 周期统一用 anchor（代表日/月/年）描述，再解析成 [startDate, endDate) 的本地日历日区间
 * （YYYY-MM-DD，闭区间两端），与 dayKey 口径一致，避免 UTC 跨日导致统计偏差。
 */
import dayjs from 'dayjs'

export type Granularity = 'week' | 'month' | 'year'

export interface Period {
  granularity: Granularity
  anchor: string // week: 该周任意一天的 YYYY-MM-DD；month: YYYY-MM；year: YYYY
}

export interface DayRange {
  from: string // YYYY-MM-DD 含
  to: string // YYYY-MM-DD 含
}

/** 当前时刻所在的周期 */
export function currentPeriod(granularity: Granularity): Period {
  const now = dayjs()
  if (granularity === 'week') return { granularity, anchor: now.format('YYYY-MM-DD') }
  if (granularity === 'month') return { granularity, anchor: now.format('YYYY-MM') }
  return { granularity, anchor: String(now.year()) }
}

/**
 * 把周期解析成日期闭区间。
 * - 周：以周一为一周起点（中国习惯），取所在周一~周日
 * - 月：当月 1 号 ~ 月末
 * - 年：当年 1 月 1 日 ~ 12 月 31 日
 */
export function periodRange(period: Period): DayRange {
  const { granularity, anchor } = period
  if (granularity === 'week') {
    const d = dayjs(anchor)
    const dow = d.day() // 0=周日
    const monday = d.subtract(dow === 0 ? 6 : dow - 1, 'day')
    return {
      from: monday.format('YYYY-MM-DD'),
      to: monday.add(6, 'day').format('YYYY-MM-DD'),
    }
  }
  if (granularity === 'month') {
    const m = dayjs(`${anchor}-01`)
    return {
      from: m.format('YYYY-MM-DD'),
      to: m.endOf('month').format('YYYY-MM-DD'),
    }
  }
  return {
    from: `${anchor}-01-01`,
    to: `${anchor}-12-31`,
  }
}

/** 周期展示文案 */
export function periodLabel(period: Period): string {
  const { granularity, anchor } = period
  if (granularity === 'week') {
    const { from, to } = periodRange(period)
    const a = dayjs(from)
    const b = dayjs(to)
    if (a.month() === b.month()) {
      return `${a.year()}年${a.month() + 1}月${a.date()}日 - ${b.date()}日`
    }
    return `${a.format('M月D日')} - ${b.format('M月D日')}`
  }
  if (granularity === 'month') {
    const [y, m] = anchor.split('-')
    return `${y}年${Number(m)}月`
  }
  return `${anchor}年`
}

/**
 * 周期是否晚于当前周期（本周/本月/本年之后）。
 * 统计只允许查询到当前周期为止，不允许选择未来。
 */
export function isFuturePeriod(period: Period): boolean {
  const cur = currentPeriod(period.granularity)
  if (period.granularity === 'week') {
    // 用所在周一比较，避免同一周内不同 anchor 日造成误判
    return periodRange(period).from > periodRange(cur).from
  }
  // month 为 "YYYY-MM"、year 为 "YYYY"，字典序即时间序
  return period.anchor > cur.anchor
}

/** 周期前后移动（周用左右按钮） */
export function shiftPeriod(period: Period, delta: number): Period {
  const { granularity, anchor } = period
  if (granularity === 'week') {
    return {
      granularity,
      anchor: dayjs(anchor).add(delta * 7, 'day').format('YYYY-MM-DD'),
    }
  }
  if (granularity === 'month') {
    return {
      granularity,
      anchor: dayjs(`${anchor}-01`).add(delta, 'month').format('YYYY-MM'),
    }
  }
  return { granularity, anchor: String(Number(anchor) + delta) }
}

/** 下拉框选项：以当前周期为基准，往前 12 期，最远到当前期为止（不允许未来） */
export function periodOptions(period: Period): Array<{ value: string; label: string }> {
  const now = currentPeriod(period.granularity)
  const list: Array<{ value: string; label: string }> = []
  for (let delta = -12; delta <= 0; delta++) {
    const p = shiftPeriod(now, delta)
    list.push({ value: p.anchor, label: periodLabel(p) })
  }
  // 当前选中的周期若不在默认区间内且不是未来周期，补进去，避免下拉框显示空白
  if (!isFuturePeriod(period) && !list.some((o) => o.value === period.anchor)) {
    list.push({ value: period.anchor, label: periodLabel(period) })
  }
  return list
}

/** 从下拉框选值构造周期 */
export function periodFromAnchor(granularity: Granularity, anchor: string): Period {
  return { granularity, anchor }
}

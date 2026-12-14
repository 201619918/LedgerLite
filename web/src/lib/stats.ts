import type { Transaction, TxType } from '../types'
import { categoryOf } from './categories'
import { dayKey } from './money'
import type { DayRange } from './period'

// 按天分组：{ '2026-12-13': [tx, ...], ... }
export function groupByDay(items: Transaction[]): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>()
  for (const tx of items) {
    const key = dayKey(tx.occurredAt)
    const bucket = groups.get(key) ?? []
    bucket.push(tx)
    groups.set(key, bucket)
  }
  return groups
}

export interface CategorySlice {
  categoryId: string
  name: string
  color: string
  amountCents: number
  percent: number
}

/** 一条账单的本地日历日是否落在周期内（闭区间），与输入口径一致 */
export function inRange(tx: Transaction, range: DayRange): boolean {
  const day = dayKey(tx.occurredAt)
  return day >= range.from && day <= range.to
}

/**
 * 按分类汇总某个日期区间的支出或收入，返回按金额倒序的占比切片。
 * 用本地日历日归属周期，与账单列表 dayKey / 云端北京时间口径一致。
 */
export function summarizeByCategory(
  items: Transaction[],
  range: DayRange,
  type: TxType,
): CategorySlice[] {
  const scoped = items.filter((tx) => tx.type === type && inRange(tx, range))
  const total = scoped.reduce((sum, tx) => sum + tx.amountCents, 0)
  const byCategory = new Map<string, number>()
  for (const tx of scoped) {
    byCategory.set(
      tx.categoryId,
      (byCategory.get(tx.categoryId) ?? 0) + tx.amountCents,
    )
  }
  return [...byCategory.entries()]
    .map(([categoryId, amountCents]) => {
      const cat = categoryOf(categoryId)
      return {
        categoryId,
        name: cat.name,
        color: cat.color,
        amountCents,
        percent: total === 0 ? 0 : (amountCents / total) * 100,
      }
    })
    .sort((a, b) => b.amountCents - a.amountCents)
}

/** 某周期收入 / 支出合计 */
export function totalByRange(
  items: Transaction[],
  range: DayRange,
  type: TxType,
): number {
  return items
    .filter((tx) => tx.type === type && inRange(tx, range))
    .reduce((sum, tx) => sum + tx.amountCents, 0)
}

/** 某周期内的账单笔数（可指定收支类型，不传则两类都算） */
export function countByRange(items: Transaction[], range: DayRange, type?: TxType): number {
  return items.filter(
    (tx) => inRange(tx, range) && (type === undefined || tx.type === type),
  ).length
}

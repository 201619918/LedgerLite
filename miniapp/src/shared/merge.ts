import type { Transaction } from './types'

/**
 * 同步合并的纯逻辑。存储读写（localStorage / Taro Storage）由各端适配器提供，
 * 通过参数传入墓碑列表，共享层本身不碰任何平台 API。
 */

/** 内容指纹：用业务内容而非 ID 识别同一条账单 */
export function fingerprint(tx: Transaction): string {
  const time = new Date(tx.occurredAt).toISOString()
  return [
    tx.type,
    String(Number(tx.amountCents)),
    tx.categoryId,
    time,
    (tx.note ?? '').trim(),
  ].join('|')
}

export interface MergePlan {
  toUpload: Transaction[]
  toPull: Transaction[]
  toSoftDelete: Transaction[]
  duplicates: number
}

/** 计算合并计划，不产生副作用。tombstones 为本端已删除账单的指纹列表。 */
export function planMerge(
  local: Transaction[],
  cloud: Transaction[],
  tombstones: string[],
): MergePlan {
  const tombSet = new Set(tombstones)
  const localFp = new Map(local.map((tx) => [fingerprint(tx), tx]))
  const cloudFp = new Map(cloud.map((tx) => [fingerprint(tx), tx]))

  const toUpload = local.filter((tx) => !cloudFp.has(fingerprint(tx)))
  const toPull: Transaction[] = []
  const toSoftDelete: Transaction[] = []
  let duplicates = 0

  for (const tx of cloud) {
    const fp = fingerprint(tx)
    if (localFp.has(fp)) {
      duplicates++
    } else if (tombSet.has(fp)) {
      toSoftDelete.push(tx)
    } else {
      toPull.push(tx)
    }
  }
  return { toUpload, toPull, toSoftDelete, duplicates }
}

/** 把云端合并回本地：按指纹补缺，不覆盖本地已有，也不复活墓碑。 */
export function mergePullIntoLocal(
  local: Transaction[],
  cloud: Transaction[],
  tombstones: string[],
): Transaction[] {
  const tombSet = new Set(tombstones)
  const existing = new Set(local.map(fingerprint))
  const additions = cloud.filter(
    (tx) => !existing.has(fingerprint(tx)) && !tombSet.has(fingerprint(tx)),
  )
  return [...local, ...additions]
}

import type { Transaction } from '../types'

/**
 * 内容指纹：用业务内容而非 ID 识别同一条账单。
 * 本地 UUID 与云端雪花 ID 必然不同，只有内容能对上。
 * 发生时间统一到毫秒，避免两端序列化精度差异导致误判。
 */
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

const TOMBSTONE_KEY = 'ledger.deleted.fingerprints.v1'

export function readTombstones(): string[] {
  try {
    const raw = localStorage.getItem(TOMBSTONE_KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

export function addTombstone(tx: Transaction): void {
  const fp = fingerprint(tx)
  const set = new Set(readTombstones())
  set.add(fp)
  localStorage.setItem(TOMBSTONE_KEY, JSON.stringify([...set]))
}

export function clearTombstones(): void {
  localStorage.removeItem(TOMBSTONE_KEY)
}

export interface MergePlan {
  toUpload: Transaction[]      // 本地有、云端无
  toPull: Transaction[]        // 云端有、本地无
  toSoftDelete: Transaction[]  // 云端有，但本地已删（墓碑命中）
  duplicates: number           // 两边都有，跳过
}

/**
 * 计算合并计划，不产生任何副作用。
 * 注意：toPull / toSoftDelete 里的记录保留云端 ID，方便调用删除接口。
 */
export function planMerge(local: Transaction[], cloud: Transaction[]): MergePlan {
  const tombstones = new Set(readTombstones())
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
    } else if (tombstones.has(fp)) {
      toSoftDelete.push(tx)
    } else {
      toPull.push(tx)
    }
  }

  return { toUpload, toPull, toSoftDelete, duplicates }
}

/**
 * 关闭开关时把云端合并回本地：按指纹补缺，不覆盖本地已有，也不复活墓碑。
 */
export function mergePullIntoLocal(local: Transaction[], cloud: Transaction[]): Transaction[] {
  const tombstones = new Set(readTombstones())
  const existing = new Set(local.map(fingerprint))
  const additions = cloud.filter(
    (tx) => !existing.has(fingerprint(tx)) && !tombstones.has(fingerprint(tx)),
  )
  return [...local, ...additions]
}

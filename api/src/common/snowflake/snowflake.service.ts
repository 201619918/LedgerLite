import { Injectable, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

/**
 * 雪花算法 ID 生成器（Twitter Snowflake 变体）
 * 64 位布局：1 符号位 + 41 位时间戳 + 10 位机器标识 + 12 位序列号
 * 全部用 BigInt 运算，避免 JS 位运算 32 位截断
 */
@Injectable()
export class SnowflakeService implements OnModuleInit {
  private readonly EPOCH = 1704067200000n // 2024-01-01 00:00:00 UTC 作为起始纪元
  private readonly WORKER_ID_BITS = 5n
  private readonly DATACENTER_ID_BITS = 5n
  private readonly SEQUENCE_BITS = 12n

  private readonly MAX_WORKER_ID = -1n ^ (-1n << this.WORKER_ID_BITS)
  private readonly MAX_DATACENTER_ID = -1n ^ (-1n << this.DATACENTER_ID_BITS)
  private readonly SEQUENCE_MASK = -1n ^ (-1n << this.SEQUENCE_BITS)

  private readonly WORKER_SHIFT = this.SEQUENCE_BITS
  private readonly DATACENTER_SHIFT = this.SEQUENCE_BITS + this.WORKER_ID_BITS
  private readonly TIMESTAMP_SHIFT =
    this.SEQUENCE_BITS + this.WORKER_ID_BITS + this.DATACENTER_ID_BITS

  private workerId: bigint
  private datacenterId: bigint
  private sequence = 0n
  private lastTimestamp = -1n

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const worker = Number(this.config.get('SNOWFLAKE_WORKER_ID') ?? 1)
    const dc = Number(this.config.get('SNOWFLAKE_DATACENTER_ID') ?? 1)
    if (worker < 0 || BigInt(worker) > this.MAX_WORKER_ID) {
      throw new Error(`SNOWFLAKE_WORKER_ID 必须在 0-${this.MAX_WORKER_ID} 之间`)
    }
    if (dc < 0 || BigInt(dc) > this.MAX_DATACENTER_ID) {
      throw new Error(`SNOWFLAKE_DATACENTER_ID 必须在 0-${this.MAX_DATACENTER_ID} 之间`)
    }
    this.workerId = BigInt(worker)
    this.datacenterId = BigInt(dc)
  }

  /** 生成下一个 ID，返回 bigint（序列化时由拦截器转字符串） */
  nextId(): bigint {
    let timestamp = BigInt(Date.now())

    if (timestamp < this.lastTimestamp) {
      throw new Error('系统时钟回退，拒绝生成 ID')
    }

    if (timestamp === this.lastTimestamp) {
      this.sequence = (this.sequence + 1n) & this.SEQUENCE_MASK
      if (this.sequence === 0n) {
        // 同一毫秒内序列号溢出，等待下一毫秒
        timestamp = this.waitNextMillis(this.lastTimestamp)
      }
    } else {
      this.sequence = 0n
    }

    this.lastTimestamp = timestamp

    return (
      ((timestamp - this.EPOCH) << this.TIMESTAMP_SHIFT) |
      (this.datacenterId << this.DATACENTER_SHIFT) |
      (this.workerId << this.WORKER_SHIFT) |
      this.sequence
    )
  }

  private waitNextMillis(last: bigint): bigint {
    let ts = BigInt(Date.now())
    while (ts <= last) {
      ts = BigInt(Date.now())
    }
    return ts
  }
}

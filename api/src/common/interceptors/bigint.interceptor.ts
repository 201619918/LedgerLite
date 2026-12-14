import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common'
import { Observable, map } from 'rxjs'
import { Prisma } from '@prisma/client'

/**
 * 全局响应拦截器：递归把响应中的 bigint 转成 string
 * 雪花 ID 19 位超过 JS MAX_SAFE_INTEGER，若以 number/原始 bigint 返回会丢精度或 JSON 序列化报错
 */
@Injectable()
export class BigIntInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(map((data) => this.convert(data)))
  }

  private convert(value: any): any {
    if (typeof value === 'bigint') {
      return value.toString()
    }
    // Prisma 把 SQL 的 numeric/SUM 结果映射为 Decimal，其 toJSON() 才是金额字符串
    if (value instanceof Prisma.Decimal) {
      return value.toJSON()
    }
    if (value instanceof Date) {
      return value
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.convert(item))
    }
    if (value && typeof value === 'object') {
      const result: Record<string, any> = {}
      for (const key of Object.keys(value)) {
        result[key] = this.convert(value[key])
      }
      return result
    }
    return value
  }
}

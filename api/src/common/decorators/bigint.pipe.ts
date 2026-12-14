import { ArgumentMetadata, BadRequestException, PipeTransform } from '@nestjs/common'

/** 把路径/查询参数字符串安全转成 bigint（雪花 ID 19 位，不能用 ParseIntPipe） */
export class BigIntPipe implements PipeTransform<string, bigint> {
  transform(value: string, _metadata: ArgumentMetadata): bigint {
    if (!/^\d+$/.test(value)) {
      throw new BadRequestException('ID 必须是纯数字')
    }
    return BigInt(value)
  }
}

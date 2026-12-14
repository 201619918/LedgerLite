import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator'

export class QueryTransactionDto {
  @IsOptional()
  @IsIn(['expense', 'income'])
  type?: string

  @IsOptional()
  @Matches(/^\d+$/, { message: 'accountId 必须是数字字符串' })
  accountId?: string

  @IsOptional()
  @Matches(/^\d+$/, { message: 'categoryId 必须是数字字符串' })
  categoryId?: string

  /** 月份 YYYY-MM，按发生时间归属 */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}$/, { message: 'month 格式应为 YYYY-MM' })
  month?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20
}

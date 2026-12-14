import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator'

export class CreateTransactionDto {
  @IsString()
  @Matches(/^\d+$/, { message: 'accountId 必须是雪花 ID 数字字符串' })
  accountId: string

  @IsString()
  @Matches(/^\d+$/, { message: 'categoryId 必须是雪花 ID 数字字符串' })
  categoryId: string

  @IsIn(['expense', 'income'], { message: '类型必须是 expense 或 income' })
  type: string

  @IsInt()
  @Min(1, { message: '金额必须大于 0' })
  @Max(999999999, { message: '金额超出上限（最大 9999999.99 元）' })
  amountCents: number

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string

  @IsDateString({}, { message: 'occurredAt 必须是 ISO 时间字符串' })
  occurredAt: string
}

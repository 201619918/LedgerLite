import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator'

export class CreateAccountDto {
  @IsString()
  @MaxLength(50, { message: '账户名最多 50 字' })
  name: string

  @IsIn(['cash', 'bank', 'ewallet', 'credit'], { message: '账户类型不合法' })
  type: string

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean
}

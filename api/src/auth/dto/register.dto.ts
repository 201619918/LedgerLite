import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator'

export class RegisterDto {
  /** 手机号是主登录账号，必填且唯一 */
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确（应为 11 位中国大陆手机号）' })
  phone: string

  @IsString()
  @MinLength(6, { message: '密码至少 6 位' })
  @MaxLength(64)
  password: string

  /** 邮箱降级为可选资料字段，将来可用于找回密码/通知 */
  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  email?: string

  @IsOptional()
  @IsString()
  @MaxLength(100)
  nickname?: string
}

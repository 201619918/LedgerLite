import { IsString, Matches } from 'class-validator'

export class LoginDto {
  /** 用手机号登录 */
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  phone: string

  @IsString()
  password: string
}

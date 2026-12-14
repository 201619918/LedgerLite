import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { AuthUser } from '../common/decorators/current-user.decorator'

interface JwtPayload {
  sub: string // 用户 ID 以字符串承载，避免精度丢失
  phone: string
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET') || 'dev-secret-change-me',
    })
  }

  /** 返回值会被挂到 request.user */
  async validate(payload: JwtPayload): Promise<AuthUser> {
    return { id: BigInt(payload.sub), phone: payload.phone }
  }
}

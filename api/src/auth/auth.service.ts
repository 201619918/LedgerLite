import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service'
import { SnowflakeService } from '../common/snowflake/snowflake.service'
import { RegisterDto } from './dto/register.dto'
import { LoginDto } from './dto/login.dto'

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly snowflake: SnowflakeService,
  ) {}

  async register(dto: RegisterDto) {
    // 手机号是登录账号，必须唯一；email 若填写也检查唯一
    const exists = await this.prisma.user.findFirst({
      where: {
        OR: [
          { phone: dto.phone },
          ...(dto.email ? [{ email: dto.email }] : []),
        ],
      },
    })
    if (exists) {
      throw new ConflictException('手机号或邮箱已被注册')
    }

    const passwordHash = await bcrypt.hash(dto.password, 10)
    const userId = this.snowflake.nextId()

    // 用户 + 默认账户在同一事务里创建，保证一致性
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          id: userId,
          phone: dto.phone,
          email: dto.email, // 可选，不填则为 null
          passwordHash,
          nickname: dto.nickname,
        },
      })

      await tx.account.create({
        data: {
          id: this.snowflake.nextId(),
          userId: created.id,
          name: '默认账户',
          type: 'cash',
          isDefault: true,
        },
      })

      return created
    })

    return this.buildTokenResponse(user.id, user.phone)
  }

  async login(dto: LoginDto) {
    // 手机号是唯一登录账号
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    })
    if (!user) {
      throw new UnauthorizedException('手机号或密码错误')
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash)
    if (!valid) {
      throw new UnauthorizedException('手机号或密码错误')
    }

    return this.buildTokenResponse(user.id, user.phone)
  }

  private buildTokenResponse(id: bigint, phone: string) {
    const accessToken = this.jwt.sign({ sub: id.toString(), phone })
    return {
      accessToken,
      user: { id: id.toString(), phone },
    }
  }
}

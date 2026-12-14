import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { SnowflakeService } from '../common/snowflake/snowflake.service'
import { CreateAccountDto } from './dto/create-account.dto'
import { UpdateAccountDto } from './dto/update-account.dto'

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snowflake: SnowflakeService,
  ) {}

  /** 列表（带实时余额：收入汇总 - 支出汇总，均用 COALESCE 处理 NULL） */
  async findAll(userId: bigint) {
    const accounts = await this.prisma.account.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    })

    // 一次聚合取出每个账户的收入与支出，避免 N+1
    const balances = await this.prisma.$queryRaw<
      { account_id: bigint; balance_cents: bigint }[]
    >`
      SELECT a.id AS account_id,
             (COALESCE(SUM(CASE WHEN t.type = 'income'  THEN t.amount_cents ELSE 0 END), 0) -
              COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_cents ELSE 0 END), 0))::bigint AS balance_cents
      FROM ledgerlite.ll_account_t a
      LEFT JOIN ledgerlite.ll_transaction_t t
             ON t.account_id = a.id AND t.deleted_at IS NULL
      WHERE a.user_id = ${userId}
      GROUP BY a.id
    `
    const balanceMap = new Map(
      balances.map((b) => [b.account_id.toString(), b.balance_cents]),
    )

    return accounts.map((a) => ({
      ...a,
      balanceCents: balanceMap.get(a.id.toString()) ?? 0n,
    }))
  }

  async findOne(userId: bigint, id: bigint) {
    const account = await this.prisma.account.findFirst({ where: { id, userId } })
    if (!account) throw new NotFoundException('账户不存在')
    return account
  }

  async create(userId: bigint, dto: CreateAccountDto) {
    const dup = await this.prisma.account.findFirst({
      where: { userId, name: dto.name },
    })
    if (dup) throw new ConflictException('账户名已存在')

    return this.prisma.$transaction(async (tx) => {
      // 新账户设为默认时，先清掉该用户原来的默认账户
      if (dto.isDefault) {
        await tx.account.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        })
      }
      return tx.account.create({
        data: {
          id: this.snowflake.nextId(),
          userId,
          name: dto.name,
          type: dto.type,
          isDefault: dto.isDefault ?? false,
        },
      })
    })
  }

  async update(userId: bigint, id: bigint, dto: UpdateAccountDto) {
    await this.findOne(userId, id)

    if (dto.name) {
      const dup = await this.prisma.account.findFirst({
        where: { userId, name: dto.name, NOT: { id } },
      })
      if (dup) throw new ConflictException('账户名已存在')
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.account.updateMany({
          where: { userId, isDefault: true, NOT: { id } },
          data: { isDefault: false },
        })
      }
      return tx.account.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.type !== undefined && { type: dto.type }),
          ...(dto.isDefault !== undefined && { isDefault: dto.isDefault }),
        },
      })
    })
  }

  async remove(userId: bigint, id: bigint) {
    await this.findOne(userId, id)

    // 有账单引用则不允许删除（对应 FK 的 RESTRICT）
    const count = await this.prisma.transaction.count({
      where: { accountId: id, deletedAt: null },
    })
    if (count > 0) {
      throw new ConflictException('该账户下有账单，不能删除')
    }
    await this.prisma.account.delete({ where: { id } })
    return { deleted: true }
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { SnowflakeService } from '../common/snowflake/snowflake.service'
import { CreateTransactionDto } from './dto/create-transaction.dto'
import { UpdateTransactionDto } from './dto/update-transaction.dto'
import { QueryTransactionDto } from './dto/query-transaction.dto'

@Injectable()
export class TransactionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snowflake: SnowflakeService,
  ) {}

  /** 列表：行隔离 + 软删过滤 + 多维筛选 + 分页 */
  async findAll(userId: bigint, query: QueryTransactionDto) {
    const where: Prisma.TransactionWhereInput = {
      userId,
      deletedAt: null,
      ...(query.type && { type: query.type }),
      ...(query.accountId && { accountId: BigInt(query.accountId) }),
      ...(query.categoryId && { categoryId: BigInt(query.categoryId) }),
    }

    if (query.month) {
      const [year, month] = query.month.split('-').map(Number)
      // 用 UTC 边界，避免时区导致跨月错判；occurred_at 内部即 UTC
      const start = new Date(Date.UTC(year, month - 1, 1))
      const end = new Date(Date.UTC(year, month, 1))
      where.occurredAt = { gte: start, lt: end }
    }

    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20

    const [items, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          account: { select: { id: true, name: true, type: true } },
          category: { select: { id: true, name: true, icon: true, type: true } },
        },
      }),
      this.prisma.transaction.count({ where }),
    ])

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    }
  }

  async findOne(userId: bigint, id: bigint) {
    const tx = await this.prisma.transaction.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        account: { select: { id: true, name: true, type: true } },
        category: { select: { id: true, name: true, icon: true, type: true } },
      },
    })
    if (!tx) throw new NotFoundException('账单不存在')
    return tx
  }

  /** 创建：校验账户归属、分类可用、类型匹配 */
  async create(userId: bigint, dto: CreateTransactionDto) {
    const accountId = BigInt(dto.accountId)
    const categoryId = BigInt(dto.categoryId)
    await this.validateRefs(userId, accountId, categoryId, dto.type)

    return this.prisma.transaction.create({
      data: {
        id: this.snowflake.nextId(),
        userId,
        accountId,
        categoryId,
        type: dto.type,
        amountCents: BigInt(dto.amountCents),
        note: dto.note,
        occurredAt: new Date(dto.occurredAt),
      },
    })
  }

  /** 编辑：仅本人未删除账单；引用变更时重新校验 */
  async update(userId: bigint, id: bigint, dto: UpdateTransactionDto) {
    const existing = await this.findOne(userId, id)

    const accountId = dto.accountId ? BigInt(dto.accountId) : existing.accountId
    const categoryId = dto.categoryId ? BigInt(dto.categoryId) : existing.categoryId
    const type = dto.type ?? existing.type
    await this.validateRefs(userId, accountId, categoryId, type)

    return this.prisma.transaction.update({
      where: { id },
      data: {
        ...(dto.accountId && { accountId }),
        ...(dto.categoryId && { categoryId }),
        ...(dto.type && { type }),
        ...(dto.amountCents !== undefined && { amountCents: BigInt(dto.amountCents) }),
        ...(dto.note !== undefined && { note: dto.note }),
        ...(dto.occurredAt && { occurredAt: new Date(dto.occurredAt) }),
      },
    })
  }

  /** 软删除：写 deleted_at，行记录保留 */
  async remove(userId: bigint, id: bigint) {
    await this.findOne(userId, id)
    await this.prisma.transaction.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
    return { deleted: true }
  }

  /** 校验账户属于本人、分类为公共或本人私有、分类类型与收支类型一致 */
  private async validateRefs(
    userId: bigint,
    accountId: bigint,
    categoryId: bigint,
    type: string,
  ) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, userId },
    })
    if (!account) throw new BadRequestException('账户不存在或不属于当前用户')

    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, OR: [{ userId: null }, { userId }] },
    })
    if (!category) throw new BadRequestException('分类不存在或无权使用')
    if (category.type !== type) {
      throw new BadRequestException('分类类型与收支类型不匹配')
    }
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { SnowflakeService } from '../common/snowflake/snowflake.service'
import { CreateCategoryDto } from './dto/create-category.dto'
import { UpdateCategoryDto } from './dto/update-category.dto'

@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snowflake: SnowflakeService,
  ) {}

  /** 公共分类（user_id 为 NULL）+ 本人私有分类，按类型与排序返回 */
  async findAll(userId: bigint, type?: string) {
    return this.prisma.category.findMany({
      where: {
        OR: [{ userId: null }, { userId }],
        ...(type && { type }),
      },
      orderBy: [{ isSystem: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    })
  }

  /** 只查本人可写的私有分类；公共分类不允许单条修改 */
  private async findOwnPrivate(userId: bigint, id: bigint) {
    const category = await this.prisma.category.findFirst({
      where: { id, isSystem: false, userId },
    })
    if (!category) throw new ForbiddenException('该分类不可修改：公共分类由系统维护')
    return category
  }

  async create(userId: bigint, dto: CreateCategoryDto) {
    const dup = await this.prisma.category.findFirst({
      where: { OR: [{ userId: null }, { userId }], name: dto.name, type: dto.type },
    })
    if (dup) throw new ConflictException('同类型下分类名已存在')

    return this.prisma.category.create({
      data: {
        id: this.snowflake.nextId(),
        userId, // 用户创建的都是私有分类；公共分类由 SQL 造数/后台维护
        isSystem: false,
        name: dto.name,
        type: dto.type,
        icon: dto.icon,
        sortOrder: dto.sortOrder ?? 0,
      },
    })
  }

  async update(userId: bigint, id: bigint, dto: UpdateCategoryDto) {
    const category = await this.findOwnPrivate(userId, id)

    if (dto.name || dto.type) {
      const dup = await this.prisma.category.findFirst({
        where: {
          OR: [{ userId: null }, { userId }],
          name: dto.name ?? category.name,
          type: dto.type ?? category.type,
          NOT: { id },
        },
      })
      if (dup) throw new ConflictException('同类型下分类名已存在')
    }

    return this.prisma.category.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.icon !== undefined && { icon: dto.icon }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      },
    })
  }

  async remove(userId: bigint, id: bigint) {
    await this.findOwnPrivate(userId, id)

    const count = await this.prisma.transaction.count({
      where: { categoryId: id, deletedAt: null },
    })
    if (count > 0) {
      throw new BadRequestException('该分类下有账单，不能删除')
    }
    await this.prisma.category.delete({ where: { id } })
    return { deleted: true }
  }
}

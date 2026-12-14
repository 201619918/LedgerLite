import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator'
import { BigIntPipe } from '../common/decorators/bigint.pipe'
import { CategoryService } from './category.service'
import { CreateCategoryDto } from './dto/create-category.dto'
import { UpdateCategoryDto } from './dto/update-category.dto'

@ApiTags('分类')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('categories')
export class CategoryController {
  constructor(private readonly categories: CategoryService) {}

  @Get()
  @ApiOperation({ summary: '分类列表（公共+私有，可按 type 筛选）' })
  findAll(@CurrentUser() user: AuthUser, @Query('type') type?: string) {
    return this.categories.findAll(user.id, type)
  }

  @Post()
  @ApiOperation({ summary: '创建私有分类' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCategoryDto) {
    return this.categories.create(user.id, dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新私有分类（公共分类不可改）' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', BigIntPipe) id: bigint,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categories.update(user.id, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除私有分类（有账单时禁止）' })
  remove(@CurrentUser() user: AuthUser, @Param('id', BigIntPipe) id: bigint) {
    return this.categories.remove(user.id, id)
  }
}

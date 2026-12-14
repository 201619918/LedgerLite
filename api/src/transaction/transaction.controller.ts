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
import { TransactionService } from './transaction.service'
import { CreateTransactionDto } from './dto/create-transaction.dto'
import { UpdateTransactionDto } from './dto/update-transaction.dto'
import { QueryTransactionDto } from './dto/query-transaction.dto'

@ApiTags('账单')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionController {
  constructor(private readonly transactions: TransactionService) {}

  @Get()
  @ApiOperation({ summary: '账单列表（筛选+分页，软删自动排除）' })
  findAll(@CurrentUser() user: AuthUser, @Query() query: QueryTransactionDto) {
    return this.transactions.findAll(user.id, query)
  }

  @Get(':id')
  @ApiOperation({ summary: '账单详情' })
  findOne(@CurrentUser() user: AuthUser, @Param('id', BigIntPipe) id: bigint) {
    return this.transactions.findOne(user.id, id)
  }

  @Post()
  @ApiOperation({ summary: '记一笔' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTransactionDto) {
    return this.transactions.create(user.id, dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: '编辑账单' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', BigIntPipe) id: bigint,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.transactions.update(user.id, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: '软删除账单' })
  remove(@CurrentUser() user: AuthUser, @Param('id', BigIntPipe) id: bigint) {
    return this.transactions.remove(user.id, id)
  }
}

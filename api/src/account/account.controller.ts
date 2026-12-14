import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator'
import { BigIntPipe } from '../common/decorators/bigint.pipe'
import { AccountService } from './account.service'
import { CreateAccountDto } from './dto/create-account.dto'
import { UpdateAccountDto } from './dto/update-account.dto'

@ApiTags('账户')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('accounts')
export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  @Get()
  @ApiOperation({ summary: '账户列表（含实时余额）' })
  findAll(@CurrentUser() user: AuthUser) {
    return this.accounts.findAll(user.id)
  }

  @Get(':id')
  @ApiOperation({ summary: '账户详情' })
  findOne(@CurrentUser() user: AuthUser, @Param('id', BigIntPipe) id: bigint) {
    return this.accounts.findOne(user.id, id)
  }

  @Post()
  @ApiOperation({ summary: '创建账户' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAccountDto) {
    return this.accounts.create(user.id, dto)
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新账户' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', BigIntPipe) id: bigint,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.accounts.update(user.id, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除账户（有账单时禁止）' })
  remove(@CurrentUser() user: AuthUser, @Param('id', BigIntPipe) id: bigint) {
    return this.accounts.remove(user.id, id)
  }
}

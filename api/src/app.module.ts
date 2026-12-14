import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { PrismaModule } from './prisma/prisma.module'
import { SnowflakeModule } from './common/snowflake/snowflake.module'
import { AuthModule } from './auth/auth.module'
import { AccountModule } from './account/account.module'
import { CategoryModule } from './category/category.module'
import { TransactionModule } from './transaction/transaction.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    SnowflakeModule,
    AuthModule,
    AccountModule,
    CategoryModule,
    TransactionModule,
  ],
})
export class AppModule {}

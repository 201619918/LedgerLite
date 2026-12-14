import { NestFactory } from '@nestjs/core'
import { ValidationPipe, VersioningType } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AppModule } from './app.module'
import { BigIntInterceptor } from './common/interceptors/bigint.interceptor'
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  const config = app.get(ConfigService)

  // 全局参数校验：白名单过滤，未知字段直接剔除
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )

  // 全局 bigint -> string，防止雪花 ID 精度丢失
  app.useGlobalInterceptors(new BigIntInterceptor())

  // 统一异常响应结构
  app.useGlobalFilters(new AllExceptionsFilter())

  // API 版本前缀 /api/v1
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })
  app.setGlobalPrefix('api')

  // Swagger 文档（生产环境可关闭）
  const swaggerConfig = new DocumentBuilder()
    .setTitle('LedgerLite API')
    .setDescription('LedgerLite 记账应用后端接口')
    .setVersion('1.0')
    .addBearerAuth()
    .build()
  const document = SwaggerModule.createDocument(app, swaggerConfig)
  SwaggerModule.setup('api/docs', app, document)

  const port = Number(config.get('PORT') ?? 3000)
  await app.listen(port)
  console.log(`LedgerLite API 已启动: http://localhost:${port}/api/docs`)
}
bootstrap()

import { createParamDecorator, ExecutionContext } from '@nestjs/common'

export interface AuthUser {
  id: bigint
  phone: string
}

/** 从 JWT 校验后的 request.user 取当前登录用户 */
export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest()
    const user = request.user as AuthUser
    return data ? user?.[data] : user
  },
)

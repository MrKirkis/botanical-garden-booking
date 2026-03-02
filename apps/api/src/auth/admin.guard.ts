import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { AuthService } from './auth.service'

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const auth = request.headers?.authorization as string | undefined

    if (!auth?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Unauthorized')
    }

    const token = auth.slice('Bearer '.length)

    try {
      const payload = await this.authService.verifyToken(token)
      if (payload.role !== 'ADMIN') {
        throw new ForbiddenException('Forbidden')
      }
      request.user = payload
      return true
    } catch {
      throw new UnauthorizedException('Invalid token')
    }
  }
}

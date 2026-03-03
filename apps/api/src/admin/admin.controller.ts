import { Controller, Get, Req, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../auth/admin.guard'

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminController {
  @Get('me')
  me(@Req() req: any) {
    return {
      user: {
        id: req.user.sub,
        email: req.user.email,
        role: req.user.role,
      },
    }
  }
}

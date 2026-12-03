import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class RegistrationGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(err: any, user: TUser): TUser {
    if (err || !user || !(user as any).registration) {
      throw err || new UnauthorizedException('Valid registration token required');
    }
    return user;
  }
}

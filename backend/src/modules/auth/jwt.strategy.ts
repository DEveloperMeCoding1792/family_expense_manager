import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { IsNull, type Repository } from 'typeorm';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import { UserEntity } from '../../database/entities/user.entity.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @Optional()
    @InjectRepository(UserEntity)
    private readonly userRepo?: Repository<UserEntity>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        configService.get<string>('JWT_ACCESS_SECRET')?.trim() ||
        'dev-insecure-access-secret-change-in-env',
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    if (payload.type !== 'access' || !payload.sub) {
      throw new UnauthorizedException('Invalid access token');
    }

    if (!this.userRepo) {
      throw new UnauthorizedException('Database unavailable');
    }

    const user = await this.userRepo.findOne({
      where: {
        id: payload.sub,
        isActive: true,
        deletedAt: IsNull(),
      },
    });

    if (!user) {
      throw new UnauthorizedException('Account is inactive or deleted');
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      timezone: user.timezone,
      isPlatformAdmin: user.isPlatformAdmin,
    };
  }
}

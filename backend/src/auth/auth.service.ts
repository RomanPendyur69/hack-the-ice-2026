import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UserRole } from '@prisma/client'; // 👈 импорт


@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
  const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
  if (exists) throw new ConflictException('Пользователь с таким email уже существует');

  const hashed = await bcrypt.hash(dto.password, 10);
  const user = await this.prisma.user.create({
    data: {
      email: dto.email,    // 👈 было просто email
      name: dto.name,      // 👈 было просто name
      password: hashed,
      role: UserRole.USER,
    },
  });

  return { user, access_token: this.signToken(user.id, user.email) };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Неверные данные');

    const ok = await bcrypt.compare(dto.password, user.password);
    if (!ok) throw new UnauthorizedException('Неверные данные');

    return {
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      access_token: this.signToken(user.id, user.email),
    };
  }

  private signToken(sub: number, email: string): string {
    return this.jwt.sign(
      { sub, email },
      { secret: this.config.get('JWT_SECRET'), expiresIn: this.config.get('JWT_EXPIRES_IN') },
    );
  }
}

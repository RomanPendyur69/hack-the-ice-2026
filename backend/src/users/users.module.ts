import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { PrismaService } from '../prisma/prisma.service'; // <-- Добавили

@Module({
  controllers: [UsersController],
  providers: [UsersService, PrismaService], // <-- Добавили
})
export class UsersModule {}
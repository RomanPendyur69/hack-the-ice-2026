import { Global, Module } from '@nestjs/common';
import { HackathonLoggerService } from './hackathon-logger.service';
import { PrismaModule } from '../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [HackathonLoggerService],
  exports: [HackathonLoggerService],
})
export class HackathonLoggerModule {}
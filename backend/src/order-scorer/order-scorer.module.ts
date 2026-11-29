import { Module, forwardRef } from '@nestjs/common';
import { OrderScorerService } from './order-scorer.service';
import { OrderScorerController } from './order-scorer.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module'; // 👈

@Module({
  imports: [PrismaModule, forwardRef(() => AuthModule)], // 👈 forwardRef
  providers: [OrderScorerService],
  controllers: [OrderScorerController],
  exports: [OrderScorerService],
})
export class OrderScorerModule {}
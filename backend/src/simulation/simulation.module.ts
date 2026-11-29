import { Module } from '@nestjs/common';
import { SimulationGateway } from './simulation.gateway';
import { SimulationService } from './simulation.service';
import { SimulationController } from './simulation.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { OrderScorerModule } from '../order-scorer/order-scorer.module';

@Module({
  imports: [PrismaModule, OrderScorerModule],
  providers: [SimulationGateway, SimulationService],
  controllers: [SimulationController],
  exports: [SimulationService],
})
export class SimulationModule {}

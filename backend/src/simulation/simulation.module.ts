import { Module } from '@nestjs/common';
import { SimulationController } from './simulation.controller';
import { SimulationGatewayModule } from './simulation-gateway.module';
import { CaseLoaderModule } from './case-loader/case-loader.module';

@Module({
  imports: [
    SimulationGatewayModule,
    CaseLoaderModule,
  ],
  controllers: [SimulationController],
  exports: [CaseLoaderModule],
})
export class SimulationModule {}
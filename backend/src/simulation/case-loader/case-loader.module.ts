import { Module } from '@nestjs/common';
import { CaseLoaderService } from './case-loader.service';
import { CasePlayerService } from './case-player.service';
import { LogService } from './log.service';
import { LogsController } from './logs.controller';
import { SimulationGatewayModule } from '../simulation-gateway.module';

@Module({
  imports: [SimulationGatewayModule],
  controllers: [LogsController],
  providers: [CaseLoaderService, CasePlayerService, LogService],
  exports: [CaseLoaderService, CasePlayerService, LogService],
})
export class CaseLoaderModule {}
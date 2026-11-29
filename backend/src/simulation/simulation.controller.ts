import { Controller, Post, Body, Get } from '@nestjs/common';
import { SimulationService } from './simulation.service';

@Controller('simulation')
export class SimulationController {
  constructor(private readonly simulationService: SimulationService) {}

  @Post('start')
  async start(@Body() body: { driverId?: number; intervalMs?: number }) {
    // ?? ???? ?????????? ? ????????? ? ????
    this.simulationService.startSimulation(body.driverId, body.intervalMs);
    return { message: 'Simulation started' };
  }

  @Post('stop')
  stop() {
    this.simulationService.stopSimulation();
    return { message: 'Simulation stopped' };
  }

  @Get('status')
  getStatus() {
    return { running: this.simulationService.isSimulationRunning() };
  }
}

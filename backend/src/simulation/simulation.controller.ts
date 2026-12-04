import { Controller, Post, Body, Get, Logger } from '@nestjs/common';
import { CasePlayerService } from './case-loader/case-player.service';

@Controller('simulation')
export class SimulationController {
  private readonly logger = new Logger(SimulationController.name);

  constructor(private readonly casePlayer: CasePlayerService) {}

  @Post('start')
  async start(@Body() body: { caseDir?: string }) {
    if (this.casePlayer.isPlaybackRunning()) {
      return {
        message: 'Simulation is already running',
        mode: 'case',
      };
    }
    const caseDir = body.caseDir;
    this.logger.log(
      `Starting four-file case playback: ${caseDir || 'default directory'}`,
    );
    await this.casePlayer.playShift(caseDir);
    return {
      message: 'Case playback started',
      mode: 'case',
    };
  }

  @Post('stop')
  stop() {
    this.casePlayer.stopPlayback();
    return {
      message: 'Case playback stopped',
    };
  }

  @Get('status')
  getStatus() {
    return {
      running: this.casePlayer.isPlaybackRunning(),
      mode: 'case',
    };
  }
}
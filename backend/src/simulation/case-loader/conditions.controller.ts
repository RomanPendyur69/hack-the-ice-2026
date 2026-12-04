import { Body, Controller, Post } from '@nestjs/common';
import { CasePlayerService } from './case-player.service';
import type { ActiveConditions } from './case-player.service';

@Controller('simulation/conditions')
export class ConditionsController {
  constructor(private readonly player: CasePlayerService) {}

  @Post()
  set(@Body() b: ActiveConditions) {
    this.player.setConditions(b || {});
    return { ok: true, conditions: this.player.getConditions() };
  }

  @Post('clear')
  clear() {
    this.player.clearConditions();
    return { ok: true };
  }
}
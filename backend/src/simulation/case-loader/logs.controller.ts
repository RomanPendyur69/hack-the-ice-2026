import { Body, Controller, Post } from '@nestjs/common';
import { CasePlayerService } from './case-player.service';
import { LogService } from './log.service';

@Controller('logs')
export class LogsController {
  constructor(private readonly player: CasePlayerService, private readonly log: LogService) {}

  @Post('phrase')
  phrase(@Body() b: { speaker: 'assistant' | 'driver'; order_id?: string; action: string; bid?: string; text: string; real_ts: string }) {
    const text = (b.text || '').replace(/\s+/g, ' ').trim();
    if (!text || !b.real_ts) return { ok: false };
    this.log.addLog({
      ts: this.player.realToShiftTs(b.real_ts),
      speaker: b.speaker,
      order_id: b.order_id || '',
      action: b.action as any,
      bid: b.bid || '',
      text,
      real_ts: b.real_ts,
    });
    return { ok: true };
  }
}
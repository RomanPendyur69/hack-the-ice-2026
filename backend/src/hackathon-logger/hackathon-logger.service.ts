import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { LogType, Decision } from '@prisma/client';

export interface LogEntry {
  ts: string;
  type: LogType;
  driverId: number;
  orderId?: number;
  latencyMs?: number;
  score?: number;
  decision?: Decision;
  notified: boolean;
  reason: string;
}

@Injectable()
export class HackathonLoggerService {
  private readonly logger = new Logger(HackathonLoggerService.name);
  private readonly logFilePath = join(process.cwd(), 'assistant-run.jsonl');
  private readonly marks = new Map<string, number>();

  constructor(private prisma: PrismaService) {}

  async log(entry: Omit<LogEntry, 'ts'>): Promise<void> {
    const full: LogEntry = { ts: new Date().toISOString(), ...entry };

    try {
      await fs.appendFile(this.logFilePath, JSON.stringify(full) + '\n', 'utf8');
    } catch (err) {
      this.logger.error(`Failed to write log file: ${err}`);
    }

    try {
      await this.prisma.assistantLog.create({
        data: {
          driverId: entry.driverId,
          type: entry.type,
          orderId: entry.orderId,
          latencyMs: entry.latencyMs,
          score: entry.score,
          decision: entry.decision,
          notified: entry.notified,
          reason: entry.reason,
        },
      });
    } catch (err) {
      this.logger.error(`Failed to write DB log: ${err}`);
    }

    this.logger.log(`[${entry.type}] driver=${entry.driverId} ${entry.reason}`);
  }

  mark(key: string): void {
    this.marks.set(key, Date.now());
  }

  since(key: string): number | undefined {
    const start = this.marks.get(key);
    return start ? Date.now() - start : undefined;
  }

  clearMark(key: string): void {
    this.marks.delete(key);
  }
}
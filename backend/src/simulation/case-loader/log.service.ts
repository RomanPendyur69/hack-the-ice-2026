import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';

export interface LogRecord {
  ts: string;
  speaker: 'assistant' | 'driver';
  order_id: string;
  action: 'announce' | 'recommend' | 'info' | 'command';
  bid: string;
  text: string;
  real_ts: string;
}

@Injectable()
export class LogService {
  private readonly logger = new Logger(LogService.name);
  private logEntries: LogRecord[] = [];
  private logFilePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.logFilePath = join(process.cwd(), 'log.csv');
  }

  async initLog(): Promise<void> {
    this.logEntries = [];
    this.writeQueue = Promise.resolve();
    const header = 'ts,speaker,order_id,action,bid,text,real_ts\n';
    await fs.writeFile(this.logFilePath, header, 'utf8');
    this.logger.log(`Log file initialized: ${this.logFilePath}`);
  }

  addLog(entry: LogRecord): void {
    this.logEntries.push(entry);
    const escapedText = entry.text.replace(/"/g, '""');
    const line = `${entry.ts},${entry.speaker},${entry.order_id},${entry.action},${entry.bid},"${escapedText}",${entry.real_ts}\n`;
    this.writeQueue = this.writeQueue.then(() => fs.appendFile(this.logFilePath, line, 'utf8'));
  }

  async flushLog(): Promise<void> {
    await this.writeQueue;
  }
}
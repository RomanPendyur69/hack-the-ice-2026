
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

export type DemoSpeaker = 'assistant' | 'driver';

export type DemoAction =
  | 'announce'
  | 'recommend'
  | 'info'
  | 'command';

export interface DemoPhraseEntry {
  /** Время внутри записываемой смены: YYYY-MM-DD HH:mm:ss */
  ts: string;

  /** Кто произнёс фразу */
  speaker: DemoSpeaker;

  /** ID заказа из исходных файлов смены */
  orderId?: string | number | null;

  /** Тип произнесённой фразы */
  action: DemoAction;

  /** Ставка, если она была произнесена */
  bid?: number | null;

  /** Дословный текст произнесённой фразы */
  text: string;

  /**
   * Реальное время:
   * для assistant — момент начала фразы,
   * для driver — момент окончания команды.
   */
  realTs?: Date;
}

@Injectable()
export class HackathonLoggerService {
  private readonly logger = new Logger(HackathonLoggerService.name);

  private readonly logFilePath = join(
    process.cwd(),
    'assistant-run.jsonl',
  );

  private readonly marks = new Map<string, number>();

  private demoLogFilePath: string | null = null;
  private demoWriteQueue: Promise<void> = Promise.resolve();

  constructor(private prisma: PrismaService) {}

  /**
   * Внутренний лог помощника.
   * Сохраняет прежнее поведение: JSONL + Prisma.
   */
  async log(entry: Omit<LogEntry, 'ts'>): Promise<void> {
    const full: LogEntry = {
      ts: new Date().toISOString(),
      ...entry,
    };

    try {
      await fs.appendFile(
        this.logFilePath,
        JSON.stringify(full) + '\n',
        'utf8',
      );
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

    this.logger.log(
      `[${entry.type}] driver=${entry.driverId} ${entry.reason}`,
    );
  }

  /**
   * Начинает запись отдельного CSV для жюри.
   *
   * TEAM_NAME можно задать через переменную окружения.
   * Например: TEAM_NAME=ice_team
   *
   * По умолчанию создаётся team_log.csv
   */
  async startDemoLog(teamName?: string): Promise<string> {
    const rawTeamName =
      teamName ||
      process.env.TEAM_NAME ||
      'team';

    const safeTeamName = rawTeamName
      .trim()
      .replace(/[^a-zA-Z0-9а-яА-Я_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'team';

    this.demoLogFilePath = join(
      process.cwd(),
      `${safeTeamName}_log.csv`,
    );

    this.demoWriteQueue = Promise.resolve();

    const header = [
      'ts',
      'speaker',
      'order_id',
      'action',
      'bid',
      'text',
      'real_ts',
    ].join(',') + '\n';

    await this.enqueueDemoWrite(async () => {
      await fs.writeFile(
        this.demoLogFilePath!,
        header,
        'utf8',
      );
    });

    this.logger.log(
      `Demo CSV logging started: ${this.demoLogFilePath}`,
    );

    return this.demoLogFilePath;
  }

  /**
   * Записывает одну реально произнесённую фразу.
   *
   * Вызывать:
   * - для assistant непосредственно перед началом озвучивания;
   * - для driver после завершения распознавания команды.
   *
   * Метод не должен вызываться для внутренних расчётов,
   * молчаливых решений или текста, который не был произнесён.
   */
  async logDemoPhrase(entry: DemoPhraseEntry): Promise<void> {
    if (!this.demoLogFilePath) {
      await this.startDemoLog();
    }

    if (!entry.text || !entry.text.trim()) {
      this.logger.warn('Skipped empty demo phrase');
      return;
    }

    if (
      entry.speaker === 'assistant' &&
      entry.action === 'command'
    ) {
      throw new Error(
        'Assistant phrase cannot have action "command"',
      );
    }

    if (
      entry.speaker === 'driver' &&
      entry.action !== 'command'
    ) {
      throw new Error(
        'Driver phrase must have action "command"',
      );
    }

    const realTs = this.formatRealTs(
      entry.realTs || new Date(),
    );

    const row = [
      this.escapeCsv(this.formatShiftTs(entry.ts)),
      this.escapeCsv(entry.speaker),
      this.escapeCsv(
        entry.orderId === undefined || entry.orderId === null
          ? ''
          : String(entry.orderId),
      ),
      this.escapeCsv(entry.action),
      this.escapeCsv(
        entry.bid === undefined || entry.bid === null
          ? ''
          : String(entry.bid),
      ),
      this.escapeCsv(entry.text),
      this.escapeCsv(realTs),
    ].join(',') + '\n';

    await this.enqueueDemoWrite(async () => {
      await fs.appendFile(
        this.demoLogFilePath!,
        row,
        'utf8',
      );
    });
  }

  /**
   * Завершает запись и дожидается сохранения всех строк.
   * Возвращает путь к CSV.
   */
  async finishDemoLog(): Promise<string | null> {
    await this.demoWriteQueue;

    const filePath = this.demoLogFilePath;

    this.logger.log(
      `Demo CSV logging finished: ${filePath || 'not started'}`,
    );

    return filePath;
  }

  /**
   * Возвращает текущий путь к CSV.
   */
  getDemoLogPath(): string | null {
    return this.demoLogFilePath;
  }

  /**
   * Сериализует операции записи, чтобы строки не перемешивались.
   */
  private enqueueDemoWrite(
    operation: () => Promise<void>,
  ): Promise<void> {
    this.demoWriteQueue = this.demoWriteQueue.then(
      operation,
    ).catch((err) => {
      this.logger.error(
        `Failed to write demo CSV: ${err}`,
      );
    });

    return this.demoWriteQueue;
  }

  /**
   * Экранирование значений CSV.
   */
  private escapeCsv(value: string): string {
    const escaped = value.replace(/"/g, '""');

    if (/[",\r\n]/.test(escaped)) {
      return `"${escaped}"`;
    }

    return escaped;
  }

  /**
   * Нормализует время смены.
   * Если уже передано YYYY-MM-DD HH:mm:ss,
   * сохраняет исходное значение.
   */
  private formatShiftTs(value: string): string {
    if (
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ) {
      return value;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new Error(`Invalid shift timestamp: ${value}`);
    }

    return this.formatDateTime(date, false);
  }

  /**
   * Формат реального времени с миллисекундами.
   */
  private formatRealTs(date: Date): string {
    return this.formatDateTime(date, true);
  }

  private formatDateTime(
    date: Date,
    withMilliseconds: boolean,
  ): string {
    const pad = (value: number, length = 2) =>
      String(value).padStart(length, '0');

    const base =
      `${pad(date.getFullYear(), 4)}-` +
      `${pad(date.getMonth() + 1)}-` +
      `${pad(date.getDate())} ` +
      `${pad(date.getHours())}:` +
      `${pad(date.getMinutes())}:` +
      `${pad(date.getSeconds())}`;

    if (!withMilliseconds) {
      return base;
    }

    return `${base}.${pad(date.getMilliseconds(), 3)}`;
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

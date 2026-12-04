import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { promises as fs } from 'fs';
import { resolve } from 'path';
import { CaseLoaderService } from './case-loader.service';
import { LogService } from './log.service';
import { SimulationGateway } from '../simulation.gateway';
import { Order, ShiftEvent } from './case-loader.interfaces';

export interface ActiveConditions {
  minPrice?: number;
  maxTripKm?: number;
  maxPickupKm?: number;
  denyKeywords?: string[];
  onlyZones?: string[];
  denyZones?: string[];
}

@Injectable()
export class CasePlayerService implements OnModuleDestroy {
  private readonly logger = new Logger(CasePlayerService.name);
  private playbackTimer: ReturnType<typeof setTimeout> | null = null;
  private playbackRunning = false;
  private playbackStartedAt = 0;
  private events: ShiftEvent[] = [];
  private orders = new Map<string, Order>();
  private currentEventIndex = 0;
  private expiredOrders = new Set<string>();
  private announcedOrders = new Set<string>();
  private conditions: ActiveConditions = {};

  private readonly MIN_DELAY_MS = 15000;

  constructor(
    private readonly caseLoader: CaseLoaderService,
    private readonly logService: LogService,
    private readonly gateway: SimulationGateway,
  ) {}

  onModuleDestroy(): void { this.stopPlayback(); }

  setConditions(conditions: ActiveConditions): void { this.conditions = { ...this.conditions, ...conditions }; }
  clearConditions(): void { this.conditions = {}; }
  getConditions(): ActiveConditions { return { ...this.conditions }; }

  async playShift(caseDir?: string): Promise<void> {
    if (this.playbackRunning) { this.logger.warn('Already running'); return; }
    const directory = this.getCaseDir(caseDir);
    const requiredFiles = ['orders.csv', 'feed_snapshots.csv', 'smart_notifications.csv', 'zone_distances.csv'];
    for (const file of requiredFiles) {
      const filePath = resolve(directory, file);
      try { await fs.access(filePath); } catch { throw new Error(`File not found: ${filePath}`); }
    }
    const shift = await this.caseLoader.loadShift(directory);
    if (!shift.orders?.size || !shift.events?.length) throw new Error(`No data in ${directory}`);

    this.orders = shift.orders;
    this.events = [...shift.events].sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
    this.currentEventIndex = 0;
    this.expiredOrders.clear();
    this.announcedOrders.clear();

    await this.logService.initLog();
    this.playbackRunning = true;
    this.playbackStartedAt = Date.now();
    this.logger.log(`Playback started: ${this.orders.size} orders, ${this.events.length} events`);
    this.scheduleNextEvent();
  }

  stopPlayback(): void {
    if (this.playbackTimer) { clearTimeout(this.playbackTimer); this.playbackTimer = null; }
    if (!this.playbackRunning) return;
    this.playbackRunning = false;
    void this.logService.flushLog();
  }

  isPlaybackRunning(): boolean { return this.playbackRunning; }

  realToShiftTs(realTs: string): string {
    const parsed = Date.parse(realTs.replace(' ', 'T'));
    if (Number.isNaN(parsed) || !this.playbackStartedAt || !this.events.length) return realTs;
    const firstEventTime = new Date(this.events[0].ts).getTime();
    if (Number.isNaN(firstEventTime)) return realTs;
    const d = new Date(firstEventTime + (parsed - this.playbackStartedAt));
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  private getCaseDir(caseDir?: string): string {
    return resolve(process.cwd(), caseDir || process.env.SIMULATION_CASE_DIR || 'case/test');
  }

  private scheduleNextEvent(): void {
    if (!this.playbackRunning) return;
    if (this.currentEventIndex >= this.events.length) { void this.finishPlayback(); return; }
    const event = this.events[this.currentEventIndex];

    // ПЕРВОЕ событие — сразу (delay=0). Остальные — через MIN_DELAY_MS.
    const delay = this.currentEventIndex === 0 ? 0 : this.MIN_DELAY_MS;

    this.playbackTimer = setTimeout(() => {
      this.playbackTimer = null;
      if (!this.playbackRunning) return;
      void this.processEvent(event).finally(() => {
        this.currentEventIndex += 1;
        this.scheduleNextEvent();
      });
    }, delay);
  }

  private async processEvent(event: ShiftEvent): Promise<void> {
    const order = this.orders.get(event.order_id);
    if (!order) return;

    if (event.type === 'order_expired') {
      this.expiredOrders.add(event.order_id);
      this.gateway.sendOrderExpired(event.order_id);
      return;
    }
    if (this.expiredOrders.has(event.order_id)) return;

    if (event.type === 'feed_snapshot') {
      this.gateway.sendOrder(this.buildPayload(order, null, 'SILENT'));
      return;
    }
    if (event.type === 'notification') {
      await this.handleNotification(order, event);
    }
  }

  private async handleNotification(order: Order, event: ShiftEvent): Promise<void> {
    if (this.announcedOrders.has(order.order_id)) return;
    if (this.expiredOrders.has(order.order_id)) return;

    const profitable = this.isProfitable(order);
    this.announcedOrders.add(order.order_id);

    const voiceText = profitable
      ? `${order.from_zone}, ${order.distance_km} км, ${order.price} рублей, бери`
      : `${order.from_zone}, ${order.distance_km} км, ${order.price} рублей`;

    const action = profitable ? 'recommend' : 'announce';
    const decision = profitable ? 'RECOMMEND' : 'SILENT';

    this.gateway.sendOrder(this.buildPayload(order, voiceText, decision));

    this.logService.addLog({
      ts: event.ts,
      speaker: 'assistant',
      order_id: order.order_id,
      action: action as any,
      bid: '',
      text: voiceText,
      real_ts: this.nowRealTs(),
    });

    this.logger.log(`Notification: ${order.order_id} — ${voiceText} (${action})`);
  }

  private isProfitable(order: Order): boolean {
    const perKm = order.price / Math.max(order.distance_km, 0.5);
    return perKm >= 40 && order.price >= 300;
  }

  private buildPayload(order: Order, voiceText: string | null, decision: string) {
    return {
      id: order.order_id,
      sourceOrderId: order.order_id,
      order_id: order.order_id,
      fromAddr: order.from_zone,
      toAddr: order.to_zone,
      distanceKm: order.distance_km,
      passengerPrice: order.price,
      recommendedPrice: order.price,
      pickupTimeMin: 3,
      tripTimeMin: Math.round(order.distance_km * 2),
      pickupDistKm: 0.8,
      createdAt: order.created_ts,
      expiresAt: order.expires_ts,
      decision,
      voiceText,
      score: decision === 'RECOMMEND' ? 90 : 20,
    };
  }

  private nowRealTs(): string {
    const d = new Date();
    const p = (n: number, l = 2) => String(n).padStart(l, '0');
    return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
  }

  private async finishPlayback(): Promise<void> {
    if (!this.playbackRunning) return;
    this.playbackRunning = false;
    if (this.playbackTimer) { clearTimeout(this.playbackTimer); this.playbackTimer = null; }
    await this.logService.flushLog();
    this.gateway.sendSummary({
      total: this.orders.size,
      recommended: this.announcedOrders.size,
      suppressed: this.orders.size - this.announcedOrders.size,
      earnings: 0,
    });
  }
}
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';
import { parse } from 'csv-parse/sync';
import { PrismaService } from '../prisma/prisma.service';
import { OrderScorerService } from '../order-scorer/order-scorer.service';
import { SimulationGateway } from './simulation.gateway';

interface OrderRecord {
  client: string;
  fromAddr: string;
  toAddr: string;
  distanceKm: number;
  passengerPrice: number;
  pickupTimeMin: number;
  comment: string;
  metadata: string;
}

@Injectable()
export class SimulationService implements OnModuleInit {
  private readonly logger = new Logger(SimulationService.name);
  private orders: OrderRecord[] = [];
  private isRunning = false;
  private currentDriverId = 1;
  private intervalMs = 15000; // ИЗМЕНЕНО: По умолчанию 15 секунд между заказами

  constructor(
    private prisma: PrismaService,
    private scorer: OrderScorerService,
    private gateway: SimulationGateway,
  ) {}

  async onModuleInit() {
    await this.loadOrders();
  }

  isSimulationRunning(): boolean {
    return this.isRunning;
  }

  private normalizeScore(score: number): number {
    if (score < 30) return Math.max(0, Math.round(score));
    if (score < 50) return Math.round(score);
    return Math.min(100, Math.round(50 + (score - 50) / 15));
  }

  private buildReason(decision: string, order: OrderRecord, id: number, recPrice: number): string {
    const route = `${order.fromAddr} → ${order.toAddr}`;
    if (decision === 'TAKE') {
      return `Заказ #${id}: ${route}, ${order.distanceKm} км за ${order.passengerPrice} руб — бери`;
    }
    if (decision === 'BID') {
      return `Заказ #${id}: ${route} — невыгодно по цене, торгуйся до ${recPrice} руб`;
    }
    return `Заказ #${id}: ${route} — невыгодно, молчим (ненавязчивость)`;
  }

  private async loadOrders() {
    const csvPath = join(process.cwd(), 'simulation', 'orders.csv');
    try {
      const csvContent = await fs.readFile(csvPath, 'utf8');
      this.orders = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        cast: (value: string, context: any) => {
          if (['distanceKm', 'passengerPrice', 'pickupTimeMin'].includes(context.column)) {
            return parseFloat(value);
          }
          if (context.column === 'isRelocation') {
            return value === 'true';
          }
          return value;
        },
      });
      this.logger.log(`Загружено заказов из CSV: ${this.orders.length}`);
    } catch (error: any) {
      this.logger.error(`Не удалось загрузить заказы: ${error.message}`);
    }
  }

  async startSimulation(driverId?: number, intervalMs?: number) {
    if (this.isRunning) {
      this.logger.warn('Симуляция уже запущена');
      return;
    }

    this.currentDriverId = driverId || 1;
    this.intervalMs = intervalMs || 15000; // ИЗМЕНЕНО: 15 секунд по умолчанию
    this.isRunning = true;

    await this.loadOrders();

    this.logger.log(
      `Запуск симуляции: driver=${this.currentDriverId}, interval=${this.intervalMs}ms`,
    );

    const driver = await this.prisma.driver.findUnique({
      where: { id: this.currentDriverId },
      include: { preferences: true },
    });

    if (!driver) {
      this.logger.error(`Водитель ${this.currentDriverId} не найден`);
      this.isRunning = false;
      return;
    }

    let processedCount = 0;
    let recommendedCount = 0;
    let suppressedCount = 0;
    let earnings = 0;

    for (const orderData of this.orders) {
      if (!this.isRunning) break;

      const order = await this.prisma.order.create({
        data: {
          fromAddr: orderData.fromAddr,
          toAddr: orderData.toAddr,
          distanceKm: orderData.distanceKm,
          passengerPrice: orderData.passengerPrice,
          pickupTimeMin: orderData.pickupTimeMin,
          isRelocation: false,
          metadata: orderData.metadata ? JSON.parse(orderData.metadata) : null,
        },
      });

      this.logger.log(`Создан заказ #${order.id}: ${order.fromAddr} → ${order.toAddr}`);

      const { decision, score } = await this.scorer.computeAndLog(
        order,
        driver,
        driver.preferences,
      );

      const score0100 = this.normalizeScore(score);
      const recPrice =
        decision === 'BID'
          ? Math.round(orderData.passengerPrice * 1.2)
          : orderData.passengerPrice;
      const reason = this.buildReason(decision, orderData, order.id, recPrice);

      this.gateway.sendLog({
        orderId: order.id,
        score: score0100,
        decision,
        reason,
      });

      if (decision === 'IGNORE') {
        suppressedCount++;
      } else {
        recommendedCount++;
        earnings += recPrice;

        this.gateway.sendOrder({
          id: order.id,
          client: orderData.client || 'Пассажир',
          fromAddr: orderData.fromAddr,
          toAddr: orderData.toAddr,
          distanceKm: orderData.distanceKm,
          passengerPrice: orderData.passengerPrice,
          recommendedPrice: recPrice,
          pickupDistKm: Math.round((Math.random() * 1.5 + 0.5) * 10) / 10,
          pickupTimeMin: orderData.pickupTimeMin,
          tripTimeMin: Math.round(orderData.distanceKm * 2),
          pickupDistText: `~${orderData.pickupTimeMin} мин`,
          rating: (4.5 + Math.random() * 0.5).toFixed(1),
          reviews: Math.floor(Math.random() * 500) + 10,
          payment: 'Перевод',
          comment: orderData.comment || '',
          score: score0100,
          decision,
        });
      }

      processedCount++;
      await this.sleep(this.intervalMs);
    }

    const summary = {
      totalOrders: processedCount,
      recommended: recommendedCount,
      suppressed: suppressedCount,
      earnings,
      total: processedCount,
      taken: recommendedCount,
    };

    this.gateway.sendSummary(summary);
    this.logger.log(`Симуляция завершена: ${JSON.stringify(summary)}`);

    this.isRunning = false;
  }

  stopSimulation() {
    this.isRunning = false;
    this.logger.log('Симуляция остановлена');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
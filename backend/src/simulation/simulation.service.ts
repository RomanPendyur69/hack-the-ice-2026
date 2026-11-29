import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';
import { parse } from 'csv-parse/sync';
import { PrismaService } from '../prisma/prisma.service';
import { OrderScorerService } from '../order-scorer/order-scorer.service';
import { SimulationGateway } from './simulation.gateway';

interface OrderRecord {
  fromAddr: string;
  toAddr: string;
  distanceKm: number;
  passengerPrice: number;
  pickupTimeMin: number;
  isRelocation: boolean;
  metadata: string;
}

@Injectable()
export class SimulationService implements OnModuleInit {
  private readonly logger = new Logger(SimulationService.name);
  private orders: OrderRecord[] = [];
  private isRunning = false;
  private currentDriverId = 1;
  private intervalMs = 5000;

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

  private async loadOrders() {
    const csvPath = join(process.cwd(), 'simulation', 'orders.csv');
    try {
      const csvContent = await fs.readFile(csvPath, 'utf8');
      this.orders = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        cast: (value: string, context: any) => {
          if (
            context.column === 'distanceKm' ||
            context.column === 'passengerPrice' ||
            context.column === 'pickupTimeMin'
          ) {
            return parseFloat(value);
          }
          if (context.column === 'isRelocation') {
            return value === 'true';
          }
          return value;
        },
      });
      this.logger.log(`Loaded ${this.orders.length} orders from CSV`);
    } catch (error: any) {
      this.logger.error(`Failed to load orders: ${error.message}`);
    }
  }

  async startSimulation(driverId?: number, intervalMs?: number) {
    if (this.isRunning) {
      this.logger.warn('Simulation already running');
      return;
    }

    this.currentDriverId = driverId || 1;
    this.intervalMs = intervalMs || 5000;
    this.isRunning = true;

    this.logger.log(
      `Starting simulation: driver=${this.currentDriverId}, interval=${this.intervalMs}ms`,
    );

    const driver = await this.prisma.driver.findUnique({
      where: { id: this.currentDriverId },
      include: { preferences: true },
    });

    if (!driver) {
      this.logger.error(`Driver ${this.currentDriverId} not found`);
      this.isRunning = false;
      return;
    }

    let processedCount = 0;
    let recommendedCount = 0;
    let suppressedCount = 0;

    for (const orderData of this.orders) {
      if (!this.isRunning) break;

      const order = await this.prisma.order.create({
        data: {
          fromAddr: orderData.fromAddr,
          toAddr: orderData.toAddr,
          distanceKm: orderData.distanceKm,
          passengerPrice: orderData.passengerPrice,
          pickupTimeMin: orderData.pickupTimeMin,
          isRelocation: orderData.isRelocation,
          metadata: orderData.metadata ? JSON.parse(orderData.metadata) : null,
        },
      });

      this.logger.log(`Order #${order.id} created: ${order.fromAddr} -> ${order.toAddr}`);

      this.gateway.sendOrder({
        id: order.id,
        from: order.fromAddr,
        to: order.toAddr,
        distance: order.distanceKm,
        price: order.passengerPrice,
      });

      const { breakdown, decision, score } = await this.scorer.computeAndLog(
        order,
        driver,
        driver.preferences,
      );

      this.gateway.sendLog({
        orderId: order.id,
        score,
        decision,
        breakdown: breakdown.components,
      });

      processedCount++;
      if (decision === 'TAKE' || decision === 'BID') {
        recommendedCount++;
      } else {
        suppressedCount++;
      }

      await this.sleep(this.intervalMs);
    }

    const summary = {
      totalOrders: processedCount,
      recommended: recommendedCount,
      suppressed: suppressedCount,
      recommendationRate:
        processedCount > 0 ? ((recommendedCount / processedCount) * 100).toFixed(1) : '0',
    };

    this.gateway.sendSummary(summary);
    this.logger.log(`Simulation finished: ${JSON.stringify(summary)}`);

    this.isRunning = false;
  }

  stopSimulation() {
    this.isRunning = false;
    this.logger.log('Simulation stopped');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

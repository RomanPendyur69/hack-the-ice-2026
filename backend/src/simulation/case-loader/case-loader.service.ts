import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';
import { parse } from 'csv-parse/sync';
import { Order, FeedSnapshot, SmartNotification, ZoneDistance, ShiftEvent, ShiftData } from './case-loader.interfaces';

@Injectable()
export class CaseLoaderService {
  private readonly logger = new Logger(CaseLoaderService.name);

  async loadShift(caseDir: string): Promise<ShiftData> {
    const orders = await this.loadOrders(join(caseDir, 'orders.csv'));
    const feedSnapshots = await this.loadFeedSnapshots(join(caseDir, 'feed_snapshots.csv'));
    const notifications = await this.loadNotifications(join(caseDir, 'smart_notifications.csv'));
    const zoneDistances = await this.loadZoneDistances(join(caseDir, 'zone_distances.csv'));
    const events = this.buildTimeline(orders, feedSnapshots, notifications);
    return {
      orders,
      events,
      zoneDistances,
    };
  }

  private async loadOrders(filePath: string): Promise<Map<string, Order>> {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
        cast: (value: string, context: any) => {
          if (['distance_km', 'price'].includes(context.column)) {
            return parseFloat(value);
          }
          return value;
        },
      }) as any[];
      const orders = new Map<string, Order>();
      for (const record of records) {
        orders.set(record.order_id, {
          order_id: record.order_id,
          from_zone: record.from_zone,
          to_zone: record.to_zone,
          distance_km: record.distance_km,
          price: record.price,
          created_ts: record.created_ts,
          expires_ts: record.expires_ts,
        });
      }
      this.logger.log(`Loaded ${orders.size} orders`);
      return orders;
    } catch (error: any) {
      this.logger.error(`Failed to load orders: ${error.message}`);
      return new Map();
    }
  }

  private async loadFeedSnapshots(filePath: string): Promise<FeedSnapshot[]> {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as FeedSnapshot[];
      this.logger.log(`Loaded ${records.length} feed snapshots`);
      return records;
    } catch (error: any) {
      this.logger.error(`Failed to load feed snapshots: ${error.message}`);
      return [];
    }
  }

  private async loadNotifications(filePath: string): Promise<SmartNotification[]> {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
      }) as SmartNotification[];
      this.logger.log(`Loaded ${records.length} notifications`);
      return records;
    } catch (error: any) {
      this.logger.error(`Failed to load notifications: ${error.message}`);
      return [];
    }
  }

  private async loadZoneDistances(filePath: string): Promise<Map<string, number>> {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
        cast: (value: string, context: any) => {
          if (context.column === 'distance_km') {
            return parseFloat(value);
          }
          return value;
        },
      }) as any[];
      const distances = new Map<string, number>();
      for (const record of records) {
        const key = `${record.from_zone}->${record.to_zone}`;
        distances.set(key, record.distance_km);
      }
      this.logger.log(`Loaded ${distances.size} zone distances`);
      return distances;
    } catch (error: any) {
      this.logger.error(`Failed to load zone distances: ${error.message}`);
      return new Map();
    }
  }

  private buildTimeline(
    orders: Map<string, Order>,
    feedSnapshots: FeedSnapshot[],
    notifications: SmartNotification[],
  ): ShiftEvent[] {
    const events: ShiftEvent[] = [];
    const seenFeedSnapshots = new Set<string>();
    for (const snapshot of feedSnapshots) {
      const key = `${snapshot.ts}-${snapshot.order_id}`;
      if (!seenFeedSnapshots.has(key)) {
        seenFeedSnapshots.add(key);
        events.push({
          ts: snapshot.ts,
          type: 'feed_snapshot',
          order_id: snapshot.order_id,
        });
      }
    }
    for (const notification of notifications) {
      events.push({
        ts: notification.ts,
        type: 'notification',
        order_id: notification.order_id,
        data: { text: notification.text },
      });
    }
    for (const [orderId, order] of orders) {
      events.push({
        ts: order.expires_ts,
        type: 'order_expired',
        order_id: orderId,
      });
    }
    events.sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
    this.logger.log(`Built timeline with ${events.length} events`);
    return events;
  }
}
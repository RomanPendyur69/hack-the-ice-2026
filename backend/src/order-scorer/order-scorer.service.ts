import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Order, Driver, LogType, Decision } from '@prisma/client';
import { HackathonLoggerService } from '../hackathon-logger/hackathon-logger.service';

export interface ScoreBreakdown {
  total: number;
  components: {
    valuePerKm: number;
    pickupConvenience: number;
    relocationPenalty: number;
    driverLoad: number;
    preferenceBonus: number;
  };
}

@Injectable()
export class OrderScorerService {
  constructor(
    private config: ConfigService,
    private logger: HackathonLoggerService,
  ) {}

  private getWeights() {
    return {
      w1: this.config.get<number>('SCORER_W1_VALUE_PER_KM', 10),
      w2: this.config.get<number>('SCORER_W2_PICKUP', 5),
      w3: this.config.get<number>('SCORER_W3_RELOCATION', 15),
      w4: this.config.get<number>('SCORER_W4_DRIVER_LOAD', 3),
      preferenceBonus: this.config.get<number>('SCORER_PREF_BONUS', 10),
    };
  }

  private getThreshold(): number {
    return this.config.get<number>('SCORER_THRESHOLD', 50);
  }

  async computeAndLog(
    order: Order,
    driver: Driver,
    preferences: any[] = [],
  ): Promise<{ breakdown: ScoreBreakdown; decision: Decision; score: number }> {
    this.logger.mark(`order:${order.id}`);

    const breakdown = this.computeScore(order, driver, preferences);
    const threshold = this.getThreshold();

    let decision: Decision;
    if (breakdown.total < threshold * 0.6) {
      decision = Decision.IGNORE;
    } else if (breakdown.total < threshold) {
      decision = Decision.BID;
    } else {
      decision = Decision.TAKE;
    }

    if (decision === Decision.IGNORE) {
      await this.logger.log({
        type: LogType.SUPPRESSED,
        driverId: driver.id,
        orderId: order.id,
        latencyMs: this.logger.since(`order:${order.id}`),
        score: breakdown.total,
        decision,
        notified: false,
        reason: `score ${breakdown.total.toFixed(1)} < порог ${threshold} — молчим`,
      });
    } else {
      await this.logger.log({
        type: LogType.RECOMMENDED,
        driverId: driver.id,
        orderId: order.id,
        latencyMs: this.logger.since(`order:${order.id}`),
        score: breakdown.total,
        decision,
        notified: true,
        reason: decision === Decision.TAKE
          ? `score ${breakdown.total.toFixed(1)} — бери по цене пассажира`
          : `score ${breakdown.total.toFixed(1)} — торгуйся`,
      });
      this.logger.clearMark(`order:${order.id}`);
    }

    return { breakdown, decision, score: breakdown.total };
  }

  computeScore(order: Order, driver: Driver, preferences: any[] = []): ScoreBreakdown {
    const weights = this.getWeights();

    const valuePerKm = (order.passengerPrice / order.distanceKm) * weights.w1;
    const pickupConvenience = (1 / order.pickupTimeMin) * weights.w2 * 10;
    const relocationPenalty = order.isRelocation ? -weights.w3 : 0;
    const driverLoad = 0;
    const preferenceBonus = this.computePreferenceBonus(order, preferences) * weights.preferenceBonus;

    const total = valuePerKm + pickupConvenience + relocationPenalty + driverLoad + preferenceBonus;

    return {
      total: Math.round(total * 100) / 100,
      components: {
        valuePerKm: Math.round(valuePerKm * 100) / 100,
        pickupConvenience: Math.round(pickupConvenience * 100) / 100,
        relocationPenalty: Math.round(relocationPenalty * 100) / 100,
        driverLoad: Math.round(driverLoad * 100) / 100,
        preferenceBonus: Math.round(preferenceBonus * 100) / 100,
      },
    };
  }

  private computePreferenceBonus(order: Order, preferences: any[]): number {
    if (!preferences || preferences.length === 0) return 0;

    let bonus = 0;
    const metadata = order.metadata as any;

    const noHeavy = preferences.find(p => p.key === 'no_heavy' && p.value === 'true');
    if (noHeavy && metadata?.weight > 20) {
      bonus -= 1;
    }

    const minRate = preferences.find(p => p.key === 'min_rate');
    if (minRate && order.passengerPrice < parseFloat(minRate.value)) {
      bonus -= 0.5;
    }

    return bonus;
  }
}
import { Tool } from './tool.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderScorerService } from '../../order-scorer/order-scorer.service';

export function createGetNearbyOrdersTool(
  prisma: PrismaService,
  scorer: OrderScorerService,
): Tool {
  return {
    name: 'get_nearby_orders',
    description: 'Получить ближайшие заказы с оценкой выгодности',
    parameters: {
      type: 'object',
      properties: {
        driver_id: { type: 'number', description: 'ID водителя' },
        limit: { type: 'number', description: 'Максимальное количество заказов' },
      },
      required: ['driver_id'],
    },
    execute: async (args: { driver_id: number; limit?: number }) => {
      const driver = await prisma.driver.findUnique({
        where: { id: args.driver_id },
        include: { preferences: true },
      });

      if (!driver) {
        return { error: 'Driver not found' };
      }

      const orders = await prisma.order.findMany({
        where: { status: 'NEW' },
        take: args.limit || 5,
        orderBy: { createdAt: 'desc' },
      });

      const scored = await Promise.all(
        orders.map(async (order) => {
          const { breakdown, decision, score } = await scorer.computeAndLog(
            order,
            driver,
            driver.preferences,
          );
          return {
            id: order.id,
            from: order.fromAddr,
            to: order.toAddr,
            distance: order.distanceKm,
            price: order.passengerPrice,
            score,
            decision,
            breakdown,
          };
        }),
      );

      return { orders: scored, count: scored.length };
    },
  };
}
import { Tool } from './tool.interface';
import { PrismaService } from '../../prisma/prisma.service';

export function createAcceptOrderTool(prisma: PrismaService): Tool {
  return {
    name: 'accept_order',
    description: 'Принять заказ по цене пассажира',
    parameters: {
      type: 'object',
      properties: {
        order_id: { type: 'number', description: 'ID заказа' },
        driver_id: { type: 'number', description: 'ID водителя' },
      },
      required: ['order_id', 'driver_id'],
    },
    execute: async (args: { order_id: number; driver_id: number }) => {
      const order = await prisma.order.update({
        where: { id: args.order_id },
        data: {
          driverId: args.driver_id,
          status: 'ACCEPTED',
        },
      });

      return { success: true, order: { id: order.id, status: order.status } };
    },
  };
}
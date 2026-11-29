import { Tool } from './tool.interface';
import { PrismaService } from '../../prisma/prisma.service';

export function createPlaceBidTool(prisma: PrismaService): Tool {
  return {
    name: 'place_bid',
    description: 'Предложить свою цену за заказ (торг)',
    parameters: {
      type: 'object',
      properties: {
        order_id: { type: 'number', description: 'ID заказа' },
        driver_id: { type: 'number', description: 'ID водителя' },
        price: { type: 'number', description: 'Предлагаемая цена' },
        comment: { type: 'string', description: 'Комментарий к ставке' },
      },
      required: ['order_id', 'driver_id', 'price'],
    },
    execute: async (args: {
      order_id: number;
      driver_id: number;
      price: number;
      comment?: string;
    }) => {
      const bid = await prisma.bid.create({
        data: {
          orderId: args.order_id,
          driverId: args.driver_id,
          price: args.price,
          comment: args.comment,
        },
      });

      return { success: true, bid: { id: bid.id, price: bid.price } };
    },
  };
}
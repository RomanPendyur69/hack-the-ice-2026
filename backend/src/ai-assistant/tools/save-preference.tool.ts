import { Tool } from './tool.interface';
import { PrismaService } from '../../prisma/prisma.service';

export function createSavePreferenceTool(prisma: PrismaService): Tool {
  return {
    name: 'save_preference',
    description: 'Сохранить предпочтение водителя (например, "не везу тяжёлое")',
    parameters: {
      type: 'object',
      properties: {
        driver_id: { type: 'number', description: 'ID водителя' },
        key: { type: 'string', description: 'Ключ предпочтения (min_rate, no_heavy, only_center)' },
        value: { type: 'string', description: 'Значение предпочтения' },
      },
      required: ['driver_id', 'key', 'value'],
    },
    execute: async (args: { driver_id: number; key: string; value: string }) => {
      const preference = await prisma.driverPreference.create({
        data: {
          driverId: args.driver_id,
          key: args.key,
          value: args.value,
          source: 'VOICE',
        },
      });

      return { success: true, preference: { id: preference.id, key: preference.key } };
    },
  };
}
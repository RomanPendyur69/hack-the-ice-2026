import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { OrderScorerService } from './order-scorer.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('order-scorer')
@UseGuards(JwtAuthGuard)
export class OrderScorerController {
  constructor(
    private readonly scorerService: OrderScorerService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('order/:orderId')
async scoreOrder(@Param('orderId') orderId: string, @CurrentUser() user: any) {
  const order = await this.prisma.order.findUnique({
    where: { id: +orderId },
  });

  if (!order) {
    return { error: 'Order not found' };
  }

  const driver = await this.prisma.driver.findUnique({
    where: { userId: user.id },
    include: { preferences: true },
  });

  if (!driver) {
    return { error: 'Driver profile not found. Create driver profile first.' };
  }

  const { breakdown, decision, score } = await this.scorerService.computeAndLog(
    order,
    driver,
    driver.preferences,
  );

  return {
    orderId: order.id,
    driverId: driver.id,
    score,
    breakdown: breakdown.components,
    decision,
  };
}
}
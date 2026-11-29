import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const order = await prisma.order.create({
    data: {
      fromAddr: 'Far away',
      toAddr: 'Very far',
      distanceKm: 50,
      passengerPrice: 100,
      pickupTimeMin: 20,
      isRelocation: true,
    },
  });
  console.log('✅ Bad order created:', order.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
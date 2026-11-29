import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Driver: upsert
  const driver = await prisma.driver.upsert({
    where: { userId: 1 },
    update: {
      carInfo: { model: 'Camry', class: 'comfort' },
      rating: 4.8,
      isOnline: true,
    },
    create: {
      userId: 1,
      carInfo: { model: 'Camry', class: 'comfort' },
      rating: 4.8,
      isOnline: true,
    },
  });

  // Order: удалим старые и создадим новый
  await prisma.order.deleteMany({});
  const order = await prisma.order.create({
    data: {
      fromAddr: 'Lenina 15',
      toAddr: 'Airport',
      distanceKm: 10,
      passengerPrice: 500,
      pickupTimeMin: 5,
      isRelocation: false,
    },
  });

  console.log('✅ Driver:', driver.id);
  console.log('✅ Order:', order.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
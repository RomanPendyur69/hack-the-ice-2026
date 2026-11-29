import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';


async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // 1. Глобальная валидация DTO (автоматически проверяет входящие данные)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // удаляет поля, которых нет в DTO
      forbidNonWhitelisted: true, // выдает ошибку, если переданы лишние поля
      transform: true, // автоматически преобразует типы (например, строку в число)
    }),
  );

  app.useGlobalFilters(new PrismaExceptionFilter());

  // 2. Настройка CORS
  app.enableCors({
    origin: configService.get('CORS_ORIGIN') || 'http://localhost:5173',
    credentials: true,
  });

  // 3. Настройка Swagger (Документация API)
  const config = new DocumentBuilder()
    .setTitle('HACK-the-ICE 8.0 API')
    .setDescription('API документация для хакатона')
    .setVersion('1.0')
    .addBearerAuth() // Добавляет кнопку "Authorize" для JWT токена в Swagger
    .build();
    
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document); // Документация будет на http://localhost:3000/api/docs

  const port = configService.get('PORT') || 3000;
  await app.listen(port);
  console.log(`🚀 Server is running on: http://localhost:${port}`);
  console.log(`📚 Swagger Docs: http://localhost:${port}/api/docs`);
}
bootstrap();
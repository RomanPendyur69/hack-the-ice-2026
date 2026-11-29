import { Module, forwardRef } from '@nestjs/common';
import { AiAssistantService } from './ai-assistant.service';
import { AiAssistantController } from './ai-assistant.controller';
import { YandexGptService } from './yandex-gpt.service';
import { SpeechModule } from '../speech/speech.module';
import { PrismaModule } from '../prisma/prisma.module';
import { OrderScorerModule } from '../order-scorer/order-scorer.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    PrismaModule,
    OrderScorerModule,
    forwardRef(() => AuthModule),
    SpeechModule,
  ],
  providers: [AiAssistantService, YandexGptService],
  controllers: [AiAssistantController],
  exports: [AiAssistantService],
})
export class AiAssistantModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PrismaModule } from './prisma/prisma.module';
import { OrderScorerModule } from './order-scorer/order-scorer.module';
import { HackathonLoggerModule } from './hackathon-logger/hackathon-logger.module';
import { AiAssistantModule } from './ai-assistant/ai-assistant.module';
import { SimulationModule } from './simulation/simulation.module';
import { SpeechModule } from './speech/speech.module';


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    OrderScorerModule,
    HackathonLoggerModule,
    AiAssistantModule,
    SimulationModule,
    SpeechModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
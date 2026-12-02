import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SpeechService } from './speech.service';
import { TtsService } from './tts.service';

@Module({
  imports: [ConfigModule],
  providers: [SpeechService, TtsService],
  exports: [SpeechService, TtsService],
})
export class SpeechModule {}
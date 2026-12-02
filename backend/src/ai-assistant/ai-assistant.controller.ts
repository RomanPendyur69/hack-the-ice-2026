import {
  Controller, Post, Body, Get, Param, UseGuards, UploadedFile,
  UseInterceptors, Logger, Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { AiAssistantService } from './ai-assistant.service';
import { SpeechService } from '../speech/speech.service';
import { TtsService } from '../speech/tts.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('assistant')
@UseGuards(JwtAuthGuard)
export class AiAssistantController {
  private readonly logger = new Logger(AiAssistantController.name);

  constructor(
    private readonly assistantService: AiAssistantService,
    private readonly speechService: SpeechService,
    private readonly ttsService: TtsService,
  ) {}

  @Post('chat')
  async chat(
    @Body() body: { message: string; conversationId?: number },
    @CurrentUser() user: any,
  ) {
    const driver = await this.assistantService['prisma'].driver.findUnique({
      where: { userId: user.id },
    });

    if (!driver) {
      return { error: 'Driver profile not found' };
    }

    if (!body.message || body.message.trim().length === 0) {
      return { error: 'Empty message' };
    }

    return this.assistantService.chat(driver.id, body.message, body.conversationId);
  }

  @Post('voice')
  @UseInterceptors(FileInterceptor('audio'))
  async voiceChat(
    @UploadedFile() file: any,
    @CurrentUser() user: any,
  ) {
    if (!file) {
      return { error: 'No audio file provided' };
    }

    this.logger.log(`Received audio: ${file.originalname}, size: ${file.size} bytes`);

    let text = '';
    try {
      const format = file.originalname.split('.').pop() || 'webm';
      text = await this.speechService.recognizeAudio(file.buffer, format);
    } catch (err: any) {
      this.logger.error(`Speech recognition failed: ${err.message}`);
      return {
        error: 'Не удалось распознать речь. Попробуйте ещё раз.',
        recognizedText: '',
        response: '',
        actions: [],
      };
    }

    if (!text || text.trim().length === 0) {
      this.logger.warn('Recognized text is empty');
      return {
        error: 'Речь не распознана. Говорите громче и ближе к микрофону.',
        recognizedText: '',
        response: '',
        actions: [],
      };
    }

    this.logger.log(`Recognized: "${text}"`);

    const driver = await this.assistantService['prisma'].driver.findUnique({
      where: { userId: user.id },
    });

    if (!driver) {
      return { error: 'Driver profile not found' };
    }

    const result = await this.assistantService.chat(driver.id, text);

    return {
      recognizedText: text,
      ...result,
    };
  }

  /** Озвучка текста живым голосом SpeechKit. Возвращает mp3-байты. */
  @Post('tts')
  async tts(@Body() body: { text: string; voice?: string }, @Res() res: Response) {
    if (!body?.text || body.text.trim().length === 0) {
      res.status(400).json({ error: 'Empty text' });
      return;
    }

    try {
      const audio = await this.ttsService.synthesize(body.text, body.voice);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.send(audio);
    } catch (err: any) {
      this.logger.error(`TTS failed: ${err.message}`);
      res.status(503).json({ error: 'TTS unavailable' });
    }
  }

  @Get('conversations')
  async getConversations(@CurrentUser() user: any) {
    const driver = await this.assistantService['prisma'].driver.findUnique({
      where: { userId: user.id },
    });

    if (!driver) {
      return { error: 'Driver profile not found' };
    }

    return this.assistantService['prisma'].conversation.findMany({
      where: { userId: driver.userId },
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
  }

  @Get('conversations/:id/messages')
  async getMessages(@Param('id') id: string) {
    return this.assistantService['prisma'].message.findMany({
      where: { conversationId: +id },
      orderBy: { createdAt: 'asc' },
    });
  }
}
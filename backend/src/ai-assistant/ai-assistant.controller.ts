import { Controller, Post, Body, Get, Param, UseGuards, UploadedFile, UseInterceptors, Logger } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AiAssistantService } from './ai-assistant.service';
import { SpeechService } from '../speech/speech.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('assistant')
@UseGuards(JwtAuthGuard)
export class AiAssistantController {
  private readonly logger = new Logger(AiAssistantController.name);

  constructor(
    private readonly assistantService: AiAssistantService,
    private readonly speechService: SpeechService,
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

    this.logger.log(`Received audio file: ${file.originalname}, size: ${file.size} bytes`);

    let text: string;
    try {
      const format = file.originalname.split('.').pop() || 'webm';
      text = await this.speechService.recognizeAudio(file.buffer, format);
    } catch (err: any) {
      this.logger.error(`Voice recognition failed: ${err.message}`);
      return {
        error: 'Не удалось распознать речь. Попробуйте ещё раз или используйте текстовый ввод.',
        recognizedText: '',
        response: '',
      };
    }

    if (!text || text.trim().length === 0) {
      this.logger.warn('Speech recognized but text is empty');
      return {
        error: 'Речь не распознана. Говорите громче и ближе к микрофону.',
        recognizedText: '',
        response: '',
      };
    }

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
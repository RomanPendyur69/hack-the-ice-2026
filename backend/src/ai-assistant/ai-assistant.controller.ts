import { Controller, Post, Body, Get, Param, UseGuards, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AiAssistantService } from './ai-assistant.service';
import { SpeechService } from '../speech/speech.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('assistant')
@UseGuards(JwtAuthGuard)
export class AiAssistantController {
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

    // 1. Распознаём речь
    const format = file.originalname.split('.').pop() || 'webm';
    const text = await this.speechService.recognizeAudio(file.buffer, format);

    // 2. Получаем driverId
    const driver = await this.assistantService['prisma'].driver.findUnique({
      where: { userId: user.id },
    });

    if (!driver) {
      return { error: 'Driver profile not found' };
    }

    // 3. Отправляем распознанный текст в ассистент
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
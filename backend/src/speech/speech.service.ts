import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SpeechService {
  private readonly logger = new Logger(SpeechService.name);
  private readonly apiKey: string;
  private readonly folderId: string;
  private readonly uri: string;

  constructor(private config: ConfigService) {
    this.apiKey = this.config.getOrThrow<string>('YANDEX_SPEECHKIT_KEY');
    this.folderId = this.config.getOrThrow<string>('YANDEX_SPEECHKIT_FOLDER_ID');
    this.uri = this.config.get<string>(
      'YANDEX_SPEECHKIT_URI',
      'https://stt.api.cloud.yandex.net/speech/v1/stt:recognize',
    );
  }

  async recognizeAudio(audioBuffer: Buffer, format: string = 'webm'): Promise<string> {
    this.logger.log(`Recognizing audio: ${format}, size: ${audioBuffer.length} bytes`);

    // ???????????? Buffer ? Uint8Array ??? fetch
    const body = new Uint8Array(audioBuffer);

    const response = await fetch(
      `${this.uri}?folderId=${this.folderId}&lang=ru-RU&format=${format}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Api-Key ${this.apiKey}`,
          'Content-Type': `audio/${format}`,
        },
        body: body,
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`SpeechKit error: ${response.status} ${errorText}`);
      throw new Error(`SpeechKit API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.result || '';
    
    this.logger.log(`Recognized text: "${text}"`);
    return text;
  }
}

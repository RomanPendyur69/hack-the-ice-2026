import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile, execSync, ChildProcess } from 'child_process';

@Injectable()
export class SpeechService implements OnModuleInit {
  private readonly logger = new Logger(SpeechService.name);
  private readonly apiKey: string;
  private readonly folderId: string;
  private readonly uri: string;
  private ffmpegPath = 'ffmpeg';

  constructor(private config: ConfigService) {
    this.apiKey = this.config.getOrThrow<string>('YANDEX_SPEECHKIT_KEY');
    this.folderId = this.config.getOrThrow<string>('YANDEX_SPEECHKIT_FOLDER_ID');
    this.uri = this.config.get<string>(
      'YANDEX_SPEECHKIT_URI',
      'https://stt.api.cloud.yandex.net/speech/v1/stt:recognize',
    );
  }

  onModuleInit() {
    try {
      const version = execSync(`${this.ffmpegPath} -version`, { encoding: 'utf8' }).split('\n')[0];
      this.logger.log(`ffmpeg found: ${version}`);
    } catch (err: any) {
      this.logger.error(
        `ffmpeg not found in PATH. Install it or set FFMPEG_PATH env variable. Error: ${err.message}`,
      );
      throw new Error('ffmpeg is required for voice recognition but was not found');
    }
  }

  private async convertToWav(inputBuffer: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const ffmpeg: ChildProcess = execFile(
        this.ffmpegPath,
        ['-i', 'pipe:0', '-ar', '48000', '-ac', '1', '-f', 'wav', 'pipe:1'],
        { maxBuffer: 50 * 1024 * 1024 },
        (err, stdout, stderr) => {
          if (err) {
            this.logger.error(
              `ffmpeg failed: code=${err.code} signal=${err.signal} stderr=${stderr} message=${err.message}`,
            );
            reject(new Error(`Audio conversion failed: ${stderr || err.message}`));
            return;
          }
          resolve(Buffer.from(stdout));
        },
      );
      if (ffmpeg.stdin) {
        ffmpeg.stdin.write(inputBuffer);
        ffmpeg.stdin.end();
      } else {
        reject(new Error('ffmpeg stdin not available'));
      }
    });
  }

  async recognizeAudio(audioBuffer: Buffer, format: string = 'webm'): Promise<string> {
    this.logger.log(`Recognizing audio: ${format}, size: ${audioBuffer.length} bytes`);

    let body: ArrayBuffer;
    let contentType: string;

    if (format === 'webm' || format === 'mp4') {
      const wavBuffer = await this.convertToWav(audioBuffer);
      body = wavBuffer.buffer.slice(
        wavBuffer.byteOffset,
        wavBuffer.byteOffset + wavBuffer.byteLength,
      ) as ArrayBuffer;
      contentType = 'audio/wav';
    } else {
      body = audioBuffer.buffer.slice(
        audioBuffer.byteOffset,
        audioBuffer.byteOffset + audioBuffer.byteLength,
      ) as ArrayBuffer;
      contentType = `audio/${format}`;
    }

    const response = await fetch(
      `${this.uri}?folderId=${this.folderId}&lang=ru-RU&format=wav&sampleRate=48000`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Api-Key ${this.apiKey}`,
          'Content-Type': contentType,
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
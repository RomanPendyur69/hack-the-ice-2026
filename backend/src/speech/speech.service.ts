import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execSync } from 'child_process';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { writeFileSync, unlinkSync } from 'fs';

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
      const v = execSync(`${this.ffmpegPath} -version`, { encoding: 'utf8' }).split('\n')[0];
      this.logger.log(`ffmpeg found: ${v}`);
    } catch (e: any) {
      this.logger.error(`ffmpeg not found: ${e.message}`);
      throw new Error('ffmpeg required for voice recognition');
    }
    const keyPrefix = this.apiKey.substring(0, 10);
    this.logger.log(`SpeechKit key prefix: ${keyPrefix}...`);
    this.logger.log(`SpeechKit folderId: ${this.folderId}`);
  }

  private async toLpcm(input: Buffer, format: string): Promise<Buffer> {
    // Записываем во временный файл — ffmpeg сам определит формат по расширению.
    // Pipe не работает для WAV: ffmpeg читает его как raw PCM и даёт неправильную длительность.
    const tmpId = randomUUID();
    const inputFile = join(tmpdir(), `${tmpId}.${format}`);
    const outputFile = join(tmpdir(), `${tmpId}.lpcm`);

    try {
      writeFileSync(inputFile, input);
      this.logger.log(`Wrote temp input: ${inputFile} (${input.length} bytes)`);

      execSync(
        `${this.ffmpegPath} -i "${inputFile}" -ar 16000 -ac 1 -f s16le -acodec pcm_s16le "${outputFile}"`,
        { maxBuffer: 50 * 1024 * 1024 },
      );

      const { readFileSync, statSync } = require('fs');
      const out = readFileSync(outputFile);
      const stat = statSync(outputFile);
      this.logger.log(
        `LPCM converted: ${input.length} ${format} -> ${stat.size} bytes (~${(stat.size / 32000).toFixed(1)}s)`,
      );
      return Buffer.from(out);
    } catch (e: any) {
      this.logger.error(`ffmpeg failed: ${e.message}`);
      throw new Error(`Audio conversion failed: ${e.message}`);
    } finally {
      try { unlinkSync(inputFile); } catch {}
      try { unlinkSync(outputFile); } catch {}
    }
  }

  async recognizeAudio(audioBuffer: Buffer, format = 'webm'): Promise<string> {
    this.logger.log(`Recognizing audio: ${format}, size: ${audioBuffer.length} bytes`);

    const lpcm = await this.toLpcm(audioBuffer, format);
    if (lpcm.length < 3200) {
      this.logger.warn('LPCM too short (<0.1s), likely silence');
    }
    const body = lpcm.buffer.slice(
      lpcm.byteOffset,
      lpcm.byteOffset + lpcm.byteLength,
    ) as ArrayBuffer;

    const response = await fetch(
      `${this.uri}?folderId=${this.folderId}&lang=ru-RU&format=lpcm&sampleRateHertz=16000&audioChannelCount=1`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Api-Key ${this.apiKey}`,
          'Content-Type': 'application/octet-stream',
        },
        body: body,
      },
    );

    if (!response.ok) {
      const t = await response.text();
      this.logger.error(`SpeechKit error: ${response.status} ${t}`);
      throw new Error(`SpeechKit API error: ${response.status}`);
    }

    const data = await response.json();
    this.logger.log(`SpeechKit raw response: ${JSON.stringify(data)}`);
    const text = data.result || data.text || data?.alternatives?.[0]?.text || '';
    this.logger.log(`Recognized text: "${text}"`);
    return text;
  }
}

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFileSync } from 'child_process';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { writeFileSync, readFileSync, statSync, unlinkSync } from 'fs';
import * as https from 'https';

@Injectable()
export class SpeechService implements OnModuleInit {
  private readonly logger = new Logger(SpeechService.name);
  private readonly apiKey: string;
  private readonly folderId: string;
  private readonly uri: string;
  private readonly ffmpegPath = 'ffmpeg';

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.getOrThrow<string>('YANDEX_SPEECHKIT_KEY');

    this.folderId = this.config.getOrThrow<string>(
      'YANDEX_SPEECHKIT_FOLDER_ID',
    );

    this.uri = this.config.get<string>(
      'YANDEX_SPEECHKIT_URI',
      'https://stt.api.cloud.yandex.net/speech/v1/stt:recognize',
    );
  }

  onModuleInit(): void {
    try {
      const version = execFileSync(this.ffmpegPath, ['-version'], {
        encoding: 'utf8',
      }).split('\n')[0];

      this.logger.log(`ffmpeg found: ${version}`);
    } catch (error: any) {
      this.logger.error(`ffmpeg not found: ${error.message}`);
      throw new Error('ffmpeg is required for voice recognition');
    }

    this.logger.log('SpeechKit STT configured');
  }

  private async toLpcm(input: Buffer, format: string): Promise<Buffer> {
    const safeFormat = format.toLowerCase().replace(/[^a-z0-9]/g, '');

    const tmpId = randomUUID();
    const inputFile = join(tmpdir(), `${tmpId}.${safeFormat || 'webm'}`);
    const outputFile = join(tmpdir(), `${tmpId}.lpcm`);

    try {
      writeFileSync(inputFile, input);

      execFileSync(
        this.ffmpegPath,
        [
          '-y',
          '-i',
          inputFile,
          '-ar',
          '16000',
          '-ac',
          '1',
          '-f',
          's16le',
          '-acodec',
          'pcm_s16le',
          outputFile,
        ],
        {
          maxBuffer: 50 * 1024 * 1024,
          stdio: ['ignore', 'ignore', 'pipe'],
        },
      );

      const output = readFileSync(outputFile);
      const size = statSync(outputFile).size;

      this.logger.log(
        `Audio converted: ${input.length} bytes -> ${size} LPCM bytes (~${(size / 32000).toFixed(1)}s)`,
      );

      return Buffer.from(output);
    } catch (error: any) {
      this.logger.error(`Audio conversion failed: ${error.message}`);
      throw new Error(`Audio conversion failed: ${error.message}`);
    } finally {
      try {
        unlinkSync(inputFile);
      } catch {}

      try {
        unlinkSync(outputFile);
      } catch {}
    }
  }

  private requestRecognition(url: URL, body: Buffer): Promise<string> {
    return new Promise((resolve, reject) => {
      const request = https.request(
        url,
        {
          method: 'POST',
          headers: {
            Authorization: `Api-Key ${this.apiKey}`,
            'Content-Type': 'application/octet-stream',
            'Content-Length': body.length,
          },
        },
        (response) => {
          const chunks: Buffer[] = [];

          response.on('data', (chunk: Buffer) => {
            chunks.push(Buffer.from(chunk));
          });

          response.on('end', () => {
            const result = Buffer.concat(chunks);
            const status = response.statusCode || 0;

            if (status < 200 || status >= 300) {
              const errorText = result.toString('utf8');

              this.logger.error(
                `Yandex STT HTTP ${status}: ${errorText.slice(0, 1000)}`,
              );

              reject(new Error(`Yandex STT HTTP error: ${status}`));
              return;
            }

            try {
              const data = JSON.parse(result.toString('utf8'));

              const recognizedText =
                data.result ||
                data.text ||
                data?.alternatives?.[0]?.text ||
                '';

              this.logger.log(`Speech recognized: "${recognizedText}"`);

              resolve(recognizedText);
            } catch (error: any) {
              reject(
                new Error(`Invalid Yandex STT response: ${error.message}`),
              );
            }
          });

          response.on('error', reject);
          response.on('aborted', () => {
            reject(new Error('Yandex STT response was aborted'));
          });
        },
      );

      request.setTimeout(15000, () => {
        request.destroy(new Error('Yandex STT connection timeout (15s)'));
      });

      request.on('error', (error) => {
        const details = (error as any).cause;

        this.logger.error(
          `Yandex STT connection failed: ${error.message}` +
            (details ? `; cause: ${details.code || details.message}` : ''),
        );

        reject(error);
      });

      request.end(body);
    });
  }

  async recognizeAudio(
    audioBuffer: Buffer,
    format = 'webm',
  ): Promise<string> {
    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('Empty audio buffer');
    }

    this.logger.log(
      `Recognizing audio: format=${format}, size=${audioBuffer.length} bytes`,
    );

    const lpcm = await this.toLpcm(audioBuffer, format);

    if (lpcm.length < 3200) {
      this.logger.warn('Audio is very short or may contain silence');
    }

    const url = new URL(this.uri);

    url.searchParams.set('folderId', this.folderId);
    url.searchParams.set('lang', 'ru-RU');
    url.searchParams.set('format', 'lpcm');
    url.searchParams.set('sampleRateHertz', '16000');
    url.searchParams.set('audioChannelCount', '1');

    return this.requestRecognition(url, lpcm);
  }
}

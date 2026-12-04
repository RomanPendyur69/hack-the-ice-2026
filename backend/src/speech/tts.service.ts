
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as https from 'https';

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private readonly apiKey: string;
  private readonly folderId: string;
  private readonly uri: string;
  private readonly defaultVoice: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('YANDEX_SPEECHKIT_TTS_KEY') || '';

    this.folderId =
      this.config.get<string>('YANDEX_SPEECHKIT_TTS_FOLDER_ID') ||
      this.config.get<string>('YANDEX_SPEECHKIT_FOLDER_ID') ||
      '';

    this.uri = this.config.get<string>(
      'YANDEX_SPEECHKIT_TTS_URI',
      'https://tts.api.cloud.yandex.net/speech/v1/tts:synthesize',
    );

    this.defaultVoice = this.config.get<string>(
      'YANDEX_SPEECHKIT_TTS_VOICE',
      'ermil',
    );

    if (this.apiKey && this.folderId) {
      this.logger.log(`TTS configured: voice=${this.defaultVoice}`);
    } else {
      this.logger.warn(
        'TTS is not configured: check YANDEX_SPEECHKIT_TTS_KEY and folder ID',
      );
    }
  }

  private chunkText(text: string, limit = 200): string[] {
    const chunks: string[] = [];
    let rest = text.trim();

    while (rest.length > limit) {
      let cut = rest.lastIndexOf(' ', limit);

      if (cut < 40) {
        cut = limit;
      }

      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut).trim();
    }

    if (rest.length > 0) {
      chunks.push(rest);
    }

    return chunks;
  }

  private requestAudio(url: URL, body: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const request = https.request(
        url,
        {
          method: 'POST',
          headers: {
            Authorization: `Api-Key ${this.apiKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(body),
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
                `Yandex TTS HTTP ${status}: ${errorText.slice(0, 1000)}`,
              );

              reject(new Error(`Yandex TTS HTTP error: ${status}`));
              return;
            }

            if (result.length === 0) {
              reject(new Error('Yandex TTS returned empty audio'));
              return;
            }

            resolve(result);
          });

          response.on('error', reject);
          response.on('aborted', () => {
            reject(new Error('Yandex TTS response was aborted'));
          });
        },
      );

      request.setTimeout(15000, () => {
        request.destroy(new Error('Yandex TTS connection timeout (15s)'));
      });

      request.on('error', (error) => {
        const details = (error as any).cause;

        this.logger.error(
          `Yandex TTS connection failed: ${error.message}` +
            (details ? `; cause: ${details.code || details.message}` : ''),
        );

        reject(error);
      });

      request.end(body);
    });
  }

  async synthesize(text: string, voice?: string): Promise<Buffer> {
    if (!this.apiKey) {
      throw new Error('YANDEX_SPEECHKIT_TTS_KEY is not configured');
    }

    if (!this.folderId) {
      throw new Error('YANDEX_SPEECHKIT_TTS_FOLDER_ID is not configured');
    }

    const clean = text.replace(/\s+/g, ' ').trim();

    if (!clean) {
      throw new Error('Empty TTS text');
    }

    const selectedVoice = voice || this.defaultVoice;
    const chunks = this.chunkText(clean);

    this.logger.log(
      `TTS request: voice=${selectedVoice}, length=${clean.length}, chunks=${chunks.length}`,
    );

    const parts: Buffer[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const url = new URL(this.uri);

      url.searchParams.set('folderId', this.folderId);
      url.searchParams.set('lang', 'ru-RU');
      url.searchParams.set('voice', selectedVoice);
      url.searchParams.set('format', 'mp3');
      url.searchParams.set('sampleRateHertz', '48000');

      const body = new URLSearchParams({
        text: chunks[i],
      }).toString();

      this.logger.log(`Synthesizing TTS chunk ${i + 1}/${chunks.length}`);

      const audio = await this.requestAudio(url, body);

      this.logger.log(
        `TTS chunk ${i + 1} received: ${audio.length} bytes`,
      );

      parts.push(audio);
    }

    const result = Buffer.concat(parts);

    this.logger.log(`TTS completed: ${result.length} bytes`);

    return result;
  }
}

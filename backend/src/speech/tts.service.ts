import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private readonly apiKey: string;
  private readonly folderId: string;
  private readonly uri: string;
  private readonly defaultVoice: string;

  constructor(private config: ConfigService) {
    this.apiKey = this.config.get<string>('YANDEX_SPEECHKIT_TTS_KEY') || '';
    this.folderId =
      this.config.get<string>('YANDEX_SPEECHKIT_TTS_FOLDER_ID') ||
      this.config.get<string>('YANDEX_SPEECHKIT_FOLDER_ID') ||
      '';
    this.uri = this.config.get<string>(
      'YANDEX_SPEECHKIT_TTS_URI',
      'https://tts.api.cloud.yandex.net/speech/v1/tts:synthesize',
    );
    this.defaultVoice = this.config.get<string>('YANDEX_SPEECHKIT_TTS_VOICE', 'ermil');

    if (this.apiKey) {
      this.logger.log(`TTS ready: defaultVoice=${this.defaultVoice}, key=${this.apiKey.substring(0, 10)}...`);
    } else {
      this.logger.warn('YANDEX_SPEECHKIT_TTS_KEY not set — TTS disabled');
    }
  }

  private chunkText(text: string, limit = 200): string[] {
    const chunks: string[] = [];
    let rest = text.trim();
    while (rest.length > limit) {
      let cut = rest.lastIndexOf(' ', limit);
      if (cut < 40) cut = limit;
      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut).trim();
    }
    if (rest.length > 0) chunks.push(rest);
    return chunks;
  }

  async synthesize(text: string, voice?: string): Promise<Buffer> {
    if (!this.apiKey) throw new Error('TTS key not configured');
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) throw new Error('Empty TTS text');

    const selectedVoice = voice || this.defaultVoice;
    const chunks = this.chunkText(clean);
    this.logger.log(
      `TTS synthesizing (voice=${selectedVoice}): "${clean.substring(0, 60)}..." (${chunks.length} chunk(s))`,
    );

    const parts: Buffer[] = [];
    for (const chunk of chunks) {
      // SpeechKit TTS REST принимает form-urlencoded: text=<url-encoded>
      const body = `text=${encodeURIComponent(chunk)}`;

      const response = await fetch(
        `${this.uri}?folderId=${this.folderId}&lang=ru-RU&voice=${selectedVoice}&format=mp3&sampleRateHertz=48000`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Api-Key ${this.apiKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body,
        },
      );

      if (!response.ok) {
        const t = await response.text();
        this.logger.error(`TTS error: ${response.status} ${t}`);
        throw new Error(`TTS API error: ${response.status}`);
      }

      // TTS возвращает сырые mp3-байты
      const buf = Buffer.from(await response.arrayBuffer());
      this.logger.log(`TTS chunk ok: ${buf.length} bytes`);
      parts.push(buf);
    }

    return Buffer.concat(parts);
  }
}
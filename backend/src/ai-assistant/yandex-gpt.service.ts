import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Tool } from './tools/tool.interface';

interface YandexMessage {
  role: 'system' | 'user' | 'assistant';
  text: string;
}

interface YandexTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, { type: string; description: string }>;
      required: string[];
    };
  };
}

@Injectable()
export class YandexGptService {
  private readonly logger = new Logger(YandexGptService.name);
  private readonly apiKey: string;
  private readonly folderId: string;
  private readonly model: string;
  private readonly uri: string;

  constructor(private config: ConfigService) {
    this.apiKey = this.config.getOrThrow<string>('YANDEX_API_KEY');
    this.folderId = this.config.getOrThrow<string>('YANDEX_FOLDER_ID');
    this.model = this.config.get<string>('YANDEX_GPT_MODEL', 'yandexgpt-lite');
    this.uri = this.config.get<string>('YANDEX_GPT_URI', 'https://ai.api.cloud.yandex.net/foundationModels/v1/completion');
    this.logger.log(`[YandexGPT] Initialized: model=${this.model}, folder=${this.folderId}`);
  }

  async chat(
    messages: YandexMessage[],
    tools: Tool[],
  ): Promise<{ content: string; tool_calls?: any[] }> {
    const yandexTools: YandexTool[] = tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const body: any = {
      modelUri: `gpt://${this.folderId}/${this.model}/latest`,
      completionOptions: {
        stream: false,
        temperature: 0.3,
        maxTokens: '500',
      },
      messages,
    };

    if (yandexTools.length > 0) {
      body.tools = yandexTools;
    }

    this.logger.log(`[YandexGPT] Sending request to ${this.uri}`);
    this.logger.log(`[YandexGPT] Body: ${JSON.stringify(body, null, 2)}`);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000); // 30 сек таймаут

    try {
      const response = await fetch(this.uri, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Api-Key ${this.apiKey}`,
          'x-folder-id': this.folderId,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      this.logger.log(`[YandexGPT] Response status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(`[YandexGPT] API error: ${response.status} ${errorText}`);
        throw new Error(`YandexGPT API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      this.logger.log(`[YandexGPT] Raw response: ${JSON.stringify(data, null, 2)}`);

      return this.parseResponse(data);
    } catch (error: any) {
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        this.logger.error('[YandexGPT] Request timed out after 30s');
        throw new Error('YandexGPT request timed out');
      }
      throw error;
    }
  }

  private parseResponse(data: any): { content: string; tool_calls?: any[] } {
  const result = data?.result?.alternatives?.[0]?.message;
  if (!result) {
    this.logger.warn('[YandexGPT] No alternatives in response. Full data: ' + JSON.stringify(data));
    return { content: 'Не удалось получить ответ от ИИ.' };
  }

  const content = result.text || '';

  // YandexGPT формат: toolCallList.toolCalls (не tool_calls)
  const yandexToolCalls = result.toolCallList?.toolCalls;

  if (yandexToolCalls && yandexToolCalls.length > 0) {
    this.logger.log(`[YandexGPT] Tool calls detected: ${yandexToolCalls.length}`);
    return {
      content,
      tool_calls: yandexToolCalls.map((tc: any, i: number) => ({
        id: `call_${i}`,
        type: 'function',
        function: {
          name: tc.functionCall?.name,
          // В YandexGPT arguments уже объект, в OpenAI — строка JSON
          arguments: typeof tc.functionCall?.arguments === 'string'
            ? tc.functionCall.arguments
            : JSON.stringify(tc.functionCall?.arguments || {}),
        },
      })),
    };
  }

  this.logger.log(`[YandexGPT] No tool calls, content: "${content}"`);
  return { content };
}
}
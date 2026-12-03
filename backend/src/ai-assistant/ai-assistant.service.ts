import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderScorerService } from '../order-scorer/order-scorer.service';
import { YandexGptService } from './yandex-gpt.service';
import { SYSTEM_PROMPT } from './prompts/system-prompt';
import { Tool } from './tools/tool.interface';
import { createGetNearbyOrdersTool } from './tools/get-nearby-orders.tool';
import { createAcceptOrderTool } from './tools/accept-order.tool';
import { createPlaceBidTool } from './tools/place-bid.tool';
import { createSavePreferenceTool } from './tools/save-preference.tool';

interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

interface ToolResult {
  tool_call_id: string;
  tool_name: string;
  result: any;
}

interface VoiceSwitchCommand {
  patterns: string[];
  voice: string;
  greeting: string;
}

const VOICE_SWITCH_COMMANDS: VoiceSwitchCommand[] = [
  {
    patterns: ['поговорить с оксаной', 'переключись на оксану', 'голос оксаны', 'включи оксану', 'поговорить с оксан', 'оксаной', 'оксана'],
    voice: 'oksana',
    greeting: 'Привет! Я Оксана, твой новый напарник. Готова помочь!',
  },
  {
    patterns: ['поговорить с олегом', 'переключись на олега', 'голос олега', 'включи олега', 'поговорить с олег', 'олегом', 'олег'],
    voice: 'zahar',
    greeting: 'Привет! Я Олег, твой новый напарник. Готов работать!',
  },
  {
    patterns: ['поговорить с алёной', 'поговорить с аленой', 'переключись на алёну', 'переключись на алену', 'голос алёны', 'включи алёну', 'поговорить с алён', 'поговорить с ален', 'алёной', 'аленой', 'алёна', 'алена'],
    voice: 'alena',
    greeting: 'Привет! Я Алёна, твой новый напарник. Готова помочь!',
  },
  {
    patterns: ['поговорить с максимом', 'переключись на максима', 'голос максима', 'включи максима', 'вернись к максиму', 'поговорить с максим', 'максимом', 'максим', 'поговорить с ермилом', 'переключись на ермила', 'голос ермила', 'включи ермила', 'вернись к ермилу', 'поговорить с ермил', 'ермилом', 'ермил'],
    voice: 'ermil',
    greeting: 'Привет! Я Максим, твой напарник на линии. Готов к работе!',
  },
];

const LOCAL_COMMANDS = [
  'поговорить с оксаной', 'переключись на оксану', 'голос оксаны', 'включи оксану', 'поговорить с оксан', 'оксаной', 'оксана',
  'поговорить с олегом', 'переключись на олега', 'голос олега', 'включи олега', 'поговорить с олег', 'олегом', 'олег',
  'поговорить с алёной', 'поговорить с аленой', 'переключись на алёну', 'переключись на алену', 'голос алёны', 'включи алёну', 'поговорить с алён', 'поговорить с ален', 'алёной', 'аленой', 'алёна', 'алена',
  'поговорить с максимом', 'переключись на максима', 'голос максима', 'включи максима', 'вернись к максиму', 'поговорить с максим', 'максимом', 'максим', 'поговорить с ермилом', 'переключись на ермила', 'голос ермила', 'включи ермила', 'вернись к ермилу', 'поговорить с ермил', 'ермилом', 'ермил',
  'поговорить', 'переключ', 'голос', 'включи', 'вернись',
  'привет', 'здравствуй', 'хай', 'хелло', 'алло',
  'симуляц', 'запусти', 'запуск', 'старт симуляц', 'начать симуляц', 'включи симуляц',
  'останови симуляц', 'стоп симуляц', 'выключи симуляц', 'прекрати', 'закрой симуляц',
  'да', 'нет', 'ага', 'угу', 'ок', 'окей', 'ладно',
  'берем', 'берём', 'беру', 'приним', 'принимаю', 'принять', 'согласен', 'согласна', 'поехали', 'поедем', 'поеду',
  'отказ', 'отказываюсь', 'отклон', 'отклоняю', 'отменить', 'отмена', 'не надо', 'не нужно', 'не хочу', 'не буду', 'пропускаем', 'пропустить', 'пропуск', 'мимо', 'забудь',
  'торг', 'торгуемся', 'торгуем', 'торговаться', 'поторгуемся', 'предложи', 'предлагать', 'скинь цену', 'скинь', 'снизь', 'меньше', 'дешевле', 'дорого', 'дороговато', 'подними', 'поднять', 'больше', 'другую цену', 'новая цена',
  'расскаж', 'расскажи', 'рассказать', 'рассказ', 'расскажите', 'детали', 'подробности', 'подробней', 'слуша', 'слушаю', 'покаж', 'покажи', 'показать', 'хорош', 'хорошо', 'давай детали', 'что там', 'что за заказ',
  'на месте', 'месте', 'приехал', 'прибыл', 'доехал', 'тут', 'здесь', 'начать', 'начинаем', 'начнем', 'начнём', 'старт', 'стартовать',
  'заверш', 'заверши', 'завершить', 'закончи', 'закончить', 'конц', 'конца', 'конец', 'останов', 'останови', 'остановить', 'стоп', 'финиш', 'доехали', 'прибыли', 'все', 'всё',
  'навигатор', 'маршрут', 'покажи маршрут', 'где едем', 'позвон', 'соедин', 'звонок', 'клиент',
  'начать поездку', 'завершить поездку', 'отменить поездку', 'поездку', 'поездка',
  'заверш поездк', 'закончи поездк', 'конец поездк', 'финиш поездк', 'стоп поездк',
  'статус', 'стат', 'занят', 'свободен', 'готов', 'беру заказы', 'на линии', 'не беру', 'отдыхаю',
  'статистик', 'стата', 'итоги', 'сколько заработал', 'сколько заказов', 'результат смены', 'отчёт', 'отчет', 'статьи', 'мне нужна статистика', 'сколько я сделал', 'вызовов за сегодня',
  'котик', 'ты кот', 'ты же котик', 'мур', 'мяу', 'ты котик',
  'как ты', 'как дела', 'ну как ты', 'дружище',
];

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^а-яёa-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLocalCommand(text: string): boolean {
  const norm = normalizeText(text);
  return LOCAL_COMMANDS.some((cmd) => norm.includes(cmd));
}

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);
  private tools: Tool[];

  constructor(
    private prisma: PrismaService,
    private scorer: OrderScorerService,
    private yandexGpt: YandexGptService,
  ) {
    this.tools = [
      createGetNearbyOrdersTool(prisma, scorer),
      createAcceptOrderTool(prisma),
      createPlaceBidTool(prisma),
      createSavePreferenceTool(prisma),
    ];
  }

  private async saveVoicePreference(driverId: number, voice: string): Promise<void> {
    try {
      const existing = await this.prisma.driverPreference.findFirst({
        where: { driverId, key: 'voice' },
      });

      if (existing) {
        await this.prisma.driverPreference.update({
          where: { id: existing.id },
          data: { value: voice },
        });
      } else {
        await this.prisma.driverPreference.create({
          data: { driverId, key: 'voice', value: voice },
        });
      }
    } catch (e: any) {
      this.logger.warn(`[AI] Failed to save voice preference: ${e.message}`);
    }
  }

  async chat(driverId: number, message: string, conversationId?: number) {
    const norm = normalizeText(message);
    this.logger.log(`[AI] Normalized: "${norm}"`);

    for (const cmd of VOICE_SWITCH_COMMANDS) {
      if (cmd.patterns.some((p) => norm.includes(p))) {
        this.logger.log(`[AI] Voice switch: ${cmd.voice}`);
        
        await this.saveVoicePreference(driverId, cmd.voice);

        return {
          response: cmd.greeting,
          voice: cmd.voice,
          voiceChanged: true,
          actions: [],
        };
      }
    }

    if (isLocalCommand(norm)) {
      this.logger.log(`[AI] Local command detected, skipping GPT`);
      return {
        response: '',
        voice: null,
        voiceChanged: false,
        actions: [],
        localCommand: true,
      };
    }

    let conversation = conversationId
      ? await this.prisma.conversation.findUnique({
          where: { id: conversationId },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        })
      : null;

    if (!conversation) {
      conversation = await this.prisma.conversation.create({
        data: { userId: driverId, type: 'ai_assistant' },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
    }

    await this.prisma.message.create({
      data: { conversationId: conversation.id, senderType: 'user', content: message },
    });

    const messages: Message[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...conversation.messages.map((m) => ({
        role: m.senderType as any,
        content: m.content,
      })),
      { role: 'user', content: message },
    ];

    const response = await this.callLLM(messages);

    if (response.tool_calls && response.tool_calls.length > 0) {
      const toolResults = await this.executeToolCalls(response.tool_calls, driverId);
      const finalText = this.generateResponseFromToolResults(toolResults);

      await this.prisma.message.create({
        data: {
          conversationId: conversation.id,
          senderType: 'ai',
          content: finalText,
          metadata: JSON.parse(JSON.stringify({
            tool_calls: response.tool_calls,
            tool_results: toolResults,
          })),
        },
      });

      return {
        response: finalText,
        actions: toolResults.map((t) => ({ tool: t.tool_name, result: t.result })),
        conversationId: conversation.id,
      };
    }

    await this.prisma.message.create({
      data: { conversationId: conversation.id, senderType: 'ai', content: response.content },
    });

    return { response: response.content, conversationId: conversation.id };
  }

  private async callLLM(messages: Message[]): Promise<any> {
    const lastMessage = messages[messages.length - 1];
    this.logger.log(`[AI] Last message role: ${lastMessage.role}, content: "${lastMessage.content}"`);

    const yandexMessages = messages
      .filter((m) => m.role !== 'tool')
      .map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', text: m.content }));

    try {
      const response = await this.yandexGpt.chat(yandexMessages, this.tools);

      if (response.tool_calls && response.tool_calls.length > 0) {
        this.logger.log(`[AI] YandexGPT triggered ${response.tool_calls.length} tool(s)`);
        return {
          content: response.content || '',
          tool_calls: response.tool_calls,
        };
      }

      return { content: response.content };
    } catch (error: any) {
      this.logger.error(`[AI] YandexGPT failed: ${error.message}. Falling back to rule-based.`);
      return this.callLLMFallback(messages);
    }
  }

  private callLLMFallback(messages: Message[]): any {
    const text = messages[messages.length - 1].content.toLowerCase();

    if (text.includes('заказ') || text.includes('покажи') || text.includes('найди')) {
      return {
        content: '',
        tool_calls: [{
          id: 'call_1',
          type: 'function',
          function: { name: 'get_nearby_orders', arguments: JSON.stringify({ driver_id: 1, limit: 3 }) },
        }],
      };
    }

    if (text.includes('бери') || text.includes('принять') || text.includes('беру')) {
      return {
        content: '',
        tool_calls: [{
          id: 'call_2',
          type: 'function',
          function: { name: 'accept_order', arguments: JSON.stringify({ order_id: 1, driver_id: 1 }) },
        }],
      };
    }

    return { content: 'Понял, работаю.' };
  }

  private generateResponseFromToolResults(results: ToolResult[]): string {
    const parts: string[] = [];

    for (const r of results) {
      switch (r.tool_name) {
        case 'get_nearby_orders': {
          const data = r.result;
          if (data.error) {
            parts.push(`Ошибка: ${data.error}`);
            break;
          }
          const orders = data.orders || [];
          const good = orders.filter((o: any) => o.decision === 'TAKE');
          const bid = orders.filter((o: any) => o.decision === 'BID');

          if (good.length > 0) {
            const best = good[0];
            parts.push(`Нашёл ${data.count} заказов. Лучший — ${best.from} → ${best.to}, ${best.distance} км за ${best.price} рублей. Бери.`);
          } else if (bid.length > 0) {
            const best = bid[0];
            parts.push(`Нашёл ${data.count} заказов. Лучший — ${best.from} → ${best.to}. Торгуйся на ${Math.round(best.price * 1.3)} рублей.`);
          } else {
            parts.push(`Нашёл ${data.count} заказов, но все невыгодные. Ждём.`);
          }
          break;
        }

        case 'accept_order': {
          if (r.result.success) {
            parts.push(`Принял заказ #${r.result.order.id}. Едем!`);
          } else {
            parts.push('Не удалось принять заказ.');
          }
          break;
        }

        case 'place_bid': {
          if (r.result.success) {
            parts.push(`Предложил ${r.result.bid.price} рублей. Ждём ответа пассажира.`);
          } else {
            parts.push('Не удалось сделать ставку.');
          }
          break;
        }

        case 'save_preference': {
          if (r.result.success) {
            parts.push(`Запомнил: ${r.result.preference.key} = ${r.result.preference.value}.`);
          } else {
            parts.push('Не удалось сохранить предпочтение.');
          }
          break;
        }

        default:
          parts.push(`Выполнил ${r.tool_name}.`);
      }
    }

    return parts.join(' ');
  }

  private async executeToolCalls(toolCalls: ToolCall[], driverId: number) {
    const results: ToolResult[] = [];

    for (const call of toolCalls) {
      const tool = this.tools.find((t) => t.name === call.function.name);
      if (!tool) {
        results.push({ tool_call_id: call.id, tool_name: call.function.name, result: { error: 'Tool not found' } });
        continue;
      }

      try {
        const args = JSON.parse(call.function.arguments);
        if (!args.driver_id) args.driver_id = driverId;
        const result = await tool.execute(args);
        results.push({ tool_call_id: call.id, tool_name: tool.name, result });
      } catch (error: any) {
        results.push({ tool_call_id: call.id, tool_name: tool.name, result: { error: error.message } });
      }
    }

    return results;
  }
}
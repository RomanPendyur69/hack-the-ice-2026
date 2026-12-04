export interface VoiceCondition {
  minPrice?: number;
  maxTripKm?: number;
  maxPickupKm?: number;
  denyKeywords?: string[];
  onlyZones?: string[];
  denyZones?: string[];
}

export type ParsedCommand =
  | { kind: 'accept' }
  | { kind: 'reject' }
  | { kind: 'bid'; bid: number }
  | { kind: 'call' }
  | { kind: 'navigate' }
  | { kind: 'repeat' }
  | { kind: 'stats' }
  | { kind: 'status_busy' }
  | { kind: 'status_free' }
  | { kind: 'greeting' }
  | { kind: 'condition'; condition: VoiceCondition; summary: string }
  | { kind: 'clear_conditions' }
  | { kind: 'unknown' };

const ONES: Record<string, number> = {
  'ноль': 0, 'один': 1, 'одна': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5,
  'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10, 'одиннадцать': 11,
  'двенадцать': 12, 'тринадцать': 13, 'четырнадцать': 14, 'пятнадцать': 15,
  'шестнадцать': 16, 'семнадцать': 17, 'восемнадцать': 18, 'девятнадцать': 19,
  'двадцать': 20, 'тридцать': 30, 'сорок': 40, 'пятьдесят': 50, 'шестьдесят': 60,
  'семьдесят': 70, 'восемьдесят': 80, 'девяносто': 90, 'сто': 100, 'двести': 200,
  'триста': 300, 'четыреста': 400, 'пятьсот': 500, 'шестьсот': 600, 'семьсот': 700,
  'восемьсот': 800, 'девятьсот': 900, 'полтораста': 150,
};

export function ruNumber(text: string): number | null {
  const digits = text.match(/\d+/);
  if (digits) return parseInt(digits[0], 10);
  const tokens = text.toLowerCase().replace(/[^а-яё\s]/g, ' ').split(/\s+/).filter(Boolean);
  let total = 0, current = 0, found = false;
  for (const t of tokens) {
    if (t === 'тысяча') { current = (current || 1) * 1000; total += current; current = 0; found = true; continue; }
    const v = ONES[t];
    if (v != null) { current += v; found = true; }
  }
  total += current;
  return found ? total : null;
}

function norm(text: string): string {
  return text.toLowerCase().replace(/[^а-яёa-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function parseCommand(raw: string): ParsedCommand {
  const t = norm(raw);
  const has = (...k: string[]) => k.some((x) => t.includes(x));

  // 1) Отмена условий (команда 10)
  if (has('отмени', 'сбрось', 'сними', 'убери', 'отключи', 'верни', 'как было') &&
      has('услов', 'фильтр', 'ограничен', 'настройк', 'правил')) {
    return { kind: 'clear_conditions' };
  }
  if (has('отмени условия', 'сбрось фильтры', 'отмени ограничения', 'верни как было')) {
    return { kind: 'clear_conditions' };
  }

  // 2) Условия (команды 8-9)
  if (has('не предлагай', 'не советуй', 'не озвучивай', 'не вози', 'только', 'условие', 'фильтр', 'ограничен', 'заказы дешевле', 'заказы дороже')) {
    const condition: VoiceCondition = {};
    const parts: string[] = [];
    const num = ruNumber(t);

    if (has('дешевле', 'ниже', 'меньше', 'дороже', 'выше', 'больше') && has('рубл', 'цен', 'стоим', 'заказ') && num != null) {
      condition.minPrice = num;
      parts.push(`не предлагаю дешевле ${num} рублей`);
    }
    if (has('дальше', 'длиннее') && has('км', 'километр') && num != null) {
      condition.maxTripKm = num;
      parts.push(`поездки не дальше ${num} км`);
    }
    if (has('короче', 'до') && has('км', 'километр') && has('поездк', 'маршрут') && num != null) {
      condition.maxTripKm = num;
      parts.push(`поездки до ${num} км`);
    }
    if (has('подача', 'подъезд', 'до клиента', 'ждать') && has('км', 'километр') && num != null) {
      condition.maxPickupKm = num;
      parts.push(`подача не больше ${num} км`);
    }
    if (has('центр')) {
      condition.onlyZones = ['центр'];
      parts.push('только центр');
    }
    const denyWords: string[] = [];
    for (const w of ['собак', 'животн', 'дет', 'багаж', 'курен', 'колес', 'тяжел']) {
      if (t.includes(w)) denyWords.push(w);
    }
    if (denyWords.length) {
      condition.denyKeywords = denyWords;
      parts.push(`без ${denyWords.join(', ')}`);
    }
    if (Object.keys(condition).length === 0) {
      return { kind: 'condition', condition: {}, summary: 'Понял, запомнил условие.' };
    }
    return { kind: 'condition', condition, summary: `Понял: ${parts.join(', ')}.` };
  }

  // 3) Ставка
  if (has('предложи', 'поставь', 'предложить', 'торгуйся', 'торг', 'ставк', 'свою цену', 'за ') ) {
    const bid = ruNumber(t);
    if (bid != null && bid > 0) return { kind: 'bid', bid };
  }

  // 4) Команды по заказу
  if (has('позвон', 'набери', 'соедин', 'звонок')) return { kind: 'call' };
  if (has('навигатор', 'маршрут', 'покажи маршрут', 'где едем', 'построй маршрут')) return { kind: 'navigate' };
  if (has('повтори', 'еще раз', 'ещё раз', 'не расслышал', 'что сказал')) return { kind: 'repeat' };
  if (has('беру', 'берем', 'берём', 'бери', 'приним', 'согласен', 'возьми', 'оформи', 'подтверди', 'давай', 'поехали')) return { kind: 'accept' };
  if (has('отказ', 'пропусти', 'не надо', 'отклони', 'мимо', 'не беру', 'не бери', 'скип')) return { kind: 'reject' };

  // 5) Глобальные
  if (has('сколько заработал', 'сколько я заработал', 'статистик', 'стата', 'итоги', 'сколько заказов', 'отчет', 'отчёт', 'результат смены')) return { kind: 'stats' };
  if (has('я занят', 'статус занят', 'не беру заказы', 'отдыхаю')) return { kind: 'status_busy' };
  if (has('я свободен', 'статус свободен', 'готов', 'на линии', 'беру заказы')) return { kind: 'status_free' };
  if (has('привет', 'здравствуй', 'хай', 'алло')) return { kind: 'greeting' };

  return { kind: 'unknown' };
}
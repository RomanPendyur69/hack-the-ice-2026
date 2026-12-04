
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
  ноль: 0,
  один: 1,
  одна: 1,
  одно: 1,
  два: 2,
  две: 2,
  три: 3,
  четыре: 4,
  пять: 5,
  шесть: 6,
  семь: 7,
  восемь: 8,
  девять: 9,
  десять: 10,
  одиннадцать: 11,
  двенадцать: 12,
  тринадцать: 13,
  четырнадцать: 14,
  пятнадцать: 15,
  шестнадцать: 16,
  семнадцать: 17,
  восемнадцать: 18,
  девятнадцать: 19,
  двадцать: 20,
  тридцать: 30,
  сорок: 40,
  пятьдесят: 50,
  шестьдесят: 60,
  семьдесят: 70,
  восемьдесят: 80,
  девяносто: 90,
  сто: 100,
  двести: 200,
  триста: 300,
  четыреста: 400,
  пятьсот: 500,
  шестьсот: 600,
  семьсот: 700,
  восемьсот: 800,
  девятьсот: 900,
  полтораста: 150,
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^а-яa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(normalize(word)));
}

export function ruNumber(text: string): number | null {
  const digits = text.match(/\d+/);

  if (digits) {
    return parseInt(digits[0], 10);
  }

  const tokens = normalize(text).split(/\s+/).filter(Boolean);

  let total = 0;
  let current = 0;
  let found = false;

  for (const token of tokens) {
    if (token === 'тысяча' || token === 'тысячи' || token === 'тысяч') {
      current = (current || 1) * 1000;
      total += current;
      current = 0;
      found = true;
      continue;
    }

    const value = ONES[token];

    if (value !== undefined) {
      current += value;
      found = true;
    }
  }

  total += current;

  return found ? total : null;
}

export function parseCommand(raw: string): ParsedCommand {
  const t = normalize(raw);

  if (!t) {
    return { kind: 'unknown' };
  }

  // Отмена условий и фильтров
  if (
    hasAny(t, [
      'отмени',
      'сбрось',
      'сними',
      'убери',
      'отключи',
      'верни',
      'очисти',
    ]) &&
    hasAny(t, [
      'услов',
      'фильтр',
      'ограничен',
      'настройк',
      'правил',
    ])
  ) {
    return { kind: 'clear_conditions' };
  }

  if (
    hasAny(t, [
      'отмени условия',
      'сбрось фильтры',
      'отмени ограничения',
      'верни как было',
    ])
  ) {
    return { kind: 'clear_conditions' };
  }

  // Условия работы
  if (
    hasAny(t, [
      'не предлагай',
      'не советуй',
      'не озвучивай',
      'не вози',
      'только',
      'условие',
      'фильтр',
      'ограничен',
      'дешевле',
      'дороже',
    ])
  ) {
    const condition: VoiceCondition = {};
    const parts: string[] = [];
    const num = ruNumber(t);

    const priceWord = hasAny(t, [
      'дешевле',
      'ниже',
      'меньше',
      'дороже',
      'выше',
    ]) || (t.includes('больше') && hasAny(t, ['рубл', 'цен', 'стоим']));

    const distWord =
      hasAny(t, ['дальше', 'длиннее', 'короче']) ||
      (t.includes('больше') && hasAny(t, ['км', 'километр'])) ||
      (t.includes('до') && hasAny(t, ['км', 'километр']));

    if (num !== null && priceWord && !distWord) {
      condition.minPrice = num;
      parts.push(`не предлагаю дешевле ${num} рублей`);
    }

    if (num !== null && distWord) {
      condition.maxTripKm = num;
      parts.push(`поездки до ${num} км`);
    }

    if (
      num !== null &&
      hasAny(t, ['подача', 'подъезд', 'до клиента', 'ждать']) &&
      hasAny(t, ['км', 'километр'])
    ) {
      condition.maxPickupKm = num;
      parts.push(`подача не больше ${num} км`);
    }

    if (t.includes('центр')) {
      condition.onlyZones = ['центр'];
      parts.push('только центр');
    }

    const denyWords: string[] = [];

    for (const word of [
      'собак',
      'животн',
      'дет',
      'багаж',
      'курен',
      'колес',
      'тяжел',
    ]) {
      if (t.includes(word)) {
        denyWords.push(word);
      }
    }

    if (denyWords.length) {
      condition.denyKeywords = denyWords;
      parts.push(`без ${denyWords.join(', ')}`);
    }

    if (Object.keys(condition).length === 0) {
      return {
        kind: 'condition',
        condition: {},
        summary: 'Понял, запомнил условие.',
      };
    }

    return {
      kind: 'condition',
      condition,
      summary: `Понял: ${parts.join(', ')}.`,
    };
  }

  // Ставка и изменение цены
  if (
    hasAny(t, [
      'предложи',
      'поставь',
      'предложить',
      'торгуйся',
      'торг',
      'ставк',
      'свою цену',
      'моя цена',
      'цена будет',
      'за руб',
    ])
  ) {
    const bid = ruNumber(t);

    if (bid !== null && bid > 0) {
      return { kind: 'bid', bid };
    }
  }

  // Отказ — проверяем до принятия
  if (
    hasAny(t, [
      'не беру',
      'не бери',
      'отказ',
      'отказываюсь',
      'пропусти',
      'пропускай',
      'не надо',
      'не подходит',
      'отклони',
      'отклонить',
      'мимо',
      'скип',
      'следующий заказ',
    ])
  ) {
    return { kind: 'reject' };
  }

  // Принятие заказа
if (
  hasAny(t, [
    'беру', 'берем', 'берём', 'бери', 'принять', 'прими', 'принимаю', 'принимаем',
    'принять заказ', 'заказ принимаю', 'согласен', 'согласна', 'подтверждаю',
    'подтвердить заказ', 'оформляй', 'оформить заказ', 'забираю заказ', 'мой заказ',
    'возьми заказ', 'да беру', 'соглашаюсь', 'да', 'ага', 'угу', 'ок', 'ладно', 'поехали', 'взял',
  ])
) {
  return { kind: 'accept' };
}

  // Звонок
  if (
    hasAny(t, [
      'позвони',
      'позвонить',
      'набери',
      'наберем',
      'соедини',
      'связаться',
      'сделай звонок',
      'позвони клиенту',
      'позвони пассажиру',
    ])
  ) {
    return { kind: 'call' };
  }

  // Навигация
  if (
    hasAny(t, [
      'навигатор',
      'маршрут',
      'покажи маршрут',
      'построй маршрут',
      'куда ехать',
      'как доехать',
      'открой карту',
      'покажи дорогу',
      'веди меня',
    ])
  ) {
    return { kind: 'navigate' };
  }

  // Повтор последней информации
  if (
    hasAny(t, [
      'повтори',
      'повторите',
      'еще раз',
      'ещё раз',
      'не расслышал',
      'не расслышала',
      'что сказал',
      'что ты сказал',
      'повтори заказ',
      'напомни',
    ])
  ) {
    return { kind: 'repeat' };
  }

  // Статистика
  if (
    hasAny(t, [
      'сколько заработал',
      'сколько я заработал',
      'статистик',
      'стата',
      'итоги',
      'сколько заказов',
      'отчет',
      'отчёт',
      'результат смены',
      'моя выручка',
      'мой заработок',
      'сколько денег',
    ])
  ) {
    return { kind: 'stats' };
  }

  // Статус занят
  if (
    hasAny(t, [
      'я занят',
      'статус занят',
      'не беру заказы',
      'отдыхаю',
      'перерыв',
      'уйти с линии',
      'выключи прием заказов',
      'не на линии',
    ])
  ) {
    return { kind: 'status_busy' };
  }

  // Статус свободен
  if (
    hasAny(t, [
      'я свободен',
      'я свободна',
      'статус свободен',
      'готов работать',
      'готов к работе',
      'на линии',
      'принимай заказы',
      'включи заказы',
      'возобнови работу',
    ])
  ) {
    return { kind: 'status_free' };
  }

  // Приветствие и активация помощника
  if (
    hasAny(t, [
      'привет',
      'здравствуй',
      'здравствуйте',
      'хай',
      'алло',
      'доброе утро',
      'добрый день',
      'добрый вечер',
      'проснись',
      'ты здесь',
    ])
  ) {
    return { kind: 'greeting' };
  }

  return { kind: 'unknown' };
}

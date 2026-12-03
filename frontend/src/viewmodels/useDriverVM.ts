import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { FeedOrder, INITIAL_ORDERS, LogEntry, ScreenStage, Tab } from '../models/order.model';
import { apiService } from '../services/api.service';
import { playAssistantVoice } from '../services/tts.service';
import { useVoice } from '../hooks/useVoice';

export function useDriverVM() {
  const socketRef = useRef<Socket | null>(null);
  const stageTimerRef = useRef<number | null>(null);
  const negotiateTimerRef = useRef<number | null>(null);
  const passengerNotifyTimerRef = useRef<number | null>(null);
  const attentionTimeoutRef = useRef<number | null>(null);
  const checkInTimerRef = useRef<number | null>(null);
  const [backendConnected, setBackendConnected] = useState(false);

  const [unwantedWords, setUnwantedWords] = useState<string[]>([
    'собака', 'колесо', 'дети', 'лестница', 'от двери до двери',
    'прикурить', 'подкачка', 'бустер',
  ]);

  const [isOnline, setIsOnline] = useState(true);
  const [aiActive, setAiActive] = useState(false);
  const aiActiveRef = useRef(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('city');

  const [minPrice, setMinPrice] = useState<number | 'custom'>('custom');
  const [customMinPrice, setCustomMinPrice] = useState('');
  const [maxPickupKm, setMaxPickupKm] = useState<number>(3);
  const [maxTripKm, setMaxTripKm] = useState<number>(5);

  const [priceStrategy, setPriceStrategy] = useState<'drivee' | 'passenger'>('drivee');
  const [priceCorrection, setPriceCorrection] = useState('Нет');

  const [orders, setOrders] = useState<FeedOrder[]>(INITIAL_ORDERS);
  const [screenStage, setScreenStage] = useState<ScreenStage>('feed');
  const [activeOrder, setActiveOrder] = useState<FeedOrder | null>(null);
  const [agreedPrice, setAgreedPrice] = useState(350);
  const [showCustomOfferInput, setShowCustomOfferInput] = useState(false);
  const [manualOfferPrice, setManualOfferPrice] = useState('');
  const [earnings, setEarnings] = useState(0);

  const [showSimulator, setShowSimulator] = useState(false);
  const [simRunning, setSimRunning] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const [currentVoice, setCurrentVoice] = useState<string>('ermil');
  const currentVoiceRef = useRef<string>('ermil');
  const [vadEnabled, setVadEnabled] = useState(true);
  const [isCommandMode, setIsCommandMode] = useState(false);

  const [completedTrips, setCompletedTrips] = useState(0);
  const [shiftStartTime, setShiftStartTime] = useState<number>(Date.now());

  const addLog = (msg: string, score?: number) => {
    const ts = new Date().toLocaleTimeString('ru-RU');
    setLogs((prev) => [{ ts, msg, score }, ...prev]);
  };

  const filterStateRef = useRef({ aiActive, minPrice, customMinPrice, maxPickupKm, maxTripKm, earnings, unwantedWords });
  filterStateRef.current = { aiActive, minPrice, customMinPrice, maxPickupKm, maxTripKm, earnings, unwantedWords };

  const voiceCtxRef = useRef({ screenStage, activeOrder, agreedPrice, simRunning, backendConnected, isOnline, earnings, completedTrips });
  voiceCtxRef.current = { screenStage, activeOrder, agreedPrice, simRunning, backendConnected, isOnline, earnings, completedTrips };

  const matchesFilter = (order: FeedOrder) => {
    const { minPrice: mp, customMinPrice: cmp, maxPickupKm: mpk, maxTripKm: mtk, unwantedWords: badWords } = filterStateRef.current;
    const effectiveMin = mp === 'custom' ? Number(cmp || 0) : Number(mp);
    if (effectiveMin > 0 && order.recommendedPrice < effectiveMin) return false;
    if (mpk !== 999 && order.pickupDistKm > mpk) return false;
    if (mtk !== 999 && order.distanceKm > mtk) return false;

    if (order.comment && badWords.length > 0) {
      const lowerComment = order.comment.toLowerCase();
      const hasBadWord = badWords.some((w) => lowerComment.includes(w.toLowerCase()));
      if (hasBadWord) return false;
    }
    return true;
  };

  const enterTripFlow = (order: FeedOrder, finalPrice: number) => {
    if (attentionTimeoutRef.current) {
      window.clearTimeout(attentionTimeoutRef.current);
      attentionTimeoutRef.current = null;
    }
    setActiveOrder(order);
    setAgreedPrice(finalPrice);
    setScreenStage('new_order');
    addLog(`Заказ #${order.id} в работе. Цена: ${finalPrice} рублей`, order.score);

    playAssistantVoice(
      `Заказ принят. Стоимость ${finalPrice} рублей. Скажите «начать поездку», чтобы ехать к пассажиру.`,
      currentVoiceRef.current,
    ).then(() => {
      setTimeout(() => actions.toggleMic(), 500);
    });
  };

  const handleOrderWithComment = (order: FeedOrder) => {
    setActiveOrder(order);
    setAgreedPrice(order.recommendedPrice);
    setScreenStage('attention');
    addLog(`[ВНИМАНИЕ] Заказ #${order.id} с комментарием: «${order.comment}»`, order.score);
    playAssistantVoice(
      `Поступил заказ с комментарием: ${order.comment}. Решайте сами, брать или нет.`,
      currentVoiceRef.current,
    ).then(() => {
      setTimeout(() => actions.toggleMic(), 500);
    });

    if (attentionTimeoutRef.current) window.clearTimeout(attentionTimeoutRef.current);
    attentionTimeoutRef.current = window.setTimeout(() => {
      if (voiceCtxRef.current.screenStage === 'attention') {
        addLog(`Таймаут: заказ #${order.id} отклонён автоматически`);
        playAssistantVoice('Время вышло. Пропускаем этот заказ.', currentVoiceRef.current);
        setActiveOrder(null);
        setScreenStage('feed');
      }
    }, 25000);
  };

  const negotiateWithPassenger = (order: FeedOrder) => {
    setScreenStage('negotiating');
    addLog(`Торгуюсь с пассажиром по заказу #${order.id}...`, order.score);
    playAssistantVoice(
      `Вижу подходящий заказ. Торгуюсь с пассажиром...`,
      currentVoiceRef.current,
    );

    if (negotiateTimerRef.current) window.clearTimeout(negotiateTimerRef.current);
    negotiateTimerRef.current = window.setTimeout(() => {
      const finalPrice = order.recommendedPrice;
      const accepted = Math.random() > 0.35;

      if (accepted) {
        addLog(`Пассажир согласился на ${finalPrice} рублей`, order.score);
        setActiveOrder(order);
        setAgreedPrice(finalPrice);
        setScreenStage('ask_details');
        playAssistantVoice(
          `У нас новый заказ на ${finalPrice} рублей. Рассказать детали?`,
          currentVoiceRef.current,
        ).then(() => {
          setTimeout(() => actions.toggleMic(), 500);
        });
      } else {
        addLog(`Пассажир не согласился на ${finalPrice} рублей. Ищу следующий.`, order.score);
        setScreenStage('feed');
        setActiveOrder(null);
        playAssistantVoice(
          `Пассажир не согласился на цену. Ищу следующий заказ.`,
          currentVoiceRef.current,
        );
      }
    }, 2500);
  };

  const processIncomingOrder = (order: FeedOrder) => {
    setOrders((prev) => [order, ...prev]);

    if (aiActiveRef.current) {
      if (
        voiceCtxRef.current.screenStage === 'attention' ||
        voiceCtxRef.current.screenStage === 'negotiating' ||
        voiceCtxRef.current.screenStage === 'ask_details' ||
        voiceCtxRef.current.screenStage === 'new_order' ||
        voiceCtxRef.current.screenStage === 'arriving' ||
        voiceCtxRef.current.screenStage === 'start_trip' ||
        voiceCtxRef.current.screenStage === 'in_trip'
      ) {
        addLog(`[ИИ ИГНОР] Занят, пропускаю заказ #${order.id}`);
        return;
      }

      if (!matchesFilter(order)) {
        addLog(`[ИИ ИГНОР] Заказ #${order.id} не подходит под фильтр`);
        return;
      }

      if (order.comment && order.comment.trim().length > 0) {
        handleOrderWithComment(order);
      } else {
        negotiateWithPassenger(order);
      }
      return;
    }

    addLog(`Заказ #${order.id} добавлен в ленту`);
  };

  const startCheckInTimer = useCallback(() => {
    if (checkInTimerRef.current) window.clearTimeout(checkInTimerRef.current);
    const interval = 2 * 60000;
    checkInTimerRef.current = window.setTimeout(() => {
      if (aiActiveRef.current && !voiceCtxRef.current.simRunning && voiceCtxRef.current.screenStage === 'feed') {
        addLog('Чек-ин: Ну как ты дружище?');
        playAssistantVoice('Ну как ты дружище? Всё нормально?', currentVoiceRef.current).then(() => {
          setTimeout(() => actions.toggleMic(), 500);
        });
      }
      startCheckInTimer();
    }, interval);
  }, []);

  const stopCheckInTimer = useCallback(() => {
    if (checkInTimerRef.current) {
      window.clearTimeout(checkInTimerRef.current);
      checkInTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function initBackend() {
      try {
        const token = await apiService.login();
        if (!isMounted) return;

        const socket = io('http://localhost:3000', {
          auth: { token },
          transports: ['websocket', 'polling'],
        });

        socket.on('connect', () => {
          setBackendConnected(true);
          addLog('Подключено к бэкенду Drivee');
        });

        socket.on('new_order', (payload: any) => {
          const ord = payload.order || payload;
          const mapped: FeedOrder = {
            id: ord.id || Date.now(),
            client: ord.client || 'Пассажир',
            fromAddr: ord.fromAddr || ord.from || 'Точка А',
            toAddr: ord.toAddr || ord.to || 'Точка Б',
            distanceKm: ord.distanceKm || 2.5,
            passengerPrice: ord.passengerPrice || ord.price || 350,
            recommendedPrice: ord.recommendedPrice || ord.bidPrice || ord.passengerPrice || 350,
            pickupDistKm: ord.pickupDistKm || 0.8,
            pickupTimeMin: ord.pickupTimeMin || 3,
            tripTimeMin: ord.tripTimeMin || 8,
            pickupDistText: ord.pickupTimeMin ? `~${ord.pickupTimeMin} мин` : '~800 м',
            rating: '4.9',
            reviews: 120,
            payment: 'Перевод',
            comment: ord.comment || '',
            score: ord.score || 85,
            createdAt: Date.now(),
          };
          processIncomingOrder(mapped);
        });

        socket.on('log', (entry: any) => {
          const decisionBadge = entry.decision ? `[${entry.decision}] ` : '';
          addLog(`${decisionBadge}${entry.reason || entry.message || JSON.stringify(entry)}`, entry.score);
        });

        socket.on('summary', (sum: any) => {
          addLog(`Итог смены: заказов ${sum.total || 18}, заработок ${sum.earnings || filterStateRef.current.earnings} рублей`);
        });

        socketRef.current = socket;
      } catch {
        setBackendConnected(false);
      }
    }

    initBackend();
    return () => {
      isMounted = false;
      socketRef.current?.disconnect();
      if (negotiateTimerRef.current) window.clearTimeout(negotiateTimerRef.current);
      if (passengerNotifyTimerRef.current) window.clearTimeout(passengerNotifyTimerRef.current);
      if (attentionTimeoutRef.current) window.clearTimeout(attentionTimeoutRef.current);
      if (checkInTimerRef.current) window.clearTimeout(checkInTimerRef.current);
    };
  }, []);

  const toggleSimulation = useCallback(() => {
    const next = !voiceCtxRef.current.simRunning;
    setSimRunning(next);
    if (next) {
      addLog('Симуляция запущена');
      setShiftStartTime(Date.now());
      setCompletedTrips(0);
      setEarnings(0);
      setTimeout(() => {
        apiService.startSimulation(1, 10000).catch((e) => addLog(`Ошибка старта: ${e.message}`));
      }, 200);
    } else {
      addLog('Симуляция остановлена');
      apiService.stopSimulation().catch(() => {});
    }
  }, [addLog]);

  const voiceHandlerRef = useRef<(text: string) => boolean>(() => false);
  voiceHandlerRef.current = (text: string): boolean => {
    const norm = text.toLowerCase().replace(/[^а-яёa-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const has = (...keys: string[]) => keys.some((k) => norm.includes(k));
    const { screenStage: stage, activeOrder: order, agreedPrice: price, isOnline: online, earnings: currentEarnings, completedTrips: trips } = voiceCtxRef.current;

    if (stage === 'ask_details' && order) {
      if (has('да', 'ага', 'угу', 'ок', 'окей', 'ладно', 'расскаж', 'рассказ', 'детали', 'слуша', 'покаж', 'хорош', 'давай')) {
        playAssistantVoice(
          `Стоимость поездки ${price} рублей. Маршрут: ${order.fromAddr} — ${order.toAddr}. Расстояние ${order.distanceKm} километров.`,
          currentVoiceRef.current,
        ).then(() => {
          enterTripFlow(order, price);
        });
        return true;
      }
      if (has('нет', 'не', 'неа', 'не надо', 'позже', 'не хочу')) {
        addLog('Водитель читает карточку сам');
        enterTripFlow(order, price);
        return true;
      }
    }

    if (stage === 'attention' && order) {
      if (has('да', 'ага', 'угу', 'ок', 'окей', 'ладно', 'берем', 'берём', 'приним', 'согласен', 'поехали', 'беру')) {
        enterTripFlow(order, order.recommendedPrice);
        return true;
      }
      if (has('нет', 'неа', 'отказ', 'не надо', 'отклон', 'пропускаем', 'мимо')) {
        if (attentionTimeoutRef.current) {
          window.clearTimeout(attentionTimeoutRef.current);
          attentionTimeoutRef.current = null;
        }
        setActiveOrder(null);
        setScreenStage('feed');
        addLog('Заказ с комментарием отклонён');
        playAssistantVoice('Понял, пропускаем этот заказ.', currentVoiceRef.current);
        return true;
      }
      if (has('торг', 'торгуем', 'торгуемся', 'предложи', 'скинь', 'дорого')) {
        playAssistantVoice('Для заказов с комментарием торг недоступен. Скажите да или нет.', currentVoiceRef.current);
        return true;
      }
    }

    if (stage === 'new_order' && order) {
      if (has('начать', 'начинаем', 'старт', 'поехали', 'поеду', 'поедем', 'ездим', 'начать поездку', 'поездку')) {
        playAssistantVoice('Начинаем поездку. Двигайтесь к пассажиру.', currentVoiceRef.current).then(() => {
          setScreenStage('arriving');
          addLog('Начали движение к пассажиру');
          setTimeout(() => actions.toggleMic(), 500);
        });
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет', 'убрать')) {
        setActiveOrder(null);
        setScreenStage('feed');
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена. Ищем следующий заказ.', currentVoiceRef.current);
        return true;
      }
    }

    if (stage === 'arriving' && order) {
      if (has('на месте', 'приехал', 'прибыл', 'доехал', 'тут', 'здесь', 'я на месте', 'месте')) {
        playAssistantVoice('Я на месте. Скажите «поехали», чтобы начать поездку.', currentVoiceRef.current).then(() => {
          setScreenStage('start_trip');
          addLog('Я на месте');
          setTimeout(() => actions.toggleMic(), 500);
        });
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет', 'убрать')) {
        setActiveOrder(null);
        setScreenStage('feed');
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена.', currentVoiceRef.current);
        return true;
      }
      if (has('навигатор', 'маршрут', 'покажи маршрут', 'где едем')) {
        addLog('Открываю навигатор');
        playAssistantVoice(`Открываю навигатор. Маршрут: ${order.fromAddr} — ${order.toAddr}.`, currentVoiceRef.current);
        return true;
      }
      if (has('позвон', 'соедин', 'звонок', 'клиент')) {
        addLog(`Звоню клиенту ${order.client}`);
        playAssistantVoice(`Звоню клиенту ${order.client}.`, currentVoiceRef.current);
        return true;
      }
    }

    if (stage === 'start_trip' && order) {
      if (has('поехали', 'поех', 'начать', 'старт', 'начинаем', 'ездим', 'поездку')) {
        playAssistantVoice('Пристегните ремни безопасности. Поездка начата. Скажите «завершить» когда доедете.', currentVoiceRef.current).then(() => {
          setScreenStage('in_trip');
          addLog('Поездка начата');
          setTimeout(() => actions.toggleMic(), 500);
        });
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет')) {
        setActiveOrder(null);
        setScreenStage('feed');
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена.', currentVoiceRef.current);
        return true;
      }
    }

    if (stage === 'in_trip' && order) {
      if (has('заверш', 'закончи', 'приех', 'конц', 'стоп', 'конец', 'финиш', 'доехали', 'всё', 'все', 'завершить поездку', 'поездку', 'закончить поездку', 'конец поездки')) {
        setCompletedTrips((prev) => prev + 1);
        setEarnings((p) => p + price);
        setActiveOrder(null);
        setScreenStage('feed');
        addLog(`Поездка завершена (+${price} рублей)`);
        playAssistantVoice(`Поездка завершена. Заработано ${price} рублей.`, currentVoiceRef.current);
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет')) {
        setActiveOrder(null);
        setScreenStage('feed');
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена.', currentVoiceRef.current);
        return true;
      }
    }

    if (has('привет', 'здравствуй', 'хай', 'хелло', 'алло')) {
      aiActiveRef.current = true;
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      addLog('ИИ активирован');
      startCheckInTimer();
      return true;
    }

    if (has('симуляц', 'запусти', 'запуск', 'старт симуляц', 'начать симуляц', 'включи симуляц')) {
      aiActiveRef.current = true;
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      addLog('ИИ активирован, симуляция запущена');
      toggleSimulation();
      return true;
    }

    if (has('останови симуляц', 'стоп симуляц', 'выключи симуляц', 'прекрати', 'закрой симуляц')) {
      if (simRunning) toggleSimulation();
      return true;
    }

    if (has('статус занят', 'стат занят', 'я занят', 'занят', 'не беру', 'отдыхаю')) {
      setIsOnline(false);
      setAiActive(false);
      aiActiveRef.current = false;
      stopCheckInTimer();
      addLog('Статус: Занят');
      playAssistantVoice('Понял, статус занят. Отдыхай.', currentVoiceRef.current);
      return true;
    }

    if (has('статус свободен', 'стат свободен', 'я свободен', 'свободен', 'готов', 'беру заказы', 'на линии')) {
      setIsOnline(true);
      setAiActive(true);
      aiActiveRef.current = true;
      addLog('Статус: Свободен');
      playAssistantVoice('Отлично! Готов к работе.', currentVoiceRef.current);
      startCheckInTimer();
      return true;
    }

    if (has('статистик', 'стата', 'стат', 'итоги', 'сколько заработал', 'сколько заказов', 'результат смены', 'отчёт', 'отчет', 'статьи', 'мне нужна статистика', 'сколько я сделал', 'вызовов за сегодня')) {
      const elapsed = Math.floor((Date.now() - shiftStartTime) / 60000);
      const hours = Math.floor(elapsed / 60);
      const minutes = elapsed % 60;
      const timeStr = hours > 0 ? `${hours} часов ${minutes} минут` : `${minutes} минут`;
      addLog(`Статистика: ${trips} заказов, ${currentEarnings} рублей, ${timeStr}`);
      playAssistantVoice(
        `За смену выполнено ${trips} заказов. Заработано ${currentEarnings} рублей. Время на линии ${timeStr}.`,
        currentVoiceRef.current,
      );
      return true;
    }

    if (has('котик', 'ты кот', 'ты же котик', 'мур', 'мяу', 'ты котик')) {
      addLog('Муррр...');
      playAssistantVoice('Мррррр... Мррррр... Мррррр...', currentVoiceRef.current);
      return true;
    }

    if (has('как ты', 'как дела', 'ну как ты', 'дружище', 'нормально', 'хорошо', 'отлично', 'устал', 'тяжело')) {
      addLog('Ответ на чек-ин — отправляю в GPT');
      return false;
    }

    return false;
  };

  const onRecognized = useCallback((text: string) => voiceHandlerRef.current(text), []);

  const onVoiceChanged = useCallback((newVoice: string) => {
    currentVoiceRef.current = newVoice;
    setCurrentVoice(newVoice);
  }, []);

  const voice = useVoice({ addLog, onRecognized, currentVoiceRef, onVoiceChanged });

  const actions = {
    addUnwantedWord: (word: string) => {
      const trimmed = word.trim().toLowerCase();
      if (!trimmed) return;
      setUnwantedWords((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    },
    removeUnwantedWord: (word: string) => setUnwantedWords((prev) => prev.filter((w) => w !== word)),
    clearUnwantedWords: () => setUnwantedWords([]),

    setBusy: () => {
      setIsOnline(false);
      aiActiveRef.current = false;
      setAiActive(false);
      stopCheckInTimer();
      addLog('Статус: Занят. ИИ выключен');
    },
    setFree: () => {
      setIsOnline(true);
      startCheckInTimer();
    },
    setActiveTab,
    openFilter: () => setIsFilterOpen(true),
    closeFilter: () => setIsFilterOpen(false),
    setMinPrice,
    setCustomMinPrice,
    setMaxPickupKm,
    setMaxTripKm,
    setPriceStrategy,
    setPriceCorrection,
    activateAi: () => {
      aiActiveRef.current = true;
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      addLog('Режим ИИ активирован');
      startCheckInTimer();
    },
    acceptOffer: (price: number) => {
      if (activeOrder) enterTripFlow(activeOrder, price);
    },
    toggleCustomOffer: () => setShowCustomOfferInput((prev) => !prev),
    setManualOfferPrice,
    dismissAttention: () => {
      if (attentionTimeoutRef.current) {
        window.clearTimeout(attentionTimeoutRef.current);
        attentionTimeoutRef.current = null;
      }
      setActiveOrder(null);
      setScreenStage('feed');
      addLog('Окно заказа закрыто');
    },
    cancelTrip: () => {
      setActiveOrder(null);
      setScreenStage('feed');
    },
    confirmArrived: () => {
      setScreenStage('start_trip');
      addLog('Нажато: Я на месте');
      playAssistantVoice('Я на месте. Начинаем поездку.', currentVoiceRef.current);
    },
    startTrip: () => {
      playAssistantVoice('Пристегните ремни безопасности. Поездка начата.', currentVoiceRef.current);
      setScreenStage('in_trip');
      addLog('Нажато: Начать поездку');

      if (passengerNotifyTimerRef.current) window.clearTimeout(passengerNotifyTimerRef.current);
      const tripMin = activeOrder?.tripTimeMin ?? 8;
      const delayMs = Math.max(0, (tripMin - 3)) * 60000;
      passengerNotifyTimerRef.current = window.setTimeout(() => {
        addLog(`Пассажир ${activeOrder?.client ?? 'клиент'} уведомлён: «Такси будет через 3 минуты»`);
        playAssistantVoice(
          `Отправил пассажиру уведомление: такси будет через три минуты.`,
          currentVoiceRef.current,
        );
      }, delayMs);
    },
    finishTrip: () => {
      if (passengerNotifyTimerRef.current) {
        window.clearTimeout(passengerNotifyTimerRef.current);
        passengerNotifyTimerRef.current = null;
      }
      setCompletedTrips((prev) => prev + 1);
      setEarnings((prev) => prev + agreedPrice);
      setActiveOrder(null);
      setScreenStage('feed');
      addLog(`Поездка завершена (+${agreedPrice} рублей)`);
      playAssistantVoice(`Поездка завершена. Заработано ${agreedPrice} рублей.`, currentVoiceRef.current);
    },
    openSimulator: () => setShowSimulator(true),
    closeSimulator: () => setShowSimulator(false),
    triggerMockOrder: (order: FeedOrder) => {
      setShowSimulator(false);
      processIncomingOrder(order);
    },
    toggleSocketSim: async () => {
      const next = !simRunning;
      setSimRunning(next);
      if (next) {
        aiActiveRef.current = true;
        setAiActive(true);
        setTimeout(() => {
          apiService.startSimulation(1, 10000);
        }, 200);
      } else {
        await apiService.stopSimulation();
      }
    },
    toggleMic: voice.toggleMic,
    toggleVAD: () => setVadEnabled((prev) => !prev),
  };

  return {
    state: {
      backendConnected,
      isOnline,
      aiActive,
      isFilterOpen,
      activeTab,
      minPrice,
      customMinPrice,
      maxPickupKm,
      maxTripKm,
      priceStrategy,
      priceCorrection,
      unwantedWords,
      orders,
      screenStage,
      activeOrder,
      agreedPrice,
      showCustomOfferInput,
      manualOfferPrice,
      earnings,
      completedTrips,
      showSimulator,
      simRunning,
      logs,
      recording: voice.recording,
      lastTranscript: voice.lastTranscript,
      currentVoice,
      vadListening: false,
      vadVolume: 0,
      vadEnabled,
      isCommandMode,
    },
    actions,
  };
}
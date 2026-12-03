import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { FeedOrder, INITIAL_ORDERS, LogEntry, ScreenStage, Tab } from '../models/order.model';
import { apiService } from '../services/api.service';
import { playAssistantVoice } from '../services/tts.service';
import { useVoice } from '../hooks/useVoice';

export function useDriverVM() {
  const socketRef = useRef<Socket | null>(null);
  const passengerNotifyTimerRef = useRef<number | null>(null);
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

  const screenStageRef = useRef<ScreenStage>('feed');
  const activeOrderRef = useRef<FeedOrder | null>(null);
  const agreedPriceRef = useRef<number>(350);
  const simRunningRef = useRef(false);

  const voiceCtxRef = useRef({
    screenStage: 'feed' as ScreenStage,
    activeOrder: null as FeedOrder | null,
    agreedPrice: 350,
    simRunning: false,
    backendConnected: false,
    isOnline: true,
    earnings: 0,
    completedTrips: 0,
  });

  const updateVoiceCtx = useCallback(() => {
    voiceCtxRef.current = {
      screenStage: screenStageRef.current,
      activeOrder: activeOrderRef.current,
      agreedPrice: agreedPriceRef.current,
      simRunning: simRunningRef.current,
      backendConnected,
      isOnline,
      earnings,
      completedTrips,
    };
  }, [backendConnected, isOnline, earnings, completedTrips]);

  useEffect(() => {
    updateVoiceCtx();
  }, [updateVoiceCtx]);

  const setStageSync = (stage: ScreenStage) => {
    screenStageRef.current = stage;
    setScreenStage(stage);
  };

  const setActiveOrderSync = (order: FeedOrder | null) => {
    activeOrderRef.current = order;
    setActiveOrder(order);
  };

  const setAgreedPriceSync = (price: number) => {
    agreedPriceRef.current = price;
    setAgreedPrice(price);
  };

  const setSimRunningSync = (running: boolean) => {
    simRunningRef.current = running;
    setSimRunning(running);
  };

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

  const processIncomingOrder = (order: FeedOrder) => {
    setOrders((prev) => [order, ...prev]);

    if (aiActiveRef.current) {
      if (
        screenStageRef.current === 'new_order' ||
        screenStageRef.current === 'arriving' ||
        screenStageRef.current === 'start_trip' ||
        screenStageRef.current === 'in_trip'
      ) {
        addLog(`[ИИ ИГНОР] Занят поездкой, пропускаю заказ #${order.id}`);
        return;
      }

      if (!matchesFilter(order)) {
        addLog(`[ИИ ИГНОР] Заказ #${order.id} не подходит под фильтр`);
        return;
      }

      setActiveOrderSync(order);
      setAgreedPriceSync(order.recommendedPrice);

      const ttsText = `${order.fromAddr}, ${order.passengerPrice} рублей.`;

      addLog(`[ОЗВУЧКА] Заказ #${order.id}: ${ttsText}`, order.score);
      playAssistantVoice(ttsText, currentVoiceRef.current);
      setTimeout(() => actions.toggleMic(), 2000);
      return;
    }

    addLog(`Заказ #${order.id} добавлен в ленту`);
  };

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
          updateVoiceCtx();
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
        updateVoiceCtx();
      }
    }

    initBackend();
    return () => {
      isMounted = false;
      socketRef.current?.disconnect();
      if (passengerNotifyTimerRef.current) window.clearTimeout(passengerNotifyTimerRef.current);
    };
  }, []);

  const toggleSimulation = useCallback(() => {
    const next = !simRunningRef.current;
    setSimRunningSync(next);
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
  }, []);

  const voiceHandlerRef = useRef<(text: string) => boolean>(() => false);
  voiceHandlerRef.current = (text: string): boolean => {
    const norm = text.toLowerCase().replace(/[^а-яёa-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const has = (...keys: string[]) => keys.some((k) => norm.includes(k));
    const stage = screenStageRef.current;
    const order = activeOrderRef.current;
    const price = agreedPriceRef.current;

    // Стадия: только что озвучен заказ, ждём "Беру" или "Нет"
    if (stage === 'feed' && order) {
      if (has('берем', 'беру', 'приним', 'согласен', 'да', 'ага', 'угу', 'ок', 'ладно', 'поехали', 'взял', 'берём', 'берем заказ')) {
        setStageSync('new_order');
        updateVoiceCtx();
        addLog(`Заказ #${order.id} принят. Цена: ${price} рублей`, order.score);
        playAssistantVoice(`Взял.`, currentVoiceRef.current);
        setTimeout(() => actions.toggleMic(), 2000);
        return true;
      }
      if (has('нет', 'неа', 'отказ', 'не надо', 'отклон', 'пропускаем', 'мимо', 'отмена', 'отмени')) {
        setActiveOrderSync(null);
        addLog('Заказ отклонён');
        playAssistantVoice('Пропускаем.', currentVoiceRef.current);
        return true;
      }
    }

    // Стадия: заказ принят, ждём "Начать поездку"
    if (stage === 'new_order' && order) {
      if (has('начать', 'начинаем', 'старт', 'поеду', 'поедем', 'ездим', 'начать поездку', 'поездку', 'давай', 'погнали')) {
        setStageSync('arriving');
        updateVoiceCtx();
        playAssistantVoice('Едем к пассажиру.', currentVoiceRef.current);
        addLog('Начали движение к пассажиру');
        setTimeout(() => actions.toggleMic(), 2000);
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет', 'убрать')) {
        setActiveOrderSync(null);
        setStageSync('feed');
        updateVoiceCtx();
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена.', currentVoiceRef.current);
        return true;
      }
    }

    // Стадия: едем к пассажиру, ждём "На месте"
    if (stage === 'arriving' && order) {
      if (has('на месте', 'приехал', 'прибыл', 'доехал', 'тут', 'здесь', 'я на месте', 'месте')) {
        setStageSync('start_trip');
        updateVoiceCtx();
        playAssistantVoice('На месте.', currentVoiceRef.current);
        addLog('Я на месте');
        setTimeout(() => actions.toggleMic(), 2000);
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет', 'убрать')) {
        setActiveOrderSync(null);
        setStageSync('feed');
        updateVoiceCtx();
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена.', currentVoiceRef.current);
        return true;
      }
      if (has('навигатор', 'маршрут', 'покажи маршрут', 'где едем')) {
        addLog('Открываю навигатор');
        playAssistantVoice(`Маршрут: ${order.fromAddr} — ${order.toAddr}.`, currentVoiceRef.current);
        return true;
      }
      if (has('позвон', 'соедин', 'звонок', 'клиент')) {
        addLog(`Звоню клиенту ${order.client}`);
        playAssistantVoice(`Звоню ${order.client}.`, currentVoiceRef.current);
        return true;
      }
    }

    // Стадия: на месте, ждём "Поехали"
    if (stage === 'start_trip' && order) {
      if (has('поехали', 'поех', 'начать', 'старт', 'начинаем', 'ездим', 'поездку')) {
        setStageSync('in_trip');
        updateVoiceCtx();
        playAssistantVoice('Поездка начата.', currentVoiceRef.current);
        addLog('Поездка начата');
        setTimeout(() => actions.toggleMic(), 2000);
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет')) {
        setActiveOrderSync(null);
        setStageSync('feed');
        updateVoiceCtx();
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена.', currentVoiceRef.current);
        return true;
      }
    }

    // Стадия: в пути, ждём "Завершить"
    if (stage === 'in_trip' && order) {
      if (has('заверш', 'закончи', 'приех', 'конц', 'стоп', 'конец', 'финиш', 'доехали', 'всё', 'все', 'завершить поездку', 'поездку', 'закончить поездку', 'конец поездки')) {
        setCompletedTrips((prev) => prev + 1);
        setEarnings((p) => p + price);
        setActiveOrderSync(null);
        setStageSync('feed');
        updateVoiceCtx();
        addLog(`Поездка завершена (+${price} рублей)`);
        playAssistantVoice(`Завершена. ${price} рублей.`, currentVoiceRef.current);
        return true;
      }
      if (has('отмен', 'отказ', 'не надо', 'нет')) {
        setActiveOrderSync(null);
        setStageSync('feed');
        updateVoiceCtx();
        addLog('Поездка отменена');
        playAssistantVoice('Поездка отменена.', currentVoiceRef.current);
        return true;
      }
    }

    // Глобальные команды
    if (has('привет', 'здравствуй', 'хай', 'хелло', 'алло')) {
      aiActiveRef.current = true;
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      updateVoiceCtx();
      addLog('ИИ активирован');
      return true;
    }

    if (has('симуляц', 'запусти', 'запуск', 'старт симуляц', 'начать симуляц', 'включи симуляц')) {
      aiActiveRef.current = true;
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      updateVoiceCtx();
      addLog('ИИ активирован, симуляция запущена');
      toggleSimulation();
      return true;
    }

    if (has('останови симуляц', 'стоп симуляц', 'выключи симуляц', 'прекрати', 'закрой симуляц')) {
      if (simRunningRef.current) toggleSimulation();
      return true;
    }

    if (has('статус занят', 'стат занят', 'я занят', 'занят', 'не беру', 'отдыхаю')) {
      setIsOnline(false);
      setAiActive(false);
      aiActiveRef.current = false;
      updateVoiceCtx();
      addLog('Статус: Занят');
      playAssistantVoice('Понял, статус занят.', currentVoiceRef.current);
      return true;
    }

    if (has('статус свободен', 'стат свободен', 'я свободен', 'свободен', 'готов', 'беру заказы', 'на линии')) {
      setIsOnline(true);
      setAiActive(true);
      aiActiveRef.current = true;
      updateVoiceCtx();
      addLog('Статус: Свободен');
      playAssistantVoice('Готов к работе.', currentVoiceRef.current);
      return true;
    }

    if (has('статистик', 'стата', 'стат', 'итоги', 'сколько заработал', 'сколько заказов', 'результат смены', 'отчёт', 'отчет', 'статьи', 'мне нужна статистика', 'сколько я сделал', 'вызовов за сегодня')) {
      const elapsed = Math.floor((Date.now() - shiftStartTime) / 60000);
      const hours = Math.floor(elapsed / 60);
      const minutes = elapsed % 60;
      const timeStr = hours > 0 ? `${hours} часов ${minutes} минут` : `${minutes} минут`;
      addLog(`Статистика: ${completedTrips} заказов, ${earnings} рублей, ${timeStr}`);
      playAssistantVoice(
        `${completedTrips} заказов, ${earnings} рублей, ${timeStr}.`,
        currentVoiceRef.current,
      );
      return true;
    }

    if (has('котик', 'ты кот', 'ты же котик', 'мур', 'мяу', 'ты котик')) {
      addLog('Муррр...');
      playAssistantVoice('Мррррр... Мррррр...', currentVoiceRef.current);
      return true;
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
      updateVoiceCtx();
      addLog('Статус: Занят. ИИ выключен');
    },
    setFree: () => {
      setIsOnline(true);
      updateVoiceCtx();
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
      updateVoiceCtx();
      addLog('Режим ИИ активирован');
    },
    acceptOffer: (price: number) => {
      if (activeOrderRef.current) {
        setStageSync('new_order');
        updateVoiceCtx();
        addLog(`Заказ принят. Цена: ${price} рублей`, activeOrderRef.current.score);
        playAssistantVoice(`Взял.`, currentVoiceRef.current);
        setTimeout(() => actions.toggleMic(), 2000);
      }
    },
    toggleCustomOffer: () => setShowCustomOfferInput((prev) => !prev),
    setManualOfferPrice,
    dismissAttention: () => {
      setActiveOrderSync(null);
      setStageSync('feed');
      updateVoiceCtx();
      addLog('Окно заказа закрыто');
    },
    cancelTrip: () => {
      setActiveOrderSync(null);
      setStageSync('feed');
      updateVoiceCtx();
    },
    confirmArrived: () => {
      setStageSync('start_trip');
      updateVoiceCtx();
      addLog('Нажато: Я на месте');
      playAssistantVoice('На месте.', currentVoiceRef.current);
    },
    startTrip: () => {
      playAssistantVoice('Поездка начата.', currentVoiceRef.current);
      setStageSync('in_trip');
      updateVoiceCtx();
      addLog('Нажато: Начать поездку');

      if (passengerNotifyTimerRef.current) window.clearTimeout(passengerNotifyTimerRef.current);
      const tripMin = activeOrderRef.current?.tripTimeMin ?? 8;
      const delayMs = Math.max(0, (tripMin - 3)) * 60000;
      passengerNotifyTimerRef.current = window.setTimeout(() => {
        addLog(`Пассажир ${activeOrderRef.current?.client ?? 'клиент'} уведомлён`);
        playAssistantVoice('Пассажир уведомлён.', currentVoiceRef.current);
      }, delayMs);
    },
    finishTrip: () => {
      if (passengerNotifyTimerRef.current) {
        window.clearTimeout(passengerNotifyTimerRef.current);
        passengerNotifyTimerRef.current = null;
      }
      setCompletedTrips((prev) => prev + 1);
      setEarnings((prev) => prev + agreedPriceRef.current);
      setActiveOrderSync(null);
      setStageSync('feed');
      updateVoiceCtx();
      addLog(`Поездка завершена (+${agreedPriceRef.current} рублей)`);
      playAssistantVoice(`Завершена. ${agreedPriceRef.current} рублей.`, currentVoiceRef.current);
    },
    openSimulator: () => setShowSimulator(true),
    closeSimulator: () => setShowSimulator(false),
    triggerMockOrder: (order: FeedOrder) => {
      setShowSimulator(false);
      processIncomingOrder(order);
    },
    toggleSocketSim: async () => {
      const next = !simRunningRef.current;
      setSimRunningSync(next);
      if (next) {
        aiActiveRef.current = true;
        setAiActive(true);
        updateVoiceCtx();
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
import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { FeedOrder, INITIAL_ORDERS, LogEntry, ScreenStage, Tab } from '../models/order.model';
import { apiService } from '../services/api.service';
import { playDingAndSpeak } from '../services/audio.service';
import { playAssistantVoice } from '../services/tts.service';
import { useVoice } from '../hooks/useVoice';

export function useDriverVM() {
  const socketRef = useRef<Socket | null>(null);
  const stageTimerRef = useRef<number | null>(null);
  const [backendConnected, setBackendConnected] = useState(false);

  const [unwantedWords, setUnwantedWords] = useState<string[]>([
    'собака', 'колесо', 'дети', 'лестница', 'от двери до двери',
    'прикурить', 'подкачка', 'бустер',
  ]);

  const [isOnline, setIsOnline] = useState(true);
  const [aiActive, setAiActive] = useState(false);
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

  const addLog = (msg: string, score?: number) => {
    const ts = new Date().toLocaleTimeString('ru-RU');
    setLogs((prev) => [{ ts, msg, score }, ...prev]);
  };

  const filterStateRef = useRef({ aiActive, minPrice, customMinPrice, maxPickupKm, maxTripKm, earnings, unwantedWords });
  filterStateRef.current = { aiActive, minPrice, customMinPrice, maxPickupKm, maxTripKm, earnings, unwantedWords };

  const voiceCtxRef = useRef({ screenStage, activeOrder, agreedPrice, simRunning, backendConnected });
  voiceCtxRef.current = { screenStage, activeOrder, agreedPrice, simRunning, backendConnected };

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

  const startAcceptedFlow = (order: FeedOrder, finalPrice: number) => {
    setActiveOrder(order);
    setAgreedPrice(finalPrice);
    setScreenStage('new_order');
    playDingAndSpeak('Новый заказ', true);
    addLog(`✅ Заказ принят! Цена: ${finalPrice} ₽`, order.score);

    if (stageTimerRef.current) window.clearTimeout(stageTimerRef.current);
    stageTimerRef.current = window.setTimeout(() => {
      playDingAndSpeak('Клиент не указал номер подъезда', false);
      setScreenStage('arriving');
      addLog('Шторка прибытия: Я на месте');
    }, 3000);
  };

  const processIncomingOrder = (order: FeedOrder) => {
    // Если ИИ активен, перехватываем заказ для голосового диалога
    if (filterStateRef.current.aiActive) {
      // ЗАЩИТА: Если уже идет диалог по другому заказу, игнорируем новый, чтобы не перебивать речь
      if (voiceCtxRef.current.screenStage === 'attention') {
        addLog(`[ИИ ИГНОР] Пропуск заказа, занят диалогом: ${order.fromAddr}`);
        return;
      }

      if (!matchesFilter(order)) {
        addLog(`[ИИ ИГНОР] Заказ не подходит под фильтр: ${order.fromAddr}`);
        return;
      }

      setActiveOrder(order);
      setScreenStage('attention'); 
      
      const ttsText = `Поступил заказ. ${order.fromAddr} — ${order.toAddr}. Цена ${order.passengerPrice} рублей. Берем?`;
      
      playAssistantVoice(ttsText, currentVoiceRef.current).then(() => {
        // Автоматически включаем микрофон после того, как помощник закончил говорить
        setTimeout(() => {
          actions.toggleMic();
        }, 500);
      });
      return;
    }

    // Обычный режим (без ИИ)
    setOrders((prev) => [order, ...prev]);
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
          addLog(`Итог смены: заказов ${sum.total || 18}, заработок ${sum.earnings || filterStateRef.current.earnings} ₽`);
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
    };
  }, []);

  const toggleSimulation = useCallback(() => {
    const next = !voiceCtxRef.current.simRunning;
    setSimRunning(next);
    if (next) {
      addLog('▶ Симуляция запущена');
      apiService.startSimulation(1, 15000).catch((e) => addLog(`❌ Старт: ${e.message}`));
    } else {
      addLog('⏹ Симуляция остановлена');
      apiService.stopSimulation().catch(() => {});
    }
  }, [addLog]);

  const voiceHandlerRef = useRef<(text: string) => boolean>(() => false);
  voiceHandlerRef.current = (text: string): boolean => {
    const norm = text.toLowerCase().replace(/[^а-яёa-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const has = (...keys: string[]) => keys.some((k) => norm.includes(k));
    const { screenStage: stage, activeOrder: order } = voiceCtxRef.current;

    // --- ЛОГИКА ГОЛОСОВОГО ДИАЛОГА ПРИ ЗАКАЗЕ ---
    if (stage === 'attention' && order) {
      if (has('да', 'берем', 'поехали', 'согласен', 'принимаю')) {
        startAcceptedFlow(order, order.recommendedPrice);
        return true;
      }
      
      if (has('нет', 'отказ', 'не надо', 'пропускаем', 'отмени')) {
        playAssistantVoice('Понял, пропускаем этот заказ.', currentVoiceRef.current);
        setActiveOrder(null);
        setScreenStage('feed');
        addLog('❌ Заказ отклонен водителем');
        return true;
      }

      if (has('торг', 'торгуемся', 'предложи', 'скинь цену', 'дорого')) {
        const reaction = Math.random();
        const discount = Math.max(50, Math.floor(order.recommendedPrice * 0.15));
        const newPrice = order.recommendedPrice - discount;
        const counterPrice = newPrice + 30;

        if (reaction > 0.5) {
          addLog(`🤝 Клиент согласился на торг! Новая цена: ${newPrice} ₽`);
          playAssistantVoice(`Клиент согласился на ${newPrice} рублей. Едем!`, currentVoiceRef.current).then(() => {
             startAcceptedFlow(order, newPrice);
          });
        } else if (reaction > 0.2) {
          addLog(`💬 Клиент предлагает встречную цену: ${counterPrice} ₽`);
          playAssistantVoice(`Клиент не согласен, но предлагает ${counterPrice} рублей. Берем?`, currentVoiceRef.current).then(() => {
            setActiveOrder({ ...order, recommendedPrice: counterPrice, passengerPrice: counterPrice });
            setTimeout(() => actions.toggleMic(), 500);
          });
        } else {
          addLog('🚫 Клиент отказался от торга и отменил заказ');
          playAssistantVoice('Клиент отказался от торга и отменил заказ. Ищем следующий.', currentVoiceRef.current);
          setActiveOrder(null);
          setScreenStage('feed');
        }
        return true;
      }
    }

    // --- ОБЫЧНЫЕ КОМАНДЫ ---
    if (has('привет', 'здравствуй', 'хай', 'хелло')) {
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      addLog('ИИ активирован');
      return true;
    }

    if (has('симуляц', 'запусти', 'запуск', 'старт симуляц')) {
      setAiActive(true); // АВТОМАТИЧЕСКИ ВКЛЮЧАЕМ ИИ ПРИ ЗАПУСКЕ СИМУЛЯЦИИ
      setIsOnline(true);
      setIsFilterOpen(false);
      addLog('ИИ активирован и симуляция запущена');
      toggleSimulation();
      return true;
    }

    if (has('останови симуляц', 'стоп симуляц', 'выключи симуляц')) {
      if (simRunning) toggleSimulation();
      return true;
    }

    if (stage === 'arriving') {
      if (has('на месте', 'приехал')) {
        setScreenStage('start_trip');
        addLog('Я на месте');
        return true;
      }
    }

    if (stage === 'start_trip') {
      if (has('поех', 'начать', 'старт')) {
        playDingAndSpeak('Пристегните ремни безопасности', false);
        setScreenStage('in_trip');
        addLog('Поездка начата');
        return true;
      }
    }

    if (stage === 'in_trip') {
      if (has('заверш', 'приех', 'конц', 'останов', 'стоп', 'конец', 'финиш')) {
        setEarnings((p) => p + voiceCtxRef.current.agreedPrice);
        setActiveOrder(null);
        setScreenStage('feed');
        addLog(`Поездка завершена (+${voiceCtxRef.current.agreedPrice} ₽)`);
        return true;
      }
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
      setAiActive(false);
      addLog('Статус: Занят. ИИ выключен');
    },
    setFree: () => setIsOnline(true),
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
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      addLog('Режим ИИ активирован');
    },
    acceptOffer: (price: number) => {
      if (activeOrder) startAcceptedFlow(activeOrder, price);
    },
    toggleCustomOffer: () => setShowCustomOfferInput((prev) => !prev),
    setManualOfferPrice,
    dismissAttention: () => {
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
    },
    startTrip: () => {
      playDingAndSpeak('Не забудьте пристегнуть ремни безопасности', false);
      setScreenStage('in_trip');
      addLog('Нажато: Начать поездку');
    },
    finishTrip: () => {
      setEarnings((prev) => prev + agreedPrice);
      setActiveOrder(null);
      setScreenStage('feed');
      addLog(`Поездка завершена (+${agreedPrice} ₽)`);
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
        setAiActive(true); // Гарантируем включение ИИ при ручном запуске из модалки
        await apiService.startSimulation(1, 15000); // 15 секунд между заказами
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
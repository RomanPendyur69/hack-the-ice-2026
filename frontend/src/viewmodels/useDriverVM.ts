import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { FeedOrder, INITIAL_ORDERS, LogEntry, ScreenStage, Tab } from '../models/order.model';
import { apiService } from '../services/api.service';
import { playDingAndSpeak } from '../services/audio.service';
import { useVoice } from '../hooks/useVoice';

export function useDriverVM() {
  const socketRef = useRef<Socket | null>(null);
  const stageTimerRef = useRef<number | null>(null);
  const [backendConnected, setBackendConnected] = useState(false);

  const [isOnline, setIsOnline] = useState(true);
  const [aiActive, setAiActive] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('city');

  const [minPrice, setMinPrice] = useState<number | 'custom'>(300);
  const [customMinPrice, setCustomMinPrice] = useState('350');
  const [maxPickupKm, setMaxPickupKm] = useState<number>(1);
  const [maxTripKm, setMaxTripKm] = useState<number>(3);
  const [priceStrategy, setPriceStrategy] = useState<'drivee' | 'passenger'>('drivee');
  const [priceCorrection, setPriceCorrection] = useState('-10%');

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

  const addLog = (msg: string, score?: number) => {
    const ts = new Date().toLocaleTimeString('ru-RU');
    setLogs((prev) => [{ ts, msg, score }, ...prev]);
  };

  const filterStateRef = useRef({ aiActive, minPrice, customMinPrice, maxPickupKm, maxTripKm, earnings });
  filterStateRef.current = { aiActive, minPrice, customMinPrice, maxPickupKm, maxTripKm, earnings };

  const voiceCtxRef = useRef({ screenStage, activeOrder, agreedPrice, simRunning, backendConnected, currentVoice });
  voiceCtxRef.current = { screenStage, activeOrder, agreedPrice, simRunning, backendConnected, currentVoice };

  const matchesFilter = (order: FeedOrder) => {
    const { minPrice: mp, customMinPrice: cmp, maxPickupKm: mpk, maxTripKm: mtk } = filterStateRef.current;
    const effectiveMin = mp === 'custom' ? Number(cmp || 0) : Number(mp);
    if (effectiveMin > 0 && order.recommendedPrice < effectiveMin) return false;
    if (mpk !== 999 && order.pickupDistKm > mpk) return false;
    if (mtk !== 999 && order.distanceKm > mtk) return false;
    return true;
  };

  const startAcceptedFlow = (order: FeedOrder, finalPrice: number) => {
    setActiveOrder(order);
    setAgreedPrice(finalPrice);
    setScreenStage('new_order');
    playDingAndSpeak('Новый заказ', true);
    addLog(`Клиент принял цену ${finalPrice} ₽`, order.score);

    if (stageTimerRef.current) window.clearTimeout(stageTimerRef.current);
    stageTimerRef.current = window.setTimeout(() => {
      playDingAndSpeak('Клиент не указал номер подъезда', false);
      setScreenStage('arriving');
      addLog('Шторка прибытия: Я на месте');
    }, 3000);
  };

  const processIncomingOrder = (order: FeedOrder) => {
    setOrders((prev) => [order, ...prev]);

    if (!filterStateRef.current.aiActive) {
      addLog(`Заказ #${order.id} добавлен в ленту`);
      return;
    }

    if (!matchesFilter(order)) {
      addLog(`[ИГНОР] Заказ #${order.id} не подходит под фильтр`);
      return;
    }

    if (order.comment && order.comment.trim().length > 0) {
      setActiveOrder(order);
      setAgreedPrice(order.recommendedPrice);
      setShowCustomOfferInput(false);
      setManualOfferPrice(String(order.recommendedPrice + 30));
      setScreenStage('attention');
      playDingAndSpeak('Заказ, требующий внимания', true);
      addLog(`[ВНИМАНИЕ] Заказ #${order.id}: «${order.comment}»`, order.score);
      return;
    }

    addLog(`[АВТО] Предложена цена ${order.recommendedPrice} ₽`, order.score);
    setTimeout(() => {
      startAcceptedFlow(order, order.recommendedPrice);
    }, 900);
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
      addLog('▶ Симуляция запущена голосом');
      apiService.startSimulation(1, 3000).catch((e) => addLog(`❌ Старт: ${e.message}`));
    } else {
      addLog('⏹ Симуляция остановлена голосом');
      apiService.stopSimulation().catch(() => {});
    }
  }, [addLog]);

  const voiceHandlerRef = useRef<(text: string) => void>(() => {});
  voiceHandlerRef.current = (text: string) => {
    const norm = text
      .toLowerCase()
      .replace(/[^а-яёa-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const has = (...keys: string[]) => keys.some((k) => norm.includes(k));
    const { screenStage: stage, activeOrder: order, agreedPrice: price } = voiceCtxRef.current;

    // Переключение голосов
    if (has('поговорить с олег', 'переключись на олег', 'голос олег', 'включи олег')) {
      setCurrentVoice('oleg');
      addLog('🎙 Голос переключён на Олег');
      return;
    }

    if (has('поговорить с оксан', 'переключись на оксан', 'голос оксан', 'включи оксан')) {
      setCurrentVoice('oksana');
      addLog('🎙 Голос переключён на Оксана');
      return;
    }

    if (has('поговорить с алён', 'поговорить с ален', 'переключись на алён', 'голос алён', 'включи алён')) {
      setCurrentVoice('alena');
      addLog('🎙 Голос переключён на Алёна');
      return;
    }

    if (has('поговорить с ермил', 'переключись на ермил', 'голос ермил', 'включи ермил', 'вернись к ермил')) {
      setCurrentVoice('ermil');
      addLog('🎙 Голос переключён на Ермил');
      return;
    }

    if (has('симуляц', 'запусти', 'запуск')) {
      toggleSimulation();
      return;
    }

    if (stage === 'attention' && order) {
      if (has('да', 'расскаж', 'слуша', 'покаж', 'хорош')) {
        startAcceptedFlow(order, order.recommendedPrice);
        return;
      }
      if (has('нет', 'позже', 'не надо', 'пассажир', 'не хочу')) {
        setActiveOrder(null);
        setScreenStage('feed');
        addLog('Заказ закрыт голосом');
        return;
      }
    }

    if (has('ии', 'догор', 'дагор', 'догар', 'помощник', 'включ', 'ассистент')) {
      setAiActive(true);
      setIsOnline(true);
      setIsFilterOpen(false);
      addLog('ИИ активирован голосом');
      return;
    }

    if (has('поех', 'на месте', 'начать', 'начинаем')) {
      if (stage === 'arriving') {
        setScreenStage('start_trip');
        addLog('Голос: я на месте');
      } else if (stage === 'start_trip') {
        playDingAndSpeak('Пристегните ремни безопасности', false);
        setScreenStage('in_trip');
        addLog('Голос: поездка начата');
      }
      return;
    }

    if (has('заверш', 'приех', 'конц', 'останов', 'стоп', 'конец')) {
      if (stage === 'in_trip') {
        setEarnings((p) => p + price);
        setActiveOrder(null);
        setScreenStage('feed');
        addLog(`Поездка завершена (+${price} ₽)`);
      }
      return;
    }

    addLog(`ℹ️ Не распознал команду: «${text}»`);
  };

  const onRecognized = useCallback((text: string) => voiceHandlerRef.current(text), []);
  const voice = useVoice({ addLog, onRecognized, currentVoice });

  const actions = {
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
      addLog('Режим ИИ активирован. Статус: Свободен');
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
      if (next) await apiService.startSimulation(1, 3000);
      else await apiService.stopSimulation();
    },
    toggleMic: voice.toggleMic,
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
    },
    actions,
  };
}
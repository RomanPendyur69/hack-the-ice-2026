import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { FeedOrder, INITIAL_ORDERS, LogEntry, ScreenStage, Tab } from '../models/order.model';
import { apiService } from '../services/api.service';
import { playAssistantVoice, subscribeAssistantVoice } from '../services/tts.service';
import { useVoice } from '../hooks/useVoice';

function getOrderKey(order: FeedOrder): string {
  return String((order as any).sourceOrderId ?? order.id);
}

export function useDriverVM() {
  const socketRef = useRef<Socket | null>(null);
  const [backendConnected, setBackendConnected] = useState(false);
  const [unwantedWords, setUnwantedWords] = useState<string[]>([]);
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
  const [selectedOrder, setSelectedOrder] = useState<FeedOrder | null>(null);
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
  const [isCommandMode] = useState(false);
  const [completedTrips, setCompletedTrips] = useState(0);
  const [shiftStartTime, setShiftStartTime] = useState<number>(Date.now());
  const lastAnnouncedOrderRef = useRef<FeedOrder | null>(null);
  const commandOrderIdRef = useRef<string | undefined>(undefined);
  const screenStageRef = useRef<ScreenStage>('feed');
  const activeOrderRef = useRef<FeedOrder | null>(null);
  const agreedPriceRef = useRef<number>(350);
  const simRunningRef = useRef(false);
  const waitingForCommandRef = useRef(false);

  const addLog = (msg: string, score?: number) => {
    const ts = new Date().toLocaleTimeString('ru-RU');
    setLogs((prev) => [{ ts, msg, score }, ...prev]);
  };

  const setStageSync = (stage: ScreenStage) => { screenStageRef.current = stage; setScreenStage(stage); };
  const setActiveOrderSync = (order: FeedOrder | null) => { activeOrderRef.current = order; setActiveOrder(order); };
  const setSelectedOrderSync = (order: FeedOrder | null) => { setSelectedOrder(order); };
  const setAgreedPriceSync = (price: number) => { agreedPriceRef.current = price; setAgreedPrice(price); };
  const setSimRunningSync = (running: boolean) => { simRunningRef.current = running; setSimRunning(running); };

  const speakForOrder = (text: string, order: FeedOrder | null, action: 'announce' | 'recommend' | 'info' = 'info', bid?: number) => {
    if (order) commandOrderIdRef.current = getOrderKey(order);
    void playAssistantVoice(text, currentVoiceRef.current, {
      order_id: order?.sourceOrderId, action, ...(bid !== undefined ? { bid: String(bid) } : {}),
    });
    waitingForCommandRef.current = true;
  };

  const removeOrderFromFeed = (orderId: string) => {
    setOrders((prev) => prev.filter((o) => getOrderKey(o) !== orderId));
  };

  const acceptOrder = (): boolean => {
    if (activeOrderRef.current) { speakForOrder('Уже есть активный заказ.', null); return false; }
    const candidate = lastAnnouncedOrderRef.current || orders[0];
    if (!candidate) { speakForOrder('Нет заказов.', null); return false; }
    const price = candidate.recommendedPrice || candidate.passengerPrice;
    setActiveOrderSync(candidate);
    setSelectedOrderSync(null);
    setAgreedPriceSync(price);
    setStageSync('new_order');
    removeOrderFromFeed(getOrderKey(candidate));
    addLog(`Заказ #${getOrderKey(candidate)} принят. Цена: ${price}`);
    speakForOrder('Взял.', candidate);
    return true;
  };

  const rejectLastOrder = (): boolean => {
    const last = lastAnnouncedOrderRef.current;
    if (!last) { speakForOrder('Нет заказа.', null); return false; }
    removeOrderFromFeed(getOrderKey(last));
    lastAnnouncedOrderRef.current = null;
    addLog(`Заказ #${getOrderKey(last)} отклонён`);
    speakForOrder('Пропускаем.', last);
    return true;
  };

  const completeActiveTrip = () => {
    const order = activeOrderRef.current;
    if (!order) return;
    const price = agreedPriceRef.current;
    setCompletedTrips((p) => p + 1);
    setEarnings((p) => p + price);
    setActiveOrderSync(null);
    setStageSync('feed');
    addLog(`Поездка завершена. +${price} рублей`);
    speakForOrder(`Завершена. ${price} рублей.`, order);
    commandOrderIdRef.current = undefined;
  };

  const processIncomingOrder = (order: FeedOrder) => {
    const orderId = getOrderKey(order);
    setOrders((prev) => {
      const idx = prev.findIndex((o) => getOrderKey(o) === orderId);
      if (idx === -1) return [order, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], ...order, voiceText: order.voiceText ?? next[idx].voiceText };
      return next;
    });

    const voiceText = (order as any).voiceText as string | null;
    if (voiceText && voiceText.trim()) {
      lastAnnouncedOrderRef.current = order;
      setSelectedOrderSync(order);
      addLog(`[ОЗВУЧКА] #${orderId}: ${voiceText}`, order.score);
      const action = order.decision === 'RECOMMEND' ? 'recommend' : 'announce';
      speakForOrder(voiceText, order, action as any);
      return;
    }
    if ((order as any).decision === 'SILENT') { addLog(`[ТИХО] #${orderId} в ленте`); return; }
    addLog(`Заказ #${orderId} в ленте`);
  };

  useEffect(() => {
    let isMounted = true;
    async function initBackend() {
      try {
        const token = await apiService.login();
        if (!isMounted) return;
        const socket = io('http://localhost:3000', { auth: { token }, transports: ['websocket', 'polling'] });
        socket.on('connect', () => { setBackendConnected(true); addLog('Подключено к бэкенду'); });
        socket.on('disconnect', () => setBackendConnected(false));
        socket.on('new_order', (payload: any) => {
          const ord = payload?.order || payload;
          const mapped: FeedOrder = {
            id: ord.id ?? ord.sourceOrderId ?? ord.order_id ?? Date.now(),
            sourceOrderId: ord.sourceOrderId ?? ord.order_id,
            decision: ord.decision,
            voiceText: ord.voiceText ?? null,
            client: ord.client || 'Пассажир',
            fromAddr: ord.fromAddr || ord.from_zone || 'Точка А',
            toAddr: ord.toAddr || ord.to_zone || 'Точка Б',
            distanceKm: ord.distanceKm ?? ord.distance_km ?? 2.5,
            passengerPrice: ord.passengerPrice ?? ord.price ?? 350,
            recommendedPrice: ord.recommendedPrice ?? ord.passengerPrice ?? ord.price ?? 350,
            pickupDistKm: ord.pickupDistKm ?? 0.8,
            pickupTimeMin: ord.pickupTimeMin ?? 3,
            tripTimeMin: ord.tripTimeMin ?? 8,
            pickupDistText: ord.pickupTimeMin ? `~${ord.pickupTimeMin} мин` : '~800 м',
            rating: ord.rating || '4.9',
            reviews: ord.reviews ?? 120,
            payment: ord.payment || 'Перевод',
            comment: ord.comment || '',
            score: ord.score ?? 85,
            createdAt: ord.createdAt ? new Date(ord.createdAt).getTime() : Date.now(),
          } as FeedOrder;
          processIncomingOrder(mapped);
        });
        socket.on('order_expired', (payload: any) => {
          const id = String(payload?.order_id ?? payload?.id ?? '');
          if (id) { removeOrderFromFeed(id); if (lastAnnouncedOrderRef.current && getOrderKey(lastAnnouncedOrderRef.current) === id) lastAnnouncedOrderRef.current = null; }
        });
        socket.on('summary', (sum: any) => { addLog(`Итог: ${sum.total || 0} заказов`); setSimRunningSync(false); });
        socketRef.current = socket;
      } catch (e: any) { setBackendConnected(false); addLog(`Ошибка: ${e.message}`); }
    }
    void initBackend();
    return () => { isMounted = false; socketRef.current?.disconnect(); socketRef.current = null; };
  }, []);

  const voice = useVoice({
    addLog,
    onRecognized: (text: string) => voiceHandlerRef.current(text),
    currentVoiceRef,
    onVoiceChanged: (v: string) => { currentVoiceRef.current = v; setCurrentVoice(v); },
    commandOrderIdRef,
  });

  // АВТООТКРЫТИЕ МИКРОФОНА через 1.5 сек после окончания речи помощника
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  useEffect(() => {
    const unsub = subscribeAssistantVoice((speaking) => {
      if (speaking) return;
      if (!waitingForCommandRef.current) return;
      waitingForCommandRef.current = false;
      setTimeout(() => {
        const v = voiceRef.current;
        if (v.recordingRef && !v.recordingRef.current) {
          addLog('🎤 Микрофон открыт');
          void v.toggleMic();
        }
      }, 1500);
    });
    return () => unsub();
  }, []);

  const voiceHandlerRef = useRef<(text: string) => boolean>(() => false);
  voiceHandlerRef.current = (rawText: string): boolean => {
    commandOrderIdRef.current = undefined;
    const text = rawText.toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const has = (...keys: string[]) => keys.some((k) => text.includes(k));
    const stage = screenStageRef.current;
    const active = activeOrderRef.current;
    const last = lastAnnouncedOrderRef.current;
    const target = active ?? last;

    if (has('привет', 'здравствуй', 'хай', 'алло')) { speakForOrder('Привет! Слушаю.', null); return true; }
    if (has('симуляц', 'запусти', 'запуск', 'старт симуляц', 'начать симуляц', 'включи симуляц')) {
      const next = !simRunningRef.current;
      setSimRunningSync(next);
      if (next) {
        setOrders([]); setSelectedOrderSync(null); setActiveOrderSync(null);
        setStageSync('feed'); setShiftStartTime(Date.now());
        setCompletedTrips(0); setEarnings(0); setAgreedPriceSync(350);
        lastAnnouncedOrderRef.current = null;
        addLog('Смена запускается');
        setTimeout(() => { apiService.startCasePlayback('').catch((e) => { addLog(`Ошибка: ${e.message}`); setSimRunningSync(false); }); }, 200);
      } else { void apiService.stopSimulation(); addLog('Смена остановлена'); }
      return true;
    }
    if (has('статистик', 'стата', 'итоги', 'сколько заработал', 'сколько заказов')) {
      const elapsed = Math.floor((Date.now() - shiftStartTime) / 60000);
      const timeText = elapsed > 0 ? `${elapsed} минут` : 'менее минуты';
      addLog(`Статистика: ${completedTrips} заказов, ${earnings} рублей`);
      speakForOrder(`${completedTrips} заказов, ${earnings} рублей, ${timeText}.`, null);
      return true;
    }
    if (has('статус занят', 'я занят', 'занят', 'не беру', 'отдыхаю')) { setIsOnline(false); setAiActive(false); speakForOrder('Понял, статус занят.', null); return true; }
    if (has('статус свободен', 'я свободен', 'свободен', 'готов', 'беру заказы', 'на линии')) { setIsOnline(true); setAiActive(true); speakForOrder('Готов к работе.', null); return true; }

    if (active) {
      if (stage === 'new_order' && has('начать', 'начинаем', 'старт', 'выезжаю', 'поехали')) { setStageSync('arriving'); speakForOrder('Едем к пассажиру.', active); return true; }
      if (stage === 'arriving' && has('на месте', 'приехал', 'прибыл', 'доехал', 'тут', 'здесь')) { setStageSync('start_trip'); speakForOrder('На месте.', active); return true; }
      if (stage === 'start_trip' && has('поехали', 'поех', 'начать поездку', 'старт')) { setStageSync('in_trip'); speakForOrder('Поездка начата.', active); return true; }
      if (stage === 'in_trip' && has('завершить', 'закончи', 'конец', 'стоп', 'доехали', 'всё', 'все', 'поездку')) { completeActiveTrip(); return true; }
      if (has('отмен', 'отказ', 'не надо', 'нет')) { setActiveOrderSync(null); setStageSync('feed'); speakForOrder('Заказ отменён.', active); return true; }
    }

    if (has('беру', 'берем', 'берём', 'приним', 'согласен', 'да', 'ага', 'угу', 'ок', 'ладно', 'поехали', 'взял', 'забираю')) {
      if (active) { speakForOrder('Уже есть активный заказ.', null); return true; }
      acceptOrder();
      return true;
    }
    if (has('нет', 'неа', 'отказ', 'не надо', 'отклон', 'пропускаем', 'мимо', 'отмена', 'отмени', 'скип')) {
      if (active) { setActiveOrderSync(null); setStageSync('feed'); speakForOrder('Заказ отменён.', active); }
      else { rejectLastOrder(); }
      return true;
    }

    const numMatch = text.match(/\d+/);
    if (has('предложи', 'поставь', 'торг', 'ставк', 'свою цену') && numMatch) {
      const bid = parseInt(numMatch[0], 10);
      if (!target) speakForOrder('Нет заказа для ставки.', null);
      else { if (active) setAgreedPriceSync(bid); speakForOrder(`Предлагаю ${bid} рублей.`, target, 'info', bid); }
      return true;
    }

    if (has('позвон', 'набери', 'соедин', 'звонок')) { if (!target) speakForOrder('Нет заказа для звонка.', null); else speakForOrder(`Звоню ${target.client || 'клиенту'}.`, target); return true; }
    if (has('навигатор', 'маршрут', 'покажи маршрут', 'где едем')) { if (!target) speakForOrder('Нет маршрута.', null); else speakForOrder(`Маршрут: ${target.fromAddr} — ${target.toAddr}.`, target); return true; }
    if (has('повтори', 'еще раз', 'ещё раз', 'не расслышал', 'что сказал')) {
      if (target?.voiceText) speakForOrder(target.voiceText, target, 'announce');
      else if (target) speakForOrder(`Заказ: ${target.fromAddr} — ${target.toAddr}. Цена ${target.passengerPrice} рублей.`, target);
      else speakForOrder('Нечего повторить.', null);
      return true;
    }

    return false;
  };

  const actions = {
    addUnwantedWord: (word: string) => { const n = word.trim().toLowerCase(); if (n) setUnwantedWords((prev) => (prev.includes(n) ? prev : [...prev, n])); },
    removeUnwantedWord: (word: string) => setUnwantedWords((prev) => prev.filter((w) => w !== word)),
    clearUnwantedWords: () => setUnwantedWords([]),
    setBusy: () => { setIsOnline(false); aiActiveRef.current = false; setAiActive(false); },
    setFree: () => setIsOnline(true),
    setActiveTab,
    openFilter: () => setIsFilterOpen(true),
    closeFilter: () => setIsFilterOpen(false),
    setMinPrice, setCustomMinPrice, setMaxPickupKm, setMaxTripKm,
    setPriceStrategy, setPriceCorrection,
    activateAi: () => { aiActiveRef.current = true; setAiActive(true); setIsOnline(true); },
    acceptOffer: (price: number) => { setAgreedPriceSync(price); acceptOrder(); },
    toggleCustomOffer: () => setShowCustomOfferInput((p) => !p),
    setManualOfferPrice,
    dismissAttention: () => { if (activeOrderRef.current) return; setSelectedOrderSync(null); setStageSync('feed'); },
    cancelTrip: () => { if (!activeOrderRef.current) return; const o = activeOrderRef.current; setActiveOrderSync(null); setStageSync('feed'); speakForOrder('Заказ отменён.', o); },
    confirmArrived: () => { const o = activeOrderRef.current; if (!o || screenStageRef.current !== 'arriving') return; setStageSync('start_trip'); speakForOrder('На месте.', o); },
    startTrip: () => { const o = activeOrderRef.current; if (!o || screenStageRef.current !== 'start_trip') return; setStageSync('in_trip'); speakForOrder('Поездка начата.', o); },
    finishTrip: () => { if (screenStageRef.current === 'in_trip') completeActiveTrip(); },
    beginRoute: () => { const o = activeOrderRef.current; if (!o || screenStageRef.current !== 'new_order') return; setStageSync('arriving'); speakForOrder('Едем к пассажиру.', o); },
    openSimulator: () => setShowSimulator(true),
    closeSimulator: () => setShowSimulator(false),
    triggerMockOrder: (order: FeedOrder) => { setShowSimulator(false); processIncomingOrder(order); },
    toggleSocketSim: async () => {
      const next = !simRunningRef.current;
      setSimRunningSync(next);
      if (next) {
        aiActiveRef.current = true; setAiActive(true);
        setOrders([]); setSelectedOrderSync(null); setActiveOrderSync(null);
        setStageSync('feed'); setShiftStartTime(Date.now());
        setCompletedTrips(0); setEarnings(0); setAgreedPriceSync(350);
        lastAnnouncedOrderRef.current = null;
        addLog('Смена запускается');
        setTimeout(() => { apiService.startCasePlayback('').catch((e) => { addLog(`Ошибка: ${e.message}`); setSimRunningSync(false); }); }, 200);
      } else { try { await apiService.stopSimulation(); addLog('Смена остановлена'); } catch {} }
    },
    toggleMic: voice.toggleMic,
    toggleVAD: () => setVadEnabled((prev) => !prev),
  };

  return {
    state: {
      backendConnected, isOnline, aiActive, isFilterOpen, activeTab,
      minPrice, customMinPrice, maxPickupKm, maxTripKm, priceStrategy, priceCorrection,
      unwantedWords, orders, selectedOrder, screenStage, activeOrder, agreedPrice,
      showCustomOfferInput, manualOfferPrice, earnings, completedTrips,
      showSimulator, simRunning, logs,
      recording: voice.recording, lastTranscript: voice.lastTranscript,
      currentVoice, vadListening: false, vadVolume: 0, vadEnabled, isCommandMode,
    },
    actions,
  };
}
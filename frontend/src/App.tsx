import { io, Socket } from 'socket.io-client';
import { api } from './api';
import { useEffect, useRef, useState } from 'react';

type Tab = 'all' | 'city' | 'courier' | 'corp';
type TripStage = 'none' | 'notify' | 'pickup' | 'ride';

interface FeedOrder {
  id: number;
  fromAddr: string;
  toAddr: string;
  distanceKm: number;
  passengerPrice: number;
  recommendedPrice: number;
  pickupDist: string;
  rating: string;
  reviews: number;
  payment: string;
  comment?: string;
  hasChildSeat?: boolean;
  hasLuggage?: boolean;
  score: number;
}

const INITIAL_ORDERS: FeedOrder[] = [
  {
    id: 101,
    fromAddr: 'улица Петровского, 3 ст1 (г. Якутск)',
    toAddr: 'улица Фёдора Попова, 16/4 (Якутск)',
    distanceKm: 4.2,
    passengerPrice: 200,
    recommendedPrice: 280,
    pickupDist: '~500 м',
    rating: '4,9',
    reviews: 933,
    payment: 'Перевод',
    comment: 'С остановки',
    score: 62,
  },
  {
    id: 102,
    fromAddr: 'улица Кулаковского, 4/1 (Октябрьский округ, Якутск), Подъезд 3',
    toAddr: 'ЮнияЯнг, магазин люстр (Хатын-Юряхское шоссе 5 км, 1/2)',
    distanceKm: 7.8,
    passengerPrice: 400,
    recommendedPrice: 450,
    pickupDist: '~1,0 км',
    rating: '5',
    reviews: 3000,
    payment: 'Перевод',
    comment: 'Без багажа, 1 пассажир',
    score: 88,
  },
  {
    id: 103,
    fromAddr: 'Глухой переулок, 2/1 (г. Якутск)',
    toAddr: 'Поликлиника №2 (202-й микрорайон, 2, г. Якутск)',
    distanceKm: 3.1,
    passengerPrice: 200,
    recommendedPrice: 250,
    pickupDist: '~1,1 км',
    rating: '4,8',
    reviews: 356,
    payment: 'Перевод',
    comment: 'Нужно детское кресло',
    hasChildSeat: true,
    score: 75,
  },
];

function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ru-RU';
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
}

function stopSpeech() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

export default function App() {
  const socketRef = useRef<Socket | null>(null);
  const [backendConnected, setBackendConnected] = useState(false);

  // Подключение к бэкенду Романа при запуске
  useEffect(() => {
    let isMounted = true;

    async function initBackend() {
      try {
        const token = await api.login();
        if (!isMounted) return;

        const socket = io('http://localhost:3000', {
          auth: { token },
          transports: ['websocket', 'polling'],
        });

        socket.on('connect', () => {
          setBackendConnected(true);
          addLog('✅ Подключено к бэкенду Drivee (Socket.IO)');
        });

        // Событие 1: новый заказ из CSV-симулятора
        socket.on('new_order', (payload: any) => {
          const ord = payload.order || payload;
          const mapped: FeedOrder = {
            id: ord.id || Date.now(),
            fromAddr: ord.fromAddr || ord.from || 'Точка А',
            toAddr: ord.toAddr || ord.to || 'Точка Б',
            distanceKm: ord.distanceKm || 5,
            passengerPrice: ord.passengerPrice || ord.price || 300,
            recommendedPrice: ord.recommendedPrice || ord.bidPrice || ord.passengerPrice || 350,
            pickupDist: ord.pickupTimeMin ? `~${ord.pickupTimeMin} мин` : '~1 км',
            rating: '4,9',
            reviews: 120,
            payment: 'Перевод',
            comment: ord.comment || '',
            score: ord.score || 80,
          };

          setOrders((prev) => [mapped, ...prev]);

          // Если ИИ решил взять или сделать ставку (TAKE / BID)
          if (payload.decision === 'TAKE' || payload.decision === 'BID') {
            setActiveOrder(mapped);
            setTripStage('notify');
            if (!filters.passengersInCar) {
              speak('Новый заказ. Рассказать детали?');
            }
          }
        });

        // Событие 2: лог решения ИИ (TAKE / BID / SUPPRESSED)
        socket.on('log', (entry: any) => {
          const decisionBadge = entry.decision ? `[${entry.decision}] ` : '';
          addLog(`${decisionBadge}${entry.reason || entry.message || JSON.stringify(entry)}`, entry.score);
        });

        // Событие 3: итоги симуляции смены
        socket.on('summary', (sum: any) => {
          const msg = `Итог смены: заказов ${sum.total || 18}, принято ${sum.taken || ''}, заработок ${sum.earnings || earnings} ₽`;
          addLog(`📊 ${msg}`);
          speak(msg);
        });

        socketRef.current = socket;
      } catch {
        // Если бэкенд не запущен — тихо работаем в автономном демо-режиме
        setBackendConnected(false);
      }
    }

    initBackend();
    return () => {
      isMounted = false;
      socketRef.current?.disconnect();
    };
  }, []);

  // Статусы со слайда 8
  const [isOnline, setIsOnline] = useState(false);
  const [aiActive, setAiActive] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('city');

  // Фильтры ИИ «Доҕор» (Слайд 4)
  const [filters, setFilters] = useState({
    childSeat: true,
    noHeavy: true,
    minPrice: 300,
    maxPickupKm: 2,
    passengersInCar: false, // Тихий режим (Слайд 5)
  });

  // Заказы и активная поездка
  const [orders, setOrders] = useState<FeedOrder[]>(INITIAL_ORDERS);
  const [activeOrder, setActiveOrder] = useState<FeedOrder | null>(null);
  const [tripStage, setTripStage] = useState<TripStage>('none');
  const [showTextDetails, setShowTextDetails] = useState(false);
  const [earnings, setEarnings] = useState(0);

  // Голос и демо-чат
  const [recording, setRecording] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const [demoCommand, setDemoCommand] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  // Панель симулятора и логов для жюри (по шестеренке)
  const [showSimulator, setShowSimulator] = useState(false);
  const [simRunning, setSimRunning] = useState(false);
  const [logs, setLogs] = useState<Array<{ ts: string; msg: string; score?: number }>>([]);

  const addLog = (msg: string, score?: number) => {
    const ts = new Date().toLocaleTimeString('ru-RU');
    setLogs((prev) => [{ ts, msg, score }, ...prev]);
  };

  // Включение / выключение «+ ИИ»
  const toggleAi = () => {
    const next = !aiActive;
    setAiActive(next);
    if (next) {
      setIsOnline(true);
      addLog('Режим «Доҕор ИИ» активирован. Фильтры применены.');
      speak('Доҕор на линии. Ищу выгодные заказы по вашим фильтрам.');
    } else {
      stopSpeech();
      addLog('Режим ИИ выключен.');
    }
  };

  // Автоматический подбор и отклик ИИ (Слайд 4 и 5)
  useEffect(() => {
    if (!aiActive || tripStage !== 'none') return;

    const timer = setTimeout(() => {
      const candidate = orders.find(
        (o) =>
          o.recommendedPrice >= filters.minPrice &&
          (!filters.noHeavy || !o.hasLuggage) &&
          (filters.childSeat || !o.hasChildSeat)
      );

      if (candidate) {
        addLog(
          `Заказ #${candidate.id} прошёл фильтр. Отправлена ставка ${candidate.recommendedPrice} ₽`,
          candidate.score
        );
        // Имитация того, что пассажир выбрал водителя и ИИ принял заказ
        setTimeout(() => {
          setActiveOrder(candidate);
          setTripStage('notify');
          setShowTextDetails(false);
          addLog(`Пассажир принял ставку ${candidate.recommendedPrice} ₽. Заказ #${candidate.id} взят.`);
          if (!filters.passengersInCar) {
            speak('Новый заказ. Рассказать детали?');
          }
        }, 2500);
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [aiActive, tripStage, orders, filters]);

  // Обработка команд водителя (голосом или текстом на демо)
  const handleDriverCommand = (rawText: string) => {
    const text = rawText.toLowerCase().trim();
    setLastTranscript(rawText);
    addLog(`Команда водителя: «${rawText}»`);

    if (tripStage === 'notify' && activeOrder) {
      if (text.includes('да') || text.includes('расскажи') || text.includes('слушаю')) {
        const info = `Подача: ${activeOrder.fromAddr}. Куда: ${activeOrder.toAddr}. Ставка ${activeOrder.recommendedPrice} рублей. ${activeOrder.comment || ''}`;
        speak(info);
        setShowTextDetails(true);
        setTripStage('pickup');
        return;
      }
      if (text.includes('нет') || text.includes('позже') || text.includes('пассажир')) {
        stopSpeech();
        setShowTextDetails(false);
        setTripStage('pickup');
        return;
      }
    }

    if (text.includes('включи ии') || text.includes('догор')) {
      if (!aiActive) toggleAi();
      return;
    }

    if (text.includes('поехали') || text.includes('на месте')) {
      setTripStage('ride');
      speak('Пожалуйста, пристегните ремни. Поездка началась.');
      return;
    }

    if (text.includes('завершить') || text.includes('приехали')) {
      if (activeOrder) setEarnings((e) => e + activeOrder.recommendedPrice);
      speak('Поездка окончена. Ищу следующий заказ.');
      setActiveOrder(null);
      setTripStage('none');
      return;
    }

    speak('Принял команду.');
  };

  // Запись с микрофона
  const toggleMic = async () => {
    stopSpeech();
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        // Если на этапе уведомления о заказе — имитируем «Да» при нажатии микрофона на демо
        // В проде здесь уходит POST /api/assistant/voice с audioBase64
        if (tripStage === 'notify') {
          handleDriverCommand('Да, расскажи детали');
        } else {
          handleDriverCommand('Доҕор, ищи заказы от 300 рублей');
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch {
      alert('Нет доступа к микрофону. Используйте текстовый ввод в меню шестеренки.');
    }
  };

  const mapUrl = (addr: string) =>
    'https://yandex.ru' + encodeURIComponent(addr);

  return (
    <div className="phone-frame">
      {/* Шапка (Слайд 8) */}
      <header className="header">
        <button className="icon-btn" onClick={() => setShowSimulator(true)} title="Меню и логи">
          ☰
        </button>

        <button
          className={`status-pill ${isOnline ? 'free' : 'busy'}`}
          onClick={() => setIsOnline(!isOnline)}
        >
          <span className="status-dot" />
          {isOnline ? 'Свободен' : 'Занят'}
        </button>

        <button className="icon-btn" onClick={() => setShowSimulator(true)} title="Симулятор и логи">
          ⚙️
        </button>
      </header>

      {/* Вкладки + кнопка «+ ИИ» */}
      <div className="tabs-bar">
                <button className={`tab ${activeTab === 'all' ? 'active' : ''}`} onClick={() => setActiveTab('all')}>
          Все
        </button>
        <button className={`tab ${activeTab === 'city' ? 'active' : ''}`} onClick={() => setActiveTab('city')}>
          Город
        </button>
        <button className={`tab ${activeTab === 'courier' ? 'active' : ''}`} onClick={() => setActiveTab('courier')}>
          Курьер
        </button>
        <button className={`tab ${activeTab === 'corp' ? 'active' : ''}`} onClick={() => setActiveTab('corp')}>
          Корп заказ
        </button>

        <button className={`tab tab-ai ${aiActive ? 'ai-on' : ''}`} onClick={toggleAi}>
          {aiActive ? '● Доҕор ИИ' : '+ ИИ'}
        </button>
      </div>

      {/* Панель фильтров ИИ (Слайд 4) */}
      {aiActive && (
        <div className="ai-panel">
          <div className="ai-panel-header">
            <span className="ai-badge">🎙 Доҕор активен</span>
            <span style={{ fontSize: 12, color: '#a1a1aa' }}>Заработано: {earnings} ₽</span>
          </div>
          <div className="chips">
            <button
              className={`chip ${filters.childSeat ? 'selected' : ''}`}
              onClick={() => setFilters({ ...filters, childSeat: !filters.childSeat })}
            >
              {filters.childSeat ? '✓' : '+'} Детское кресло
            </button>
            <button
              className={`chip ${filters.noHeavy ? 'selected' : ''}`}
              onClick={() => setFilters({ ...filters, noHeavy: !filters.noHeavy })}
            >
              {filters.noHeavy ? '✓' : '+'} Без крупных вещей
            </button>
            <button
              className={`chip ${filters.passengersInCar ? 'selected' : ''}`}
              onClick={() => setFilters({ ...filters, passengersInCar: !filters.passengersInCar })}
            >
              {filters.passengersInCar ? '🔇 Пассажиры в салоне' : '🔊 Голос включен'}
            </button>
          </div>
        </div>
      )}

      {/* Экран активной поездки (после принятия заказа ИИ) */}
      {activeOrder && (tripStage === 'pickup' || tripStage === 'ride') && (
        <div className="active-trip">
          <span className="trip-badge">
            {tripStage === 'pickup' ? '🚗 Едем на подачу' : '🔔 Поездка началась (Пристегните ремни)'}
          </span>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
            {tripStage === 'pickup' ? activeOrder.fromAddr : activeOrder.toAddr}
          </div>
          <div style={{ fontSize: 13, color: '#a1a1aa', marginBottom: 10 }}>
            Ставка ИИ: <strong style={{ color: '#9ee800' }}>{activeOrder.recommendedPrice} ₽</strong> •{' '}
            {activeOrder.comment || 'Стандартная поездка'}
          </div>

          {!showTextDetails && (
            <button className="trip-btn secondary" onClick={() => setShowTextDetails(true)}>
              👁 Показать детали текстом
            </button>
          )}
          {showTextDetails && (
            <div style={{ background: '#27272a', padding: 10, borderRadius: 8, fontSize: 12, marginBottom: 8 }}>
              Откуда: {activeOrder.fromAddr} → Куда: {activeOrder.toAddr}
            </div>
          )}

          <a
            href={mapUrl(tripStage === 'pickup' ? activeOrder.fromAddr : activeOrder.toAddr)}
            target="_blank"
            rel="noreferrer"
            style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}
            className="trip-btn secondary"
          >
            🗺 Открыть в Яндекс.Картах
          </a>

          {tripStage === 'pickup' ? (
            <button
              className="trip-btn primary"
              onClick={() => {
                setTripStage('ride');
                speak('Пожалуйста, пристегните ремни. Поездка началась.');
              }}
            >
              Пассажир в машине
            </button>
          ) : (
            <button
              className="trip-btn primary"
              onClick={() => {
                setEarnings((e) => e + activeOrder.recommendedPrice);
                speak('Поездка окончена.');
                setActiveOrder(null);
                setTripStage('none');
              }}
            >
              Завершить поездку (+{activeOrder.recommendedPrice} ₽)
            </button>
          )}
        </div>
      )}

      {/* Лента заказов (Слайд 8) */}
      <div className="feed">
        {orders.map((order) => {
          const isGood = aiActive && order.recommendedPrice >= filters.minPrice;
          return (
            <div key={order.id} className={`order-card ${isGood ? 'ai-match' : ''}`}>
              <div className="passenger-col">
                <div className="avatar">👤</div>
                <div className="rating">
                  ★ {order.rating} <span style={{ color: '#71717a', fontWeight: 400 }}>({order.reviews})</span>
                </div>
                <div className="time-ago">Только что</div>
              </div>

              <div className="order-info">
                <div className="addr-from">{order.fromAddr}</div>
                <div className="addr-to">{order.toAddr}</div>
                <div className="price-row">
                  <span className="price-tag">{order.passengerPrice} ₽</span>
                  <span className="dist-tag">{order.pickupDist}</span>
                  <span className="pay-badge">{order.payment}</span>
                </div>
                {order.comment && <div className="comment-tag">{order.comment}</div>}

                {/* Ручные отклики работают параллельно с ИИ (Слайд 5) */}
                <div className="order-actions">
                  <button
                    className="btn-small"
                    onClick={() => {
                      setActiveOrder(order);
                      setTripStage('pickup');
                      setShowTextDetails(true);
                    }}
                  >
                    Взять {order.passengerPrice} ₽
                  </button>
                  <button
                    className="btn-small lime"
                    onClick={() => {
                      setActiveOrder(order);
                      setTripStage('pickup');
                      setShowTextDetails(true);
                    }}
                  >
                    ИИ-ставка {order.recommendedPrice} ₽
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Всплывающее смарт-уведомление «Доҕор» (Слайд 5) */}
      {tripStage === 'notify' && activeOrder && (
        <div className="dogor-overlay">
          <div className="dogor-banner">
            <span>🎙</span>
            <span>«Новый заказ. Рассказать детали?»</span>
          </div>
          <div className="dogor-grid">
            <button className="dogor-choice" onClick={() => handleDriverCommand('Да')}>
              <strong>«Да»</strong>
              <span>Помощник сразу озвучит подробности заказа.</span>
            </button>
            <button className="dogor-choice" onClick={() => handleDriverCommand('Нет')}>
              <strong>«Нет»</strong>
              <span>Если в салоне пассажиры — прочитать позже текстом.</span>
            </button>
          </div>
        </div>
      )}

      {/* Нижний бар с кнопкой голоса */}
      <div className="bottom-bar">
        <div style={{ fontSize: 12, color: '#71717a', maxWidth: 210 }}>
          {lastTranscript ? `Вы: «${lastTranscript}»` : 'Скажите: «Доҕор, поехали»'}
        </div>
        <button className={`mic-fab ${recording ? 'recording' : ''}`} onClick={toggleMic}>
          {recording ? '⏹ Стоп' : '🎙 Голос'}
        </button>
      </div>

      {/* Модалка симулятора и логов для жюри */}
      {showSimulator && (
        <div className="modal-backdrop" onClick={() => setShowSimulator(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Пульт симулятора и Логи ИИ</h3>
              <button className="icon-btn" style={{ color: '#fff' }} onClick={() => setShowSimulator(false)}>
                ✕
              </button>
            </div>

                        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button
                className="trip-btn primary"
                style={{ marginTop: 0 }}
                onClick={async () => {
                  const next = !simRunning;
                  setSimRunning(next);
                  if (!aiActive) toggleAi();
                  if (backendConnected) {
                    if (next) await api.startSimulation(1, 3000);
                    else await api.stopSimulation();
                  }
                  addLog(next ? 'Симулятор смены запущен (интервал 3 сек)' : 'Симулятор остановлен');
                }}
              >
                {simRunning ? '⏹ Стоп симуляции' : '▶ Старт симуляции'}
              </button>

              <a
                href="/api/logs/assistant/export"
                download="dogor_logs.jsonl"
                className="trip-btn secondary"
                style={{ marginTop: 0, textAlign: 'center', textDecoration: 'none' }}
              >
                📥 Экспорт JSONL
              </a>
            </div>

            {/* Текстовый ввод команды (страховка на случай шума в зале на защите) */}
            <form
              className="demo-input-row"
              onSubmit={(e) => {
                e.preventDefault();
                if (!demoCommand.trim()) return;
                handleDriverCommand(demoCommand);
                setDemoCommand('');
              }}
            >
              <input
                className="demo-input"
                placeholder="Демо-команда текстом (напр. Да / Поехали)..."
                value={demoCommand}
                onChange={(e) => setDemoCommand(e.target.value)}
              />
              <button type="submit" className="btn-small lime">
                Отправить
              </button>
            </form>
            <h4 style={{ marginTop: 16, fontSize: 13, color: '#a1a1aa' }}>
              Лог решений ассистента ({logs.length}):
            </h4>
            <div>
              {logs.length === 0 && (
                <p style={{ fontSize: 12, color: '#71717a', marginTop: 8 }}>
                  Включите «+ ИИ» или нажмите Старт симуляции, чтобы увидеть логи отбора заказов.
                </p>
              )}
              {logs.map((l, idx) => (
                <div key={idx} className="log-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1aa' }}>
                    <span>{l.ts}</span>
                    {l.score && <span style={{ color: '#9ee800' }}>Score: {l.score}/100</span>}
                  </div>
                  <div style={{ marginTop: 4 }}>{l.msg}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


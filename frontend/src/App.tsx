import { io } from 'socket.io-client';
import { api } from './api';
import { playAssistantAudio } from './voice';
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
  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const [backendConnected, setBackendConnected] = useState(false);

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

          if (payload.decision === 'TAKE' || payload.decision === 'BID') {
            setActiveOrder(mapped);
            setTripStage('notify');
            if (!filters.passengersInCar) {
              speak('Новый заказ. Рассказать детали?');
            }
          }
        });

        socket.on('log', (entry: any) => {
          const decisionBadge = entry.decision ? `[${entry.decision}] ` : '';
          addLog(`${decisionBadge}${entry.reason || entry.message || JSON.stringify(entry)}`, entry.score);
        });

        socket.on('summary', (sum: any) => {
          const msg = `Итог смены: заказов ${sum.totalOrders || 18}, принято ${sum.recommended || ''}, заработок ${sum.earnings || earnings} ₽`;
          addLog(`📊 ${msg}`);
          speak(msg);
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

  const [isOnline, setIsOnline] = useState(false);
  const [aiActive, setAiActive] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('city');

  const [filters, setFilters] = useState({
    childSeat: true,
    noHeavy: true,
    minPrice: 300,
    maxPickupKm: 2,
    passengersInCar: false,
  });

  const [orders, setOrders] = useState<FeedOrder[]>([]);
  const [activeOrder, setActiveOrder] = useState<FeedOrder | null>(null);
  const [tripStage, setTripStage] = useState<TripStage>('none');
  const [showTextDetails, setShowTextDetails] = useState(false);
  const [earnings, setEarnings] = useState(0);

  const [recording, setRecording] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const [demoCommand, setDemoCommand] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const [showSimulator, setShowSimulator] = useState(false);
  const [simRunning, setSimRunning] = useState(false);
  const [logs, setLogs] = useState<Array<{ ts: string; msg: string; score?: number }>>([]);

  const addLog = (msg: string, score?: number) => {
    const ts = new Date().toLocaleTimeString('ru-RU');
    setLogs((prev) => [{ ts, msg, score }, ...prev]);
  };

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
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());

        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        addLog('🎤 Отправка голосовой команды...');

        try {
          const result = await api.sendVoice(audioBlob);
          const recognized = result.recognizedText || '';
          const response = result.response || '';

          setLastTranscript(recognized);
          addLog(`🗣 Распознано: "${recognized}"`);

          if (response) {
            addLog(`🤖 ИИ: ${response}`);
            playAssistantAudio(response);
          }

          if (result.actions?.length > 0) {
            addLog(`⚡ Выполнено действий: ${result.actions.length}`);
          }
        } catch (err: any) {
          addLog(`❌ Ошибка голоса: ${err.message}`);
          setLastTranscript('');
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setLastTranscript('');
      addLog('🔴 Запись голоса...');
    } catch {
      alert('Нет доступа к микрофону. Используйте текстовый ввод в меню шестеренки.');
    }
  };

  const mapUrl = (addr: string) =>
    'https://yandex.ru' + encodeURIComponent(addr);

  return (
    <div className="phone-frame">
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

      <div className="feed">
        {orders.length === 0 && (
          <div style={{ padding: 40, textAlign: 'center', color: '#71717a', fontSize: 14 }}>
            {backendConnected
              ? '📭 Нет заказов. Запустите симулятор через ⚙️'
              : '🔌 Бэкенд не подключён. Запустите сервер на :3000'}
          </div>
        )}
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

      <div className="bottom-bar">
        <div style={{ fontSize: 12, color: '#71717a', maxWidth: 210 }}>
          {lastTranscript ? `Вы: «${lastTranscript}»` : 'Скажите: «Доҕор, поехали»'}
        </div>
        <button className={`mic-fab ${recording ? 'recording' : ''}`} onClick={toggleMic}>
          {recording ? '⏹ Стоп' : '🎙 Голос'}
        </button>
      </div>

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
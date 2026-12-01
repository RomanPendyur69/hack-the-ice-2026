import { io, Socket } from 'socket.io-client';
import { api } from './api';
import { useEffect, useRef, useState } from 'react';

type Tab = 'all' | 'city' | 'courier' | 'corp';
type ScreenStage = 'feed' | 'attention' | 'new_order' | 'arriving' | 'start_trip' | 'in_trip';

interface FeedOrder {
  id: number;
  client: string;
  fromAddr: string;
  toAddr: string;
  distanceKm: number;
  passengerPrice: number;
  recommendedPrice: number;
  pickupDistKm: number;
  pickupTimeMin: number;
  tripTimeMin: number;
  pickupDistText: string;
  rating: string;
  reviews: number;
  payment: string;
  comment?: string;
  score: number;
}
const INITIAL_ORDERS: FeedOrder[] = [
  {
    id: 101,
    client: 'Айаал',
    fromAddr: 'улица Петровского, 3 ст1 (Г. Якутск)',
    toAddr: 'улица Фёдора Попова, 16/4 (Якутск)',
    distanceKm: 2.1,
    passengerPrice: 200,
    recommendedPrice: 200,
    pickupDistKm: 0.5,
    pickupTimeMin: 2,
    tripTimeMin: 7,
    pickupDistText: '~500 м',
    rating: '4.9',
    reviews: 933,
    payment: 'Перевод',
    comment: 'С остановки',
    score: 62,
  },
  {
    id: 102,
    client: 'Сардана',
    fromAddr: 'улица Кулаковского, 4/1 (Октябрьский округ, Якутск), Подъезд 3',
    toAddr: 'ЮниЯнг, магазин люстр (Хатын-Юряхское шоссе 5 километр, 1/2, Г. Якутск)',
    distanceKm: 4.8,
    passengerPrice: 400,
    recommendedPrice: 400,
    pickupDistKm: 1.0,
    pickupTimeMin: 4,
    tripTimeMin: 12,
    pickupDistText: '~1,0 км',
    rating: '5',
    reviews: 304,
    payment: 'Перевод',
    comment: '',
    score: 88,
  },
  {
    id: 103,
    client: 'Дмитрий',
    fromAddr: 'Глухой переулок, 2/1 (Г. Якутск)',
    toAddr: 'Поликлиника, поликлиническое отделение №2 (202-й микрорайон, 2, Г. Якутск)',
    distanceKm: 2.5,
    passengerPrice: 200,
    recommendedPrice: 200,
    pickupDistKm: 1.1,
    pickupTimeMin: 5,
    tripTimeMin: 8,
    pickupDistText: '~1,1 км',
    rating: '4.8',
    reviews: 356,
    payment: 'Перевод',
    comment: '',
    score: 75,
  },
];
function playDingAndSpeak(text: string, withDing = true) {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  const speakNow = () => {
    if (!text || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU';
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  };

  if (withDing) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1318.5, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.55);

      setTimeout(speakNow, 450);
    } catch {
      speakNow();
    }
  } else {
    speakNow();
  }
}

function UserAvatarSvg() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="#ffffff">
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    </svg>
  );
}
function YakutskMap({ mode, order }: { mode: 'offer' | 'new_order' | 'trip'; order: FeedOrder }) {
  return (
    <div style={{ position: 'relative', width: '100%', flex: 1, background: '#f3efe6', overflow: 'hidden' }}>
      {mode === 'offer' && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 76,
              left: '56%',
              transform: 'translateX(-50%)',
              background: '#2589e8',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.pickupTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{String(order.pickupDistKm).replace('.', ',')} км</div>
          </div>
          <div
            style={{
              position: 'absolute',
              top: 136,
              left: '46%',
              transform: 'translateX(-50%)',
              background: '#16a34a',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.tripTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{String(order.distanceKm).replace('.', ',')} км</div>
          </div>
        </>
      )}
      {mode === 'new_order' && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 76,
              left: '64%',
              transform: 'translateX(-50%)',
              background: '#2589e8',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.pickupTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{Math.round(order.pickupDistKm * 1000)} м</div>
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: 64,
              left: '34%',
              transform: 'translateX(-50%)',
              background: '#16a34a',
              color: '#fff',
              padding: '5px 10px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textAlign: 'center',
              zIndex: 4,
              boxShadow: '0 3px 10px rgba(0,0,0,0.18)',
            }}
          >
            <div>{order.tripTimeMin} мин</div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{String(order.distanceKm).replace('.', ',')} км</div>
          </div>
        </>
      )}
      <svg viewBox="0 0 390 520" style={{ width: '100%', height: '100%', objectFit: 'cover' }}>
        <path d="M0,40 L110,60 L90,150 L0,140 Z" fill="#D5E8C4" />
        <path d="M290,180 L390,170 L390,260 L300,250 Z" fill="#D5E8C4" />
        <path d="M120,0 L240,0 L220,70 L110,50 Z" fill="#D5E8C4" />
        <path d="M135,125 Q175,110 185,155 Q180,210 140,235 Q115,215 135,125 Z" fill="#A3D5F7" />
        <path d="M185,140 Q260,120 390,115 L390,130 Q260,135 185,155 Z" fill="#A3D5F7" />
        <rect x="40" y="180" width="65" height="45" rx="6" fill="#E6E1D6" />
        <rect x="210" y="180" width="70" height="50" rx="6" fill="#E6E1D6" />
        <rect x="220" y="270" width="80" height="60" rx="6" fill="#E6E1D6" />
        <rect x="50" y="290" width="85" height="70" rx="6" fill="#E6E1D6" />
        <path d="M0,245 L390,235" stroke="#FFFFFF" strokeWidth="7" fill="none" />
        <path d="M110,0 L95,520" stroke="#FFFFFF" strokeWidth="8" fill="none" />
        <path d="M255,0 L245,520" stroke="#FFFFFF" strokeWidth="7" fill="none" />
        <path d="M0,380 L390,360" stroke="#FFFFFF" strokeWidth="8" fill="none" />
        <path d="M150,0 L165,115 L235,175 L215,520" stroke="#F6A83B" strokeWidth="9" fill="none" />
        <path d="M0,155 L165,115 L390,95" stroke="#F6A83B" strokeWidth="7" fill="none" />
        <text x="25" y="110" fill="#5A8C49" fontSize="11" fontWeight="600">сквер им.</text>
        <text x="25" y="123" fill="#5A8C49" fontSize="11" fontWeight="600">Лонгинова</text>
        <text x="115" y="175" fill="#2E7AB8" fontSize="11" fontStyle="italic">набережная озера</text>
        <text x="132" y="188" fill="#2E7AB8" fontSize="11" fontStyle="italic">Сайсары</text>
        <text x="285" y="220" fill="#5A8C49" fontSize="11" fontWeight="600">сквер Ямщиков</text>
        <text x="295" y="160" fill="#4B5563" fontSize="18" fontWeight="500">Якутск</text>
        <text x="145" y="145" fill="#78716C" fontSize="10" transform="rotate(-10 145,145)">Каландаришвили</text>
        <text x="258" y="310" fill="#78716C" fontSize="10" transform="rotate(90 258,310)">Тимирязева</text>

        {mode === 'offer' && (
          <>
            <path d="M150,340 L175,260 L235,175 L235,120" stroke="#2589e8" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M235,120 L195,125 L195,185" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="235" cy="120" r="10" fill="#2589e8" />
            <text x="231" y="124" fill="#fff" fontSize="11" fontWeight="800">A</text>
            <circle cx="195" cy="185" r="10" fill="#16a34a" />
            <text x="191" y="189" fill="#fff" fontSize="11" fontWeight="800">B</text>
            <circle cx="150" cy="340" r="14" fill="#fff" stroke="#16a34a" strokeWidth="3" />
            <text x="143" y="345" fontSize="13">🚘</text>
          </>
        )}
        {mode === 'new_order' && (
          <>
            <path d="M245,130 L215,180 L150,210 L125,310 L140,360" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="140" cy="360" r="10" fill="#16a34a" />
            <text x="136" y="364" fill="#fff" fontSize="11" fontWeight="800">B</text>
            <circle cx="245" cy="130" r="14" fill="#fff" stroke="#16a34a" strokeWidth="3" />
            <text x="238" y="135" fontSize="13">🚘</text>
          </>
        )}
        {mode === 'trip' && (
          <>
            <path d="M125,250 L195,195 L275,135" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="125" cy="250" r="10" fill="#2589e8" />
            <text x="121" y="254" fill="#fff" fontSize="11" fontWeight="800">A</text>
            <circle cx="275" cy="135" r="10" fill="#16a34a" />
            <text x="271" y="139" fill="#fff" fontSize="11" fontWeight="800">B</text>
            <circle cx="125" cy="272" r="14" fill="#fff" stroke="#16a34a" strokeWidth="3" />
            <text x="118" y="277" fontSize="13">🚘</text>
          </>
        )}
      </svg>
    </div>
  );
}
export default function App() {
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
  const [logs, setLogs] = useState<Array<{ ts: string; msg: string; score?: number }>>([]);
  const addLog = (msg: string, score?: number) => {
    const ts = new Date().toLocaleTimeString('ru-RU');
    setLogs((prev) => [{ ts, msg, score }, ...prev]);
  };

  const matchesFilter = (order: FeedOrder) => {
    const effectiveMin = minPrice === 'custom' ? Number(customMinPrice || 0) : Number(minPrice);
    if (effectiveMin > 0 && order.recommendedPrice < effectiveMin) return false;
    if (maxPickupKm !== 999 && order.pickupDistKm > maxPickupKm) return false;
    if (maxTripKm !== 999 && order.distanceKm > maxTripKm) return false;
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

  const processIncomingOrder = (order: FeedOrder, forceAiState?: boolean) => {
    const isAiOn = forceAiState !== undefined ? forceAiState : aiActive;
    setOrders((prev) => [order, ...prev]);

    if (!isAiOn) {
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
        const token = await api.login();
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
          addLog(`Итог смены: заказов ${sum.total || 18}, заработок ${sum.earnings || earnings} ₽`);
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
  }, [aiActive, minPrice, customMinPrice, maxPickupKm, maxTripKm]);
  return (
    <div className="phone-frame">
      <header className="header">
        <button className="icon-btn" onClick={() => setShowSimulator(true)}>
          ☰
        </button>

        <div className="status-segment">
          <button
            className={`seg-btn ${!isOnline ? 'active-busy' : ''}`}
            onClick={() => {
              setIsOnline(false);
              setAiActive(false);
              addLog('Статус: Занят. ИИ выключен');
            }}
          >
            Занят
          </button>
          <button
            className={`seg-btn ${isOnline ? 'active-free' : ''}`}
            onClick={() => setIsOnline(true)}
          >
            Свободен
          </button>
        </div>

        <button className="icon-btn" onClick={() => setShowSimulator(true)}>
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

        <button
          className={`tab tab-ai ${aiActive ? 'ai-on' : ''}`}
          onClick={() => setIsFilterOpen(true)}
        >
          <span>{aiActive ? '✦ ИИ' : '+ ИИ'}</span>
        </button>
      </div>
      <div className="feed">
        {orders.map((order) => (
          <div key={order.id} className="order-card">
            <div className="passenger-col">
              <div className="avatar">
                <UserAvatarSvg />
              </div>
              <div className="rating">
                <span style={{ color: '#f59e0b' }}>★</span> {order.rating}{' '}
                <span style={{ color: '#8e959e', fontWeight: 400 }}>({order.reviews})</span>
              </div>
              <div className="time-ago">Только что</div>
            </div>

            <div className="order-info">
              <div className="addr-from">{order.fromAddr}</div>
              <div className="addr-to">{order.toAddr}</div>
              <div className="price-row">
                <span className="price-tag">{order.passengerPrice} ₽</span>
                <span className="dist-tag">{order.pickupDistText}</span>
                <span className="pay-badge">{order.payment}</span>
              </div>
              {order.comment && <div className="comment-tag">{order.comment}</div>}
            </div>

            <span style={{ color: '#a1a1aa', fontSize: 16, paddingLeft: 4 }}>⋮</span>
          </div>
        ))}
      </div>

      <div className="floating-car-badge" onClick={() => setShowSimulator(true)} style={{ cursor: 'pointer' }}>
        <span style={{ fontSize: 9, lineHeight: 1 }}>0/6</span>
        <span style={{ fontSize: 14, lineHeight: 1.1 }}>🚘</span>
      </div>

      <div className="bottom-dock">
        <div
          style={{
            background: 'linear-gradient(90deg, #8be024, #b6f336)',
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span style={{ fontSize: 22 }}>🚖</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#18181b' }}>6000₽ от партнёра</div>
            <div style={{ fontSize: 10, color: '#27272a' }}>и 10000 бонусов ежемесячно</div>
          </div>
        </div>

        <nav className="nav-tabs">
          <button className="nav-item active">
            <span style={{ fontSize: 16 }}>☰</span>
            <span>Лента заказов</span>
          </button>
          <button className="nav-item" onClick={() => setShowSimulator(true)}>
            <span style={{ fontSize: 16 }}>💼</span>
            <span>Доходы</span>
          </button>
          <button className="nav-item">
            <span style={{ fontSize: 16 }}>☆</span>
            <span>Приоритет</span>
          </button>
          <button className="nav-item">
            <span style={{ fontSize: 16 }}>💳</span>
            <span>Оплата</span>
          </button>
        </nav>
      </div>
      {isFilterOpen && (
        <div className="ai-fullscreen-filter">
          <header className="header">
            <button className="icon-btn" onClick={() => setIsFilterOpen(false)}>
              ☰
            </button>
            <div className="status-segment">
              <span className={`seg-btn ${!isOnline ? 'active-busy' : ''}`}>Занят</span>
              <span className={`seg-btn ${isOnline ? 'active-free' : ''}`}>Свободен</span>
            </div>
            <button className="icon-btn" onClick={() => setIsFilterOpen(false)}>
              ⚙️
            </button>
          </header>

          <div className="tabs-bar">
            <span className="tab">Все</span>
            <span className="tab active">Город</span>
            <span className="tab">Курьер</span>
            <span className="tab">Корп заказ</span>
            <span className="tab tab-ai">+ ИИ</span>
          </div>

          <div className="filter-body">
            <h2 style={{ textAlign: 'center', fontSize: 18, fontWeight: 800 }}>Настройки</h2>

            <div>
              <div className="filter-section-title">Минимальная цена</div>
              <div className="filter-pills">
                {[
                  { label: 'Любая', val: 0 as const },
                  { label: '200 ₽', val: 200 as const },
                  { label: '300 ₽', val: 300 as const },
                  { label: '400 ₽', val: 400 as const },
                  { label: 'Своя', val: 'custom' as const },
                ].map((item) => (
                  <button
                    key={item.label}
                    className={`pill-btn ${minPrice === item.val ? 'active' : ''}`}
                    onClick={() => setMinPrice(item.val)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {minPrice === 'custom' && (
                <input
                  type="number"
                  value={customMinPrice}
                  onChange={(e) => setCustomMinPrice(e.target.value)}
                  placeholder="Введите сумму ₽"
                  style={{
                    marginTop: 8,
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1px solid #d4d4d8',
                    fontSize: 14,
                  }}
                />
              )}
            </div>
            <div>
              <div className="filter-section-title">Расстояние до подачи</div>
              <div className="filter-pills">
                {[
                  { label: 'До 500 м', val: 0.5 },
                  { label: 'До 1 км', val: 1 },
                  { label: 'До 3 км', val: 3 },
                  { label: 'Любое', val: 999 },
                ].map((item) => (
                  <button
                    key={item.label}
                    className={`pill-btn ${maxPickupKm === item.val ? 'active' : ''}`}
                    onClick={() => setMaxPickupKm(item.val)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="filter-section-title">Расстояние поездки</div>
              <div className="filter-pills">
                {[
                  { label: 'До 1 км', val: 1 },
                  { label: 'До 3 км', val: 3 },
                  { label: 'До 5 км', val: 5 },
                  { label: 'Любое', val: 999 },
                ].map((item) => (
                  <button
                    key={item.label}
                    className={`pill-btn ${maxTripKm === item.val ? 'active' : ''}`}
                    onClick={() => setMaxTripKm(item.val)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="filter-section-title">Как предложить цену</div>
              <div className="filter-pills">
                <button
                  className={`pill-btn ${priceStrategy === 'drivee' ? 'active' : ''}`}
                  onClick={() => setPriceStrategy('drivee')}
                >
                  По рекомендации Drivee
                </button>
                <button
                  className={`pill-btn ${priceStrategy === 'passenger' ? 'active' : ''}`}
                  onClick={() => setPriceStrategy('passenger')}
                >
                  По цене пассажира
                </button>
              </div>
            </div>

            <div>
              <div className="filter-section-title">Корректировка</div>
              <div className="filter-pills">
                {['-15%', '-10%', '-5%', 'Нет', '+5%', '+10%', '+15%'].map((c) => (
                  <button
                    key={c}
                    className={`pill-btn ${priceCorrection === c ? 'active' : ''}`}
                    onClick={() => setPriceCorrection(c)}
                    style={{ padding: '6px 9px', fontSize: 11 }}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <button
              className="go-ai-btn"
              onClick={() => {
                setAiActive(true);
                setIsOnline(true);
                setIsFilterOpen(false);
                addLog('Режим ИИ активирован. Статус: Свободен');
              }}
            >
              <span>Поехать с ИИ</span>
              <span>✦</span>
            </button>
          </div>
        </div>
      )}
      {screenStage === 'attention' && activeOrder && (
        <div className="map-screen">
          <div className="map-top-title">Заказ</div>
          <YakutskMap mode="offer" order={activeOrder} />

          <div className="bottom-sheet">
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div className="passenger-col">
                <div className="avatar">
                  <UserAvatarSvg />
                </div>
                <div style={{ fontSize: 11, fontWeight: 600 }}>{activeOrder.client}</div>
                <div className="rating">
                  <span style={{ color: '#f59e0b' }}>★</span> {activeOrder.rating} ({activeOrder.reviews})
                </div>
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 5 }}>
                  <span className="point-badge" style={{ background: '#2589e8' }}>A</span>
                  <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.25 }}>{activeOrder.fromAddr}</div>
                </div>
                <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 6 }}>
                  <span className="point-badge" style={{ background: '#16a34a' }}>B</span>
                  <div style={{ fontSize: 13, color: '#3f3f46', lineHeight: 1.25 }}>{activeOrder.toAddr}</div>
                </div>
                <div className="price-row">
                  <span className="price-tag">{activeOrder.recommendedPrice} ₽</span>
                  <span className="pay-badge">{activeOrder.payment}</span>
                  <span className="courier-badge">Курьер</span>
                </div>
                <div className="comment-tag" style={{ marginTop: 6 }}>{activeOrder.comment}</div>
              </div>
            </div>

            <button
              className="sheet-btn-green"
              onClick={() => startAcceptedFlow(activeOrder, activeOrder.recommendedPrice)}
            >
              Принять за {activeOrder.recommendedPrice} ₽
            </button>
            <div style={{ textAlign: 'center', fontSize: 13, color: '#52525b', marginTop: 12 }}>
              Предложите свою цену:
            </div>

            <div className="offer-grid-4">
              {[
                activeOrder.recommendedPrice + 20,
                activeOrder.recommendedPrice + 30,
                activeOrder.recommendedPrice + 50,
              ].map((offerVal) => (
                <button
                  key={offerVal}
                  className="offer-chip-btn"
                  onClick={() => startAcceptedFlow(activeOrder, offerVal)}
                >
                  {offerVal} ₽
                </button>
              ))}
              <button
                className="offer-chip-btn"
                onClick={() => setShowCustomOfferInput(!showCustomOfferInput)}
              >
                ✏️
              </button>
            </div>

            {showCustomOfferInput && (
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input
                  type="number"
                  value={manualOfferPrice}
                  onChange={(e) => setManualOfferPrice(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: '1px solid #d4d4d8',
                    fontWeight: 700,
                  }}
                />
                <button
                  style={{
                    padding: '9px 16px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#18181b',
                    color: '#fff',
                    fontWeight: 700,
                  }}
                  onClick={() => {
                    const num = Number(manualOfferPrice);
                    if (num > 0) startAcceptedFlow(activeOrder, num);
                  }}
                >
                  ОК
                </button>
              </div>
            )}

            <button
              className="sheet-btn-gray"
              onClick={() => {
                setActiveOrder(null);
                setScreenStage('feed');
                addLog('Окно заказа закрыто');
              }}
            >
              Закрыть
            </button>
          </div>
        </div>
      )}
      {screenStage === 'new_order' && activeOrder && (
        <div className="map-screen">
          <div className="map-top-title">Новый заказ</div>
          <YakutskMap mode="new_order" order={activeOrder} />

          <div className="bottom-sheet">
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div className="passenger-col">
                <div className="avatar" style={{ background: '#18181b' }}></div>
                <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'lowercase' }}>{activeOrder.client}</div>
                <div className="rating">
                  <span style={{ color: '#f59e0b' }}>★</span> {activeOrder.rating} ({activeOrder.reviews})
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 6 }}>
                  <span className="point-badge" style={{ background: '#2589e8' }}>A</span>
                  <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.25 }}>{activeOrder.fromAddr}</div>
                </div>
                <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 6 }}>
                  <span className="point-badge" style={{ background: '#16a34a' }}>B</span>
                  <div style={{ fontSize: 13, color: '#3f3f46', lineHeight: 1.25 }}>{activeOrder.toAddr}</div>
                </div>
                <div className="price-tag" style={{ fontSize: 18, marginLeft: 27 }}>{agreedPrice} ₽</div>
              </div>
            </div>
          </div>
        </div>
      )}
      {screenStage === 'arriving' && activeOrder && (
        <div className="map-screen">
          <button
            className="map-cancel-btn"
            onClick={() => {
              setActiveOrder(null);
              setScreenStage('feed');
            }}
          >
            Отменить поездку
          </button>

          <div className="map-status-banner">
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>Двигайтесь к пассажиру</div>
              <div style={{ fontSize: 12, color: '#8e959e' }}>Пожалуйста, не опаздывайте</div>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>2:57</div>
          </div>

          <YakutskMap mode="new_order" order={activeOrder} />

          <div className="map-nav-row">
            <div className="nav-pill-dark">➤ Навигатор</div>
            <div className="shield-circle-btn">🛡️</div>
          </div>

          <div className="bottom-sheet">
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div className="passenger-col">
                <div className="avatar" style={{ background: '#14532d' }}>
                  <UserAvatarSvg />
                </div>
                <div style={{ fontSize: 11, fontWeight: 600 }}>{activeOrder.client}</div>
                <div className="rating">
                  <span style={{ color: '#f59e0b' }}>★</span> {activeOrder.rating} ({activeOrder.reviews})
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{activeOrder.fromAddr}</div>
                <div style={{ fontSize: 14, color: '#3f3f46', marginTop: 3 }}>{activeOrder.toAddr}</div>
                <div className="price-tag" style={{ fontSize: 16, marginTop: 4 }}>{agreedPrice} ₽</div>
              </div>
              <button className="phone-circle-green">📞</button>
            </div>

            <button
              className="sheet-btn-blue"
              onClick={() => {
                setScreenStage('start_trip');
                addLog('Нажато: Я на месте');
              }}
            >
              Я на месте
            </button>
          </div>
        </div>
      )}
      {screenStage === 'start_trip' && activeOrder && (
        <div className="map-screen">
          <button
            className="map-cancel-btn"
            onClick={() => {
              setActiveOrder(null);
              setScreenStage('feed');
            }}
          >
            Отменить поездку
          </button>

          <div className="map-status-banner" style={{ width: 'auto', left: 'auto', right: 14 }}>
            <div style={{ fontSize: 22, fontWeight: 800 }}>2:59</div>
          </div>

          <YakutskMap mode="trip" order={activeOrder} />

          <div className="map-nav-row">
            <div className="nav-pill-dark">➤ Навигатор</div>
            <div className="shield-circle-btn">🛡️</div>
          </div>

          <div className="bottom-sheet">
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div className="passenger-col">
                <div className="avatar" style={{ background: '#14532d' }}>
                  <UserAvatarSvg />
                </div>
                <div style={{ fontSize: 11, fontWeight: 600 }}>{activeOrder.client}</div>
                <div className="rating">
                  <span style={{ color: '#f59e0b' }}>★</span> {activeOrder.rating} ({activeOrder.reviews})
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{activeOrder.fromAddr}</div>
                <div style={{ fontSize: 14, color: '#3f3f46', marginTop: 3 }}>{activeOrder.toAddr}</div>
                <div className="price-tag" style={{ fontSize: 16, marginTop: 4 }}>{agreedPrice} ₽</div>
              </div>
              <button className="phone-circle-green">📞</button>
            </div>

            <button
              className="sheet-btn-green"
              onClick={() => {
                playDingAndSpeak('Не забудьте пристегнуть ремни безопасности', false);
                setScreenStage('in_trip');
                addLog('Нажато: Начать поездку');
              }}
            >
              Начать поездку
            </button>
          </div>
        </div>
      )}
      {screenStage === 'in_trip' && activeOrder && (
        <div className="map-screen">
          <div className="map-status-banner" style={{ top: 16 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#16a34a' }}>В ПУТИ К ТОЧКЕ Б</div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>{activeOrder.toAddr}</div>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{activeOrder.tripTimeMin} мин</div>
          </div>

          <YakutskMap mode="trip" order={activeOrder} />

          <div className="map-nav-row">
            <div className="nav-pill-dark">➤ Навигатор</div>
            <div className="shield-circle-btn">🛡️</div>
          </div>

          <div className="bottom-sheet">
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div className="passenger-col">
                <div className="avatar" style={{ background: '#14532d' }}>
                  <UserAvatarSvg />
                </div>
                <div style={{ fontSize: 11, fontWeight: 600 }}>{activeOrder.client}</div>
                <div className="rating">
                  <span style={{ color: '#f59e0b' }}>★</span> {activeOrder.rating} ({activeOrder.reviews})
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: '#8e959e' }}>Точка назначения:</div>
                <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{activeOrder.toAddr}</div>
                <div className="price-row" style={{ marginTop: 4 }}>
                  <span className="price-tag" style={{ fontSize: 16 }}>{agreedPrice} ₽</span>
                  <span className="pay-badge">{activeOrder.payment}</span>
                </div>
              </div>
              <button className="phone-circle-green">📞</button>
            </div>

            <button
              className="sheet-btn-dark"
              onClick={() => {
                setEarnings((prev) => prev + agreedPrice);
                setActiveOrder(null);
                setScreenStage('feed');
                addLog(`Поездка завершена (+${agreedPrice} ₽)`);
              }}
            >
              Завершить поездку
            </button>
          </div>
        </div>
      )}
      {showSimulator && (
        <div className="modal-backdrop" onClick={() => setShowSimulator(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Пульт симулятора 3 сценариев</h3>
              <button className="icon-btn" style={{ color: '#fff' }} onClick={() => setShowSimulator(false)}>
                ✕
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8, marginTop: 12 }}>
              <button
                className="trip-btn primary"
                style={{ marginTop: 0, textAlign: 'left' }}
                onClick={() => {
                  setShowSimulator(false);
                  processIncomingOrder({
                    id: Date.now(),
                    client: 'вадим',
                    fromAddr: 'Студенческое общежитие СВФУ №7 (улица Кулаковского, 46/1, Якутск)',
                    toAddr: 'Северо-восточный федеральный университет им. М.К. Аммосова, 13, Якутск',
                    distanceKm: 3.0,
                    passengerPrice: 350,
                    recommendedPrice: 350,
                    pickupDistKm: 0.35,
                    pickupTimeMin: 2,
                    tripTimeMin: 8,
                    pickupDistText: '~350 м',
                    rating: '4.9',
                    reviews: 53,
                    payment: 'Перевод',
                    comment: '',
                    score: 94,
                  });
                }}
              >
                ▶ Сценарий 1: Без комментария (350 ₽ · 350 м)
              </button>

              <button
                className="trip-btn secondary"
                style={{ marginTop: 0, textAlign: 'left', border: '1px solid #f59e0b', color: '#fcd34d' }}
                onClick={() => {
                  setShowSimulator(false);
                  processIncomingOrder({
                    id: Date.now(),
                    client: 'Александра',
                    fromAddr: 'Детский мир, магазин детских товаров (улица Автострада 50 лет Октября, 6, Якутск)',
                    toAddr: 'улица Жорницкого, 24 (Якутск)',
                    distanceKm: 2.8,
                    passengerPrice: 350,
                    recommendedPrice: 350,
                    pickupDistKm: 0.9,
                    pickupTimeMin: 4,
                    tripTimeMin: 10,
                    pickupDistText: '~900 м',
                    rating: '4.9',
                    reviews: 405,
                    payment: 'Перевод',
                    comment: 'От двери до двери, Забрать заказ',
                    score: 86,
                  });
                }}
              >
                ⚠️ Сценарий 2: С комментарием (350 ₽ · Курьер)
              </button>

              <button
                className="trip-btn secondary"
                style={{ marginTop: 0, textAlign: 'left' }}
                onClick={() => {
                  setShowSimulator(false);
                  processIncomingOrder({
                    id: Date.now(),
                    client: 'Олег',
                    fromAddr: 'улица Лермонтова, 90 (Якутск)',
                    toAddr: 'Аэропорт Якутск (улица Гагарина, 10)',
                    distanceKm: 7.5,
                    passengerPrice: 180,
                    recommendedPrice: 180,
                    pickupDistKm: 2.4,
                    pickupTimeMin: 9,
                    tripTimeMin: 18,
                    pickupDistText: '~2,4 км',
                    rating: '4.7',
                    reviews: 112,
                    payment: 'Наличные',
                    comment: '',
                    score: 35,
                  });
                }}
              >
                🚫 Сценарий 3: Не подходит под фильтр (180 ₽ · 2,4 км)
              </button>
            </div>

            {backendConnected && (
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button
                  className="trip-btn primary"
                  style={{ marginTop: 0 }}
                  onClick={async () => {
                    const next = !simRunning;
                    setSimRunning(next);
                    if (next) await api.startSimulation(1, 3000);
                    else await api.stopSimulation();
                  }}
                >
                  {simRunning ? '⏹ Стоп Socket-симуляции' : '▶ Старт Socket-симуляции'}
                </button>
              </div>
            )}

            <h4 style={{ marginTop: 16, fontSize: 13, color: '#a1a1aa' }}>
              Лог решений ({logs.length}):
            </h4>
            <div>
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

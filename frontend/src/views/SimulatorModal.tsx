import { FeedOrder, LogEntry } from '../models/order.model';

interface SimulatorModalProps {
  backendConnected: boolean;
  simRunning: boolean;
  logs: LogEntry[];
  onClose: () => void;
  onTriggerOrder: (order: FeedOrder) => void;
  onToggleSocketSim: () => void;
}

export function SimulatorModal({
  backendConnected,
  simRunning,
  logs,
  onClose,
  onTriggerOrder,
  onToggleSocketSim,
}: SimulatorModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>Пульт симулятора 3 сценариев</h3>
          <button className="icon-btn" style={{ color: '#fff' }} onClick={onClose}>
            ✕
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8, marginTop: 12 }}>
          <button
            className="trip-btn primary"
            style={{ marginTop: 0, textAlign: 'left' }}
            onClick={() =>
              onTriggerOrder({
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
                createdAt: Date.now(),
              })
            }
          >
            ▶ Сценарий 1: Без комментария (350 ₽ · 350 м)
          </button>

          <button
            className="trip-btn secondary"
            style={{ marginTop: 0, textAlign: 'left', border: '1px solid #f59e0b', color: '#fcd34d' }}
            onClick={() =>
              onTriggerOrder({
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
                reviews: 53,
                payment: 'Перевод',
                comment: 'От двери до двери, Забрать заказ',
                score: 86,
                createdAt: Date.now(),
              })
            }
          >
            ⚠️ Сценарий 2: С комментарием (350 ₽ · Курьер)
          </button>

          <button
            className="trip-btn secondary"
            style={{ marginTop: 0, textAlign: 'left' }}
            onClick={() =>
              onTriggerOrder({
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
                reviews: 53,
                payment: 'Наличные',
                comment: '',
                score: 35,
                createdAt: Date.now(),
              })
            }
          >
            🚫 Сценарий 3: Не подходит под фильтр (180 ₽ · 2,4 км)
          </button>
        </div>

        {backendConnected && (
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="trip-btn primary" style={{ marginTop: 0 }} onClick={onToggleSocketSim}>
              {simRunning ? '⏹ Стоп Socket-симуляции' : '▶ Старт Socket-симуляции'}
            </button>
          </div>
        )}

        <h4 style={{ marginTop: 16, fontSize: 13, color: '#a1a1aa' }}>Лог решений ({logs.length}):</h4>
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
  );
}
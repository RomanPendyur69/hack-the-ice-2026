
import { FeedOrder, ScreenStage } from '../models/order.model';
import { UserAvatarSvg, YakutskMap } from './YakutskMap';

interface ActiveTripSheetProps {
  stage: ScreenStage;
  order: FeedOrder;
  agreedPrice: number;
  onBeginRoute: () => void;
  onConfirmArrived: () => void;
  onStartTrip: () => void;
  onFinishTrip: () => void;
  onCancelTrip: () => void;
}

const stageLabels: Record<ScreenStage, string> = {
  feed: 'Ожидание заказа',
  new_order: 'Заказ принят',
  arriving: 'Направляемся к пассажиру',
  start_trip: 'Ожидаем начала поездки',
  in_trip: 'Везём пассажира',
};

export function ActiveTripSheet(props: ActiveTripSheetProps) {
  const { stage, order, agreedPrice } = props;

  return (
    <div className="map-screen-overlay">
      <YakutskMap mode="trip" order={order} />

      <div style={{ flex: 1 }} />

      <div
        style={{
          position: 'relative',
          zIndex: 10,
          padding: '0 12px 10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <button className="nav-pill-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff">
            <path d="M21 3L3 10.53l6.84 2.64L12.48 20L21 3z" />
          </svg>
          <span>Навигатор</span>
        </button>

        <button className="shield-circle-btn" aria-label="Безопасность">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#2c3137">
            <path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91c4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1.06 13.54L7.4 12l1.41-1.41l2.12 2.12l4.24-4.24l1.41 1.41l-5.64 5.66z" />
          </svg>
        </button>
      </div>

      <div className="bottom-sheet">
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: '#64748b',
            marginBottom: 10,
          }}
        >
          {stageLabels[stage]}
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div className="passenger-col" style={{ width: 56 }}>
            <div className="avatar">
              <UserAvatarSvg />
            </div>

            <div
              style={{
                fontSize: 12,
                color: '#383d42',
                textAlign: 'center',
                lineHeight: 1.15,
                wordBreak: 'break-word',
              }}
            >
              {order.client}
            </div>

            <div className="rating" style={{ fontSize: 11.5, marginTop: 2 }}>
              <span style={{ color: '#eab308' }}>★</span> {order.rating}{' '}
              <span style={{ color: '#71717a', fontWeight: 400 }}>
                ({order.reviews})
              </span>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div
              style={{
                fontSize: 17,
                fontWeight: 700,
                color: '#2c3136',
                lineHeight: 1.22,
              }}
            >
              {order.fromAddr}
            </div>

            <div
              style={{
                fontSize: 16,
                fontWeight: 400,
                color: '#383d42',
                lineHeight: 1.25,
              }}
            >
              {order.toAddr}
            </div>

            <div className="price-tag" style={{ fontSize: 16.5, marginTop: 2 }}>
              {agreedPrice}
              <span className="price-rub">₽</span>
            </div>

            <div style={{ fontSize: 12, color: '#71717a', marginTop: 3 }}>
              Подача: {order.pickupDistText || `${order.pickupDistKm} км`}
              {' · '}
              Поездка: {order.distanceKm} км
            </div>
          </div>

          <button className="phone-circle-green" aria-label="Позвонить">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#18181b"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              <circle cx="17.5" cy="6.5" r="3.5" fill="#9ce82c" stroke="#18181b" strokeWidth="1.6" />
              <circle cx="16.3" cy="6.5" r="0.5" fill="#18181b" stroke="none" />
              <circle cx="17.5" cy="6.5" r="0.5" fill="#18181b" stroke="none" />
              <circle cx="18.7" cy="6.5" r="0.5" fill="#18181b" stroke="none" />
            </svg>
          </button>
        </div>

        {stage === 'new_order' && (
          <button className="sheet-btn-green" onClick={props.onBeginRoute}>
            Начать движение к пассажиру
          </button>
        )}

        {stage === 'arriving' && (
          <button className="sheet-btn-blue" onClick={props.onConfirmArrived}>
            Я на месте
          </button>
        )}

        {stage === 'start_trip' && (
          <button className="sheet-btn-green" onClick={props.onStartTrip}>
            Начать поездку
          </button>
        )}

        {stage === 'in_trip' && (
          <button className="sheet-btn-dark" onClick={props.onFinishTrip}>
            Завершить поездку
          </button>
        )}

        <button
          type="button"
          onClick={props.onCancelTrip}
          style={{
            width: '100%',
            marginTop: 9,
            padding: '12px',
            border: '1px solid #e5e7eb',
            borderRadius: 12,
            background: '#ffffff',
            color: '#dc2626',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Отменить заказ
        </button>
      </div>
    </div>
  );
}

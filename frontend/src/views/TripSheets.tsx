import { FeedOrder, ScreenStage } from '../models/order.model';
import { UserAvatarSvg, YakutskMap } from './YakutskMap';

interface TripSheetsProps {
  stage: ScreenStage;
  order: FeedOrder;
  agreedPrice: number;
  showCustomOfferInput: boolean;
  manualOfferPrice: string;
  onAcceptOffer: (price: number) => void;
  onToggleCustomOffer: () => void;
  onChangeManualOfferPrice: (val: string) => void;
  onDismissAttention: () => void;
  onCancelTrip: () => void;
  onConfirmArrived: () => void;
  onStartTrip: () => void;
  onFinishTrip: () => void;
}

export function TripSheets(props: TripSheetsProps) {
  const { stage, order, agreedPrice } = props;

  if (stage === 'attention') {
    return (
      <div className="map-screen">
        <div className="map-top-title">Заказ</div>
        <YakutskMap mode="offer" order={order} />

        <div className="bottom-sheet">
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <div className="passenger-col">
              <div className="avatar">
                <UserAvatarSvg />
              </div>
              <div style={{ fontSize: 11, fontWeight: 600 }}>{order.client}</div>
              <div className="rating">
                <span style={{ color: '#f59e0b' }}>★</span> {order.rating} ({order.reviews})
              </div>
            </div>

            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 5 }}>
                <span className="point-badge" style={{ background: '#2589e8' }}>A</span>
                <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.25 }}>{order.fromAddr}</div>
              </div>
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 6 }}>
                <span className="point-badge" style={{ background: '#16a34a' }}>B</span>
                <div style={{ fontSize: 13, color: '#3f3f46', lineHeight: 1.25 }}>{order.toAddr}</div>
              </div>
              <div className="price-row">
                <span className="price-tag">{order.recommendedPrice} ₽</span>
                <span className="pay-badge">{order.payment}</span>
                <span className="courier-badge">Курьер</span>
              </div>
              <div className="comment-tag" style={{ marginTop: 6 }}>{order.comment}</div>
            </div>
          </div>
          <button className="sheet-btn-green" onClick={() => props.onAcceptOffer(order.recommendedPrice)}>
            Принять за {order.recommendedPrice} ₽
          </button>

          <div style={{ textAlign: 'center', fontSize: 13, color: '#52525b', marginTop: 12 }}>
            Предложите свою цену:
          </div>

          <div className="offer-grid-4">
            {[order.recommendedPrice + 20, order.recommendedPrice + 30, order.recommendedPrice + 50].map((offerVal) => (
              <button key={offerVal} className="offer-chip-btn" onClick={() => props.onAcceptOffer(offerVal)}>
                {offerVal} ₽
              </button>
            ))}
            <button className="offer-chip-btn" onClick={props.onToggleCustomOffer}>
              ✏️
            </button>
          </div>

          {props.showCustomOfferInput && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <input
                type="number"
                value={props.manualOfferPrice}
                onChange={(e) => props.onChangeManualOfferPrice(e.target.value)}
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
                  const num = Number(props.manualOfferPrice);
                  if (num > 0) props.onAcceptOffer(num);
                }}
              >
                ОК
              </button>
            </div>
          )}

          <button className="sheet-btn-gray" onClick={props.onDismissAttention}>
            Закрыть
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="map-screen-overlay">
      <YakutskMap mode="trip" order={order} />

      <div style={{ flex: 1 }} />

      <div style={{ position: 'relative', zIndex: 10, padding: '0 12px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
              <span style={{ color: '#71717a', fontWeight: 400 }}>({order.reviews})</span>
            </div>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#2c3136', lineHeight: 1.22 }}>
              {order.fromAddr}
            </div>
            <div style={{ fontSize: 16, fontWeight: 400, color: '#383d42', lineHeight: 1.25 }}>
              {order.toAddr}
            </div>
            <div className="price-tag" style={{ fontSize: 16.5, marginTop: 2 }}>
              {order.passengerPrice}
              <span className="price-rub">₽</span>
            </div>
          </div>

          <button className="phone-circle-green" aria-label="Позвонить">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              <circle cx="17.5" cy="6.5" r="3.5" fill="#9ce82c" stroke="#18181b" strokeWidth="1.6" />
              <circle cx="16.3" cy="6.5" r="0.5" fill="#18181b" stroke="none" />
              <circle cx="17.5" cy="6.5" r="0.5" fill="#18181b" stroke="none" />
              <circle cx="18.7" cy="6.5" r="0.5" fill="#18181b" stroke="none" />
            </svg>
          </button>
        </div>

        {props.stage === 'arriving' && (
          <button className="sheet-btn-blue" onClick={props.onConfirmArrived}>
            Я на месте
          </button>
        )}

        {props.stage === 'start_trip' && (
          <button className="sheet-btn-green" onClick={props.onStartTrip}>
            Начать поездку
          </button>
        )}

        {props.stage === 'in_trip' && (
          <button className="sheet-btn-dark" onClick={props.onFinishTrip}>
            Завершить поездку
          </button>
        )}
      </div>
    </div>
  );
}

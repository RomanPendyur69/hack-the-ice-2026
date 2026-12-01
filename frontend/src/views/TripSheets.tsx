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

  if (stage === 'new_order') {
    return (
      <div className="map-screen">
        <div className="map-top-title">Новый заказ</div>
        <YakutskMap mode="new_order" order={order} />

        <div className="bottom-sheet">
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <div className="passenger-col">
              <div className="avatar" style={{ background: '#18181b' }} />
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'lowercase' }}>{order.client}</div>
              <div className="rating">
                <span style={{ color: '#f59e0b' }}>★</span> {order.rating} ({order.reviews})
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 6 }}>
                <span className="point-badge" style={{ background: '#2589e8' }}>A</span>
                <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.25 }}>{order.fromAddr}</div>
              </div>
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 6 }}>
                <span className="point-badge" style={{ background: '#16a34a' }}>B</span>
                <div style={{ fontSize: 13, color: '#3f3f46', lineHeight: 1.25 }}>{order.toAddr}</div>
              </div>
              <div className="price-tag" style={{ fontSize: 18, marginLeft: 27 }}>{agreedPrice} ₽</div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (stage === 'arriving') {
    return (
      <div className="map-screen">
        <button className="map-cancel-btn" onClick={props.onCancelTrip}>
          Отменить поездку
        </button>

        <div className="map-status-banner">
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Двигайтесь к пассажиру</div>
            <div style={{ fontSize: 12, color: '#8e959e' }}>Пожалуйста, не опаздывайте</div>
          </div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>2:57</div>
        </div>

        <YakutskMap mode="new_order" order={order} />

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
              <div style={{ fontSize: 11, fontWeight: 600 }}>{order.client}</div>
              <div className="rating">
                <span style={{ color: '#f59e0b' }}>★</span> {order.rating} ({order.reviews})
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{order.fromAddr}</div>
              <div style={{ fontSize: 14, color: '#3f3f46', marginTop: 3 }}>{order.toAddr}</div>
              <div className="price-tag" style={{ fontSize: 16, marginTop: 4 }}>{agreedPrice} ₽</div>
            </div>
            <button className="phone-circle-green">📞</button>
          </div>

          <button className="sheet-btn-blue" onClick={props.onConfirmArrived}>
            Я на месте
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'start_trip') {
    return (
      <div className="map-screen">
        <button className="map-cancel-btn" onClick={props.onCancelTrip}>
          Отменить поездку
        </button>

        <div className="map-status-banner" style={{ width: 'auto', left: 'auto', right: 14 }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>2:59</div>
        </div>

        <YakutskMap mode="trip" order={order} />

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
              <div style={{ fontSize: 11, fontWeight: 600 }}>{order.client}</div>
              <div className="rating">
                <span style={{ color: '#f59e0b' }}>★</span> {order.rating} ({order.reviews})
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{order.fromAddr}</div>
              <div style={{ fontSize: 14, color: '#3f3f46', marginTop: 3 }}>{order.toAddr}</div>
              <div className="price-tag" style={{ fontSize: 16, marginTop: 4 }}>{agreedPrice} ₽</div>
            </div>
            <button className="phone-circle-green">📞</button>
          </div>

          <button className="sheet-btn-green" onClick={props.onStartTrip}>
            Начать поездку
          </button>
        </div>
      </div>
    );
  }
  if (stage === 'in_trip') {
    return (
      <div className="map-screen">
        <div className="map-status-banner" style={{ top: 16 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#16a34a' }}>В ПУТИ К ТОЧКЕ Б</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>{order.toAddr}</div>
          </div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{order.tripTimeMin} мин</div>
        </div>

        <YakutskMap mode="trip" order={order} />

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
              <div style={{ fontSize: 11, fontWeight: 600 }}>{order.client}</div>
              <div className="rating">
                <span style={{ color: '#f59e0b' }}>★</span> {order.rating} ({order.reviews})
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, color: '#8e959e' }}>Точка назначения:</div>
              <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{order.toAddr}</div>
              <div className="price-row" style={{ marginTop: 4 }}>
                <span className="price-tag" style={{ fontSize: 16 }}>{agreedPrice} ₽</span>
                <span className="pay-badge">{order.payment}</span>
              </div>
            </div>
            <button className="phone-circle-green">📞</button>
          </div>

          <button className="sheet-btn-dark" onClick={props.onFinishTrip}>
            Завершить поездку
          </button>
        </div>
      </div>
    );
  }

  return null;
}

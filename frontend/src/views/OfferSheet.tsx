
import { FeedOrder } from '../models/order.model';
import { UserAvatarSvg, YakutskMap } from './YakutskMap';

interface OfferSheetProps {
  order: FeedOrder;
  showCustomOfferInput: boolean;
  manualOfferPrice: string;
  onAcceptOffer: (price: number) => void;
  onToggleCustomOffer: () => void;
  onChangeManualOfferPrice: (val: string) => void;
  onDismissAttention: () => void;
}

export function OfferSheet(props: OfferSheetProps) {
  const { order } = props;

  return (
    <div className="map-screen">
      <div className="map-top-title">Предложение заказа</div>

      <YakutskMap mode="offer" order={order} />

      <div className="bottom-sheet">
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <div className="passenger-col">
            <div className="avatar">
              <UserAvatarSvg />
            </div>

            <div style={{ fontSize: 11, fontWeight: 600 }}>
              {order.client}
            </div>

            <div className="rating">
              <span style={{ color: '#f59e0b' }}>★</span> {order.rating} ({order.reviews})
            </div>
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 5 }}>
              <span className="point-badge" style={{ background: '#2589e8' }}>
                A
              </span>
              <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.25 }}>
                {order.fromAddr}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', marginBottom: 6 }}>
              <span className="point-badge" style={{ background: '#16a34a' }}>
                B
              </span>
              <div style={{ fontSize: 13, color: '#3f3f46', lineHeight: 1.25 }}>
                {order.toAddr}
              </div>
            </div>

            <div className="price-row">
              <span className="price-tag">{order.recommendedPrice} ₽</span>
              <span className="pay-badge">{order.payment}</span>
              <span className="courier-badge">Курьер</span>
            </div>

            {order.comment && (
              <div className="comment-tag" style={{ marginTop: 6 }}>
                {order.comment}
              </div>
            )}
          </div>
        </div>

        <button
          className="sheet-btn-green"
          onClick={() => props.onAcceptOffer(order.recommendedPrice)}
        >
          Принять за {order.recommendedPrice} ₽
        </button>

        <div style={{ textAlign: 'center', fontSize: 13, color: '#52525b', marginTop: 12 }}>
          Предложите свою цену:
        </div>

        <div className="offer-grid-4">
          {[order.recommendedPrice + 20, order.recommendedPrice + 30, order.recommendedPrice + 50].map((offerVal) => (
            <button
              key={offerVal}
              className="offer-chip-btn"
              onClick={() => props.onAcceptOffer(offerVal)}
            >
              {offerVal} ₽
            </button>
          ))}

          <button
            className="offer-chip-btn"
            onClick={props.onToggleCustomOffer}
          >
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

        <button
          className="sheet-btn-gray"
          onClick={props.onDismissAttention}
        >
          Закрыть
        </button>
      </div>
    </div>
  );
}

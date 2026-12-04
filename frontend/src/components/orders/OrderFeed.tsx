
import type { FeedOrder } from '../../models/order.model';
import { UserAvatarSvg } from '../../views/YakutskMap';
import { formatTimeAgo } from '../../utils/formatTimeAgo';

interface OrderFeedProps {
  orders: FeedOrder[];
  now: number;
  hasActiveOrder: boolean;
  onSelectOrder: (order: FeedOrder) => void;
}

export function OrderFeed({
  orders,
  now,
  hasActiveOrder,
  onSelectOrder,
}: OrderFeedProps) {
  return (
    <div className="feed">
      {orders.map((order) => (
        <div
          key={String(order.sourceOrderId ?? order.id)}
          className="order-card"
          onClick={() => {
            if (!hasActiveOrder) {
              onSelectOrder(order);
            }
          }}
          role="button"
          aria-disabled={hasActiveOrder}
          tabIndex={hasActiveOrder ? -1 : 0}
          onKeyDown={(event) => {
            if (
              !hasActiveOrder &&
              (event.key === 'Enter' || event.key === ' ')
            ) {
              event.preventDefault();
              onSelectOrder(order);
            }
          }}
          style={{
            cursor: hasActiveOrder ? 'not-allowed' : 'pointer',
          }}
        >
          <div className="passenger-col">
            <div className="avatar">
              <UserAvatarSvg />
            </div>

            <div className="client-name">{order.client}</div>

            <div className="rating">
              <span style={{ color: '#eab308' }}>★</span> {order.rating}{' '}
              <span style={{ color: '#71717a', fontWeight: 400 }}>
                ({order.reviews})
              </span>
            </div>

            <div className="time-ago">
              {formatTimeAgo(order.createdAt, now)}
            </div>
          </div>

          <div className="order-info">
            <div className="addr-from">{order.fromAddr}</div>
            <div className="addr-to">{order.toAddr}</div>

            <div className="price-row">
              <span className="price-tag">
                {order.passengerPrice}
                <span className="price-rub">₽</span>
              </span>

              <span className="dist-tag">{order.pickupDistText}</span>
              <span className="pay-badge">{order.payment}</span>
            </div>

            {order.comment && (
              <div className="comment-tag">{order.comment}</div>
            )}

            <button
              type="button"
              className="sheet-btn-green"
              disabled={hasActiveOrder}
              onClick={(event) => {
                event.stopPropagation();

                if (!hasActiveOrder) {
                  onSelectOrder(order);
                }
              }}
              onKeyDown={(event) => {
                event.stopPropagation();
              }}
              style={{
                marginTop: 8,
                padding: '7px 12px',
                fontSize: 12,
              }}
            >
              Подробнее / принять
            </button>
          </div>

          <span className="order-kebab">
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="currentColor"
            >
              <circle cx="8" cy="3" r="1.4" />
              <circle cx="8" cy="8" r="1.4" />
              <circle cx="8" cy="13" r="1.4" />
            </svg>
          </span>
        </div>
      ))}
    </div>
  );
}

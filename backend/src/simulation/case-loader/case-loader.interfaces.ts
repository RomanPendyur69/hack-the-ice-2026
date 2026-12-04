export interface Order {
  order_id: string;
  from_zone: string;
  to_zone: string;
  distance_km: number;
  price: number;
  created_ts: string;
  expires_ts: string;
  is_profitable?: boolean;
}

export interface FeedSnapshot {
  ts: string;
  order_id: string;
}

export interface SmartNotification {
  ts: string;
  order_id: string;
  text: string;
}

export interface ZoneDistance {
  from_zone: string;
  to_zone: string;
  distance_km: number;
}

export interface ShiftEvent {
  ts: string;
  type: 'feed_snapshot' | 'notification' | 'order_expired';
  order_id: string;
  data?: any;
}

export interface ShiftData {
  orders: Map<string, Order>;
  events: ShiftEvent[];
  zoneDistances: Map<string, number>;
}
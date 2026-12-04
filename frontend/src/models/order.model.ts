export type Tab = 'all' | 'city' | 'courier' | 'corp';
export type ScreenStage = 'feed' | 'new_order' | 'arriving' | 'start_trip' | 'in_trip';

export interface FeedOrder {
  id: number | string;
  sourceOrderId?: string;
  decision?: string;
  voiceText?: string | null;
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
  reviews: string | number;
  payment: string;
  comment?: string;
  score: number;
  createdAt: number;
}

export interface LogEntry {
  ts: string;
  msg: string;
  score?: number;
}

export const INITIAL_ORDERS: FeedOrder[] = [];
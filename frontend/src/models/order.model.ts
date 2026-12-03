export type Tab = 'all' | 'city' | 'courier' | 'corp';
export type ScreenStage = 'feed' | 'attention' | 'new_order' | 'arriving' | 'start_trip' | 'in_trip';

export interface FeedOrder {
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

export const INITIAL_ORDERS: FeedOrder[] = [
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
    rating: '4,9',
    reviews: '933',
    payment: 'Перевод',
    comment: 'С остановки',
    score: 62,
    createdAt: Date.now(),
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
    reviews: '3,0к',
    payment: 'Перевод',
    comment: '',
    score: 88,
    createdAt: Date.now() - 65000,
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
    rating: '4,8',
    reviews: '356',
    payment: 'Перевод',
    comment: '',
    score: 75,
    createdAt: Date.now() - 185000,
  },
];

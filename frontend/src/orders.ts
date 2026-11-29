export type Order = { from: string; to: string; km: number; extra: string; bags: boolean; child: boolean }
export type Filters = {
  min: number; maxKm: number; child: boolean; bags: boolean; stop: string
  rush: boolean; frost: boolean; passengers: boolean
}

// Тестовые заказы. Позже их заменят данные из CSV.
export const ORDERS: Order[] = [
  { from: 'пр. Ленина, 1', to: 'аэропорт Якутск', km: 8, extra: '2 чемодана', bags: true, child: false },
  { from: 'ул. Ойунского, 35', to: 'ул. Труда, 1', km: 3, extra: 'детское кресло', bags: false, child: true },
  { from: 'ул. Кирова, 18', to: 'мкр. Марха', km: 12, extra: 'без багажа', bags: false, child: false },
]

export const startFilters: Filters = {
  min: 300, maxKm: 15, child: false, bags: true, stop: 'животн',
  rush: true, frost: true, passengers: false,
}

// Демо-формула с выдуманными тарифами, это не модель ИИ.
export function price(o: Order, f: Filters): number {
  const k = 1 + (f.rush ? 0.2 : 0) + (f.frost ? 0.15 : 0)
  return Math.round(((150 + o.km * 30) * k) / 10) * 10
}

export function fits(o: Order, f: Filters): boolean {
  const stop = f.stop.trim().toLowerCase()
  return price(o, f) >= f.min && o.km <= f.maxKm && (!o.child || f.child) &&
    (!o.bags || f.bags) && !(stop && o.extra.toLowerCase().includes(stop))
}

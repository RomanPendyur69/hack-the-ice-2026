interface FilterOverlayProps {
  isOnline: boolean;
  minPrice: number | 'custom';
  customMinPrice: string;
  maxPickupKm: number;
  maxTripKm: number;
  priceStrategy: 'drivee' | 'passenger';
  priceCorrection: string;
  onClose: () => void;
  onChangeMinPrice: (val: number | 'custom') => void;
  onChangeCustomMinPrice: (val: string) => void;
  onChangeMaxPickupKm: (val: number) => void;
  onChangeMaxTripKm: (val: number) => void;
  onChangePriceStrategy: (val: 'drivee' | 'passenger') => void;
  onChangePriceCorrection: (val: string) => void;
  onActivateAi: () => void;
}

export function FilterOverlay(props: FilterOverlayProps) {
  return (
    <div className="ai-fullscreen-filter">
      <header className="header">
        <button className="icon-btn" onClick={props.onClose}>☰</button>
        <div className="status-segment">
          <span className={`seg-btn ${!props.isOnline ? 'active-busy' : ''}`}>Занят</span>
          <span className={`seg-btn ${props.isOnline ? 'active-free' : ''}`}>Свободен</span>
        </div>
        <button className="icon-btn" onClick={props.onClose}>⚙️</button>
      </header>

      <div className="tabs-bar">
        <span className="tab">Все</span>
        <span className="tab active">Город</span>
        <span className="tab">Курьер</span>
        <span className="tab">Корп заказ</span>
        <span className="tab tab-ai">+ ИИ</span>
      </div>

      <div className="filter-body">
        <h2 style={{ textAlign: 'center', fontSize: 18, fontWeight: 800 }}>Настройки</h2>

        <div>
          <div className="filter-section-title">Минимальная цена</div>
          <div className="filter-pills">
            {[
              { label: 'Любая', val: 0 as const },
              { label: '200 ₽', val: 200 as const },
              { label: '300 ₽', val: 300 as const },
              { label: '400 ₽', val: 400 as const },
              { label: 'Своя', val: 'custom' as const },
            ].map((item) => (
              <button
                key={item.label}
                className={`pill-btn ${props.minPrice === item.val ? 'active' : ''}`}
                onClick={() => props.onChangeMinPrice(item.val)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {props.minPrice === 'custom' && (
            <input
              type="number"
              value={props.customMinPrice}
              onChange={(e) => props.onChangeCustomMinPrice(e.target.value)}
              placeholder="Введите сумму ₽"
              style={{
                marginTop: 8,
                width: '100%',
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid #d4d4d8',
                fontSize: 14,
              }}
            />
          )}
        </div>

        <div>
          <div className="filter-section-title">Расстояние до подачи</div>
          <div className="filter-pills">
            {[
              { label: 'До 500 м', val: 0.5 },
              { label: 'До 1 км', val: 1 },
              { label: 'До 3 км', val: 3 },
              { label: 'Любое', val: 999 },
            ].map((item) => (
              <button
                key={item.label}
                className={`pill-btn ${props.maxPickupKm === item.val ? 'active' : ''}`}
                onClick={() => props.onChangeMaxPickupKm(item.val)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="filter-section-title">Расстояние поездки</div>
          <div className="filter-pills">
            {[
              { label: 'До 1 км', val: 1 },
              { label: 'До 3 км', val: 3 },
              { label: 'До 5 км', val: 5 },
              { label: 'Любое', val: 999 },
            ].map((item) => (
              <button
                key={item.label}
                className={`pill-btn ${props.maxTripKm === item.val ? 'active' : ''}`}
                onClick={() => props.onChangeMaxTripKm(item.val)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="filter-section-title">Как предложить цену</div>
          <div className="filter-pills">
            <button
              className={`pill-btn ${props.priceStrategy === 'drivee' ? 'active' : ''}`}
              onClick={() => props.onChangePriceStrategy('drivee')}
            >
              По рекомендации Drivee
            </button>
            <button
              className={`pill-btn ${props.priceStrategy === 'passenger' ? 'active' : ''}`}
              onClick={() => props.onChangePriceStrategy('passenger')}
            >
              По цене пассажира
            </button>
          </div>
        </div>

        <div>
          <div className="filter-section-title">Корректировка</div>
          <div className="filter-pills">
            {['-15%', '-10%', '-5%', 'Нет', '+5%', '+10%', '+15%'].map((c) => (
              <button
                key={c}
                className={`pill-btn ${props.priceCorrection === c ? 'active' : ''}`}
                onClick={() => props.onChangePriceCorrection(c)}
                style={{ padding: '6px 9px', fontSize: 11 }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <button className="go-ai-btn" onClick={props.onActivateAi}>
          <span>Поехать с ИИ</span>
          <span>✦</span>
        </button>
      </div>
    </div>
  );
}

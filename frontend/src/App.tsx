import { useEffect, useState } from 'react';
import { useDriverVM } from './viewmodels/useDriverVM';
import { FilterOverlay } from './views/FilterOverlay';
import { SimulatorModal } from './views/SimulatorModal';
import { TripSheets } from './views/TripSheets';
import { UserAvatarSvg } from './views/YakutskMap';
import { HelpDrawer } from './views/HelpDrawer';

function formatTimeAgo(createdAt: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((now - createdAt) / 1000));
  if (diffSec < 45) return 'Только что';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} мин назад`;
  const diffHours = Math.floor(diffMin / 60);
  return `${diffHours} ч назад`;
}

export default function App() {

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [isMicListening, setIsMicListening] = useState(false);

 const [splashPhase, setSplashPhase] = useState<'visible' | 'hiding' | 'hidden'>('visible');

  useEffect(() => {
    const hideTimer = setTimeout(() => setSplashPhase('hiding'), 1600);
    const removeTimer = setTimeout(() => setSplashPhase('hidden'), 1950);
    return () => {
      clearTimeout(hideTimer);
      clearTimeout(removeTimer);
    };
  }, []);
  const { state, actions } = useDriverVM();

  return (
    <div className="phone-frame">
            {isHelpOpen && <HelpDrawer onClose={() => setIsHelpOpen(false)} />}
            {splashPhase !== 'hidden' && (
        <div className={`splash-screen ${splashPhase === 'hiding' ? 'fade-out' : ''}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                fontSize: 44,
                fontWeight: 800,
                color: '#050505',
                letterSpacing: '-0.04em',
                lineHeight: 1,
                fontFamily: "'Roboto', -apple-system, BlinkMacSystemFont, sans-serif",
              }}
            >
              driv
            </span>
            <div className="splash-logo-box" style={{ width: 64, height: 64, borderRadius: 18 }}>
              <svg width="64" height="64" viewBox="0 0 100 100" fill="none">
                <path
                  d="M -2 64 C 16 61, 37 52, 39 36 C 41 24, 23 22, 16 35 C 9 49, 20 71, 45 71 C 66 71, 84 53, 86 33 C 88 18, 66 15, 57 31 C 48 48, 61 75, 86 73 C 93 72, 98 69, 102 65"
                  stroke="#050505"
                  strokeWidth="10.8"
                  strokeLinecap="butt"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span
              style={{
                fontSize: 38,
                fontWeight: 800,
                color: '#050505',
                letterSpacing: '-0.03em',
                lineHeight: 1,
                whiteSpace: 'nowrap',
                fontFamily: "'Roboto', -apple-system, BlinkMacSystemFont, sans-serif",
              }}
            >
              с ИИ
            </span>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="#050505" style={{ flexShrink: 0 }}>
              <path d="M12 1C12.6 7.4 16.6 11.4 23 12C16.6 12.6 12.6 16.6 12 23C11.4 16.6 7.4 12.6 1 12C7.4 11.4 11.4 7.4 12 1Z" />
            </svg>
          </div>
          <div className="splash-spinner" />
        </div>
      )}
      <header className="header">
        <button className="icon-btn" onClick={() => setIsHelpOpen(true)} aria-label="Меню">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth="2.1" strokeLinecap="round">
            <line x1="4" y1="7" x2="20" y2="7" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="17" x2="20" y2="17" />
          </svg>
        </button>

        <div className={`status-segment ${!state.isOnline ? 'is-busy' : ''}`}>
          <button
            className={`seg-btn ${!state.isOnline ? 'active-busy' : ''}`}
            onClick={actions.setBusy}
          >
            Занят
          </button>
          <button
            className={`seg-btn ${state.isOnline ? 'active-free' : ''}`}
            onClick={actions.setFree}
          >
            Свободен
          </button>
        </div>

        <button className="icon-btn" onClick={actions.openSimulator} aria-label="Настройки">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </header>

      <div className="tabs-bar">
        {(['all', 'city', 'courier', 'corp'] as const).map((tabKey) => (
          <button
            key={tabKey}
            className={`tab ${state.activeTab === tabKey ? 'active' : ''}`}
            onClick={() => actions.setActiveTab(tabKey)}
          >
            {tabKey === 'all' && 'Все'}
            {tabKey === 'city' && 'Город'}
            {tabKey === 'courier' && 'Курьер'}
            {tabKey === 'corp' && 'Корп заказ'}
          </button>
        ))}

        <button
          className={`tab tab-ai ${state.aiActive ? 'ai-on' : ''}`}
          onClick={() => (state.isFilterOpen ? actions.closeFilter() : actions.openFilter())}
        >
          <span style={{ color: state.aiActive ? '#18181b' : '#2563eb' }}>✦</span>
          <span>ИИ</span>
        </button>


      </div>
      <div className="feed">
        {state.orders.map((order) => (
          <div key={order.id} className="order-card">
            <div className="passenger-col">
              <div className="avatar">
                <UserAvatarSvg />
              </div>
              <div className="client-name">{order.client}</div>
              <div className="rating">
                <span style={{ color: '#eab308' }}>★</span> {order.rating}{' '}
                <span style={{ color: '#71717a', fontWeight: 400 }}>({order.reviews})</span>
              </div>
              <div className="time-ago">{formatTimeAgo(order.createdAt, nowTick)}</div>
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
              {order.comment && <div className="comment-tag">{order.comment}</div>}
            </div>
            <span className="order-kebab">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <circle cx="8" cy="3" r="1.4" />
                <circle cx="8" cy="8" r="1.4" />
                <circle cx="8" cy="13" r="1.4" />
              </svg>
            </span>
          </div>
        ))}
      </div>

      {!state.isFilterOpen && (
        <div
          className={`floating-car-badge ${isMicListening ? 'listening' : ''}`}
          onClick={() => setIsMicListening((prev) => !prev)}
          aria-label="Голосовой помощник"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="2" width="6" height="11" rx="3" fill="#ffffff" />
            <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
            <line x1="12" y1="18" x2="12" y2="22" />
            <line x1="8" y1="22" x2="16" y2="22" />
          </svg>
        </div>
      )}

      <div className="bottom-dock">
        <div
          style={{
            background: 'linear-gradient(90deg, #b8f15c 0%, #9ce82c 100%)',
            padding: '9px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: 'linear-gradient(145deg, #115e26, #093b16)',
                boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.25), 0 2px 6px rgba(0,0,0,0.18)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                flexShrink: 0,
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="#ffffff">
                <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
              </svg>
              <svg
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="#b8f53d"
                style={{ position: 'absolute', top: 5, right: 5 }}
              >
                <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#18181b', lineHeight: 1.15 }}>
                ИИ-помощник
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#ffffff', lineHeight: 1.2, marginTop: 1 }}>
                Попробуй новинку первым
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsHelpOpen(true)}
            style={{
              background: '#1e241b',
              color: '#ffffff',
              border: 'none',
              borderRadius: 12,
              padding: '7px 12px',
              fontSize: 11,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <span style={{ textAlign: 'center', lineHeight: 1.15 }}>
              Узнать<br />подробности
            </span>
            <span style={{ color: '#a7f432', fontSize: 14, fontWeight: 800 }}>→</span>
          </button>
        </div>

        <nav className="nav-tabs">
          <button className="nav-item active">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none" />
              <line x1="9" y1="6" x2="20" y2="6" />
              <line x1="9" y1="12" x2="20" y2="12" />
              <line x1="9" y1="18" x2="20" y2="18" />
            </svg>
            <span>Лента заказов</span>
          </button>

          <button className="nav-item" onClick={actions.openSimulator}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="6" width="20" height="12" rx="2.5" />
              <circle cx="12" cy="12" r="2.5" />
              <circle cx="6" cy="12" r="0.8" fill="currentColor" />
              <circle cx="18" cy="12" r="0.8" fill="currentColor" />
            </svg>
            <span>Доходы</span>
          </button>

          <button className="nav-item">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            <span>Приоритет</span>
          </button>

          <button className="nav-item">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
              <path d="M3 7h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2h6" />
              <circle cx="16" cy="13" r="1" fill="currentColor" />
            </svg>
            <span>Оплата</span>
          </button>
        </nav>

      </div>
      {state.isFilterOpen && (
        <FilterOverlay
          minPrice={state.minPrice}
          customMinPrice={state.customMinPrice}
          maxPickupKm={state.maxPickupKm}
          maxTripKm={state.maxTripKm}
          priceStrategy={state.priceStrategy}
          priceCorrection={state.priceCorrection}
          unwantedWords={state.unwantedWords}
          onChangeMinPrice={actions.setMinPrice}
          onChangeCustomMinPrice={actions.setCustomMinPrice}
          onChangeMaxPickupKm={actions.setMaxPickupKm}
          onChangeMaxTripKm={actions.setMaxTripKm}
          onChangePriceStrategy={actions.setPriceStrategy}
          onChangePriceCorrection={actions.setPriceCorrection}
          onAddUnwantedWord={actions.addUnwantedWord}
          onRemoveUnwantedWord={actions.removeUnwantedWord}
          onClearUnwantedWords={actions.clearUnwantedWords}
          onActivateAi={actions.activateAi}
        />
      )}

      {state.activeOrder && (
        <TripSheets
          stage={state.screenStage}
          order={state.activeOrder}
          agreedPrice={state.agreedPrice}
          showCustomOfferInput={state.showCustomOfferInput}
          manualOfferPrice={state.manualOfferPrice}
          onAcceptOffer={actions.acceptOffer}
          onToggleCustomOffer={actions.toggleCustomOffer}
          onChangeManualOfferPrice={actions.setManualOfferPrice}
          onDismissAttention={actions.dismissAttention}
          onCancelTrip={actions.cancelTrip}
          onConfirmArrived={actions.confirmArrived}
          onStartTrip={actions.startTrip}
          onFinishTrip={actions.finishTrip}
        />
      )}

      {state.showSimulator && (
        <SimulatorModal
          backendConnected={state.backendConnected}
          simRunning={state.simRunning}
          logs={state.logs}
          onClose={actions.closeSimulator}
          onTriggerOrder={actions.triggerMockOrder}
          onToggleSocketSim={actions.toggleSocketSim}
        />
      )}
    </div>
  );
}

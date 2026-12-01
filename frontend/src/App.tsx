import { useDriverVM } from './viewmodels/useDriverVM';
import { FilterOverlay } from './views/FilterOverlay';
import { SimulatorModal } from './views/SimulatorModal';
import { TripSheets } from './views/TripSheets';
import { UserAvatarSvg } from './views/YakutskMap';

export default function App() {
  const { state, actions } = useDriverVM();

  return (
    <div className="phone-frame">
      <header className="header">
        <button className="icon-btn" onClick={actions.openSimulator}>☰</button>

        <div className="status-segment">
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

        <button className="icon-btn" onClick={actions.openSimulator}>⚙️</button>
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

        <button className={`tab tab-ai ${state.aiActive ? 'ai-on' : ''}`} onClick={actions.openFilter}>
          <span>{state.aiActive ? '✦ ИИ' : '+ ИИ'}</span>
        </button>
      </div>

      <div className="feed">
        {state.orders.map((order) => (
          <div key={order.id} className="order-card">
            <div className="passenger-col">
              <div className="avatar">
                <UserAvatarSvg />
              </div>
              <div className="rating">
                <span style={{ color: '#f59e0b' }}>★</span> {order.rating}{' '}
                <span style={{ color: '#8e959e', fontWeight: 400 }}>({order.reviews})</span>
              </div>
              <div className="time-ago">Только что</div>
            </div>

            <div className="order-info">
              <div className="addr-from">{order.fromAddr}</div>
              <div className="addr-to">{order.toAddr}</div>
              <div className="price-row">
                <span className="price-tag">{order.passengerPrice} ₽</span>
                <span className="dist-tag">{order.pickupDistText}</span>
                <span className="pay-badge">{order.payment}</span>
              </div>
              {order.comment && <div className="comment-tag">{order.comment}</div>}
            </div>
            <span style={{ color: '#a1a1aa', fontSize: 16, paddingLeft: 4 }}>⋮</span>
          </div>
        ))}
      </div>

      <div className="floating-car-badge" onClick={actions.openSimulator} style={{ cursor: 'pointer' }}>
        <span style={{ fontSize: 9, lineHeight: 1 }}>0/6</span>
        <span style={{ fontSize: 14, lineHeight: 1.1 }}>🚘</span>
      </div>

      <div className="bottom-dock">
        <div
          style={{
            background: 'linear-gradient(90deg, #8be024, #b6f336)',
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span style={{ fontSize: 22 }}>🚖</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#18181b' }}>6000₽ от партнёра</div>
            <div style={{ fontSize: 10, color: '#27272a' }}>и 10000 бонусов ежемесячно</div>
          </div>
        </div>

        <nav className="nav-tabs">
          <button className="nav-item active">
            <span style={{ fontSize: 16 }}>☰</span>
            <span>Лента заказов</span>
          </button>
          <button className="nav-item" onClick={actions.openSimulator}>
            <span style={{ fontSize: 16 }}>💼</span>
            <span>Доходы ({state.earnings}₽)</span>
          </button>
          <button className="nav-item">
            <span style={{ fontSize: 16 }}>☆</span>
            <span>Приоритет</span>
          </button>
          <button className="nav-item">
            <span style={{ fontSize: 16 }}>💳</span>
            <span>Оплата</span>
          </button>
        </nav>
      </div>

      {state.screenStage === 'feed' && !state.isFilterOpen && !state.showSimulator && (
        <div
          style={{
            position: 'absolute',
            bottom: 72,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0 16px',
            pointerEvents: 'none',
            zIndex: 20,
          }}
        >
          <div
            style={{
              fontSize: 12,
              color: '#3f3f46',
              maxWidth: 200,
              background: 'rgba(255,255,255,0.9)',
              padding: '6px 10px',
              borderRadius: 12,
              boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
            }}
          >
            {state.lastTranscript ? `Вы: «${state.lastTranscript}»` : 'Скажите: «Доҕор, поехали»'}
          </div>
          <button
            onClick={actions.toggleMic}
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              border: 'none',
              background: state.recording ? '#dc2626' : '#8be024',
              color: '#fff',
              fontSize: 13,
              fontWeight: 800,
              boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
              cursor: 'pointer',
            }}
          >
            {state.recording ? '⏹' : '🎙'}
          </button>
        </div>
      )}

      {state.isFilterOpen && (
        <FilterOverlay
          isOnline={state.isOnline}
          minPrice={state.minPrice}
          customMinPrice={state.customMinPrice}
          maxPickupKm={state.maxPickupKm}
          maxTripKm={state.maxTripKm}
          priceStrategy={state.priceStrategy}
          priceCorrection={state.priceCorrection}
          onClose={actions.closeFilter}
          onChangeMinPrice={actions.setMinPrice}
          onChangeCustomMinPrice={actions.setCustomMinPrice}
          onChangeMaxPickupKm={actions.setMaxPickupKm}
          onChangeMaxTripKm={actions.setMaxTripKm}
          onChangePriceStrategy={actions.setPriceStrategy}
          onChangePriceCorrection={actions.setPriceCorrection}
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
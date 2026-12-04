interface BottomDockProps {
  onOpenFilter: () => void;
  onOpenSimulator: () => void;
}

export function BottomDock({
  onOpenFilter,
  onOpenSimulator,
}: BottomDockProps) {
  return (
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
              boxShadow:
                'inset 0 1px 1px rgba(255,255,255,0.25), 0 2px 6px rgba(0,0,0,0.18)',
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
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: '#18181b',
                lineHeight: 1.15,
              }}
            >
              ИИ-помощник
            </div>

            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: '#ffffff',
                lineHeight: 1.2,
                marginTop: 1,
              }}
            >
              Попробуй новинку первым
            </div>
          </div>
        </div>

        <button
          onClick={onOpenFilter}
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
            Узнать
            <br />
            подробности
          </span>

          <span style={{ color: '#a7f432', fontSize: 14, fontWeight: 800 }}>
            →
          </span>
        </button>
      </div>

      <nav className="nav-tabs">
        <button className="nav-item active">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          >
            <circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none" />
            <line x1="9" y1="6" x2="20" y2="6" />
            <line x1="9" y1="12" x2="20" y2="12" />
            <line x1="9" y1="18" x2="20" y2="18" />
          </svg>
          <span>Лента заказов</span>
        </button>

        <button className="nav-item" onClick={onOpenSimulator}>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="2" y="6" width="20" height="12" rx="2.5" />
            <circle cx="12" cy="12" r="2.5" />
            <circle cx="6" cy="12" r="0.8" fill="currentColor" />
            <circle cx="18" cy="12" r="0.8" fill="currentColor" />
          </svg>
          <span>Доходы</span>
        </button>

        <button className="nav-item">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          <span>Приоритет</span>
        </button>

        <button className="nav-item">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
            <path d="M3 7h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2h6" />
            <circle cx="16" cy="13" r="1" fill="currentColor" />
          </svg>
          <span>Оплата</span>
        </button>
      </nav>
    </div>
  );
}
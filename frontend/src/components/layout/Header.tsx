interface HeaderProps {
  isOnline: boolean;
  currentVoice: string;
  onOpenSimulator: () => void;
  onSetBusy: () => void;
  onSetFree: () => void;
}

export function Header({
  isOnline,
  currentVoice,
  onOpenSimulator,
  onSetBusy,
  onSetFree,
}: HeaderProps) {
  return (
    <header className="header">
      <button
        className="icon-btn"
        onClick={onOpenSimulator}
        aria-label="Меню"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#18181b"
          strokeWidth="2.1"
          strokeLinecap="round"
        >
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </svg>
      </button>

      <div className={`status-segment ${!isOnline ? 'is-busy' : ''}`}>
        <button
          className={`seg-btn ${!isOnline ? 'active-busy' : ''}`}
          onClick={onSetBusy}
        >
          Занят
        </button>

        <button
          className={`seg-btn ${isOnline ? 'active-free' : ''}`}
          onClick={onSetFree}
        >
          Свободен
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div
          style={{
            fontSize: 10,
            color: '#71717a',
            background: '#f4f4f5',
            padding: '4px 8px',
            borderRadius: 8,
            textTransform: 'capitalize',
            fontWeight: 600,
          }}
        >
          🎙 {currentVoice}
        </div>

        <button
          className="icon-btn"
          onClick={onOpenSimulator}
          aria-label="Настройки"
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#18181b"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
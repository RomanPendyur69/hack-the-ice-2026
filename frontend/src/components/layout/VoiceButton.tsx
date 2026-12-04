
interface VoiceButtonProps {
  recording: boolean;
  onClick: () => void;
}

export function VoiceButton({
  recording,
  onClick,
}: VoiceButtonProps) {
  return (
    <button
      type="button"
      className={`floating-car-badge ${recording ? 'listening' : ''}`}
      onClick={onClick}
      aria-label="Голосовой помощник"
      aria-pressed={recording}
      title={
        recording
          ? 'Нажмите, чтобы остановить запись'
          : 'Нажмите, чтобы дать команду'
      }
      style={{
        border: 'none',
        cursor: 'pointer',
      }}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect
          x="9"
          y="2"
          width="6"
          height="11"
          rx="3"
          fill="#ffffff"
        />
        <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
        <line x1="12" y1="18" x2="12" y2="22" />
        <line x1="8" y1="22" x2="16" y2="22" />
      </svg>
    </button>
  );
}

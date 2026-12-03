import { useState, useRef } from 'react';

interface FilterOverlayProps {
  minPrice: number | 'custom';
  customMinPrice: string;
  maxPickupKm: number;
  maxTripKm: number;
  priceStrategy: 'drivee' | 'passenger';
  priceCorrection: string;
  unwantedWords: string[];
  onChangeMinPrice: (val: number | 'custom') => void;
  onChangeCustomMinPrice: (val: string) => void;
  onChangeMaxPickupKm: (val: number) => void;
  onChangeMaxTripKm: (val: number) => void;
  onChangePriceStrategy: (val: 'drivee' | 'passenger') => void;
  onChangePriceCorrection: (val: string) => void;
  onAddUnwantedWord: (word: string) => void;
  onRemoveUnwantedWord: (word: string) => void;
  onClearUnwantedWords: () => void;
  onActivateAi: () => void;
}

export function FilterOverlay(props: FilterOverlayProps) {
  const [customCorrection, setCustomCorrection] = useState('');
  const [isUnwantedOpen, setIsUnwantedOpen] = useState(false);
  const minPriceInputRef = useRef<HTMLInputElement>(null);
  const correctionInputRef = useRef<HTMLInputElement>(null);

  const [newWord, setNewWord] = useState('');

  if (isUnwantedOpen) {
    return (
      <div className="unwanted-screen">
        <div className="unwanted-header">
          <button
            className="back-arrow-btn"
            style={{ padding: 0, display: 'inline-flex', alignItems: 'center' }}
            onClick={() => setIsUnwantedOpen(false)}
            aria-label="Назад"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#383d42" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="11 6 5 12 11 18" />
            </svg>
          </button>
          <h2 style={{ fontSize: 21, fontWeight: 500, color: '#383d42', letterSpacing: '-0.01em', lineHeight: 1, margin: 0 }}>
            Нежелательные заказы
          </h2>
        </div>

        <div className="unwanted-tags-wrap">
          {props.unwantedWords.map((word) => (
            <button
              key={word}
              className="stop-tag-chip"
              onClick={() => props.onRemoveUnwantedWord(word)}
            >
              <span>{word}</span>
              <span className="x-mark">✕</span>
            </button>
          ))}
        </div>

        {props.unwantedWords.length > 0 && (
          <button className="clear-all-btn" onClick={props.onClearUnwantedWords}>
            Очистить все
          </button>
        )}

        <form
          className="unwanted-input-box"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newWord.trim()) return;
            props.onAddUnwantedWord(newWord);
            setNewWord('');
          }}
        >
          <input
            type="text"
            placeholder="Введите текст..."
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
          />
          <button type="submit" className="unwanted-send-btn" aria-label="Добавить">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 6 15 12 9 18" />
            </svg>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="ai-right-drawer">
      <div className="settings-title-banner">Настройки</div>

      <div>
        <div className="filter-section-title">Минимальная цена, ₽</div>
        <div className="filter-pills-row">
          <button
            className={`pill-btn ${props.minPrice === 0 ? 'active' : ''}`}
            onClick={() => props.onChangeMinPrice(0)}
          >
            Любая
          </button>
          <div className={`custom-split-box ${props.minPrice === 'custom' ? 'active' : ''}`}>
            <button
              className="custom-split-btn"
              onClick={() => {
                props.onChangeMinPrice('custom');
                minPriceInputRef.current?.focus();
              }}
            >
              Своя
            </button>
            <input
              ref={minPriceInputRef}
              type="number"
              value={props.minPrice === 'custom' ? props.customMinPrice : ''}
              onFocus={() => props.onChangeMinPrice('custom')}
              onChange={(e) => {
                props.onChangeMinPrice('custom');
                props.onChangeCustomMinPrice(e.target.value);
              }}
              className="custom-split-input"
            />
          </div>
        </div>
      </div>

      <div style={{ marginTop: 10 }}>
        <div className="filter-section-title">Расстояние до подачи</div>
        <div className="filter-pills-row">
          {[
            { label: 'Любое', val: 999 },
            { label: '1 км', val: 1 },
            { label: '3 км', val: 3 },
            { label: '5 км', val: 5 },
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

      <div style={{ marginTop: 10 }}>
        <div className="filter-section-title">Расстояние поездки</div>
        <div className="filter-pills-row">
          {[
            { label: 'Любое', val: 999 },
            { label: 'До 3 км', val: 3 },
            { label: 'До 5 км', val: 5 },
            { label: 'До 10 км', val: 10 },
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

      <div style={{ marginTop: 10 }}>
        <div className="filter-section-title">Как предложить цену</div>
        <div className="filter-pills-row">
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

      <div style={{ marginTop: 10 }}>
        <div className="filter-section-title">Корректировка, %</div>
        <div className="filter-pills-row">
          <button
            className={`pill-btn ${props.priceCorrection === 'Нет' ? 'active' : ''}`}
            onClick={() => props.onChangePriceCorrection('Нет')}
          >
            Нет
          </button>
          <div className={`custom-split-box ${props.priceCorrection === 'Своя' ? 'active' : ''}`}>
            <button
              className="custom-split-btn"
              onClick={() => {
                props.onChangePriceCorrection('Своя');
                correctionInputRef.current?.focus();
              }}
            >
              Своя
            </button>
            <input
              ref={correctionInputRef}
              type="text"
              value={props.priceCorrection === 'Своя' && customCorrection ? `${customCorrection}%` : ''}
              onFocus={(e) => {
                props.onChangePriceCorrection('Своя');
                const input = e.currentTarget;
                requestAnimationFrame(() => {
                  if (input.value.endsWith('%')) {
                    const pos = input.value.length - 1;
                    input.setSelectionRange(pos, pos);
                  }
                });
              }}
              onClick={(e) => {
                const input = e.currentTarget;
                if (input.value.endsWith('%') && input.selectionStart === input.value.length) {
                  const pos = input.value.length - 1;
                  input.setSelectionRange(pos, pos);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && customCorrection) {
                  const input = e.currentTarget;
                  if (input.selectionStart === input.value.length && input.selectionEnd === input.value.length) {
                    e.preventDefault();
                    const next = customCorrection.slice(0, -1);
                    setCustomCorrection(next === '+' || next === '-' ? '' : next);
                  }
                }
              }}
              onChange={(e) => {
                props.onChangePriceCorrection('Своя');
                const input = e.currentTarget;
                let raw = input.value.replace(/%/g, '').replace(/[^0-9+-]/g, '');
                if (raw === '' || raw === '+') {
                  setCustomCorrection('');
                  return;
                }
                if (raw === '-') {
                  if (customCorrection.length > 1) {
                    setCustomCorrection('');
                  } else {
                    setCustomCorrection('-');
                    requestAnimationFrame(() => input.setSelectionRange(1, 1));
                  }
                  return;
                }
                const sign = raw.startsWith('-') ? '-' : '+';
                const digits = raw.replace(/[+-]/g, '');
                const formatted = digits ? `${sign}${digits}` : '';
                setCustomCorrection(formatted);
                requestAnimationFrame(() => {
                  input.setSelectionRange(formatted.length, formatted.length);
                });
              }}
              className="custom-split-input"
            />
          </div>
        </div>
      </div>

      <button
        className={`unwanted-btn ${props.unwantedWords.length > 0 ? 'has-words' : ''}`}
        onClick={() => setIsUnwantedOpen(true)}
      >
        Нежелательные заказы
      </button>

      <button className="go-ai-btn" onClick={props.onActivateAi}>
        <span>Поехать с ИИ</span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="#2f353b">
          <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
        </svg>
      </button>
    </div>
  );
}

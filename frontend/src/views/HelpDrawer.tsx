import { useState } from 'react';

interface HelpDrawerProps {
  onClose: () => void;
}

export function HelpDrawer({ onClose }: HelpDrawerProps) {
  const [showAiGuide, setShowAiGuide] = useState(false);

  const items = [
    'Как работать с ИИ',
    'Поездки',
    'Курьерская доставка',
    'Аккаунт',
    'Проблема в работе приложения',
    'Проблема с заказом',
    'Часто задаваемые вопросы',
  ];

  return (
    <div className="help-drawer">
      <div className="help-header">
        <button className="help-menu-btn" onClick={onClose} aria-label="Закрыть помощь">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth="2.1" strokeLinecap="round">
            <line x1="4" y1="7" x2="20" y2="7" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="17" x2="20" y2="17" />
          </svg>
        </button>
        <div className="help-header-title">Помощь</div>
      </div>

      {showAiGuide ? (
        <div className="help-guide-view">
          <div className="help-guide-top">
            <button className="help-back-pill" onClick={() => setShowAiGuide(false)}>
              Назад
            </button>
            <div className="help-guide-heading">Как работать с ИИ</div>
          </div>

          <div className="help-guide-card">
            <p className="help-guide-intro">
              ИИ-помощник помогает находить выгодные заказы и предлагать цену без отвлечения от дороги. Настройте критерии один раз перед выездом.
            </p>

            <ol className="help-guide-steps">
              <li>
                <strong>Настройте фильтры:</strong> нажмите кнопку <strong>+ ИИ</strong> или баннер <strong>ИИ-помощник</strong>, выберите минимальную цену, расстояние до подачи и поездки.
              </li>
              <li>
                <strong>Задайте стратегию цены:</strong> выберите предложение по рекомендации Drivee или по цене пассажира и при необходимости укажите корректировку в процентах.
              </li>
              <li>
                <strong>Исключите лишние заказы:</strong> откройте раздел <strong>Нежелательные заказы</strong> и добавьте стоп-слова, чтобы помощник автоматически пропускал неподходящие заявки.
              </li>
              <li>
                <strong>Запустите работу:</strong> нажмите <strong>Поехать с ИИ</strong> — статус переключится на <strong>Свободен</strong>, а кнопка станет зелёной.
              </li>
              <li>
                <strong>Работайте без взгляда на экран:</strong> подходящие заказы без комментариев помощник озвучит и предложит цену сам. Если в заказе есть комментарий пассажира, откроется шторка быстрого выбора цены.
              </li>
              <li>
                <strong>Управляйте голосом:</strong> нажмите зелёную кнопку микрофона и используйте команды («Бери», «Предложи 400», «Пропусти», «Сколько я сегодня заработал?»).
              </li>
              <li>
                <strong>Остановка ИИ:</strong> чтобы отключить автоподбор, нажмите на активную кнопку <strong>✦ ИИ</strong> в верхней панели или переведите статус в <strong>Занят</strong>.
              </li>
            </ol>
          </div>
        </div>
      ) : (
        <>
          <div className="help-list">
            {items.map((title) => (
              <div
                key={title}
                className="help-row"
                onClick={() => {
                  if (title === 'Как работать с ИИ') {
                    setShowAiGuide(true);
                  }
                }}
              >
                <span>{title}</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 6 15 12 9 18" />
                </svg>
              </div>
            ))}
          </div>

          <div className="help-support-title">Служба поддержки</div>

          <div className="help-list">
            <div className="help-support-row">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                <line x1="8" y1="9" x2="16" y2="9" />
                <line x1="8" y1="13" x2="13" y2="13" />
              </svg>
              <span>Чат</span>
            </div>

            <div className="help-support-row">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <polyline points="3 7 12 13 21 7" />
              </svg>
              <span>Электронная почта</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

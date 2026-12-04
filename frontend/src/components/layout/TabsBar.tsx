import type { Tab } from '../../models/order.model';

interface TabsBarProps {
  activeTab: Tab;
  aiActive: boolean;
  onChangeTab: (tab: Tab) => void;
  onToggleFilter: () => void;
}

export function TabsBar({
  activeTab,
  aiActive,
  onChangeTab,
  onToggleFilter,
}: TabsBarProps) {
  const tabs: { key: Tab; label: string }[] = [
    { key: 'all', label: 'Все' },
    { key: 'city', label: 'Город' },
    { key: 'courier', label: 'Курьер' },
    { key: 'corp', label: 'Корп заказ' },
  ];

  return (
    <div className="tabs-bar">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          className={`tab ${activeTab === tab.key ? 'active' : ''}`}
          onClick={() => onChangeTab(tab.key)}
        >
          {tab.label}
        </button>
      ))}

      <button
        className={`tab tab-ai ${aiActive ? 'ai-on' : ''}`}
        onClick={onToggleFilter}
      >
        <span style={{ color: aiActive ? '#18181b' : '#2563eb' }}>✦</span>
        <span>ИИ</span>
      </button>
    </div>
  );
}
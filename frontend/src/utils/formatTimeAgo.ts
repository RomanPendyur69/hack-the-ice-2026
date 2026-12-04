
export function formatTimeAgo(
  createdAt: number,
  now: number
): string {
  const diffSec = Math.max(
    0,
    Math.floor((now - createdAt) / 1000)
  );

  if (diffSec < 60) {
    return 'Только что';
  }

  const diffMin = Math.floor(diffSec / 60);

  if (diffMin < 60) {
    return `${diffMin} мин назад`;
  }

  const diffHours = Math.floor(diffMin / 60);

  if (diffHours < 24) {
    return `${diffHours} ч назад`;
  }

  const diffDays = Math.floor(diffHours / 24);

  return `${diffDays} дн назад`;
}

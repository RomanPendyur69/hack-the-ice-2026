const getToken = () => localStorage.getItem('jwt_token') || '';

async function req<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const api = {
  // Авто-вход под тестовым водителем
  login: async () => {
    const data = await req<{ token?: string; access_token?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'driver@test.ru', password: '123456' }),
    });
    const token = data.token || data.access_token || '';
    if (token) localStorage.setItem('jwt_token', token);
    return token;
  },

  // Чат с ИИ (уже работает на бэке!)
  sendChat: (message: string, conversationId?: number) =>
    req<{ response: string; conversationId?: number; actions?: any[] }>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message, conversationId }),
    }),

  // Голос через multipart/form-data (поле "audio" = webm)
  sendVoice: async (audioBlob: Blob) => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'command.webm');

    const res = await fetch('/assistant/voice', {
      method: 'POST',
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
      body: formData,
    });
    if (!res.ok) throw new Error(`Voice HTTP ${res.status}`);
    return res.json();
  },

  // Запуск симуляции (18 заказов из CSV)
  startSimulation: (driverId = 1, intervalMs = 3000) =>
    req('/simulation/start', {
      method: 'POST',
      body: JSON.stringify({ driverId, intervalMs }),
    }),

  stopSimulation: () => req('/simulation/stop', { method: 'POST' }),
};

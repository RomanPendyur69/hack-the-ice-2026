const getToken = () => localStorage.getItem('jwt_token') || '';

export function fmtRealTs(d = new Date()): string {
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}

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

export const apiService = {
  login: async () => {
    const data = await req<{ token?: string; access_token?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'driver@test.ru', password: '123456' }),
    });
    const token = data.token || data.access_token || '';
    if (token) localStorage.setItem('jwt_token', token);
    return token;
  },
  sendChat: (message: string, conversationId?: number) =>
    req<{ response: string; conversationId?: number; actions?: unknown[] }>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message, conversationId }),
    }),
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
  synthesize: async (text: string, voice?: string): Promise<Blob> => {
    const res = await fetch('/assistant/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      },
      body: JSON.stringify({ text, voice }),
    });
    if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
    return res.blob();
  },
  logPhrase: (p: {
    speaker: 'assistant' | 'driver';
    order_id?: string;
    action: string;
    bid?: string;
    text: string;
    real_ts: string;
  }) => req<{ ok: boolean }>('/logs/phrase', {
    method: 'POST',
    body: JSON.stringify(p),
  }).catch(() => ({ ok: false })),
  startSimulation: (driverId = 1, intervalMs = 10000) =>
    req('/simulation/start', {
      method: 'POST',
      body: JSON.stringify({ driverId, intervalMs }),
    }),
  startCasePlayback: (caseDir = '') =>
    req('/simulation/start', {
      method: 'POST',
      body: JSON.stringify({ caseDir }),
    }),
  stopSimulation: () => req('/simulation/stop', { method: 'POST' }),
};
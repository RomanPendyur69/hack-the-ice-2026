import { apiService, fmtRealTs } from './api.service';

export interface SpeechMeta {
  order_id?: string;
  action: 'announce' | 'recommend' | 'info';
  bid?: string;
}

type Listener = (speaking: boolean) => void;
const listeners = new Set<Listener>();
let currentAudio: HTMLAudioElement | null = null;
let speaking = false;
const cache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

export const FIXED_PHRASES = [
  'Взял.', 'Пропускаем.', 'Едем к пассажиру.', 'На месте.',
  'Поездка начата.', 'Поездка отменена.', 'Завершена.',
  'Готов к работе.', 'Понял, статус занят.', 'Привет! Слушаю.',
];

function notify(value: boolean) {
  speaking = value;
  listeners.forEach((l) => { try { l(value); } catch {} });
}

export function subscribeAssistantVoice(listener: Listener): () => void {
  listeners.add(listener);
  listener(speaking);
  return () => { listeners.delete(listener); };
}

function report(text: string, meta?: SpeechMeta) {
  void apiService.logPhrase({
    speaker: 'assistant', text,
    real_ts: fmtRealTs(),
    order_id: meta?.order_id,
    action: meta?.action || 'info',
    bid: meta?.bid,
  }).catch(() => {});
}

async function getAudioUrl(text: string, voice?: string): Promise<string> {
  const key = `${voice || 'default'}::${text}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const p = pending.get(key);
  if (p) return p;
  const req = (async () => {
    const blob = await apiService.synthesize(text, voice);
    if (!(blob instanceof Blob) || blob.size === 0) throw new Error('empty');
    const url = URL.createObjectURL(blob);
    cache.set(key, url);
    return url;
  })();
  pending.set(key, req);
  try { return await req; } finally { pending.delete(key); }
}

export function warmupPhrases(voice?: string): void {
  void (async () => {
    for (const p of FIXED_PHRASES) {
      try { await getAudioUrl(p, voice); } catch {}
    }
  })();
}

export function playAssistantVoice(
  text: string,
  voice?: string,
  meta?: SpeechMeta,
): Promise<void> {
  const clean = (text || '').trim();
  if (!clean) return Promise.resolve();
  return getAudioUrl(clean, voice).then((url) => {
    if (currentAudio) { currentAudio.pause(); currentAudio = null; }
    return new Promise<void>((resolve) => {
      const audio = new Audio(url);
      currentAudio = audio;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        if (currentAudio === audio) currentAudio = null;
        notify(false);
        resolve();
      };
      audio.onplay = () => { notify(true); if (meta) report(clean, meta); };
      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
      setTimeout(finish, 10000);
    });
  }).catch(() => {});
}

export function stopAssistantVoice(): void {
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  notify(false);
}
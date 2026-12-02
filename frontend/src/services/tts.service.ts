import { apiService } from './api.service';

let currentAudio: HTMLAudioElement | null = null;

function stopCurrent() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function speakBrowserFallback(text: string) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ru-RU';
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
}

/** Живой голос SpeechKit TTS через бэк; фолбэк — браузерный синтез. */
export async function playAssistantVoice(text: string, voice?: string): Promise<void> {
  stopCurrent();
  if (!text) return;

  try {
    const blob = await apiService.synthesize(text, voice);
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;

    await new Promise<void>((resolve, reject) => {
      audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
      audio.onerror = () => { URL.revokeObjectURL(url); reject(new Error('audio play failed')); };
      audio.play().catch(reject);
    });
  } catch {
    speakBrowserFallback(text);
  }
}

export function stopAssistantVoice() {
  stopCurrent();
}
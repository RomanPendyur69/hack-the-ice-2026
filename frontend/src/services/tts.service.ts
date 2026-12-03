import { apiService } from './api.service';

let currentAudio: HTMLAudioElement | null = null;

function stopCurrent() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function speakBrowserFallback(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      resolve();
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU';
    u.rate = 1.05;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
    setTimeout(() => resolve(), 3000);
  });
}

export async function playAssistantVoice(text: string, voice?: string): Promise<void> {
  stopCurrent();
  if (!text) return;

  try {
    const blob = await apiService.synthesize(text, voice);
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;

    await new Promise<void>((resolve) => {
      audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
      audio.onerror = () => { URL.revokeObjectURL(url); resolve(); };
      audio.play().catch(() => resolve());
      setTimeout(() => resolve(), 5000);
    });
  } catch {
    await speakBrowserFallback(text);
  }
}

export function stopAssistantVoice() {
  stopCurrent();
}
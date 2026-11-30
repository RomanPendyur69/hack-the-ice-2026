export function playAssistantAudio(text: string, audioBase64?: string) {
  window.speechSynthesis?.cancel();

  if (audioBase64) {
    const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
    audio.play().catch(() => speakFallback(text));
    return;
  }
  speakFallback(text);
}

function speakFallback(text: string) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ru-RU';
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result.split(','));
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

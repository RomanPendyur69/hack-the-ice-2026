import { useCallback } from 'react';
import { apiService, fmtRealTs } from '../../services/api.service';
import { playAssistantVoice } from '../../services/tts.service';
import type { VoiceTextHandlerOptions, VoiceFallbackResult } from './voice.types';

// Простой парсер чисел из текста (для команд типа "предложи 400")
function extractNumber(text: string): number | null {
  const match = text.match(/\d+/);
  return match ? parseInt(match[0], 10) : null;
}

export function useVoiceTextHandler({
  addLog,
  onRecognized,
  currentVoiceRef,
  onVoiceChanged,
  commandOrderIdRef,
  speechEndRef,
  cleanup,
}: VoiceTextHandlerOptions) {
  const handleText = useCallback(
    async (text: string, viaFallback: boolean, fallbackResult?: VoiceFallbackResult) => {
      const recognized = (text || '').trim();
      if (!recognized) {
        cleanup();
        return;
      }

      addLog(`Распознано: «${recognized}»`);
      const handledLocally = onRecognized(recognized);

      // Логируем фразу водителя. real_ts = момент окончания распознавания (speechEndRef)
      // Если команда содержала ставку, пытаемся её извлечь
      const lowerText = recognized.toLowerCase();
      let bid = '';
      if (lowerText.includes('предложи') || lowerText.includes('ставка') || lowerText.includes('торг')) {
        const num = extractNumber(recognized);
        if (num) bid = String(num);
      }

      void apiService.logPhrase({
        speaker: 'driver',
        action: 'command',
        text: recognized,
        real_ts: speechEndRef.current || fmtRealTs(),
        order_id: commandOrderIdRef?.current,
        bid,
      }).catch((error) => { console.warn('[VOICE] Driver phrase logging failed:', error); });

      cleanup();

      if (handledLocally) {
        addLog('Команда обработана локально');
        return;
      }

      // Fallback на ИИ, если локально не обработано
      try {
        let response = '';
        let voice = currentVoiceRef?.current;
        if (viaFallback && fallbackResult) {
          response = fallbackResult.response || '';
          if (fallbackResult.voiceChanged && fallbackResult.voice) {
            voice = fallbackResult.voice;
            if (currentVoiceRef) currentVoiceRef.current = voice;
            onVoiceChanged?.(voice);
          }
        } else {
          const result = await apiService.sendChat(recognized);
          response = result.response || '';
        }

        if (response) {
          addLog(`ИИ: ${response}`);
          await playAssistantVoice(response, voice);
        }
      } catch (error: any) {
        addLog(`Ошибка: ${error.message}`);
      }
    },
    [addLog, onRecognized, currentVoiceRef, onVoiceChanged, commandOrderIdRef, speechEndRef, cleanup]
  );

  return { handleText };
}
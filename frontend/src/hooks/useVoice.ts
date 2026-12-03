import { useRef, useState, useCallback } from 'react';
import { apiService } from '../services/api.service';
import { playAssistantVoice } from '../services/tts.service';

interface VoiceResult {
  recognizedText?: string;
  response?: string;
  error?: string;
  actions?: unknown[];
  voice?: string;
  voiceChanged?: boolean;
}

interface UseVoiceOptions {
  addLog: (msg: string, score?: number) => void;
  onRecognized: (text: string) => boolean;
  currentVoiceRef?: React.MutableRefObject<string>;
  onVoiceChanged?: (newVoice: string) => void;
}

export function useVoice({ addLog, onRecognized, currentVoiceRef, onVoiceChanged }: UseVoiceOptions) {
  const [recording, setRecording] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);

  const toggleMic = useCallback(async () => {
    if (recording) {
      if (autoStopTimerRef.current) {
        window.clearTimeout(autoStopTimerRef.current);
        autoStopTimerRef.current = null;
      }
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        addLog('Отправка голосовой команды...');

        try {
          const result: VoiceResult = await apiService.sendVoice(audioBlob);

          if (result.error) {
            addLog(`Ошибка: ${result.error}`);
            return;
          }

          const recognized = result.recognizedText || '';
          const response = result.response || '';

          setLastTranscript(recognized);

          if (!recognized) {
            addLog('Пустой результат STT');
            return;
          }

          addLog(`Распознано: «${recognized}»`);

          const handledLocally = onRecognized(recognized);

          if (handledLocally) {
            addLog('Команда обработана локально');
            return;
          }

          if (result.voiceChanged && result.voice) {
            const newVoice = result.voice;
            if (currentVoiceRef) {
              currentVoiceRef.current = newVoice;
            }
            onVoiceChanged?.(newVoice);
            addLog(`Голос переключён на ${newVoice}`);
            if (response) {
              addLog(`ИИ: ${response}`);
              await playAssistantVoice(response, newVoice);
            }
          } else if (response) {
            addLog(`ИИ: ${response}`);
            const voice = currentVoiceRef ? currentVoiceRef.current : 'ermil';

            const responseUpper = response.toUpperCase();

            if (responseUpper.includes('НАЧАТЬ ПОЕЗДКУ')) {
              addLog('GPT команда: Начать поездку');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'start_trip' }));
            } else if (responseUpper.includes('Я НА МЕСТЕ')) {
              addLog('GPT команда: Я на месте');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'arrived' }));
            } else if (responseUpper.includes('ЗАВЕРШИТЬ ПОЕЗДКУ')) {
              addLog('GPT команда: Завершить поездку');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'finish_trip' }));
            } else if (responseUpper.includes('ОТМЕНИТЬ ПОЕЗДКУ')) {
              addLog('GPT команда: Отменить поездку');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'cancel_trip' }));
            } else if (responseUpper.includes('ПОЗВОНИТЬ КЛИЕНТУ')) {
              addLog('GPT команда: Позвонить клиенту');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'call_client' }));
            } else if (responseUpper.includes('ОТКРЫТЬ НАВИГАТОР')) {
              addLog('GPT команда: Открыть навигатор');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'open_navigation' }));
            } else if (responseUpper.includes('НАЧАТЬ СИМУЛЯЦИЮ') || responseUpper.includes('СИМУЛЯЦИЯ НАЧАТА') || responseUpper.includes('ЗАПУСТИТЬ СИМУЛЯЦИЮ')) {
              addLog('GPT команда: Начать симуляцию');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'start_simulation' }));
            } else if (responseUpper.includes('ОСТАНОВИТЬ СИМУЛЯЦИЮ') || responseUpper.includes('СИМУЛЯЦИЯ ОСТАНОВЛЕНА') || responseUpper.includes('ПРЕКРАТИТЬ СИМУЛЯЦИЮ')) {
              addLog('GPT команда: Остановить симуляцию');
              window.dispatchEvent(new CustomEvent('gpt-command', { detail: 'stop_simulation' }));
            }

            await playAssistantVoice(response, voice);
          }

          if (result.actions && result.actions.length > 0) {
            addLog(`Действий: ${result.actions.length}`);
          }
        } catch (err: any) {
          addLog(`Ошибка голоса: ${err.message}`);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setLastTranscript('');
      addLog('Запись голоса...');

      autoStopTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
          setRecording(false);
        }
      }, 8000);

    } catch {
      addLog('Нет доступа к микрофону');
    }
  }, [recording, addLog, onRecognized, currentVoiceRef, onVoiceChanged]);

  return { recording, lastTranscript, toggleMic };
}
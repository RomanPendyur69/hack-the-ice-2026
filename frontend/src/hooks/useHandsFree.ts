import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribeAssistantVoice } from '../services/tts.service';
import { voiceFlags } from './voice/voice.constants';

interface HandsFreeOptions {
  addLog: (msg: string) => void;
  // Есть ли что слушать: идёт смена, есть озвученный заказ или активная поездка.
  hasContext: () => boolean;
  isRecording: () => boolean;
  openMic: () => Promise<void> | void;
}

const TICK_MS = 300;
const IDLE_AFTER_ACTIVITY_MS = 600;
const OPEN_AFTER_TTS_MS = 350;
const FAIL_BACKOFF_MS = 10000;

export function useHandsFree(options: HandsFreeOptions) {
  const [enabled, setEnabledState] = useState(true);

  const enabledRef = useRef(true);
  const speakingRef = useRef(false);
  const busyRef = useRef(false);
  const wasRecordingRef = useRef(false);
  const lastActivityRef = useRef(Date.now());
  const pausedUntilRef = useRef(0);

  const optsRef = useRef(options);
  optsRef.current = options;

  const tryOpen = useCallback(async (idleMs: number) => {
    const o = optsRef.current;
    const now = Date.now();

    if (!enabledRef.current || busyRef.current) return;
    if (speakingRef.current || o.isRecording()) return;
    if (now < pausedUntilRef.current) return;
    if (now - lastActivityRef.current < idleMs) return;
    if (!o.hasContext()) return;

    busyRef.current = true;
    voiceFlags.autoSession = true;

    try {
      await o.openMic();
    } catch {
      // ошибку покажет сам useVoice
    }

    // Микрофон не открылся (нет разрешения и т.п.) — не долбимся каждую секунду.
    if (!o.isRecording()) {
      pausedUntilRef.current = Date.now() + FAIL_BACKOFF_MS;
    }

    busyRef.current = false;
  }, []);

  // Помощник договорил — через короткую паузу открываем микрофон.
  useEffect(() => {
    let timer: number | null = null;

    const unsubscribe = subscribeAssistantVoice((speaking) => {
      speakingRef.current = speaking;

      if (speaking) {
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        return;
      }

      lastActivityRef.current = Date.now();
      timer = window.setTimeout(() => {
        timer = null;
        void tryOpen(0);
      }, OPEN_AFTER_TTS_MS);
    });

    return () => {
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [tryOpen]);

  // Страховка: запись закончилась тишиной (помощник ничего не сказал) — открываем снова.
  useEffect(() => {
    const id = window.setInterval(() => {
      const rec = optsRef.current.isRecording();

      if (wasRecordingRef.current && !rec) {
        lastActivityRef.current = Date.now();
      }
      wasRecordingRef.current = rec;

      void tryOpen(IDLE_AFTER_ACTIVITY_MS);
    }, TICK_MS);

    return () => window.clearInterval(id);
  }, [tryOpen]);

  const setEnabled = useCallback((value: boolean) => {
    enabledRef.current = value;
    setEnabledState(value);
    optsRef.current.addLog(
      value ? 'Автослушание включено' : 'Автослушание выключено',
    );
  }, []);

  const pause = useCallback((ms: number) => {
    pausedUntilRef.current = Date.now() + ms;
  }, []);

  return { enabled, setEnabled, pause };
}
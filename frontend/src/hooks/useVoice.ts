import { useRef, useState, useCallback, useEffect } from 'react';
import { apiService, fmtRealTs } from '../services/api.service';
import { playAssistantVoice, subscribeAssistantVoice } from '../services/tts.service';
import { SILENCE_MS, MAX_RECORDING_MS, AUDIO_MIME_TYPE, NOT_HEARD } from './voice/voice.constants';

interface UseVoiceOptions {
  addLog: (msg: string, score?: number) => void;
  onRecognized: (text: string) => boolean;
  currentVoiceRef?: React.MutableRefObject<string>;
  onVoiceChanged?: (newVoice: string) => void;
  commandOrderIdRef?: React.MutableRefObject<string | undefined>;
}

export function useVoice({
  addLog, onRecognized, currentVoiceRef, onVoiceChanged, commandOrderIdRef,
}: UseVoiceOptions) {
  const [recording, setRecording] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const recordingRef = useRef(false);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechEndRef = useRef<string>('');
  const settledRef = useRef(false);
  const autoStopRef = useRef<number | null>(null);
  const silenceRef = useRef<number | null>(null);
  const srTextRef = useRef('');

  const cleanup = useCallback((updateState = true) => {
    if (autoStopRef.current !== null) { window.clearTimeout(autoStopRef.current); autoStopRef.current = null; }
    if (silenceRef.current !== null) { window.clearTimeout(silenceRef.current); silenceRef.current = null; }
    const rec = recognitionRef.current; recognitionRef.current = null;
    try { rec?.stop(); } catch {}
    const mr = mediaRecorderRef.current; mediaRecorderRef.current = null;
    if (mr && mr.state !== 'inactive') { try { mr.stop(); } catch {} }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recordingRef.current = false;
    if (updateState) setRecording(false);
  }, []);

  useEffect(() => () => { settledRef.current = true; cleanup(false); }, [cleanup]);

  // Помощник заговорил — закрываем микрофон
  useEffect(() => {
    return subscribeAssistantVoice((speaking) => {
      if (!speaking || !recordingRef.current) return;
      if (srTextRef.current.trim()) return;
      settledRef.current = true;
      addLog('Микрофон закрыт: помощник говорит');
      cleanup();
    });
  }, [addLog, cleanup]);

  const handleText = useCallback(async (text: string) => {
    const recognized = (text || '').trim();
    if (!recognized) { cleanup(); return; }
    addLog(`Распознано: «${recognized}»`);
    const handled = onRecognized(recognized);
    void apiService.logPhrase({
      speaker: 'driver', action: 'command', text: recognized,
      real_ts: speechEndRef.current || fmtRealTs(),
      order_id: commandOrderIdRef?.current,
    });
    cleanup();
    if (handled) { addLog('Команда обработана'); return; }
    try {
      const result = await apiService.sendChat(recognized);
      const response = result.response || '';
      if (response) {
        addLog(`ИИ: ${response}`);
        await playAssistantVoice(response, currentVoiceRef?.current, {
          action: 'info', order_id: commandOrderIdRef?.current,
        });
      } else {
        await playAssistantVoice(NOT_HEARD, currentVoiceRef?.current, { action: 'info' });
      }
    } catch {
      await playAssistantVoice(NOT_HEARD, currentVoiceRef?.current, { action: 'info' });
    }
  }, [addLog, onRecognized, cleanup, commandOrderIdRef, currentVoiceRef]);

  const toggleMic = useCallback(async () => {
    if (recordingRef.current) {
      if (!speechEndRef.current) speechEndRef.current = fmtRealTs();
      try { recognitionRef.current?.stop(); } catch {}
      if (mediaRecorderRef.current?.state === 'recording') { try { mediaRecorderRef.current.stop(); } catch {} }
      return;
    }

    settledRef.current = false;
    speechEndRef.current = '';
    srTextRef.current = '';
    chunksRef.current = [];

    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { addLog('Нет доступа к микрофону'); return; }
    if (settledRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }

    streamRef.current = stream;
    recordingRef.current = true;
    setRecording(true);
    setLastTranscript('');
    addLog('🎤 Слушаю...');

    if (typeof MediaRecorder !== 'undefined') {
      let recorder: MediaRecorder;
      try { recorder = new MediaRecorder(stream); }
      catch { recorder = new MediaRecorder(stream, { mimeType: AUDIO_MIME_TYPE }); }
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e: BlobEvent) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        if (settledRef.current || srTextRef.current.trim()) return;
        if (!speechEndRef.current) speechEndRef.current = fmtRealTs();
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || AUDIO_MIME_TYPE });
        if (blob.size < 800) {
          settledRef.current = true; cleanup();
          await playAssistantVoice(NOT_HEARD, currentVoiceRef?.current, { action: 'info' });
          return;
        }
        try {
          const result: any = await apiService.sendVoice(blob);
          if (settledRef.current) return;
          settledRef.current = true;
          if (result.voiceChanged && result.voice) {
            if (currentVoiceRef) currentVoiceRef.current = result.voice;
            onVoiceChanged?.(result.voice);
          }
          await handleText(result.recognizedText || '');
        } catch { settledRef.current = true; cleanup(); }
      };
      recorder.start();
    }

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      recognitionRef.current = rec;
      rec.lang = 'ru-RU';
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;

      const armSilence = () => {
        if (silenceRef.current !== null) window.clearTimeout(silenceRef.current);
        silenceRef.current = window.setTimeout(() => {
          silenceRef.current = null;
          if (!speechEndRef.current && srTextRef.current.trim()) speechEndRef.current = fmtRealTs();
          try { rec.stop(); } catch {}
        }, SILENCE_MS);
      };

      rec.onresult = (event: any) => {
        if (settledRef.current) return;
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          if (r.isFinal) srTextRef.current += r[0].transcript + ' ';
          else interim += r[0].transcript;
        }
        setLastTranscript((srTextRef.current + interim).trim());
        armSilence();
      };
      rec.onerror = (event: any) => {
        if (event.error === 'no-speech' || event.error === 'aborted') return;
        try { rec.stop(); } catch {}
      };
      rec.onend = () => {
        if (silenceRef.current !== null) { window.clearTimeout(silenceRef.current); silenceRef.current = null; }
        if (settledRef.current) return;
        const recognized = srTextRef.current.trim();
        if (recognized) {
          if (!speechEndRef.current) speechEndRef.current = fmtRealTs();
          settledRef.current = true;
          void handleText(recognized);
        }
      };
      try { rec.start(); } catch {}
    }

    autoStopRef.current = window.setTimeout(() => {
      if (settledRef.current) return;
      if (!speechEndRef.current && srTextRef.current.trim()) speechEndRef.current = fmtRealTs();
      try { recognitionRef.current?.stop(); } catch {}
      if (mediaRecorderRef.current?.state === 'recording') { try { mediaRecorderRef.current.stop(); } catch {} }
    }, MAX_RECORDING_MS);
  }, [addLog, handleText, cleanup, currentVoiceRef, onVoiceChanged]);

  return { recording, lastTranscript, toggleMic, recordingRef };
}
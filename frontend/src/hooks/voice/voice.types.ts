
import type { MutableRefObject } from 'react';

export interface UseVoiceOptions {
  addLog: (msg: string, score?: number) => void;
  onRecognized: (text: string) => boolean;
  currentVoiceRef?: MutableRefObject<string>;
  onVoiceChanged?: (newVoice: string) => void;
  commandOrderIdRef?: MutableRefObject<string | undefined>;
}

export interface VoiceFallbackResult {
  response?: string;
  voiceChanged?: boolean;
  voice?: string;
  recognizedText?: string;
  error?: string;
}

export interface VoiceTextHandlerOptions {
  addLog: UseVoiceOptions['addLog'];
  onRecognized: UseVoiceOptions['onRecognized'];
  currentVoiceRef?: MutableRefObject<string>;
  onVoiceChanged?: UseVoiceOptions['onVoiceChanged'];
  commandOrderIdRef?: MutableRefObject<string | undefined>;
  speechEndRef: MutableRefObject<string>;
  cleanup: () => void;
}

export interface VoiceTextHandler {
  handleText: (
    text: string,
    viaFallback: boolean,
    fallbackResult?: VoiceFallbackResult
  ) => Promise<void>;
}

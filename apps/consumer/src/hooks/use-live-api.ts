import { useState, useEffect, useCallback, useRef } from 'react';
import { geminiLive } from '@/lib/gemini-live';

interface UseLiveApiState {
  isConnected: boolean;
  connectionMode: 'LIVE' | 'SIMULATION' | 'DISCONNECTED';
  isRecording: boolean;
  isSpeaking: boolean;
  isUserSpeaking: boolean;
  isLoading: boolean;
  error: string | null;
  connect: (gender?: 'male' | 'female', lang?: 'ar' | 'en') => Promise<void>;
  disconnect: () => void;
  sendMessage: (text: string, spokenFallbackText?: string) => void;
  sendImage: (base64: string, mimeType?: string) => void;
  setOnFunctionCall: (handler: (functionName: string, args: any) => void) => void;
}

export function useLiveApi(): UseLiveApiState {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionMode, setConnectionMode] = useState<'LIVE' | 'SIMULATION' | 'DISCONNECTED'>('DISCONNECTED');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const functionCallRef = useRef<((functionName: string, args: any) => void) | null>(null);

  useEffect(() => {
    geminiLive.setCallbacks(
      (connected, mode) => {
        setIsConnected(connected);
        setConnectionMode(mode || (connected ? 'LIVE' : 'DISCONNECTED'));
      },
      (speaking) => setIsSpeaking(speaking),
      (userSpeaking) => setIsUserSpeaking(userSpeaking),
      (loading) => setIsLoading(loading),
      (functionName, args) => {
        functionCallRef.current?.(functionName, args);
      }
    );

    setIsConnected(geminiLive.isConnected);
    setConnectionMode(geminiLive.connectionMode);
  }, []);

  const connect = useCallback(async (gender: 'male' | 'female' = 'female', lang: 'ar' | 'en' = 'ar') => {
    try {
      setError(null);
      await geminiLive.connect(gender, lang);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
    }
  }, []);

  const disconnect = useCallback(() => {
    void geminiLive.disconnect();
  }, []);

  const sendMessage = useCallback((text: string, spokenFallbackText?: string) => {
    geminiLive.sendMessage(text, spokenFallbackText);
  }, []);

  const setOnFunctionCall = useCallback((handler: (functionName: string, args: any) => void) => {
    functionCallRef.current = handler;
  }, []);

  return {
    isConnected,
    connectionMode,
    isRecording: isConnected && connectionMode === 'LIVE',
    isSpeaking,
    isUserSpeaking,
    isLoading,
    error,
    connect,
    disconnect,
    sendMessage,
    sendImage: (base64: string, mimeType?: string) => geminiLive.sendImage(base64, mimeType),
    setOnFunctionCall,
  };
}

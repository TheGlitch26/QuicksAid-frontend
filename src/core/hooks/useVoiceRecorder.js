import { useCallback, useEffect, useRef, useState } from 'react';
import { startRecording } from '../services/recorder';

// Səs yazısı: start() → yazır və saniyələri sayır, stop() → { seconds, url } qaytarır.
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const sessionRef = useRef(null); // startRecording()-in Promise-i

  useEffect(() => {
    if (!recording) return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  // Ekrandan çıxanda mikrofon açıq qalmasın.
  useEffect(
    () => () => {
      sessionRef.current?.then((session) => session.stop());
    },
    [],
  );

  const start = useCallback(() => {
    setSeconds(0);
    setRecording(true);
    sessionRef.current = startRecording();
  }, []);

  const stop = useCallback(async () => {
    const pending = sessionRef.current;
    sessionRef.current = null;
    setRecording(false);
    if (!pending) return null;
    const session = await pending;
    return session.stop();
  }, []);

  return { recording, seconds, start, stop };
}

import { useEffect, useRef, useState } from 'react';

// start saniyədən geri sayır; 0-a çatanda onFinish çağırılır.
// start = 0 (və ya sonradan 0-a dəyişsə) → sayım dayanır və heç vaxt avtomatik bitmir.
export function useCountdown(start, onFinish) {
  const [seconds, setSeconds] = useState(start);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    if (!start) return undefined;
    if (seconds <= 0) {
      finishRef.current();
      return undefined;
    }
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, start]);

  return { seconds, running: start > 0 };
}

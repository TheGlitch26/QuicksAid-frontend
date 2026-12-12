import { useEffect, useState } from 'react';
import { storage } from '../services/storage';

// useState kimi işləyir, amma dəyəri saxlayır və yenidən açanda oxuyur.
// "ready" false olduqca yazmırıq ki, default dəyər saxlanmış dəyəri əvəz etməsin.
export function useStoredState(key, fallback) {
  const [value, setValue] = useState(fallback);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    storage.get(key, null).then((saved) => {
      if (!active) return;
      if (saved !== null) setValue(saved);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [key]);

  useEffect(() => {
    if (ready) storage.set(key, value);
  }, [key, value, ready]);

  return [value, setValue, ready];
}

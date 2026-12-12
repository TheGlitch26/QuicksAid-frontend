import { useCallback } from 'react';
import { useToast } from '../context/ToastContext';

// API çağırışını icra edir: uğurda (istəyə görə) bildiriş göstərir, xətada səbəbi toast ilə yazır və null qaytarır.
export function useApiAction() {
  const { showToast } = useToast();

  return useCallback(
    async (action, okMessage) => {
      try {
        const result = await action();
        if (okMessage) showToast(okMessage);
        return result ?? true;
      } catch (error) {
        showToast(error?.message || 'Əməliyyat alınmadı. Yenidən cəhd edin.', 'error');
        return null;
      }
    },
    [showToast],
  );
}

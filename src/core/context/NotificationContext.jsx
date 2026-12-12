import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { notify } from '../services/alerts';
import { t } from '../i18n';

// Bildiriş mərkəzi. Yeni bildirişlər real-time "notifications" kanalı ilə gəlir.
export const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return undefined;
    }
    let active = true;
    api
      .getNotifications()
      .then((list) => active && setNotifications(list))
      .catch(() => {});
    const unsubscribe = api.subscribe('notifications', ({ notification }) => {
      if (notification.userId !== user.id) return;
      setNotifications((list) => (list.some((item) => item.id === notification.id) ? list : [notification, ...list]));
      // Tətbiq arxa plandadırsa, sistem bildirişi də göstərilir.
      notify(t(notification.title, notification.params), t(notification.body, notification.params), { tag: notification.id });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

  const markAllRead = useCallback(() => {
    setNotifications((list) => list.map((item) => ({ ...item, read: true })));
    api.markNotificationsRead().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ notifications, unreadCount: notifications.filter((item) => !item.read).length, markAllRead }),
    [notifications, markAllRead],
  );
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export const useNotifications = () => useContext(NotificationContext);

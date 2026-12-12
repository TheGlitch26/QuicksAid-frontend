import { useEffect, useState } from 'react';
import { isOnline, subscribeOnline } from '../services/network';

export function useOnline() {
  const [online, setOnline] = useState(isOnline);
  useEffect(() => subscribeOnline(setOnline), []);
  return online;
}

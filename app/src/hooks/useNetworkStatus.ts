import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(true);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected === false) {
        setIsOnline(false);
      } else if (state.isInternetReachable === false) {
        setIsOnline(false);
      } else {
        setIsOnline(true);
      }
    });

    return () => unsubscribe();
  }, []);

  return { isOnline };
}
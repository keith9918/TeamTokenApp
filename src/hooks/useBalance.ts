import { useEffect, useState } from 'react';
import { subscribeToRewardsConfig } from '../services/firestore';
import type { RewardsConfig } from '../types/mining';

export function useBalance() {
  const [rewardsConfig, setRewardsConfig] = useState<RewardsConfig>({
    dailyLoginAmount: 100,
    checkinAmount: 50,
    miningRatePerSecond: 0.01,
  });

  useEffect(() => {
    const unsub = subscribeToRewardsConfig((config) => {
      setRewardsConfig(config);
    });
    return () => unsub();
  }, []);

  return { rewardsConfig };
}

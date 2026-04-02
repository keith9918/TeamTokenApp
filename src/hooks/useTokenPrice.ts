import { useEffect, useCallback } from 'react';
import { usePriceStore } from '../store/priceStore';
import { getTokenPrice, getPriceHistory } from '../services/priceApi';
import type { TimeRange } from '../types/market';

export function useTokenPrice() {
  const store = usePriceStore();

  const fetchPrice = useCallback(async () => {
    store.setLoading(true);
    try {
      const data = await getTokenPrice();
      store.setPairData(data);
    } catch (error) {
      console.error('Failed to fetch price:', error);
    } finally {
      store.setLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(
    async (range?: TimeRange) => {
      try {
        const timeRange = range || store.timeRange;
        const history = await getPriceHistory(timeRange);
        store.setPriceHistory(history);
        if (range) store.setTimeRange(range);
      } catch (error) {
        console.error('Failed to fetch price history:', error);
      }
    },
    [store.timeRange]
  );

  useEffect(() => {
    fetchPrice();
    fetchHistory();

    const interval = setInterval(() => {
      fetchPrice();
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  return {
    pairData: store.pairData,
    priceHistory: store.priceHistory,
    timeRange: store.timeRange,
    isLoading: store.isLoading,
    currentPrice: store.pairData ? parseFloat(store.pairData.priceUsd) || 0 : 0,
    priceChange24h: store.pairData?.priceChange?.h24 || 0,
    volume24h: store.pairData?.volume?.h24 || 0,
    liquidity: store.pairData?.liquidity?.usd || 0,
    refreshPrice: fetchPrice,
    setTimeRange: (range: TimeRange) => {
      fetchHistory(range);
    },
  };
}

import { create } from 'zustand';
import type { TokenPairData, PricePoint, TimeRange } from '../types/market';

interface PriceState {
  pairData: TokenPairData | null;
  priceHistory: PricePoint[];
  timeRange: TimeRange;
  isLoading: boolean;
  lastUpdated: number | null;

  setPairData: (data: TokenPairData | null) => void;
  setPriceHistory: (history: PricePoint[]) => void;
  setTimeRange: (range: TimeRange) => void;
  setLoading: (loading: boolean) => void;
}

export const usePriceStore = create<PriceState>((set) => ({
  pairData: null,
  priceHistory: [],
  timeRange: '24h',
  isLoading: false,
  lastUpdated: null,

  setPairData: (pairData) => set({ pairData, lastUpdated: Date.now() }),
  setPriceHistory: (priceHistory) => set({ priceHistory }),
  setTimeRange: (timeRange) => set({ timeRange }),
  setLoading: (isLoading) => set({ isLoading }),
}));

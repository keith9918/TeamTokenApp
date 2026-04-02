export interface TokenPairData {
  pairAddress: string;
  baseToken: {
    address: string;
    name: string;
    symbol: string;
  };
  priceUsd: string;
  priceChange: {
    h1: number;
    h6: number;
    h24: number;
  };
  volume: {
    h1: number;
    h6: number;
    h24: number;
  };
  liquidity: {
    usd: number;
  };
  fdv: number;
}

export interface PricePoint {
  timestamp: number;
  price: number;
}

export interface CandlestickPoint {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export type TimeRange = '1h' | '24h' | '7d' | '30d';

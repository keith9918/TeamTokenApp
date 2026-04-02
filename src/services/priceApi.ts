import {
  DEXSCREENER_API_BASE,
  TOKEN_MINT_ADDRESS,
  PRICE_CACHE_TTL,
} from '../utils/constants';
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from './firebase';
import type { TokenPairData, PricePoint } from '../types/market';

interface PriceCache {
  data: TokenPairData | null;
  timestamp: number;
}

let priceCache: PriceCache = { data: null, timestamp: 0 };

// Store price snapshots to Firestore periodically
const MIN_SNAPSHOT_INTERVAL = 300000; // 5 minutes
let lastSnapshotTime = 0;

export async function getTokenPrice(): Promise<TokenPairData | null> {
  const now = Date.now();
  if (priceCache.data && now - priceCache.timestamp < PRICE_CACHE_TTL) {
    return priceCache.data;
  }

  try {
    const response = await fetch(
      `${DEXSCREENER_API_BASE}/token-pairs/v1/solana/${TOKEN_MINT_ADDRESS}`
    );

    if (!response.ok) {
      throw new Error(`DexScreener API error: ${response.status}`);
    }

    const pairs = await response.json();

    if (!pairs || pairs.length === 0) {
      return priceCache.data; // Return stale cache if available
    }

    // Use the pair with highest liquidity
    const bestPair = pairs.reduce(
      (best: TokenPairData, pair: TokenPairData) =>
        (pair.liquidity?.usd || 0) > (best.liquidity?.usd || 0) ? pair : best,
      pairs[0]
    );

    priceCache = { data: bestPair, timestamp: now };

    // Save snapshot to Firestore periodically for future chart history
    const price = parseFloat(bestPair.priceUsd) || 0;
    if (price > 0 && now - lastSnapshotTime > MIN_SNAPSHOT_INTERVAL) {
      savePriceSnapshot(now, price).catch(() => {});
      lastSnapshotTime = now;
    }

    return bestPair;
  } catch (error) {
    console.error('Failed to fetch token price:', error);
    return priceCache.data; // Return stale cache on error
  }
}

async function savePriceSnapshot(timestamp: number, price: number) {
  try {
    await setDoc(doc(db, 'priceSnapshots', String(timestamp)), {
      timestamp,
      price,
    });
  } catch {
    // Non-critical
  }
}

export async function getPriceHistory(
  timeRange: '1h' | '24h' | '7d' | '30d'
): Promise<PricePoint[]> {
  // Ensure current price is fetched first (mock data depends on it)
  await getTokenPrice();

  const now = Date.now();
  const durations: Record<string, number> = {
    '1h': 3600000,
    '24h': 86400000,
    '7d': 604800000,
    '30d': 2592000000,
  };
  const duration = durations[timeRange] || durations['24h'];
  const since = now - duration;

  // Try Firestore for real history first
  try {
    const q = query(
      collection(db, 'priceSnapshots'),
      where('timestamp', '>=', since),
      orderBy('timestamp', 'asc'),
      limit(500)
    );
    const snap = await getDocs(q);

    if (snap.size >= 10) {
      return snap.docs.map((d) => ({
        timestamp: d.data().timestamp as number,
        price: d.data().price as number,
      }));
    }
  } catch {
    // Firestore query failed (missing index, permissions, etc.) - use mock
  }

  // Fallback: generate mock data based on current price
  return generateMockHistory(timeRange);
}

function generateMockHistory(timeRange: string): PricePoint[] {
  const currentData = priceCache.data;
  const currentPrice = currentData ? parseFloat(currentData.priceUsd) : 0;
  if (currentPrice === 0) return [];

  const now = Date.now();
  const intervals: Record<string, { duration: number; points: number }> = {
    '1h': { duration: 3600000, points: 60 },
    '24h': { duration: 86400000, points: 96 },
    '7d': { duration: 604800000, points: 168 },
    '30d': { duration: 2592000000, points: 180 },
  };

  const interval = intervals[timeRange] || intervals['24h'];
  const { duration, points } = interval;
  const step = duration / points;
  const volatility = 0.02; // 2% random walk

  const pricePoints: PricePoint[] = [];
  let price = currentPrice * (1 - volatility * 5); // Start slightly lower

  for (let i = 0; i < points; i++) {
    const change = (Math.random() - 0.48) * volatility * price;
    price += change;
    price = Math.max(currentPrice * 0.5, price); // Floor at 50% of current

    pricePoints.push({
      timestamp: now - duration + step * i,
      price: i === points - 1 ? currentPrice : price,
    });
  }

  return pricePoints;
}

export function clearPriceCache() {
  priceCache = { data: null, timestamp: 0 };
}

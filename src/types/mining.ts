import { Timestamp } from 'firebase/firestore';

export type MiningStatus = 'active' | 'settled' | 'expired';

export interface MiningSession {
  id: string;
  userId: string;
  startedAt: Timestamp;
  lastHeartbeat: Timestamp;
  endedAt: Timestamp | null;
  accumulatedSeconds: number;
  tokensEarned: number;
  status: MiningStatus;
  date: string;
}

export interface RewardsConfig {
  dailyLoginAmount: number;
  checkinAmount: number;
  miningRatePerSecond: number;
}

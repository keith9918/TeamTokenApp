import { Timestamp } from 'firebase/firestore';

export interface User {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'member';
  profitShareRatio: number;
  miningRatePerSecond: number; // per-user mining rate, set by admin
  walletAddress: string;
  offChainBalance: number;
  createdAt: Timestamp;
  lastLoginAt: Timestamp;
  isActive: boolean;
}

export interface DailyReward {
  dailyLoginClaimed: boolean;
  dailyLoginClaimedAt: Timestamp | null;
  checkinClaimed: boolean;
  checkinClaimedAt: Timestamp | null;
  miningAccumulatedSeconds: number;
  miningTokensEarned: number;
  totalDayEarnings: number;
}

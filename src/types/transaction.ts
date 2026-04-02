import { Timestamp } from 'firebase/firestore';

export type TransactionType =
  | 'daily_login'
  | 'checkin'
  | 'mining'
  | 'distribution'
  | 'admin_adjustment';

export type TransactionStatus = 'pending' | 'confirmed' | 'failed';

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  solanaSignature: string | null;
  status: TransactionStatus;
  createdAt: Timestamp;
  note: string;
}

export interface DistributionBatch {
  id: string;
  triggeredBy: string;
  totalAmount: number;
  memberCount: number;
  status: 'calculating' | 'distributing' | 'completed' | 'failed';
  createdAt: Timestamp;
  completedAt: Timestamp | null;
  distributions: DistributionEntry[];
}

export interface DistributionEntry {
  userId: string;
  walletAddress: string;
  ratio: number;
  amount: number;
  solanaSignature: string;
  status: TransactionStatus;
}

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { User } from '../types/user';
import type { Transaction } from '../types/transaction';
import type { RewardsConfig } from '../types/mining';

// ── User ──
export async function getUser(uid: string): Promise<User | null> {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return { uid: snap.id, ...snap.data() } as User;
}

export function subscribeToUser(
  uid: string,
  callback: (user: User | null) => void
): Unsubscribe {
  return onSnapshot(doc(db, 'users', uid), (snap) => {
    if (!snap.exists()) return callback(null);
    callback({ uid: snap.id, ...snap.data() } as User);
  });
}

export async function updateUserWallet(uid: string, walletAddress: string) {
  await updateDoc(doc(db, 'users', uid), { walletAddress });
}

export async function getAllActiveMembers(): Promise<User[]> {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as User);
}

export function subscribeToActiveMembers(
  callback: (members: User[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      callback(snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as User));
    },
    (error) => {
      console.error('subscribeToActiveMembers error:', error);
    }
  );
}

// ── Rewards Config ──
export async function getRewardsConfig(): Promise<RewardsConfig> {
  const snap = await getDoc(doc(db, 'config', 'rewards'));
  if (!snap.exists()) {
    return {
      dailyLoginAmount: 100,
      checkinAmount: 50,
      miningRatePerSecond: 0.01,
    };
  }
  return snap.data() as RewardsConfig;
}

export function subscribeToRewardsConfig(
  callback: (config: RewardsConfig) => void
): Unsubscribe {
  return onSnapshot(doc(db, 'config', 'rewards'), (snap) => {
    if (!snap.exists()) {
      callback({
        dailyLoginAmount: 100,
        checkinAmount: 50,
        miningRatePerSecond: 0.01,
      });
      return;
    }
    callback(snap.data() as RewardsConfig);
  });
}

// ── Transactions ──
export async function getUserTransactions(
  uid: string,
  limitCount: number = 50
): Promise<Transaction[]> {
  const q = query(
    collection(db, 'transactions'),
    where('userId', '==', uid)
  );
  const snap = await getDocs(q);
  const txs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Transaction);
  txs.sort((a, b) => {
    const ta = (a.createdAt as any)?.toMillis?.() || 0;
    const tb = (b.createdAt as any)?.toMillis?.() || 0;
    return tb - ta;
  });
  return txs.slice(0, limitCount);
}

export function subscribeToTransactions(
  uid: string,
  callback: (txs: Transaction[]) => void,
  limitCount: number = 20
): Unsubscribe {
  const q = query(
    collection(db, 'transactions'),
    where('userId', '==', uid)
  );
  return onSnapshot(q, (snap) => {
    const txs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Transaction);
    txs.sort((a, b) => {
      const ta = (a.createdAt as any)?.toMillis?.() || 0;
      const tb = (b.createdAt as any)?.toMillis?.() || 0;
      return tb - ta;
    });
    callback(txs.slice(0, limitCount));
  });
}

// ── Daily Reward Status ──
export async function getDailyRewardStatus(uid: string, dateStr: string) {
  const snap = await getDoc(doc(db, 'users', uid, 'rewards', dateStr));
  if (!snap.exists()) {
    return {
      dailyLoginClaimed: false,
      checkinClaimed: false,
      miningAccumulatedSeconds: 0,
      miningTokensEarned: 0,
      totalDayEarnings: 0,
    };
  }
  return snap.data();
}

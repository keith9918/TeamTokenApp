import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  serverTimestamp,
  increment,
  runTransaction,
} from 'firebase/firestore';
import { db } from './firebase';
import { getTodayDateString } from '../utils/time';
import { getDailyRewardStatus, getRewardsConfig } from './firestore';

export async function claimDailyLogin(uid: string): Promise<{
  success: boolean;
  amount: number;
  alreadyClaimed: boolean;
}> {
  const dateStr = getTodayDateString();
  const rewardRef = doc(db, 'users', uid, 'rewards', dateStr);
  const config = await getRewardsConfig();

  return runTransaction(db, async (tx) => {
    const rewardSnap = await tx.get(rewardRef);
    const rewardData = rewardSnap.data();

    if (rewardData?.dailyLoginClaimed) {
      return { success: true, amount: 0, alreadyClaimed: true };
    }

    const amount = config.dailyLoginAmount;
    const currentEarnings = rewardData?.totalDayEarnings || 0;

    tx.set(
      rewardRef,
      {
        dailyLoginClaimed: true,
        dailyLoginClaimedAt: serverTimestamp(),
        totalDayEarnings: currentEarnings + amount,
      },
      { merge: true }
    );

    // Update user's off-chain balance
    tx.update(doc(db, 'users', uid), {
      offChainBalance: increment(amount),
      lastLoginAt: serverTimestamp(),
    });

    // Create transaction record
    const txRef = doc(collection(db, 'transactions'));
    tx.set(txRef, {
      userId: uid,
      type: 'daily_login',
      amount,
      solanaSignature: null,
      status: 'confirmed',
      createdAt: serverTimestamp(),
      note: `Daily login reward: +${amount}`,
    });

    return { success: true, amount, alreadyClaimed: false };
  });
}

export async function claimCheckin(uid: string): Promise<{
  success: boolean;
  amount: number;
  alreadyClaimed: boolean;
}> {
  const dateStr = getTodayDateString();
  const rewardRef = doc(db, 'users', uid, 'rewards', dateStr);
  const config = await getRewardsConfig();

  return runTransaction(db, async (tx) => {
    const rewardSnap = await tx.get(rewardRef);
    const rewardData = rewardSnap.data();

    if (rewardData?.checkinClaimed) {
      return { success: true, amount: 0, alreadyClaimed: true };
    }

    const amount = config.checkinAmount;
    const currentEarnings = rewardData?.totalDayEarnings || 0;

    tx.set(
      rewardRef,
      {
        checkinClaimed: true,
        checkinClaimedAt: serverTimestamp(),
        totalDayEarnings: currentEarnings + amount,
      },
      { merge: true }
    );

    tx.update(doc(db, 'users', uid), {
      offChainBalance: increment(amount),
    });

    const txRef = doc(collection(db, 'transactions'));
    tx.set(txRef, {
      userId: uid,
      type: 'checkin',
      amount,
      solanaSignature: null,
      status: 'confirmed',
      createdAt: serverTimestamp(),
      note: `Daily check-in reward: +${amount}`,
    });

    return { success: true, amount, alreadyClaimed: false };
  });
}

export async function checkDailyStatus(uid: string) {
  const dateStr = getTodayDateString();
  return getDailyRewardStatus(uid, dateStr);
}

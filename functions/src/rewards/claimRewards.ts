import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';

const db = admin.firestore();

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

async function getRewardsConfig() {
  const snap = await db.doc('config/rewards').get();
  if (!snap.exists) {
    return {
      dailyLoginAmount: 100,
      checkinAmount: 50,
      miningRatePerSecond: 0.01,
    };
  }
  return snap.data()!;
}

// ── Daily Login Reward ──
export const claimDailyLogin = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Must be logged in');
  }

  const uid = request.auth.uid;
  const dateStr = getTodayDateString();
  const rewardDocRef = db.doc(`users/${uid}/rewards/${dateStr}`);
  const config = await getRewardsConfig();

  return db.runTransaction(async (tx) => {
    const rewardSnap = await tx.get(rewardDocRef);
    const rewardData = rewardSnap.data();

    if (rewardData?.dailyLoginClaimed) {
      return { success: true, amount: 0, alreadyClaimed: true };
    }

    const amount = config.dailyLoginAmount;
    const currentEarnings = rewardData?.totalDayEarnings || 0;

    tx.set(
      rewardDocRef,
      {
        dailyLoginClaimed: true,
        dailyLoginClaimedAt: admin.firestore.FieldValue.serverTimestamp(),
        totalDayEarnings: currentEarnings + amount,
      },
      { merge: true }
    );

    // Update user's off-chain balance
    tx.update(db.doc(`users/${uid}`), {
      offChainBalance: admin.firestore.FieldValue.increment(amount),
      lastLoginAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Create transaction record
    tx.create(db.collection('transactions').doc(), {
      userId: uid,
      type: 'daily_login',
      amount,
      solanaSignature: null,
      status: 'confirmed',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      note: `Daily login reward: +${amount}`,
    });

    return { success: true, amount, alreadyClaimed: false };
  });
});

// ── Check-in Reward ──
export const claimCheckin = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Must be logged in');
  }

  const uid = request.auth.uid;
  const dateStr = getTodayDateString();
  const rewardDocRef = db.doc(`users/${uid}/rewards/${dateStr}`);
  const config = await getRewardsConfig();

  return db.runTransaction(async (tx) => {
    const rewardSnap = await tx.get(rewardDocRef);
    const rewardData = rewardSnap.data();

    if (rewardData?.checkinClaimed) {
      return { success: true, amount: 0, alreadyClaimed: true };
    }

    const amount = config.checkinAmount;
    const currentEarnings = rewardData?.totalDayEarnings || 0;

    tx.set(
      rewardDocRef,
      {
        checkinClaimed: true,
        checkinClaimedAt: admin.firestore.FieldValue.serverTimestamp(),
        totalDayEarnings: currentEarnings + amount,
      },
      { merge: true }
    );

    tx.update(db.doc(`users/${uid}`), {
      offChainBalance: admin.firestore.FieldValue.increment(amount),
    });

    tx.create(db.collection('transactions').doc(), {
      userId: uid,
      type: 'checkin',
      amount,
      solanaSignature: null,
      status: 'confirmed',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      note: `Daily check-in reward: +${amount}`,
    });

    return { success: true, amount, alreadyClaimed: false };
  });
});

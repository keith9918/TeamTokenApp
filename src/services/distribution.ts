import {
  collection,
  getDocs,
  doc,
  writeBatch,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from './firebase';

export async function getAllMembers() {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map((d) => ({
    uid: d.id,
    ...d.data(),
  }));
}

export async function distributeToMember(
  adminUid: string,
  targetUid: string,
  amount: number,
  note: string = ''
) {
  const batch = writeBatch(db);

  // Add to target user's offChainBalance
  batch.update(doc(db, 'users', targetUid), {
    offChainBalance: increment(amount),
  });

  // Create transaction record
  const txRef = doc(collection(db, 'transactions'));
  batch.set(txRef, {
    userId: targetUid,
    type: 'distribution',
    amount,
    solanaSignature: null,
    status: 'confirmed',
    createdAt: serverTimestamp(),
    note: note || `Distribution from admin`,
    distributedBy: adminUid,
  });

  await batch.commit();
}

export async function distributeToMultiple(
  adminUid: string,
  targets: { uid: string; amount: number }[],
  note: string = ''
) {
  const batch = writeBatch(db);

  for (const target of targets) {
    batch.update(doc(db, 'users', target.uid), {
      offChainBalance: increment(target.amount),
    });

    const txRef = doc(collection(db, 'transactions'));
    batch.set(txRef, {
      userId: target.uid,
      type: 'distribution',
      amount: target.amount,
      solanaSignature: null,
      status: 'confirmed',
      createdAt: serverTimestamp(),
      note: note || `Batch distribution from admin`,
      distributedBy: adminUid,
    });
  }

  await batch.commit();
}

// ── On-Chain Distribution (via Cloud Functions) ──

export interface OnChainDistributeResult {
  batchId: string;
  status: string;
  distributions: {
    userId: string;
    amount: number;
    status: string;
  }[];
}

/**
 * Trigger on-chain SPL token distribution via Cloud Function.
 * Sends tokens from the treasury wallet to members based on profit share ratios.
 */
export async function distributeOnChain(
  totalAmount: number
): Promise<OnChainDistributeResult> {
  const distribute = httpsCallable<
    { totalAmount: number },
    OnChainDistributeResult
  >(functions, 'distributeTokens');

  const result = await distribute({ totalAmount });
  return result.data;
}

/**
 * Preview how tokens would be distributed based on profit share ratios.
 */
export async function previewDistribution(
  totalAmount: number
): Promise<{ userId: string; displayName?: string; amount: number; ratio: number; walletAddress?: string }[]> {
  const calculateShares = httpsCallable<
    { totalAmount: number },
    { userId: string; displayName?: string; amount: number; ratio: number; walletAddress?: string }[]
  >(functions, 'calculateShares');

  const result = await calculateShares({ totalAmount });
  return result.data;
}

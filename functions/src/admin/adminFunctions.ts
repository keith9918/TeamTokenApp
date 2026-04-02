import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';

const db = admin.firestore();

// ── Update Member Ratios ──
export const updateRatios = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Must be logged in');
  }

  // Check admin
  const userDoc = await db.doc(`users/${request.auth.uid}`).get();
  if (userDoc.data()?.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Admin only');
  }

  const { ratios } = request.data;
  if (!Array.isArray(ratios) || ratios.length === 0) {
    throw new HttpsError('invalid-argument', 'Ratios array required');
  }

  // Validate total equals ~1.0
  const total = ratios.reduce(
    (sum: number, r: { uid: string; ratio: number }) => sum + r.ratio,
    0
  );
  if (Math.abs(total - 1) > 0.02) {
    throw new HttpsError(
      'invalid-argument',
      `Total ratio must equal 1.0, got ${total.toFixed(4)}`
    );
  }

  const batch = db.batch();
  for (const { uid, ratio } of ratios) {
    batch.update(db.doc(`users/${uid}`), {
      profitShareRatio: ratio,
    });
  }
  await batch.commit();

  return { success: true, updatedCount: ratios.length };
});

// ── Add Team Member ──
export const addMember = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Must be logged in');
  }

  const userDoc = await db.doc(`users/${request.auth.uid}`).get();
  if (userDoc.data()?.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Admin only');
  }

  const { uid, displayName, email, role } = request.data;
  if (!uid || !displayName || !email) {
    throw new HttpsError('invalid-argument', 'Missing required fields');
  }

  // Count active members to calculate default ratio
  const activeMembers = await db
    .collection('users')
    .where('isActive', '==', true)
    .get();
  const newMemberCount = activeMembers.size + 1;
  const defaultRatio = 1 / newMemberCount;

  await db.doc(`users/${uid}`).set({
    email,
    displayName,
    role: role || 'member',
    profitShareRatio: defaultRatio,
    walletAddress: '',
    offChainBalance: 0,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    lastLoginAt: admin.firestore.FieldValue.serverTimestamp(),
    isActive: true,
  });

  return { success: true, uid, defaultRatio };
});

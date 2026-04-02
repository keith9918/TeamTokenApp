import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  increment,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { HEARTBEAT_INTERVAL, HEARTBEAT_EXPIRY, DEFAULT_MINING_RATE_PER_SECOND } from '../utils/constants';
import { getTodayDateString } from '../utils/time';
import { getRewardsConfig } from './firestore';

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let currentSessionId: string | null = null;
let heartbeatInFlight: boolean = false;

// Local tracking for heartbeat flush (avoids reading Firestore)
let localStartTime: number = 0;
let localUserId: string = '';
let localMiningRate: number = DEFAULT_MINING_RATE_PER_SECOND;
let localFlushedTokens: number = 0;

// Settle a previously abandoned session (uses Firestore timestamps)
async function settleOldSession(sessionId: string, sessionData: any) {
  const startedAt = sessionData.startedAt?.toDate?.();
  const lastHeartbeat = sessionData.lastHeartbeat?.toDate?.();
  if (!startedAt || !lastHeartbeat) {
    // Can't calculate, just mark as settled
    await updateDoc(doc(db, 'mining_sessions', sessionId), { status: 'settled', endedAt: serverTimestamp() });
    return;
  }
  const uid = sessionData.userId;
  const elapsed = Math.floor((lastHeartbeat.getTime() - startedAt.getTime()) / 1000);
  const config = await getRewardsConfig();
  const userSnap = await getDoc(doc(db, 'users', uid));
  const rate = userSnap.data()?.miningRatePerSecond ?? config.miningRatePerSecond ?? DEFAULT_MINING_RATE_PER_SECOND;
  const totalEarned = Math.round(elapsed * rate * 1e6) / 1e6;
  const alreadyFlushed = sessionData.flushedTokens || 0;
  const remaining = Math.round((totalEarned - alreadyFlushed) * 1e6) / 1e6;

  const batch = writeBatch(db);
  batch.update(doc(db, 'mining_sessions', sessionId), {
    status: 'settled', endedAt: serverTimestamp(),
    accumulatedSeconds: elapsed, tokensEarned: totalEarned, flushedTokens: totalEarned,
  });
  if (remaining > 0) {
    batch.update(doc(db, 'users', uid), { offChainBalance: increment(remaining) });
  }
  await batch.commit();
}

export async function startMining(uid: string): Promise<{ sessionId: string }> {
  const dateStr = getTodayDateString();

  // Check and settle any existing active sessions
  const mySessionsQuery = query(
    collection(db, 'mining_sessions'),
    where('userId', '==', uid)
  );
  const mySessions = await getDocs(mySessionsQuery);

  for (const sessionDoc of mySessions.docs) {
    if (sessionDoc.data().status === 'active') {
      await settleOldSession(sessionDoc.id, sessionDoc.data());
    }
  }

  // Get user's mining rate before starting
  const config = await getRewardsConfig();
  const userSnap = await getDoc(doc(db, 'users', uid));
  const miningRate = userSnap.data()?.miningRatePerSecond ?? config.miningRatePerSecond ?? DEFAULT_MINING_RATE_PER_SECOND;

  // Create new session
  const sessionRef = doc(collection(db, 'mining_sessions'));
  await setDoc(sessionRef, {
    userId: uid,
    startedAt: serverTimestamp(),
    lastHeartbeat: serverTimestamp(),
    endedAt: null,
    accumulatedSeconds: 0,
    tokensEarned: 0,
    flushedTokens: 0,
    status: 'active',
    date: dateStr,
  });

  // Store locally for heartbeat calculations
  currentSessionId = sessionRef.id;
  localStartTime = Date.now();
  localUserId = uid;
  localMiningRate = miningRate;
  localFlushedTokens = 0;

  startHeartbeat(sessionRef.id);

  return { sessionId: sessionRef.id };
}

export async function stopMining(): Promise<{
  tokensEarned: number;
  duration: number;
}> {
  stopHeartbeat();

  // Wait for any in-flight heartbeat to finish so localFlushedTokens is up-to-date
  let waitAttempts = 0;
  while (heartbeatInFlight && waitAttempts < 20) {
    await new Promise((r) => setTimeout(r, 100));
    waitAttempts++;
  }

  if (!currentSessionId) {
    throw new Error('No active mining session');
  }

  const sessionRef = doc(db, 'mining_sessions', currentSessionId);
  const sessionSnap = await getDoc(sessionRef);

  if (!sessionSnap.exists()) {
    currentSessionId = null;
    throw new Error('Session not found');
  }

  const sessionData = sessionSnap.data();
  if (sessionData.status !== 'active') {
    currentSessionId = null;
    return {
      tokensEarned: sessionData.tokensEarned || 0,
      duration: sessionData.accumulatedSeconds || 0,
    };
  }

  // Use local tracking for final settlement
  const elapsed = Math.floor((Date.now() - localStartTime) / 1000);
  const totalEarned = Math.round(elapsed * localMiningRate * 1e6) / 1e6;
  const remaining = Math.round((totalEarned - localFlushedTokens) * 1e6) / 1e6;

  const dateStr = sessionData.date || getTodayDateString();
  const rewardRef = doc(db, 'users', localUserId, 'rewards', dateStr);
  const rewardSnap = await getDoc(rewardRef);
  const existingMiningSeconds = rewardSnap.data()?.miningAccumulatedSeconds || 0;
  const currentEarnings = rewardSnap.data()?.totalDayEarnings || 0;
  const currentMiningTokens = rewardSnap.data()?.miningTokensEarned || 0;

  const batch = writeBatch(db);

  // Update session
  batch.update(doc(db, 'mining_sessions', currentSessionId), {
    status: 'settled',
    endedAt: serverTimestamp(),
    accumulatedSeconds: elapsed,
    tokensEarned: totalEarned,
    flushedTokens: totalEarned,
  });

  // Update daily rewards
  batch.set(
    rewardRef,
    {
      miningAccumulatedSeconds: existingMiningSeconds + elapsed,
      miningTokensEarned: currentMiningTokens + totalEarned,
      totalDayEarnings: currentEarnings + totalEarned,
    },
    { merge: true }
  );

  // Only add remaining unflushed tokens
  if (remaining > 0) {
    batch.update(doc(db, 'users', localUserId), {
      offChainBalance: increment(remaining),
    });
  }

  // Transaction record
  if (totalEarned > 0) {
    const txRef = doc(collection(db, 'transactions'));
    batch.set(txRef, {
      userId: localUserId,
      type: 'mining',
      amount: totalEarned,
      solanaSignature: null,
      status: 'confirmed',
      createdAt: serverTimestamp(),
      note: `Mining reward: ${elapsed}s at ${localMiningRate}/s`,
    });
  }

  await batch.commit();

  currentSessionId = null;
  return { tokensEarned: totalEarned, duration: elapsed };
}

function startHeartbeat(sessionId: string) {
  stopHeartbeat();
  heartbeatTimer = setInterval(async () => {
    heartbeatInFlight = true;
    try {
      // Calculate earnings using LOCAL tracking (no Firestore reads needed)
      const elapsed = Math.floor((Date.now() - localStartTime) / 1000);
      const totalEarned = Math.round(elapsed * localMiningRate * 1e6) / 1e6;
      const delta = Math.round((totalEarned - localFlushedTokens) * 1e6) / 1e6;

      if (delta > 0) {
        // Optimistically update localFlushedTokens BEFORE commit
        // to prevent race with stopMining reading stale value
        const previousFlushed = localFlushedTokens;
        localFlushedTokens = totalEarned;

        const batch = writeBatch(db);

        // Update heartbeat + session stats
        batch.update(doc(db, 'mining_sessions', sessionId), {
          lastHeartbeat: serverTimestamp(),
          flushedTokens: totalEarned,
          accumulatedSeconds: elapsed,
          tokensEarned: totalEarned,
        });

        // Flush delta to user balance
        batch.update(doc(db, 'users', localUserId), {
          offChainBalance: increment(delta),
        });

        try {
          await batch.commit();
        } catch (commitError) {
          // Rollback on failure so tokens aren't lost
          localFlushedTokens = previousFlushed;
          throw commitError;
        }
      } else {
        // Still update heartbeat even if no new tokens
        await updateDoc(doc(db, 'mining_sessions', sessionId), {
          lastHeartbeat: serverTimestamp(),
        });
      }
    } catch (error) {
      console.error('Heartbeat failed:', error);
    } finally {
      heartbeatInFlight = false;
    }
  }, HEARTBEAT_INTERVAL);
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

/** Send an immediate heartbeat (e.g. when resuming from background) */
export async function sendHeartbeatNow() {
  if (!currentSessionId) return;
  try {
    await updateDoc(doc(db, 'mining_sessions', currentSessionId), {
      lastHeartbeat: serverTimestamp(),
    });
  } catch (error) {
    console.error('Manual heartbeat failed:', error);
  }
}

/** Restart the periodic heartbeat timer (e.g. after app returns to foreground) */
export function resumeHeartbeat() {
  if (currentSessionId && !heartbeatTimer) {
    startHeartbeat(currentSessionId);
  }
}

export function isHeartbeatActive(): boolean {
  return heartbeatTimer !== null;
}

export function getCurrentSessionId(): string | null {
  return currentSessionId;
}

export function cleanupMining() {
  stopHeartbeat();
  currentSessionId = null;
  localStartTime = 0;
  localUserId = '';
  localFlushedTokens = 0;
}

/**
 * Attempt to recover an active mining session after app restart.
 * If a valid active session is found in Firestore, restore local state and resume heartbeat.
 */
export async function recoverMiningSession(uid: string): Promise<{
  sessionId: string;
  elapsed: number;
  rate: number;
  flushedTokens: number;
} | null> {
  try {
    const mySessionsQuery = query(
      collection(db, 'mining_sessions'),
      where('userId', '==', uid),
      where('status', '==', 'active')
    );
    const snap = await getDocs(mySessionsQuery);

    if (snap.empty) return null;

    const sessionDoc = snap.docs[0];
    const data = sessionDoc.data();

    const startedAt = data.startedAt?.toDate?.();
    const lastHeartbeat = data.lastHeartbeat?.toDate?.();
    if (!startedAt || !lastHeartbeat) {
      // Can't recover without timestamps, settle it
      await settleOldSession(sessionDoc.id, data);
      return null;
    }

    // Check if session is still valid (heartbeat not expired)
    if (Date.now() - lastHeartbeat.getTime() > HEARTBEAT_EXPIRY) {
      // Session expired, settle it
      await settleOldSession(sessionDoc.id, data);
      return null;
    }

    // Session is still valid — resume it
    const config = await getRewardsConfig();
    const userSnap = await getDoc(doc(db, 'users', uid));
    const rate = userSnap.data()?.miningRatePerSecond ?? config.miningRatePerSecond ?? DEFAULT_MINING_RATE_PER_SECOND;
    const elapsed = Math.floor((Date.now() - startedAt.getTime()) / 1000);
    const flushed = data.flushedTokens || 0;

    // Restore local state
    currentSessionId = sessionDoc.id;
    localStartTime = startedAt.getTime();
    localUserId = uid;
    localMiningRate = rate;
    localFlushedTokens = flushed;

    // Resume heartbeat
    startHeartbeat(sessionDoc.id);

    // Send an immediate heartbeat to signal we're back
    await sendHeartbeatNow();

    return { sessionId: sessionDoc.id, elapsed, rate, flushedTokens: flushed };
  } catch (error) {
    console.error('Failed to recover mining session:', error);
    return null;
  }
}

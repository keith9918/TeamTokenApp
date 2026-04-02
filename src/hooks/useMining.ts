import { useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import { useMiningStore } from '../store/miningStore';
import {
  startMining as startMiningService,
  stopMining as stopMiningService,
  cleanupMining,
  sendHeartbeatNow,
  resumeHeartbeat,
  recoverMiningSession,
} from '../services/mining';
import { claimDailyLogin, claimCheckin, checkDailyStatus } from '../services/rewards';
import { getUser } from '../services/firestore';
import { useAuthStore } from '../store/authStore';
import { DEFAULT_MINING_RATE_PER_SECOND } from '../utils/constants';

export function useMining() {
  const store = useMiningStore();
  const authStore = useAuthStore();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const backgroundTimeRef = useRef<number | null>(null);

  // Load today's status on mount
  useEffect(() => {
    if (!authStore.firebaseUser) return;
    loadDailyStatus();
  }, [authStore.firebaseUser?.uid]);

  // Attempt to recover an active mining session on mount (e.g. after app restart)
  useEffect(() => {
    if (!authStore.firebaseUser || store.isMining) return;

    const tryRecovery = async () => {
      try {
        const recovered = await recoverMiningSession(authStore.firebaseUser!.uid);
        if (recovered) {
          store.setSessionId(recovered.sessionId);
          // Use the original start time so elapsed counter is accurate
          store.setSessionStartTime(Date.now() - recovered.elapsed * 1000);
          store.setElapsedSeconds(recovered.elapsed);
          store.setTokensEarned(recovered.elapsed * recovered.rate);
          store.setMiningRate(recovered.rate);
          store.setMining(true);
        }
      } catch (error) {
        console.error('Mining recovery failed:', error);
      }
    };

    tryRecovery();
  }, [authStore.firebaseUser?.uid]);

  // Visual counter (1 second tick)
  useEffect(() => {
    if (store.isMining) {
      timerRef.current = setInterval(() => {
        store.incrementElapsed();
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [store.isMining]);

  // Handle app background/foreground — keep mining alive
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (!store.isMining) return;

      if (state === 'background' || state === 'inactive') {
        // Record when we went to background, pause visual timer
        backgroundTimeRef.current = Date.now();
      } else if (state === 'active' && backgroundTimeRef.current) {
        // Returned to foreground — catch up elapsed time
        const bgDuration = Math.floor(
          (Date.now() - backgroundTimeRef.current) / 1000
        );
        backgroundTimeRef.current = null;

        if (bgDuration > 0) {
          // Add background time to the visual counter
          for (let i = 0; i < bgDuration; i++) {
            store.incrementElapsed();
          }
        }

        // Send heartbeat immediately so Firestore knows we're still alive
        sendHeartbeatNow();
        // Restart periodic heartbeat timer (it may have been throttled)
        resumeHeartbeat();
      }
    });

    return () => subscription.remove();
  }, [store.isMining]);

  const loadDailyStatus = async () => {
    if (!authStore.firebaseUser) return;
    try {
      const [status, userData] = await Promise.all([
        checkDailyStatus(authStore.firebaseUser.uid),
        getUser(authStore.firebaseUser.uid),
      ]);
      store.setDailyLoginClaimed(status.dailyLoginClaimed || false);
      store.setCheckinClaimed(status.checkinClaimed || false);
      store.setTodayStats(
        status.miningAccumulatedSeconds || 0,
        status.miningTokensEarned || 0,
        status.totalDayEarnings || 0
      );
      // Load user's personal mining rate
      const userRate = userData?.miningRatePerSecond ?? DEFAULT_MINING_RATE_PER_SECOND;
      store.setMiningRate(userRate);
    } catch (error) {
      console.error('Failed to load daily status:', error);
    }
  };

  const handleStartMining = useCallback(async () => {
    if (!authStore.firebaseUser) throw new Error('Not logged in');
    try {
      const { sessionId } = await startMiningService(authStore.firebaseUser.uid);
      store.setSessionId(sessionId);
      store.setSessionStartTime(Date.now());
      store.setElapsedSeconds(0);
      store.setTokensEarned(0);
      store.setMining(true);
    } catch (error) {
      console.error('Failed to start mining:', error);
      throw error;
    }
  }, [authStore.firebaseUser?.uid]);

  const handleStopMining = useCallback(async () => {
    try {
      store.setMining(false);
      const result = await stopMiningService();
      await loadDailyStatus();
      return result;
    } catch (error) {
      console.error('Failed to stop mining:', error);
      store.setMining(false);
      // Don't cleanupMining immediately — try to settle the session
      // on next start via settleOldSession, so tokens are not lost.
      // Only cleanup the heartbeat timer, keep session ID intact.
      try {
        // Attempt one retry in case it was a transient network issue
        const result = await stopMiningService();
        await loadDailyStatus();
        return result;
      } catch (retryError) {
        console.error('Retry stop also failed, session will be settled on next start:', retryError);
        // Leave currentSessionId intact so startMining's settleOldSession can recover it
        cleanupMining();
        throw retryError;
      }
    }
  }, []);

  const handleClaimDailyLogin = useCallback(async () => {
    if (!authStore.firebaseUser) throw new Error('Not logged in');
    try {
      const result = await claimDailyLogin(authStore.firebaseUser.uid);
      if (result.success) {
        store.setDailyLoginClaimed(true);
        await loadDailyStatus();
      }
      return result;
    } catch (error) {
      console.error('Failed to claim daily login:', error);
      throw error;
    }
  }, [authStore.firebaseUser?.uid]);

  const handleClaimCheckin = useCallback(async () => {
    if (!authStore.firebaseUser) throw new Error('Not logged in');
    try {
      const result = await claimCheckin(authStore.firebaseUser.uid);
      if (result.success) {
        store.setCheckinClaimed(true);
        await loadDailyStatus();
      }
      return result;
    } catch (error) {
      console.error('Failed to claim checkin:', error);
      throw error;
    }
  }, [authStore.firebaseUser?.uid]);

  return {
    isMining: store.isMining,
    elapsedSeconds: store.elapsedSeconds,
    tokensEarnedThisSession: store.tokensEarnedThisSession,
    miningRate: store.miningRate,
    dailyLoginClaimed: store.dailyLoginClaimed,
    checkinClaimed: store.checkinClaimed,
    todayMiningSeconds: store.todayMiningSeconds,
    todayMiningTokens: store.todayMiningTokens,
    todayTotalEarnings: store.todayTotalEarnings,
    startMining: handleStartMining,
    stopMining: handleStopMining,
    claimDailyLogin: handleClaimDailyLogin,
    claimCheckin: handleClaimCheckin,
    refreshStatus: loadDailyStatus,
  };
}

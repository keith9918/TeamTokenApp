import { create } from 'zustand';

interface MiningState {
  isMining: boolean;
  sessionId: string | null;
  sessionStartTime: number | null;
  elapsedSeconds: number;
  tokensEarnedThisSession: number;
  miningRate: number; // tokens per second
  dailyLoginClaimed: boolean;
  checkinClaimed: boolean;
  todayMiningSeconds: number;
  todayMiningTokens: number;
  todayTotalEarnings: number;

  setMining: (mining: boolean) => void;
  setSessionId: (id: string | null) => void;
  setSessionStartTime: (time: number | null) => void;
  setElapsedSeconds: (seconds: number) => void;
  incrementElapsed: () => void;
  setTokensEarned: (amount: number) => void;
  setMiningRate: (rate: number) => void;
  setDailyLoginClaimed: (claimed: boolean) => void;
  setCheckinClaimed: (claimed: boolean) => void;
  setTodayStats: (seconds: number, tokens: number, total: number) => void;
  reset: () => void;
}

export const useMiningStore = create<MiningState>((set) => ({
  isMining: false,
  sessionId: null,
  sessionStartTime: null,
  elapsedSeconds: 0,
  tokensEarnedThisSession: 0,
  miningRate: 0.01,
  dailyLoginClaimed: false,
  checkinClaimed: false,
  todayMiningSeconds: 0,
  todayMiningTokens: 0,
  todayTotalEarnings: 0,

  setMining: (isMining) => set({ isMining }),
  setSessionId: (sessionId) => set({ sessionId }),
  setSessionStartTime: (sessionStartTime) => set({ sessionStartTime }),
  setElapsedSeconds: (elapsedSeconds) => set({ elapsedSeconds }),
  incrementElapsed: () =>
    set((state) => {
      // Use wall-clock time to avoid double-tick issues
      const now = Date.now();
      const elapsed = state.sessionStartTime
        ? Math.floor((now - state.sessionStartTime) / 1000)
        : state.elapsedSeconds + 1;
      return {
        elapsedSeconds: elapsed,
        tokensEarnedThisSession: elapsed * state.miningRate,
      };
    }),
  setTokensEarned: (tokensEarnedThisSession) =>
    set({ tokensEarnedThisSession }),
  setMiningRate: (miningRate) => set({ miningRate }),
  setDailyLoginClaimed: (dailyLoginClaimed) => set({ dailyLoginClaimed }),
  setCheckinClaimed: (checkinClaimed) => set({ checkinClaimed }),
  setTodayStats: (todayMiningSeconds, todayMiningTokens, todayTotalEarnings) =>
    set({ todayMiningSeconds, todayMiningTokens, todayTotalEarnings }),
  reset: () =>
    set({
      isMining: false,
      sessionId: null,
      sessionStartTime: null,
      elapsedSeconds: 0,
      tokensEarnedThisSession: 0,
      dailyLoginClaimed: false,
      checkinClaimed: false,
      todayMiningSeconds: 0,
      todayMiningTokens: 0,
      todayTotalEarnings: 0,
    }),
}));

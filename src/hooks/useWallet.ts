import { useEffect, useCallback, useRef } from 'react';
import { useWalletStore } from '../store/walletStore';
import { getStoredPublicKey, generateWallet, hasWallet as checkHasWallet } from '../services/wallet';
import { getTokenBalance, getSolBalance } from '../services/solana';

const BALANCE_REFRESH_INTERVAL = 30000; // 30 seconds

export function useWallet() {
  const store = useWalletStore();
  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadWallet();
    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, []);

  // Auto-refresh balances when wallet is loaded
  useEffect(() => {
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    if (store.publicKey) {
      refreshTimerRef.current = setInterval(() => {
        refreshBalances(store.publicKey!);
      }, BALANCE_REFRESH_INTERVAL);
    }

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, [store.publicKey]);

  const loadWallet = async () => {
    try {
      const exists = await checkHasWallet();
      store.setHasWallet(exists);

      if (exists) {
        const pk = await getStoredPublicKey();
        store.setPublicKey(pk);
        if (pk) {
          refreshBalances(pk);
        }
      }
    } catch (error) {
      console.error('Failed to load wallet:', error);
    }
  };

  const refreshBalances = async (address?: string) => {
    const pk = address || store.publicKey;
    if (!pk) return;

    store.setLoadingBalance(true);
    try {
      const [tokenBal, solBal] = await Promise.all([
        getTokenBalance(pk).catch(() => 0),
        getSolBalance(pk).catch(() => 0),
      ]);
      store.setOnChainBalance(tokenBal);
      store.setSolBalance(solBal);
    } catch (error) {
      console.error('Failed to refresh balances:', error);
    } finally {
      store.setLoadingBalance(false);
    }
  };

  const createWallet = useCallback(
    async (uid: string, pin: string) => {
      const result = await generateWallet(uid, pin);
      store.setPublicKey(result.publicKey);
      store.setHasWallet(true);
      return result;
    },
    []
  );

  return {
    publicKey: store.publicKey,
    hasWallet: store.hasWallet,
    onChainBalance: store.onChainBalance,
    solBalance: store.solBalance,
    isLoadingBalance: store.isLoadingBalance,
    createWallet,
    refreshBalances: () => refreshBalances(),
  };
}

import { create } from 'zustand';

interface WalletState {
  publicKey: string | null;
  hasWallet: boolean;
  onChainBalance: number;
  solBalance: number;
  isLoadingBalance: boolean;

  setPublicKey: (key: string | null) => void;
  setHasWallet: (has: boolean) => void;
  setOnChainBalance: (balance: number) => void;
  setSolBalance: (balance: number) => void;
  setLoadingBalance: (loading: boolean) => void;
  reset: () => void;
}

export const useWalletStore = create<WalletState>((set) => ({
  publicKey: null,
  hasWallet: false,
  onChainBalance: 0,
  solBalance: 0,
  isLoadingBalance: false,

  setPublicKey: (publicKey) => set({ publicKey, hasWallet: !!publicKey }),
  setHasWallet: (hasWallet) => set({ hasWallet }),
  setOnChainBalance: (onChainBalance) => set({ onChainBalance }),
  setSolBalance: (solBalance) => set({ solBalance }),
  setLoadingBalance: (isLoadingBalance) => set({ isLoadingBalance }),
  reset: () =>
    set({
      publicKey: null,
      hasWallet: false,
      onChainBalance: 0,
      solBalance: 0,
      isLoadingBalance: false,
    }),
}));

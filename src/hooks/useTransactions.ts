import { useEffect, useState } from 'react';
import { subscribeToTransactions } from '../services/firestore';
import { useAuthStore } from '../store/authStore';
import type { Transaction } from '../types/transaction';

export function useTransactions(limitCount: number = 20) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { firebaseUser } = useAuthStore();

  useEffect(() => {
    if (!firebaseUser) {
      setTransactions([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const unsub = subscribeToTransactions(
      firebaseUser.uid,
      (txs) => {
        setTransactions(txs);
        setIsLoading(false);
      },
      limitCount
    );

    return () => unsub();
  }, [firebaseUser?.uid, limitCount]);

  return { transactions, isLoading };
}

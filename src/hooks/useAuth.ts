import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { onAuthChange } from '../services/auth';
import { subscribeToUser } from '../services/firestore';

export function useAuth() {
  const store = useAuthStore();

  useEffect(() => {
    const unsubAuth = onAuthChange((firebaseUser) => {
      store.setFirebaseUser(firebaseUser);
      store.setLoading(false);

      if (!firebaseUser) {
        store.setUser(null);
        return;
      }
    });

    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!store.firebaseUser) return;

    const unsubUser = subscribeToUser(store.firebaseUser.uid, (user) => {
      store.setUser(user);
    });

    return () => unsubUser();
  }, [store.firebaseUser?.uid]);

  return {
    user: store.user,
    firebaseUser: store.firebaseUser,
    isLoading: store.isLoading,
    isAuthenticated: store.isAuthenticated,
    isAdmin: store.user?.role === 'admin',
  };
}
